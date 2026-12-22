import type { Dados, Lancamento } from '@/types'
import { parseLancamento } from './parse'
import { competenciaFatura } from './fatura'
import { getSupabase } from './supabase'
import { uid } from './format'

/**
 * Caixa de entrada: o que voce mandou por WhatsApp e ainda nao virou
 * lancamento.
 *
 * O webhook so empilha texto cru. A interpretacao acontece AQUI, no app,
 * porque e aqui que moram suas contas, suas categorias e as regras que o
 * parser aprendeu com suas correcoes. O servidor nunca precisa ver nada
 * disso pra anotar "mercado 240".
 */

export interface EntradaBruta {
  id: string
  texto: string
  origem: string
  recebido_em: string
}

export interface ResultadoInbox {
  /** lancamentos novos, todos com revisado: false — vao pra fila do Revisar */
  novos: Lancamento[]
  /** ids das mensagens que viraram lancamento */
  consumidos: string[]
  /** texto das que o parser nao conseguiu ler (sem valor) */
  ignorados: string[]
}

/**
 * Le as mensagens pendentes e transforma em lancamentos.
 *
 * Nao marca nada como consumido: quem chama so deve marcar DEPOIS de guardar
 * os lancamentos. Se marcasse aqui e a gravacao falhasse, a mensagem sumiria
 * sem virar nada.
 */
export async function lerEntradas(dados: Dados): Promise<ResultadoInbox> {
  const vazio: ResultadoInbox = { novos: [], consumidos: [], ignorados: [] }

  const supabase = await getSupabase()
  if (!supabase) return vazio

  const { data: sessao } = await supabase.auth.getUser()
  if (!sessao.user) return vazio

  const { data, error } = await supabase
    .from('entrada_mensagem')
    .select('id, texto, origem, recebido_em')
    .eq('user_id', sessao.user.id)
    .is('consumido_em', null)
    .order('recebido_em', { ascending: true })
    .limit(200)

  if (error || !data?.length) return vazio

  return interpretar(data as EntradaBruta[], dados)
}

/** separado da rede pra poder ser testado sem Supabase nenhum */
export function interpretar(entradas: EntradaBruta[], dados: Dados): ResultadoInbox {
  const ctx = { contas: dados.contas, categorias: dados.categorias, regras: dados.regras }
  const r: ResultadoInbox = { novos: [], consumidos: [], ignorados: [] }

  for (const e of entradas) {
    const p = parseLancamento(e.texto, ctx)

    // sem valor nao da pra inventar um. A mensagem continua na caixa marcada
    // como consumida (senao repetiria pra sempre), mas o app avisa quais foram.
    if (!p.valor) {
      r.consumidos.push(e.id)
      r.ignorados.push(e.texto)
      continue
    }

    const conta =
      dados.contas.find((c) => c.id === p.conta_id && !c.arquivada) ??
      // sem conta dita na mensagem, cai na primeira nao-cartao: tirar de um
      // cartao por engano bagunçaria a fatura, que e mais chato de desfazer
      dados.contas.find((c) => c.tipo !== 'cartao' && !c.arquivada) ??
      dados.contas[0]

    if (!conta) {
      r.consumidos.push(e.id)
      r.ignorados.push(e.texto)
      continue
    }

    const ehCartao = conta.tipo === 'cartao'
    const parcelas = p.parcelas && p.parcelas > 1 ? p.parcelas : 1
    const compraId = parcelas > 1 ? uid() : null

    for (let i = 0; i < parcelas; i++) {
      const dataParcela = i === 0 ? p.data : adiarMeses(p.data, i)
      r.novos.push({
        id: uid(),
        data: dataParcela,
        descricao: p.descricao || 'Sem descrição',
        valor: round2(p.valor / parcelas),
        tipo: p.tipo,
        categoria_id: p.categoria_id,
        conta_id: conta.id,
        pago: !ehCartao && p.tipo === 'receita',
        fixa_id: null,
        parcela: parcelas > 1 ? i + 1 : null,
        parcelas: parcelas > 1 ? parcelas : null,
        compra_id: compraId,
        competencia: ehCartao ? competenciaFatura(dataParcela, conta) : null,
        obs: `via ${e.origem}`,
        externo_id: null,
        // o ponto inteiro: chega como "ainda nao olhei", e a tela Revisar
        // cuida do resto
        revisado: false,
        transferencia_id: null,
        criado_em: new Date().toISOString(),
      })
    }

    r.consumidos.push(e.id)
  }

  return r
}

/** marca as mensagens como consumidas; chame so depois de salvar */
export async function marcarConsumidas(ids: string[]) {
  if (!ids.length) return
  const supabase = await getSupabase()
  if (!supabase) return
  await supabase
    .from('entrada_mensagem')
    .update({ consumido_em: new Date().toISOString() })
    .in('id', ids)
}

const round2 = (v: number) => Math.round(v * 100) / 100

function adiarMeses(iso: string, n: number) {
  const [a, m, d] = iso.split('-').map(Number)
  const alvo = new Date(a, m - 1 + n, 1)
  // dia 31 em mes de 30 cai pro ultimo dia, nao vaza pro mes seguinte
  const ultimo = new Date(alvo.getFullYear(), alvo.getMonth() + 1, 0).getDate()
  alvo.setDate(Math.min(d, ultimo))
  const p = (x: number) => String(x).padStart(2, '0')
  return `${alvo.getFullYear()}-${p(alvo.getMonth() + 1)}-${p(alvo.getDate())}`
}
