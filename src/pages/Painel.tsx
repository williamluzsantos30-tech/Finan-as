import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CalendarClock,
  PiggyBank,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import { useStore } from '@/lib/store'
import {
  fixasPendentes,
  gastoPorCategoria,
  orcamentos,
  dinheiroLivre,
  frescor,
  podeGastarPorDia,
  progressoMetas,
  projecaoMes,
  resumoMes,
  saldoConta,
  saidasPorForma,
  serieMeses,
  totalFatura,
} from '@/lib/calc'
import { brl, competenciaDe, hojeISO, mesLabel, somaMes } from '@/lib/format'
import { competenciaFatura } from '@/lib/fatura'
import { AreaMeses, BarraOrcamento, BarrasCategoria, Rosca } from '@/components/Charts'
import { CartaoCredito } from '@/components/CartaoCredito'
import { LancamentoRapido } from '@/components/LancamentoRapido'
import { SeletorMes } from '@/components/SeletorMes'
import { ExplicaVisao, SeletorVisao } from '@/components/SeletorVisao'
import { useVisao } from '@/hooks/useVisao'
import { AteQuando, AvisoDefasado } from '@/components/Frescor'
import { IconeEmCaixa } from '@/lib/icones'
import { MarcaConta } from '@/components/MarcaConta'
import { Alternador, Button, Cartao, cn } from '@/components/ui'

