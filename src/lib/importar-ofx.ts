import type { Conta, Dados, Lancamento } from '@/types'
import { competenciaDe, fromISO, hojeISO, toISO, uid } from './format'
import { competenciaFatura } from './fatura'
import { adivinharCategoria } from './parse'
import { lerOFX, limparDescricao, type ExtratoOFX, type TransacaoOFX } from './ofx'

/** quantos dias de folga para considerar que o OFX e o seu lancamento manual sao a mesma compra */
const JANELA_DIAS = 4

export type Situacao = 'novo' | 'ja_importado' | 'concilia' | 'transferencia'

export interface LinhaOFX {
  transacao: TransacaoOFX
  situacao: Situacao
  /** quando `concilia`: o lancamento que voce ja tinha digitado */
  existente?: Lancamento
  /** so para 'novo': o que sera criado */
  descricao: string
  categoria_id: string | null
  tipo: 'despesa' | 'receita'
  /** voce pode desmarcar linha a linha antes de confirmar */
  incluir: boolean
}

export interface PreviaOFX {
  extrato: ExtratoOFX
  linhas: LinhaOFX[]
  novos: number
  jaImportados: number
  concilia: number
  transferencias: number
  totalEntradas: number
  totalSaidas: number
  periodo: { de: string; ate: string }
}

const dias = (a: string, b: string) =>
  Math.abs((fromISO(a).getTime() - fromISO(b).getTime()) / 86400000)

/**
 * Monta a previa. Nada e gravado aqui — a tela mostra o resultado e so o
 * "Importar" aplica.
 *
 * Tres situacoes por transacao:
 *  - ja_importado: mesmo FITID ja existe. Pula, sempre.
 *  - concilia: voce ja tinha digitado isso na mao (mesma conta, mesmo valor,
 *    data proxima). Em vez de duplicar, carimba o FITID no que ja existe.
 *  - novo: cria.
 */
export function analisarOFX(
  buffer: ArrayBuffer,
  dados: Dados,
  conta: Conta,
  inverterSinais = false,
): PreviaOFX {
  const extrato = lerOFX(buffer)
  const ctx = { contas: dados.contas, categorias: dados.categorias, regras: dados.regras }

  const porFitid = new Map<string, Lancamento>()
  for (const l of dados.lancamentos) {
    if (l.externo_id) porFitid.set(l.externo_id, l)
  }

  // candidatos a conciliacao: lancamentos da mesma conta que ainda nao vieram do banco
  const manuais = dados.lancamentos.filter((l) => l.conta_id === conta.id && !l.externo_id)
  const jaUsados = new Set<string>()

  const linhas: LinhaOFX[] = extrato.transacoes.map((t) => {
    const assinado = inverterSinais ? -t.valor : t.valor
    const tipo: 'despesa' | 'receita' = assinado < 0 ? 'despesa' : 'receita'
    const valor = Math.abs(assinado)
    const descricao = limparDescricao(t.descricao)

    if (porFitid.has(t.fitid)) {
      return {
        transacao: t,
        situacao: 'ja_importado',
        existente: porFitid.get(t.fitid),
        descricao,
        categoria_id: null,
        tipo,
        incluir: false,
      }
    }

    // mesma conta, mesmo valor, mesmo tipo, data perto — provavelmente e o
    // lancamento que voce digitou na hora da compra
    const parecido = manuais.find(
      (l) =>
        !jaUsados.has(l.id) &&
        l.tipo === tipo &&
        Math.abs(l.valor - valor) < 0.005 &&
        dias(l.data, t.data) <= JANELA_DIAS,
    )
    if (parecido) {
      jaUsados.add(parecido.id)
      return {
        transacao: t,
        situacao: 'concilia',
        existente: parecido,
        descricao,
        categoria_id: parecido.categoria_id,
        tipo,
        incluir: true,
      }
    }

    // outra ponta de um Pix entre contas suas: ja existe o lado oposto, em
    // outra conta, mesmo valor e data proxima. Nao e gasto novo.
    const contraparte = dados.lancamentos.find(
      (x) =>
        !x.transferencia_id &&
        x.conta_id !== conta.id &&
        x.tipo !== tipo &&
        Math.abs(x.valor - valor) < 0.005 &&
        Math.abs(
          (fromISO(x.data).getTime() - fromISO(t.data).getTime()) / 86400000,
        ) <= JANELA_DIAS,
    )
    if (contraparte) {
      return {
        transacao: t,
        situacao: 'transferencia',
        existente: contraparte,
        descricao,
        categoria_id: null,
        tipo,
        incluir: true,
      }
    }

    return {
      transacao: t,
      situacao: 'novo',
      descricao,
      categoria_id: adivinharCategoria(descricao, tipo, ctx),
      tipo,
      incluir: true,
    }
  })

  const novas = linhas.filter((l) => l.situacao === 'novo')
  const datas = extrato.transacoes.map((t) => t.data)

  return {
    extrato,
    linhas,
    novos: novas.length,
    jaImportados: linhas.filter((l) => l.situacao === 'ja_importado').length,
    concilia: linhas.filter((l) => l.situacao === 'concilia').length,
    transferencias: linhas.filter((l) => l.situacao === 'transferencia').length,
    totalEntradas: novas.filter((l) => l.tipo === 'receita').reduce((s, l) => s + Math.abs(inverterSinais ? -l.transacao.valor : l.transacao.valor), 0),
    totalSaidas: novas.filter((l) => l.tipo === 'despesa').reduce((s, l) => s + Math.abs(inverterSinais ? -l.transacao.valor : l.transacao.valor), 0),
    periodo: { de: datas[0], ate: datas[datas.length - 1] },
  }
}

