import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDownLeft, ArrowLeftRight, Check, CheckCheck, Inbox, Sparkles } from 'lucide-react'
import { useStore } from '@/lib/store'
import type { Lancamento } from '@/types'
import { brl, competenciaDe, dataRelativa, hojeISO } from '@/lib/format'
import { frescor, resumoMes } from '@/lib/calc'
import { Icone, IconeEmCaixa } from '@/lib/icones'
import { ImportarOFX } from '@/components/ImportarOFX'
import { AteQuando, AvisoDefasado, quandoFoi } from '@/components/Frescor'
import { Button, Cartao, Vazio, cn } from '@/components/ui'

/**
 * A casa do app. O trabalho aqui nao e digitar — e dizer "isso e mercado" para
 * o que o banco ja mandou. Um toque por item, e o resto o app aprende.
 */
export function Revisar() {
  const {
    dados,
    revisarLancamento,
    revisarVarios,
    marcarTransferencia,
    entradasIgnoradas,
    limparEntradasIgnoradas,
  } = useStore()
  const [recemFeitos, setRecemFeitos] = useState<string[]>([])

  const pendentes = useMemo(
    () =>
      dados.lancamentos
        .filter((l) => l.revisado === false && !recemFeitos.includes(l.id))
        .sort((a, b) => b.data.localeCompare(a.data)),
    [dados.lancamentos, recemFeitos],
  )

  /** os que o app ja adivinhou dao para aceitar em bloco */
  const adivinhados = pendentes.filter((l) => l.categoria_id)
  const semPalpite = pendentes.filter((l) => !l.categoria_id)

  const comoTransferencia = (id: string) => {
    marcarTransferencia(id)
    setRecemFeitos((v) => [...v, id])
  }

  const confirmar = (id: string, categoria_id: string | null) => {
    revisarLancamento(id, categoria_id)
    setRecemFeitos((v) => [...v, id])
  }

  const aceitarTodos = () => {
    const ids = adivinhados.map((l) => l.id)
    revisarVarios(ids)
    setRecemFeitos((v) => [...v, ...ids])
  }

  const fresco = useMemo(() => frescor(dados), [dados])
  const comp = competenciaDe(hojeISO())
  const mes = resumoMes(dados, comp)

  // ------------------------------------------------------- nada a revisar
  if (!pendentes.length) {
    return (
      <div className="flex flex-col gap-4">
        {entradasIgnoradas.length > 0 && (
          <div className="cartao border border-brand/30 bg-brand/5 p-4">
            <p className="text-sm font-semibold text-ink">
              {entradasIgnoradas.length === 1
                ? 'Uma mensagem não virou lançamento'
                : `${entradasIgnoradas.length} mensagens não viraram lançamento`}
            </p>
            <p className="mt-1 text-xs text-muted">
              Faltou o valor. Mande de novo com o número, tipo “mercado 240”.
            </p>
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {entradasIgnoradas.map((t, i) => (
                <li key={i} className="rounded-lg bg-surface px-2 py-1 text-xs text-muted">
                  “{t}”
                </li>
              ))}
            </ul>
            <Button
              variante="fantasma"
              onClick={limparEntradasIgnoradas}
              className="mt-2 px-2 py-1 text-xs"
            >
              Ok, entendi
            </Button>
          </div>
        )}
        <Cartao>
          <Vazio
            icone={<CheckCheck size={28} className="text-positivo" />}
            titulo={fresco.defasado ? 'Revisão em dia, extrato não' : 'Tudo em dia'}
            texto={
              !dados.lancamentos.length
                ? 'Traga o extrato do banco e eu organizo. Você só confere as categorias.'
                : fresco.defasado
                  ? `Não há nada para conferir, mas o último lançamento foi ${quandoFoi(fresco.diasAtras)}. O que você gastou desde então ainda não está aqui.`
                  : 'Nada esperando revisão. Quando você trouxer um extrato novo, ele aparece aqui.'
            }
          />
          <div className="mt-2 flex flex-col items-center gap-2">
            <ImportarOFX />
            <p className="max-w-xs text-center text-xs text-faint">
              No seu banco, procure "exportar extrato" e escolha OFX. Vale para a conta e
              para a fatura do cartão.
            </p>
          </div>
        </Cartao>

        {dados.lancamentos.length > 0 && (
          <Cartao
            titulo={
              <span className="flex items-baseline gap-2">
                <span className="text-sm font-semibold text-ink">Como está o mês</span>
                <AteQuando f={fresco} />
              </span>
            }
          >
            <div className="grid grid-cols-3 gap-3 text-center">
              <Mini rotulo="Entrou" valor={brl(mes.receitas)} tom="bom" />
              <Mini rotulo="Saiu" valor={brl(mes.despesas)} tom="ruim" />
              <Mini
                rotulo="Sobrou"
                valor={brl(mes.receitas - mes.despesas)}
                tom={mes.receitas - mes.despesas >= 0 ? 'bom' : 'ruim'}
              />
            </div>
            <Link
              to="/painel"
              className="mt-4 block text-center text-sm font-semibold text-brand hover:underline"
            >
              Ver o painel completo
            </Link>
          </Cartao>
        )}
      </div>
    )
  }

  // ------------------------------------------------------------ tem fila
  return (
    <div className="flex flex-col gap-4">
      <AvisoDefasado f={fresco} />

      {entradasIgnoradas.length > 0 && (
        <div className="cartao border border-brand/30 bg-brand/5 p-4">
          <p className="text-sm font-semibold text-ink">
            {entradasIgnoradas.length === 1
              ? 'Uma mensagem não virou lançamento'
              : `${entradasIgnoradas.length} mensagens não viraram lançamento`}
          </p>
          <p className="mt-1 text-xs text-muted">
            Faltou o valor. Mande de novo com o número, tipo “mercado 240”.
          </p>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {entradasIgnoradas.map((t, i) => (
              <li
                key={i}
                className="rounded-lg bg-surface px-2 py-1 text-xs text-muted"
              >
                “{t}”
              </li>
            ))}
          </ul>
          <Button
            variante="fantasma"
            onClick={limparEntradasIgnoradas}
            className="mt-2 px-2 py-1 text-xs"
          >
            Ok, entendi
          </Button>
        </div>
      )}

      {/* bloco de abertura: o unico lugar da tela com fundo proprio */}
      <section className="fundo-marca rounded-2xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-sm font-medium text-white/70">
              <Inbox size={16} />
              Chegou do banco
            </p>
            <p className="mt-1.5 text-2xl font-bold tracking-tight text-white">
              {pendentes.length}{' '}
              {pendentes.length === 1 ? 'para conferir' : 'para conferir'}
            </p>
            <p className="mt-1 text-sm text-white/70">
              Toque na categoria certa. O app aprende e, da próxima, já vem pronto.
            </p>
          </div>
          {adivinhados.length > 0 && (
            <Button onClick={aceitarTodos} className="shrink-0">
              <Sparkles size={15} />
              Aceitar os {adivinhados.length} que já têm palpite
            </Button>
          )}
        </div>
      </section>

      {semPalpite.length > 0 && (
        <Secao
          titulo={`${semPalpite.length} sem categoria`}
          nota="Esses eu não consegui adivinhar."
          itens={semPalpite}
          aoConfirmar={confirmar}
          aoTransferir={comoTransferencia}
        />
      )}

      {adivinhados.length > 0 && (
        <Secao
          titulo={`${adivinhados.length} com palpite`}
          nota="Confira se acertei — toque em outra categoria para corrigir."
          itens={adivinhados}
          aoConfirmar={confirmar}
          aoTransferir={comoTransferencia}
        />
      )}
    </div>
  )
}