export function Painel() {
  const { dados, lancarTodasFixas } = useStore()
  const [comp, setComp] = useState(() => competenciaDe(hojeISO()))
  const [meses, setMeses] = useState<'6' | '12'>('6')
  const [formaGasto, setFormaGasto] = useState<'rosca' | 'barras'>('rosca')
  const { visao, alternar } = useVisao()

  const resumo = useMemo(() => resumoMes(dados, comp, visao), [dados, comp, visao])
  const fatias = useMemo(() => gastoPorCategoria(dados, comp), [dados, comp])
  const serie = useMemo(
    () => serieMeses(dados, comp, Number(meses), visao),
    [dados, comp, visao, meses],
  )
  // mes anterior so para a variacao dos cartoes do topo
  const antes = useMemo(() => resumoMes(dados, somaMes(comp, -1), visao), [dados, comp, visao])
  const pendentes = useMemo(() => fixasPendentes(dados, comp), [dados, comp])
  const proj = useMemo(() => projecaoMes(dados, comp, visao), [dados, comp, visao])
  const orcs = useMemo(() => orcamentos(dados, comp), [dados, comp])
  const porDia = useMemo(() => podeGastarPorDia(dados, comp, visao), [dados, comp, visao])
  const formas = useMemo(() => saidasPorForma(dados, comp, visao), [dados, comp, visao])
  const fresco = useMemo(() => frescor(dados), [dados])
  const livre = useMemo(() => dinheiroLivre(dados, comp), [dados, comp])
  const metas = useMemo(() => progressoMetas(dados).filter((m) => !m.meta.concluida), [dados])

  const contas = dados.contas.filter((c) => c.tipo !== 'cartao' && !c.arquivada)
  const cartoes = dados.contas.filter((c) => c.tipo === 'cartao' && !c.arquivada)
  const sobra = resumo.receitas - resumo.despesasPrevistas

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SeletorMes comp={comp} aoMudar={setComp} />
        <SeletorVisao visao={visao} aoMudar={alternar} />
      </div>

      {/* lancamento rapido sempre a mao no desktop */}
      <Cartao className="hidden sm:block">
        <LancamentoRapido />
      </Cartao>

      <AvisoDefasado f={fresco} />

      {/* ------------------------------------------------------ numeros */}
      {/* O destaque e o dinheiro LIVRE, nao o caixa: o caixa inclui o que ja
          tem dono (fixas a vencer e fatura aberta) e leva a gastar duas vezes. */}
      <section className="cartao p-4 sm:p-5">
        <p className="flex items-center gap-1.5 text-xs font-medium text-muted">
          <Wallet size={14} />
          Livre para gastar
        </p>
        <p
          className={cn(
            'mt-1 text-3xl font-bold tabular tracking-tight',
            livre.livre >= 0 ? 'text-ink' : 'text-negativo',
          )}
        >
          {brl(livre.livre)}
        </p>
        <p className="mt-1.5 text-xs leading-relaxed text-muted">
          {brl(livre.emCaixa)} em caixa
          {livre.comprometido > 0 && (
            <>
              {' '}
              − <strong className="text-ink">{brl(livre.comprometido)}</strong> que já tem dono
              {livre.totalFaturas > 0 && ` (fatura ${brl(livre.totalFaturas)}`}
              {livre.totalFaturas > 0 && livre.aVencer > 0 && ' + '}
              {livre.aVencer > 0 && `${livre.totalFaturas > 0 ? '' : '('}fixas ${brl(livre.aVencer)}`}
              {livre.comprometido > 0 && ')'}
            </>
          )}
        </p>
        <AteQuando f={fresco} className="mt-2" />
      </section>

      <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-3">
        <Tile
          rotulo={visao === 'pagamento' ? 'Entra' : 'Entrou'}
          valor={brl(resumo.receitas)}
          tom="bom"
          icone={<TrendingUp size={15} />}
          variacao={variacao(resumo.receitas, antes.receitas)}
          maiorEhBom
        />
        <Tile
          rotulo={visao === 'pagamento' ? 'Sai' : 'Saiu'}
          valor={brl(resumo.despesas)}
          tom="ruim"
          icone={<TrendingDown size={15} />}
          detalhe={resumo.aVencer > 0 ? `+ ${brl(resumo.aVencer)} a vencer` : undefined}
          variacao={variacao(resumo.despesas, antes.despesas)}
        />
        <Tile
          rotulo={resumo.aVencer > 0 ? 'Sobra prevista' : 'Sobra'}
          valor={brl(sobra)}
          tom={sobra >= 0 ? 'bom' : 'ruim'}
          icone={<PiggyBank size={15} />}
          variacao={variacao(sobra, antes.receitas - antes.despesasPrevistas)}
          maiorEhBom
        />
      </div>

      <ExplicaVisao visao={visao} />

      {/* ------------------------------------------------- fixas pendentes */}
      {pendentes.length > 0 && (
        <Cartao className="border-brand/40 bg-brand/5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-sm font-semibold text-ink">
                <CalendarClock size={16} className="text-brand" />
                {pendentes.length} {pendentes.length === 1 ? 'conta fixa' : 'contas fixas'} deste mês
                {pendentes.some((f) => f.atrasada) && (
                  <span className="flex items-center gap-1 text-xs font-semibold text-negativo">
                    <AlertTriangle size={13} />
                    {pendentes.filter((f) => f.atrasada).length} vencida(s)
                  </span>
                )}
              </p>
              <p className="mt-1 truncate text-xs text-muted">
                {pendentes
                  .slice(0, 3)
                  .map((f) => `${f.descricao} ${brl(f.valor)}`)
                  .join(' · ')}
                {pendentes.length > 3 && ` · +${pendentes.length - 3}`}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span className="text-sm font-bold text-ink tabular">
                {brl(pendentes.reduce((s, f) => s + f.valor, 0))}
              </span>
              <Button onClick={() => lancarTodasFixas(comp)}>Lançar todas</Button>
            </div>
          </div>
        </Cartao>
      )}

      {/* ------------------------------------------------------- projecao */}
      {proj.ehMesCorrente && resumo.receitas > 0 && (
        <Cartao>
          <div className="grid gap-4 sm:grid-cols-3">
            <Mini
              rotulo="Ritmo de gasto"
              valor={brl(proj.mediaDia) + '/dia'}
              nota={`nos ${proj.diaAtual} dias já corridos`}
            />
            <Mini
              rotulo="Vai fechar em"
              valor={brl(proj.projetado)}
              nota={`mantendo esse ritmo por mais ${proj.diasRestantes} dia(s)`}
            />
            <Mini
              rotulo="Pode gastar"
              valor={brl(Math.max(porDia, 0)) + '/dia'}
              nota={porDia >= 0 ? 'sem ficar no vermelho' : 'já passou do que entrou'}
              tom={porDia >= 0 ? 'bom' : 'ruim'}
            />
          </div>
        </Cartao>
      )}

      {/* ------------------------------------------------------- cartoes */}
      {cartoes.length > 0 && (
        <Cartao
          titulo="Faturas"
          acao={
            <Link to="/cartoes" className="text-xs font-semibold text-brand hover:underline">
              Ver detalhe
            </Link>
          }
        >
          {/* rolagem lateral: com 3 ou 4 cartoes empilhar comeria a tela toda */}
          <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
            {cartoes.map((c) => {
              const compFatura = competenciaFatura(hojeISO(), c)
              return (
                <CartaoCredito
                  key={c.id}
                  conta={c}
                  competencia={compFatura}
                  total={totalFatura(dados.lancamentos, c.id, compFatura)}
                  lancamentos={dados.lancamentos}
                  className="w-[230px] shrink-0"
                />
              )
            })}
          </div>
        </Cartao>
      )}

      {/* --------------------------------------------- para onde foi o $ */}
      <Cartao
        titulo={
          <span className="flex flex-wrap items-baseline gap-2">
            <span className="text-sm font-semibold text-ink">
              Para onde foi o dinheiro — {mesLabel(comp)}
            </span>
            {visao === 'pagamento' && (
              <span className="text-xs font-normal text-faint">
                sempre por compra: onde o gasto aconteceu
              </span>
            )}
          </span>
        }
        acao={
          <Alternador
            valor={formaGasto}
            aoMudar={setFormaGasto}
            opcoes={[
              { valor: 'rosca', label: 'Fatia' },
              { valor: 'barras', label: 'Ranking' },
            ]}
          />
        }
      >
        {/* a rosca responde "quanto do mes"; as barras comparam categorias */}
        {formaGasto === 'rosca' ? (
          <Rosca fatias={fatias} />
        ) : (
          <BarrasCategoria fatias={fatias} total={resumo.despesas} />
        )}
      </Cartao>

      {/* -------------------------------------- saidas por forma de pagto */}
      {formas.length > 0 && (
        <Cartao titulo="Saiu por onde">
          <ul className="flex flex-col gap-3">
            {formas.map((f) => (
              <li key={f.conta.id} className="flex items-center gap-3">
                <MarcaConta conta={f.conta} size={34} />
                <div className="min-w-0 flex-1">
                  <div className="mb-1.5 flex items-baseline justify-between gap-3">
                    <span className="flex min-w-0 items-baseline gap-2">
                      <span className="truncate text-sm font-medium text-ink">{f.conta.nome}</span>
                      <span className="shrink-0 text-xs text-faint">
                        {f.conta.tipo === 'cartao' ? 'crédito' : 'débito'}
                      </span>
                    </span>
                    <span className="shrink-0 text-sm font-semibold text-ink tabular">
                      {brl(f.total)}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-line">
                    <div
                      className="h-full rounded-full transition-[width] duration-500"
                      style={{ width: `${Math.max(f.fracao * 100, 2)}%`, background: f.conta.cor }}
                    />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </Cartao>
      )}

      {/* ---------------------------------------------- metas em andamento */}
      {metas.length > 0 && (
        <Cartao
          titulo="Metas"
          acao={
            <Link to="/metas" className="text-xs font-semibold text-brand hover:underline">
              Ver todas
            </Link>
          }
        >
          <ul className="flex flex-col gap-3.5">
            {metas.slice(0, 3).map((p) => (
              <li key={p.meta.id} className="flex items-center gap-3">
                <IconeEmCaixa nome={p.meta.icone} cor={p.meta.cor} size={34} icone={16} />
                <div className="min-w-0 flex-1">
                  <div className="mb-1.5 flex flex-col gap-0.5 text-sm sm:flex-row sm:items-baseline sm:justify-between sm:gap-3">
                    <span className="truncate font-medium text-ink">{p.meta.nome}</span>
                    <span className="shrink-0 tabular text-muted">
                      <strong className="text-ink">{brl(p.guardado)}</strong> /{' '}
                      {brl(p.meta.valor_alvo)}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-line">
                    <div
                      className="h-full rounded-full transition-[width] duration-500"
                      style={{ width: `${Math.min(p.progresso, 1) * 100}%`, background: p.meta.cor }}
                    />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </Cartao>
      )}

      {/* --------------------------------------------------- orcamentos */}
      {orcs.length > 0 && (
        <Cartao titulo="Orçamentos">
          <ul className="flex flex-col gap-3.5">
            {orcs.map((o) => (
              <li key={o.categoria.id} className="flex items-center gap-3">
                <IconeEmCaixa nome={o.categoria.icone} imagem={o.categoria.imagem} marca={o.categoria.marca} cor={o.categoria.cor} size={34} icone={16} />
                <div className="min-w-0 flex-1">
                  <div className="mb-1.5 flex flex-col gap-0.5 text-sm sm:flex-row sm:items-baseline sm:justify-between sm:gap-3">
                    <span className="truncate font-medium text-ink">{o.categoria.nome}</span>
                    <span className="shrink-0 tabular text-muted">
                      <strong className={o.uso > 1 ? 'text-negativo' : 'text-ink'}>
                        {brl(o.gasto)}
                      </strong>{' '}
                      / {brl(o.orcamento)}
                    </span>
                  </div>
                  <BarraOrcamento uso={o.uso} cor={o.categoria.cor} />
                </div>
              </li>
            ))}
          </ul>
        </Cartao>
      )}

      {/* ------------------------------------------------ ultimos 6 meses */}
      <Cartao
        titulo="Quanto sobrou"
        acao={
          <Alternador
            valor={meses}
            aoMudar={setMeses}
            opcoes={[
              { valor: '6', label: '6 meses' },
              { valor: '12', label: '1 ano' },
            ]}
          />
        }
      >
        <AreaMeses pontos={serie} />
      </Cartao>

      {/* ---------------------------------------------------- por conta */}
      <Cartao titulo="Saldo por conta">
        <ul className="flex flex-col gap-2">
          {contas.map((c) => {
            const s = saldoConta(c, dados.lancamentos, dados.aportes)
            return (
              <li
                key={c.id}
                className="flex items-center justify-between gap-3 rounded-xl bg-surface px-3 py-2.5"
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <MarcaConta conta={c} size={34} />
                  <span className="truncate text-sm font-medium text-ink">{c.nome}</span>
                </span>
                <span
                  className={cn(
                    'shrink-0 text-sm font-semibold tabular',
                    s < 0 ? 'text-negativo' : 'text-ink',
                  )}
                >
                  {brl(s)}
                </span>
              </li>
            )
          })}
          {!contas.length && (
            <p className="py-4 text-center text-sm text-muted">
              Nenhuma conta ainda.{' '}
              <Link to="/ajustes" className="font-semibold text-brand hover:underline">
                Cadastrar
              </Link>
            </p>
          )}
        </ul>
      </Cartao>
    </div>
  )
}

// -------------------------------------------------------------- pecinhas

function Tile({
  rotulo,
  valor,
  detalhe,
  tom = 'neutro',
  icone,
  variacao: varia,
  maiorEhBom,
}: {
  rotulo: string
  valor: string
  detalhe?: string
  tom?: 'neutro' | 'bom' | 'ruim'
  icone?: React.ReactNode
  variacao?: number | null
  /** em receita e sobra, subir e bom; em gasto e o contrario */
  maiorEhBom?: boolean
}) {
  // a seta diz a direcao e a cor diz se aquilo e bom — as duas coisas juntas,
  // nunca so a cor
  const subiu = varia !== null && varia !== undefined && varia > 0
  const bom = subiu === !!maiorEhBom
  return (
    <div className="rounded-2xl bg-card p-3.5">
      <p className="flex items-center gap-1.5 text-xs font-medium text-muted">
        {icone}
        <span className="min-w-0 truncate">{rotulo}</span>
      </p>
      <p
        className={cn(
          'mt-1.5 whitespace-nowrap text-base font-bold tabular tracking-tight min-[330px]:text-lg sm:text-xl',
          tom === 'bom' && 'text-positivo',
          tom === 'ruim' && 'text-negativo',
          tom === 'neutro' && 'text-ink',
        )}
      >
        {valor}
      </p>
      {varia !== null && varia !== undefined && Math.abs(varia) >= 0.005 && (
        <span
          title="contra o mês anterior"
          className={cn(
            'mt-1 inline-flex items-center gap-0.5 rounded-lg px-1.5 py-0.5 text-[0.68rem] font-semibold tabular',
            bom ? 'bg-positivo/15 text-positivo' : 'bg-negativo/15 text-negativo',
          )}
        >
          {subiu ? <ArrowUpRight size={11} /> : <ArrowDownRight size={11} />}
          {Math.abs(varia * 100).toFixed(0)}%
          <span className="hidden font-normal opacity-70 sm:inline">vs. mês passado</span>
        </span>
      )}
      {detalhe && <p className="mt-0.5 text-xs text-faint">{detalhe}</p>}
    </div>
  )
}

/**
 * Variacao contra o mes anterior. Devolve null quando o mes passado foi zero:
 * dividir por zero daria "+Infinity%", e um numero desses na tela e pior que
 * nenhum numero.
 */
function variacao(agora: number, antes: number): number | null {
  if (!antes) return null
  return (agora - antes) / Math.abs(antes)
}

function Mini({
  rotulo,
  valor,
  nota,
  tom = 'neutro',
}: {
  rotulo: string
  valor: string
  nota?: string
  tom?: 'neutro' | 'bom' | 'ruim'
}) {
  return (
    <div>
      <p className="text-xs font-medium text-muted">{rotulo}</p>
      <p
        className={cn(
          'mt-0.5 text-lg font-bold tabular',
          tom === 'bom' && 'text-positivo',
          tom === 'ruim' && 'text-negativo',
          tom === 'neutro' && 'text-ink',
        )}
      >
        {valor}
      </p>
      {nota && <p className="text-xs text-faint">{nota}</p>}
    </div>
  )
}