/** aplica a previa e devolve os dados novos (sem gravar) */
export function aplicarOFX(
  previa: PreviaOFX,
  dados: Dados,
  conta: Conta,
  inverterSinais = false,
): { dados: Dados; criados: number; conciliados: number } {
  const agora = new Date().toISOString()
  const hoje = hojeISO()
  const ehCartao = conta.tipo === 'cartao'

  const criados: Lancamento[] = []
  const carimbar = new Map<string, string>() // id do lancamento -> fitid
  const transferir = new Map<string, string>() // id do lancamento -> id da transferencia

  for (const linha of previa.linhas) {
    if (!linha.incluir || linha.situacao === 'ja_importado') continue

    if (linha.situacao === 'concilia' && linha.existente) {
      carimbar.set(linha.existente.id, linha.transacao.fitid)
      continue
    }

    if (linha.situacao === 'transferencia' && linha.existente) {
      // cria esta ponta e amarra na que ja existia
      const tid = uid()
      transferir.set(linha.existente.id, tid)
      const assinado = inverterSinais ? -linha.transacao.valor : linha.transacao.valor
      criados.push({
        id: uid(),
        data: linha.transacao.data,
        descricao: linha.descricao || 'Transferência',
        valor: Math.abs(assinado),
        tipo: linha.tipo,
        categoria_id: null,
        conta_id: conta.id,
        pago: true,
        fixa_id: null,
        parcela: null,
        parcelas: null,
        compra_id: null,
        competencia: null,
        obs: null,
        externo_id: linha.transacao.fitid,
        revisado: true,
        transferencia_id: tid,
        criado_em: agora,
      })
      continue
    }

    const assinado = inverterSinais ? -linha.transacao.valor : linha.transacao.valor
    const data = linha.transacao.data
    criados.push({
      id: uid(),
      data,
      descricao: linha.descricao || 'Sem descrição',
      valor: Math.abs(assinado),
      tipo: linha.tipo,
      categoria_id: linha.categoria_id,
      conta_id: conta.id,
      // o que veio do banco ja aconteceu; no cartao, so e "pago" com a fatura
      pago: ehCartao ? false : data <= hoje,
      fixa_id: null,
      parcela: null,
      parcelas: null,
      compra_id: null,
      competencia: ehCartao ? competenciaFatura(data, conta) : null,
      obs: null,
      externo_id: linha.transacao.fitid,
      // veio do banco: entra na fila de revisao ate voce confirmar a categoria
      revisado: false,
      criado_em: agora,
    })
  }

  const lancamentos = dados.lancamentos
    .map((l) => (carimbar.has(l.id) ? { ...l, externo_id: carimbar.get(l.id)! } : l))
    .map((l) =>
      transferir.has(l.id) ? { ...l, transferencia_id: transferir.get(l.id)!, revisado: true } : l,
    )
    .concat(criados)

  return {
    dados: { ...dados, lancamentos },
    criados: criados.length,
    conciliados: carimbar.size,
  }
}

/** sugere qual conta do app corresponde ao arquivo, lembrando a escolha anterior */
const CHAVE_MAPA = 'financas.ofxContas'

export function contaSugerida(extrato: ExtratoOFX, contas: Conta[]): Conta | null {
  const ativas = contas.filter((c) => !c.arquivada)
  if (extrato.acctid) {
    try {
      const mapa = JSON.parse(localStorage.getItem(CHAVE_MAPA) ?? '{}') as Record<string, string>
      const lembrada = ativas.find((c) => c.id === mapa[extrato.acctid!])
      if (lembrada) return lembrada
    } catch {
      /* mapa corrompido: ignora e cai na heuristica */
    }
  }
  const porTipo = ativas.filter((c) =>
    extrato.origem === 'cartao' ? c.tipo === 'cartao' : c.tipo !== 'cartao',
  )
  return porTipo[0] ?? ativas[0] ?? null
}

export function lembrarConta(acctid: string | null, contaId: string) {
  if (!acctid) return
  try {
    const mapa = JSON.parse(localStorage.getItem(CHAVE_MAPA) ?? '{}') as Record<string, string>
    mapa[acctid] = contaId
    localStorage.setItem(CHAVE_MAPA, JSON.stringify(mapa))
  } catch {
    /* sem persistir a escolha, o usuario so reescolhe da proxima vez */
  }
}

/** usado pela tela para avisar quando o arquivo parece ter sinais invertidos */
export function pareceInvertido(extrato: ExtratoOFX): boolean {
  const positivos = extrato.transacoes.filter((t) => t.valor > 0).length
  return positivos / extrato.transacoes.length > 0.8
}

export { toISO, competenciaDe }