// --------------------------------------------------------------- pedacos

function Secao({
  titulo,
  nota,
  itens,
  aoConfirmar,
  aoTransferir,
}: {
  titulo: string
  nota: string
  itens: Lancamento[]
  aoConfirmar: (id: string, categoria_id: string | null) => void
  aoTransferir: (id: string) => void
}) {
  return (
    <Cartao titulo={titulo}>
      <p className="-mt-2 mb-3 text-xs text-faint">{nota}</p>
      <ul className="flex flex-col gap-3">
        {itens.map((l) => (
          <ItemRevisao key={l.id} l={l} aoConfirmar={aoConfirmar} aoTransferir={aoTransferir} />
        ))}
      </ul>
    </Cartao>
  )
}

function ItemRevisao({
  l,
  aoConfirmar,
  aoTransferir,
}: {
  l: Lancamento
  aoConfirmar: (id: string, categoria_id: string | null) => void
  aoTransferir: (id: string) => void
}) {
  const { dados } = useStore()
  const conta = dados.contas.find((c) => c.id === l.conta_id)
  const palpite = dados.categorias.find((c) => c.id === l.categoria_id)

  /**
   * Ordem das opcoes: o palpite primeiro, depois as categorias que voce mais
   * usa. Assim o certo quase sempre esta entre os primeiros toques.
   */
  const opcoes = useMemo(() => {
    const doTipo = dados.categorias.filter((c) => c.tipo === l.tipo)
    const uso = new Map<string, number>()
    for (const x of dados.lancamentos) {
      if (x.categoria_id) uso.set(x.categoria_id, (uso.get(x.categoria_id) ?? 0) + 1)
    }
    return [...doTipo].sort((a, b) => {
      if (a.id === l.categoria_id) return -1
      if (b.id === l.categoria_id) return 1
      return (uso.get(b.id) ?? 0) - (uso.get(a.id) ?? 0)
    })
  }, [dados.categorias, dados.lancamentos, l.categoria_id, l.tipo])

  return (
    <li className="rounded-2xl bg-surface p-3">
      <div className="mb-2.5 flex items-start justify-between gap-3">
        <span className="flex min-w-0 items-center gap-2.5">
          <IconeEmCaixa
            nome={palpite?.icone}
            imagem={palpite?.imagem}
            marca={palpite?.marca}
            cor={palpite?.cor ?? '#8c8a85'}
            size={36}
            icone={16}
          />
          <span className="min-w-0">
            <span className="block truncate text-sm font-medium text-ink">{l.descricao}</span>
            <span className="block truncate text-xs text-faint">
              {dataRelativa(l.data)} · {conta?.nome ?? '—'}
            </span>
          </span>
        </span>
        <span
          className={cn(
            'flex shrink-0 items-center gap-1 text-base font-bold tabular',
            l.tipo === 'receita' ? 'text-positivo' : 'text-ink',
          )}
        >
          {l.tipo === 'receita' && <ArrowDownLeft size={14} />}
          {brl(l.valor)}
        </span>
      </div>

      {/* uma fileira de categorias; rola na horizontal quando nao cabe */}
      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {palpite && (
          <button
            onClick={() => aoConfirmar(l.id, l.categoria_id)}
            className="flex shrink-0 items-center gap-1.5 rounded-xl border border-positivo/40 bg-positivo/10 px-3 py-2 text-xs font-semibold text-positivo"
          >
            <Check size={14} />
            {palpite.nome}
          </button>
        )}
        {opcoes
          .filter((c) => c.id !== l.categoria_id)
          .map((c) => (
            <button
              key={c.id}
              onClick={() => aoConfirmar(l.id, c.id)}
              title={c.nome}
              className="flex shrink-0 items-center gap-1.5 rounded-xl bg-card px-2.5 py-2 text-xs font-medium text-muted transition hover:text-ink"
            >
              <span style={{ color: c.cor }}>
                {c.imagem || c.marca ? (
                  <IconeEmCaixa
                    nome={c.icone}
                    imagem={c.imagem}
                    marca={c.marca}
                    cor={c.cor}
                    size={16}
                    icone={10}
                    className="rounded"
                  />
                ) : (
                  <Icone nome={c.icone} size={14} />
                )}
              </span>
              {c.nome}
            </button>
          ))}
        <button
          onClick={() => aoConfirmar(l.id, null)}
          className="shrink-0 rounded-xl bg-card px-2.5 py-2 text-xs text-faint transition hover:text-ink"
        >
          Sem categoria
        </button>
        <button
          onClick={() => aoTransferir(l.id)}
          title="Dinheiro que só mudou de conta: não conta como gasto"
          className="flex shrink-0 items-center gap-1.5 rounded-xl bg-card px-2.5 py-2 text-xs text-faint transition hover:text-ink"
        >
          <ArrowLeftRight size={13} />
          Entre minhas contas
        </button>
      </div>
    </li>
  )
}

function Mini({
  rotulo,
  valor,
  tom,
}: {
  rotulo: string
  valor: string
  tom: 'bom' | 'ruim'
}) {
  return (
    <div>
      <p className="text-xs text-muted">{rotulo}</p>
      <p
        className={cn(
          'mt-0.5 text-sm font-bold tabular',
          tom === 'bom' ? 'text-positivo' : 'text-negativo',
        )}
      >
        {valor}
      </p>
    </div>
  )
}
