import { useState } from 'react'
import type { FatiaCategoria, LinhaAno, PontoMes, PontoPatrimonio } from '@/lib/calc'
import { brl, compacto, mesLabel } from '@/lib/format'
import { Vazio } from './ui'
import { IconeEmCaixa } from '@/lib/icones'
import { PieChart } from 'lucide-react'

/**
 * Cores das duas series de fluxo. O par verde/vermelho cai na faixa 6-8 de
 * separacao para daltonismo, o que so e permitido com codificacao secundaria —
 * por isso todo valor aparece tambem como TEXTO (legenda + rotulo direto),
 * nunca so pela cor.
 */
const ENTRADA = 'rgb(var(--serie-entrada))'
const SAIDA = 'rgb(var(--serie-saida))'

// ------------------------------------------------- gasto por categoria

/**
 * Ranking horizontal: forma correta para comparar magnitude entre categorias.
 * Cada barra e rotulada com o nome e o valor — a cor e reforco, nao a informacao.
 */
export function BarrasCategoria({
  fatias,
  total,
  limite = 8,
}: {
  fatias: FatiaCategoria[]
  total: number
  limite?: number
}) {
  const [expandido, setExpandido] = useState(false)
  if (!fatias.length) {
    return (
      <Vazio
        icone={<PieChart size={26} />}
        titulo="Nada gasto neste mês ainda"
        texto="Assim que você lançar algo, o ranking por categoria aparece aqui."
      />
    )
  }

  const visiveis = expandido ? fatias : fatias.slice(0, limite)
  const ocultas = fatias.length - visiveis.length

  return (
    <div>
      <ul className="flex flex-col gap-4">
        {visiveis.map((f) => {
          const cor = f.categoria?.cor ?? '#8c8a85'
          const nome = f.categoria?.nome ?? 'Sem categoria'
          const estouro = f.orcamento > 0 && f.total > f.orcamento
          return (
            <li key={f.categoria?.id ?? 'sem'} className="flex items-center gap-3">
              <IconeEmCaixa nome={f.categoria?.icone} imagem={f.categoria?.imagem} marca={f.categoria?.marca} cor={cor} size={38} icone={17} />

              <div className="min-w-0 flex-1">
                <div className="mb-1.5 flex items-baseline justify-between gap-3">
                  <span className="flex min-w-0 items-baseline gap-2">
                    <span className="truncate text-sm font-medium text-ink">{nome}</span>
                    <span className="shrink-0 text-xs text-faint tabular">
                      {Math.round(f.share * 100)}%
                    </span>
                  </span>
                  <span className="shrink-0 text-sm font-semibold text-ink tabular">
                    {brl(f.total)}
                  </span>
                </div>
                {/* trilho + barra: 4px de raio na ponta, ancorada na base esquerda */}
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-line">
                  <div
                    className="h-full rounded-full transition-[width] duration-500"
                    style={{ width: `${Math.max(f.fracao * 100, 2)}%`, background: cor }}
                  />
                </div>
                <div className="mt-1 flex justify-between gap-2 text-xs text-faint">
                  <span className="truncate">
                    {f.qtd} {f.qtd === 1 ? 'lançamento' : 'lançamentos'}
                  </span>
                  {f.orcamento > 0 && (
                    <span className={estouro ? 'shrink-0 font-semibold text-negativo' : 'shrink-0'}>
                      {estouro ? 'estourou' : 'orçamento'} {brl(f.orcamento)}
                    </span>
                  )}
                </div>
              </div>
            </li>
          )
        })}
      </ul>

      <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
        {ocultas > 0 || expandido ? (
          <button
            onClick={() => setExpandido((v) => !v)}
            className="text-xs font-semibold text-brand hover:underline"
          >
            {expandido ? 'Ver menos' : `Ver mais ${ocultas}`}
          </button>
        ) : (
          <span />
        )}
        <span className="text-sm font-semibold text-ink tabular">Total {brl(total)}</span>
      </div>
    </div>
  )
}

// --------------------------------------------------- entradas x saidas

export function BarrasMeses({ pontos }: { pontos: PontoMes[] }) {
  const [ativo, setAtivo] = useState<number | null>(null)

  const pico = Math.max(0, ...pontos.flatMap((p) => [p.receitas, p.despesas]))
  const vazio = pico === 0
  const max = pico || 1
  const W = 600
  const H = 190
  const padL = 38
  const padR = 10
  const padT = 14
  const padB = 26
  const plotW = W - padL - padR
  const plotH = H - padT - padB
  const grupo = plotW / pontos.length
  const larguraBarra = Math.min(24, grupo / 3)
  const y = (v: number) => padT + plotH - (v / max) * plotH
  const alturaMin = 2 // barra zerada ainda mostra a base

  const p = ativo !== null ? pontos[ativo] : null

  return (
    <div className="relative">
      {/* legenda: identidade nunca so pela cor — cada serie tem nome escrito */}
      <div className="mb-3 flex flex-wrap items-center gap-4 text-xs">
        <span className="flex items-center gap-1.5 text-muted">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: ENTRADA }} aria-hidden />
          Entradas
        </span>
        <span className="flex items-center gap-1.5 text-muted">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: SAIDA }} aria-hidden />
          Saídas
        </span>
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full"
        style={{ height: 190 }}
        role="img"
        aria-label="Entradas e saídas dos últimos meses"
      >
        {/* grade recessiva */}
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <line
              x1={padL}
              x2={W - padR}
              y1={y(max * f)}
              y2={y(max * f)}
              stroke="rgb(var(--line))"
              strokeWidth={1}
            />
            {/* sem dados nao existe escala: rotular "0 / 1 / 1" seria mentira */}
            {!vazio && (
              <text
                x={padL - 6}
                y={y(max * f) + 4}
                textAnchor="end"
                fontSize={10}
                fill="rgb(var(--faint))"
              >
                {compacto(max * f)}
              </text>
            )}
          </g>
        ))}

        {pontos.map((pt, i) => {
          const cx = padL + grupo * i + grupo / 2
          const x1 = cx - larguraBarra - 1
          const x2 = cx + 1
          const hR = Math.max(alturaMin, plotH - (y(pt.receitas) - padT))
          const hD = Math.max(alturaMin, plotH - (y(pt.despesas) - padT))
          const destaque = ativo === null || ativo === i
          return (
            <g key={pt.comp} opacity={destaque ? 1 : 0.35}>
              <rect
                x={x1}
                y={padT + plotH - hR}
                width={larguraBarra}
                height={hR}
                rx={4}
                fill={ENTRADA}
              />
              <rect
                x={x2}
                y={padT + plotH - hD}
                width={larguraBarra}
                height={hD}
                rx={4}
                fill={SAIDA}
              />
              <text
                x={cx}
                y={H - 8}
                textAnchor="middle"
                fontSize={10}
                fill="rgb(var(--faint))"
              >
                {mesLabel(pt.comp, true)}
              </text>
              {/* alvo de hover maior que a marca */}
              <rect
                x={padL + grupo * i}
                y={padT}
                width={grupo}
                height={plotH}
                fill="transparent"
                onMouseEnter={() => setAtivo(i)}
                onMouseLeave={() => setAtivo(null)}
              />
            </g>
          )
        })}
      </svg>

      {p && (
        <div className="pointer-events-none absolute left-1/2 top-0 -translate-x-1/2 rounded-xl bg-card px-3 py-2 text-xs shadow-lg">
          <p className="mb-1 font-semibold text-ink">{mesLabel(p.comp)}</p>
          <p className="tabular text-muted">
            Entradas <span className="font-semibold text-ink">{brl(p.receitas)}</span>
          </p>
          <p className="tabular text-muted">
            Saídas <span className="font-semibold text-ink">{brl(p.despesas)}</span>
          </p>
          <p className="mt-1 border-t border-line pt-1 tabular text-muted">
            Sobrou{' '}
            <span className={p.saldo >= 0 ? 'font-semibold text-positivo' : 'font-semibold text-negativo'}>
              {brl(p.saldo)}
            </span>
          </p>
        </div>
      )}

      {/* tabela equivalente: garante leitura sem depender de cor nem de hover */}
      <details className="mt-3">
        <summary className="cursor-pointer text-xs text-faint hover:text-muted">
          Ver os números
        </summary>
        <table className="mt-2 w-full text-left text-xs tabular">
          <thead className="text-faint">
            <tr>
              <th className="py-1 font-medium">Mês</th>
              <th className="py-1 text-right font-medium">Entradas</th>
              <th className="py-1 text-right font-medium">Saídas</th>
              <th className="py-1 text-right font-medium">Sobrou</th>
            </tr>
          </thead>
          <tbody className="text-muted">
            {pontos.map((pt) => (
              <tr key={pt.comp} className="border-t border-line">
                <td className="py-1">{mesLabel(pt.comp, true)}</td>
                <td className="py-1 text-right">{brl(pt.receitas)}</td>
                <td className="py-1 text-right">{brl(pt.despesas)}</td>
                <td
                  className={
                    'py-1 text-right font-semibold ' +
                    (pt.saldo >= 0 ? 'text-positivo' : 'text-negativo')
                  }
                >
                  {brl(pt.saldo)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  )
}

// ------------------------------------------------------- panorama anual

const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

/**
 * Evolucao no ano: linha e a forma certa para mudanca ao longo do tempo.
 * Meses futuros nao viram ponto — senao a linha despencaria pra zero e
 * pareceria uma queda de receita que nao aconteceu.
 */
export function LinhaAnual({ linhas }: { linhas: LinhaAno[] }) {
  const [ativo, setAtivo] = useState<number | null>(null)

  const reais = linhas.filter((l) => !l.futuro)
  const pico = Math.max(0, ...reais.flatMap((l) => [l.entradas, l.gastos]))
  const vazio = pico === 0
  const max = pico || 1

  const W = 680
  const H = 230
  const padL = 46
  const padR = 14
  const padT = 16
  const padB = 30
  const plotW = W - padL - padR
  const plotH = H - padT - padB
  const passo = plotW / 11
  const x = (mes: number) => padL + (mes - 1) * passo
  const y = (v: number) => padT + plotH - (v / max) * plotH

  const caminho = (pegar: (l: LinhaAno) => number) =>
    reais.map((l, i) => `${i === 0 ? 'M' : 'L'} ${x(l.mes)} ${y(pegar(l))}`).join(' ')

  const p = ativo !== null ? linhas.find((l) => l.mes === ativo) ?? null : null

  return (
    <div className="relative">
      <div className="mb-3 flex flex-wrap items-center gap-4 text-xs">
        <span className="flex items-center gap-1.5 text-muted">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: ENTRADA }} aria-hidden />
          Entradas
        </span>
        <span className="flex items-center gap-1.5 text-muted">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: SAIDA }} aria-hidden />
          Gastos
        </span>
      </div>

      <div className="-mx-1 overflow-x-auto px-1">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full min-w-[520px]"
          style={{ height: 230 }}
          role="img"
          aria-label="Entradas e gastos mês a mês no ano"
        >
          {[0, 0.5, 1].map((f) => (
            <g key={f}>
              <line
                x1={padL}
                x2={W - padR}
                y1={y(max * f)}
                y2={y(max * f)}
                stroke="rgb(var(--line))"
                strokeWidth={1}
              />
              {!vazio && (
                <text
                  x={padL - 8}
                  y={y(max * f) + 4}
                  textAnchor="end"
                  fontSize={10}
                  fill="rgb(var(--faint))"
                >
                  {compacto(max * f)}
                </text>
              )}
            </g>
          ))}

          {reais.length > 1 && (
            <>
              <path d={caminho((l) => l.entradas)} fill="none" stroke={ENTRADA} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
              <path d={caminho((l) => l.gastos)} fill="none" stroke={SAIDA} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
            </>
          )}

          {reais.map((l) => (
            <g key={l.comp}>
              {/* anel na cor da superficie separa marcas sobrepostas */}
              <circle cx={x(l.mes)} cy={y(l.entradas)} r={4} fill={ENTRADA} stroke="rgb(var(--card))" strokeWidth={2} />
              <circle cx={x(l.mes)} cy={y(l.gastos)} r={4} fill={SAIDA} stroke="rgb(var(--card))" strokeWidth={2} />
            </g>
          ))}

          {linhas.map((l) => (
            <g key={'eixo' + l.comp}>
              <text
                x={x(l.mes)}
                y={H - 10}
                textAnchor="middle"
                fontSize={10}
                fill={l.futuro ? 'rgb(var(--line))' : 'rgb(var(--faint))'}
              >
                {MESES_CURTOS[l.mes - 1]}
              </text>
              <rect
                x={x(l.mes) - passo / 2}
                y={padT}
                width={passo}
                height={plotH}
                fill="transparent"
                onMouseEnter={() => setAtivo(l.mes)}
                onMouseLeave={() => setAtivo(null)}
              />
              {ativo === l.mes && !l.futuro && (
                <line
                  x1={x(l.mes)}
                  x2={x(l.mes)}
                  y1={padT}
                  y2={padT + plotH}
                  stroke="rgb(var(--line))"
                  strokeWidth={1}
                />
              )}
            </g>
          ))}
        </svg>
      </div>

      {p && !p.futuro && (
        <div className="pointer-events-none absolute right-2 top-0 rounded-xl bg-card px-3 py-2 text-xs shadow-lg">
          <p className="mb-1 font-semibold text-ink">{mesLabel(p.comp)}</p>
          <p className="tabular text-muted">
            Entradas <span className="font-semibold text-ink">{brl(p.entradas)}</span>
          </p>
          <p className="tabular text-muted">
            Gastos <span className="font-semibold text-ink">{brl(p.gastos)}</span>
          </p>
          <p className="mt-1 border-t border-line pt-1 tabular text-muted">
            Diferença{' '}
            <span className={p.diferenca >= 0 ? 'font-semibold text-positivo' : 'font-semibold text-negativo'}>
              {brl(p.diferenca)}
            </span>
          </p>
        </div>
      )}
    </div>
  )
}

// ------------------------------------------------- patrimonio no tempo

const APORTADO = 'rgb(var(--muted))'
const VALOR = 'rgb(var(--brand))'

/**
 * Duas linhas: o que voce depositou e o que aquilo vale. A distancia entre
 * elas e o rendimento. Enquanto nao houver leitura de saldo, as duas sao
 * iguais — e a legenda diz isso, em vez de fingir um ganho que nao existe.
 */
export function LinhaPatrimonioGrafico({ pontos }: { pontos: PontoPatrimonio[] }) {
  const [ativo, setAtivo] = useState<number | null>(null)

  const pico = Math.max(0, ...pontos.flatMap((p) => [p.valor, p.aportadoAcumulado]))
  const vazio = pico === 0
  const max = pico || 1
  const temReal = pontos.some((p) => p.real)

  const W = 680
  const H = 200
  const padL = 46
  const padR = 14
  const padT = 14
  const padB = 28
  const plotW = W - padL - padR
  const plotH = H - padT - padB
  const passo = pontos.length > 1 ? plotW / (pontos.length - 1) : 0
  const x = (i: number) => padL + i * passo
  const y = (v: number) => padT + plotH - (v / max) * plotH

  const caminho = (pegar: (p: PontoPatrimonio) => number) =>
    pontos.map((p, i) => `${i === 0 ? 'M' : 'L'} ${x(i)} ${y(pegar(p))}`).join(' ')

  const p = ativo !== null ? pontos[ativo] : null

  return (
    <div className="relative">
      <div className="mb-3 flex flex-wrap items-center gap-4 text-xs">
        <span className="flex items-center gap-1.5 text-muted">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: VALOR }} aria-hidden />
          Quanto vale
        </span>
        <span className="flex items-center gap-1.5 text-muted">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: APORTADO }} aria-hidden />
          Quanto você depositou
        </span>
      </div>

      <div className="-mx-1 overflow-x-auto px-1">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full min-w-[520px]"
          style={{ height: 200 }}
          role="img"
          aria-label="Patrimônio ao longo dos meses"
        >
          {[0, 0.5, 1].map((f) => (
            <g key={f}>
              <line
                x1={padL}
                x2={W - padR}
                y1={y(max * f)}
                y2={y(max * f)}
                stroke="rgb(var(--line))"
                strokeWidth={1}
              />
              {!vazio && (
                <text
                  x={padL - 8}
                  y={y(max * f) + 4}
                  textAnchor="end"
                  fontSize={10}
                  fill="rgb(var(--faint))"
                >
                  {compacto(max * f)}
                </text>
              )}
            </g>
          ))}

          {pontos.length > 1 && (
            <>
              <path
                d={caminho((p) => p.aportadoAcumulado)}
                fill="none"
                stroke={APORTADO}
                strokeWidth={2}
                strokeDasharray="5 4"
                strokeLinecap="round"
              />
              <path
                d={caminho((p) => p.valor)}
                fill="none"
                stroke={VALOR}
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </>
          )}

          {pontos.map((pt, i) => (
            <g key={pt.comp}>
              <circle
                cx={x(i)}
                cy={y(pt.valor)}
                r={4}
                fill={VALOR}
                stroke="rgb(var(--card))"
                strokeWidth={2}
              />
              {i % 2 === 0 && (
                <text
                  x={x(i)}
                  y={H - 10}
                  textAnchor="middle"
                  fontSize={10}
                  fill="rgb(var(--faint))"
                >
                  {mesLabel(pt.comp, true)}
                </text>
              )}
              <rect
                x={x(i) - passo / 2}
                y={padT}
                width={passo || plotW}
                height={plotH}
                fill="transparent"
                onMouseEnter={() => setAtivo(i)}
                onMouseLeave={() => setAtivo(null)}
              />
            </g>
          ))}
        </svg>
      </div>

      {p && (
        <div className="pointer-events-none absolute right-2 top-0 rounded-xl bg-card px-3 py-2 text-xs shadow-lg">
          <p className="mb-1 font-semibold text-ink">{mesLabel(p.comp)}</p>
          <p className="tabular text-muted">
            Vale <span className="font-semibold text-ink">{brl(p.valor)}</span>
          </p>
          <p className="tabular text-muted">
            Depositou <span className="font-semibold text-ink">{brl(p.aportadoAcumulado)}</span>
          </p>
          {p.real && (
            <p className="mt-1 border-t border-line pt-1 tabular text-muted">
              Rendeu{' '}
              <span
                className={
                  p.valor - p.aportadoAcumulado >= 0
                    ? 'font-semibold text-positivo'
                    : 'font-semibold text-negativo'
                }
              >
                {brl(p.valor - p.aportadoAcumulado)}
              </span>
            </p>
          )}
        </div>
      )}

      {!temReal && (
        <p className="mt-2 text-xs text-faint">
          As duas linhas estão coladas porque você ainda não informou quanto os investimentos
          valem — sem isso, o app só sabe o que entrou.
        </p>
      )}
    </div>
  )
}

// ------------------------------------------------------ barra de orcamento

export function BarraOrcamento({ uso, cor }: { uso: number; cor: string }) {
  const pct = Math.min(uso, 1) * 100
  const estourou = uso > 1
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-line">
      <div
        className="h-full rounded-full transition-[width] duration-500"
        style={{ width: `${Math.max(pct, 2)}%`, background: estourou ? 'rgb(var(--negativo))' : cor }}
      />
    </div>
  )
}

// ------------------------------------------------------------- rosca

/**
 * Rosca de composicao do gasto. A rosca responde "quanto do meu mes foi
 * nisso"; para COMPARAR categorias entre si o ranking de barras continua
 * sendo melhor — por isso as duas vivem juntas na tela, cada uma no seu
 * trabalho.
 *
 * Teto de 6 fatias: acima disso o olho nao separa angulos parecidos. O resto
 * vira "Outras", que a legenda detalha.
 */
export function Rosca({ fatias }: { fatias: FatiaCategoria[] }) {
  const [ativo, setAtivo] = useState<number | null>(null)

  // O total SAI das proprias fatias. Receber o total do mes por fora quebrava
  // a rosca: as fatias sao sempre por compra e o resumo do mes pode estar por
  // pagamento, entao a soma nao fechava e sobrava um buraco no circulo.
  const total = fatias.reduce((s, f) => s + f.total, 0)

  if (!fatias.length || total <= 0) {
    return <Vazio icone={<PieChart size={20} />} titulo="Nada gasto neste mês" />
  }

  const TETO = 6
  const principais = fatias.slice(0, TETO)
  const resto = fatias.slice(TETO)
  const somaResto = resto.reduce((s, f) => s + f.total, 0)

  const segmentos = [
    ...principais.map((f) => ({
      nome: f.categoria?.nome ?? 'Sem categoria',
      cor: f.categoria?.cor ?? '#8c8a85',
      valor: f.total,
      qtd: f.qtd,
    })),
    ...(somaResto > 0
      ? [
          {
            nome: `Outras (${resto.length})`,
            cor: '#8c8a85',
            valor: somaResto,
            qtd: resto.reduce((s, f) => s + f.qtd, 0),
          },
        ]
      : []),
  ]

  // geometria: raio e espessura em unidades do viewBox
  const R = 54
  const GROSSURA = 16
  const C = 2 * Math.PI * R
  // 2px de respiro entre fatias, como manda a anatomia de marcas
  const GAP = 2

  let offset = 0
  const arcos = segmentos.map((s) => {
    const bruto = (s.valor / total) * C
    const comp = Math.max(bruto - GAP, 0.5)
    const arco = { ...s, comp, offset }
    offset += bruto
    return arco
  })

  const destaque = ativo !== null ? segmentos[ativo] : null

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center sm:gap-6">
      <div className="relative shrink-0">
        <svg viewBox="0 0 140 140" className="h-36 w-36" role="img" aria-label="Gasto por categoria">
          <g transform="rotate(-90 70 70)">
            {arcos.map((a, i) => (
              <circle
                key={a.nome}
                cx={70}
                cy={70}
                r={R}
                fill="none"
                stroke={a.cor}
                strokeWidth={ativo === i ? GROSSURA + 4 : GROSSURA}
                strokeDasharray={`${a.comp} ${C - a.comp}`}
                strokeDashoffset={-a.offset}
                className="cursor-pointer transition-[stroke-width,opacity] duration-200"
                opacity={ativo === null || ativo === i ? 1 : 0.35}
                onMouseEnter={() => setAtivo(i)}
                onMouseLeave={() => setAtivo(null)}
              />
            ))}
          </g>
        </svg>
        {/* o centro troca no hover: a mesma area mostra o total ou a fatia */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
          <span className="text-[0.65rem] font-medium leading-tight text-muted">
            {destaque ? destaque.nome : 'Total gasto'}
          </span>
          <span className="mt-0.5 text-sm font-bold tabular leading-tight text-ink">
            {brl(destaque ? destaque.valor : total)}
          </span>
          {destaque && (
            <span className="text-[0.65rem] tabular text-faint">
              {((destaque.valor / total) * 100).toFixed(1).replace('.', ',')}%
            </span>
          )}
        </div>
      </div>

      {/* legenda: nome e valor em texto, para a identidade nunca depender da cor */}
      <ul className="flex w-full min-w-0 flex-col gap-1.5">
        {segmentos.map((s, i) => (
          <li
            key={s.nome}
            onMouseEnter={() => setAtivo(i)}
            onMouseLeave={() => setAtivo(null)}
            className={cnLocal(
              'flex items-center gap-2.5 rounded-lg px-2 py-1 transition',
              ativo === i && 'bg-surface',
            )}
          >
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ background: s.cor }}
              aria-hidden
            />
            <span className="min-w-0 flex-1 truncate text-xs font-medium text-ink">{s.nome}</span>
            <span className="shrink-0 text-xs font-semibold tabular text-ink">{brl(s.valor)}</span>
            <span className="w-11 shrink-0 text-right text-xs tabular text-faint">
              {((s.valor / total) * 100).toFixed(1).replace('.', ',')}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

const cnLocal = (...cs: (string | false | null | undefined)[]) => cs.filter(Boolean).join(' ')

// -------------------------------------------------------- area de meses

/**
 * Evolucao do que sobra por mes. Area (nao barras) porque a pergunta aqui e
 * a TENDENCIA, nao a comparacao mes a mes — o ranking de barras ja cobre
 * comparacao. Uma serie so, entao sem legenda: o rotulo no ponto resolve.
 */
export function AreaMeses({ pontos }: { pontos: PontoMes[] }) {
  const [ativo, setAtivo] = useState<number | null>(null)

  if (pontos.length < 2) {
    return <Vazio icone={<PieChart size={20} />} titulo="Poucos meses para desenhar a linha" />
  }

  const valores = pontos.map((p) => p.saldo)
  const teto = Math.max(0, ...valores)
  const piso = Math.min(0, ...valores)
  const vazio = teto === 0 && piso === 0
  const span = teto - piso || 1

  const W = 680
  const H = 190
  const padL = 46
  const padR = 14
  const padT = 16
  const padB = 26
  const plotW = W - padL - padR
  const plotH = H - padT - padB
  const passo = plotW / (pontos.length - 1)
  const x = (i: number) => padL + i * passo
  const y = (v: number) => padT + plotH - ((v - piso) / span) * plotH

  const linha = pontos.map((p, i) => `${i === 0 ? 'M' : 'L'} ${x(i)} ${y(p.saldo)}`).join(' ')
  const area = `${linha} L ${x(pontos.length - 1)} ${y(piso)} L ${x(0)} ${y(piso)} Z`

  // Mostra o mes apontado e, sem nada apontado, o ultimo — nunca nada. Antes
  // era um balao por cima do grafico: no celular ele tapava justamente a
  // linha que a pessoa queria ver.
  const p = pontos[ativo ?? pontos.length - 1]

  return (
    <div className="relative">
      <div className="mb-2 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <span className="text-xs font-medium text-muted">{mesLabel(p.comp)}</span>
        <span
          className={cnLocal(
            'text-sm font-bold tabular',
            p.saldo >= 0 ? 'text-positivo' : 'text-negativo',
          )}
        >
          {p.saldo >= 0 ? 'sobrou ' : 'faltou '}
          {brl(Math.abs(p.saldo))}
        </span>
        <span className="text-xs tabular text-faint">
          {brl(p.receitas)} entrou · {brl(p.despesas)} saiu
        </span>
      </div>

      <div className="-mx-1 overflow-x-auto px-1">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full min-w-[480px]"
          style={{ height: 190 }}
          role="img"
          aria-label="Quanto sobrou por mês"
        >
          <defs>
            <linearGradient id="areaSobra" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="rgb(var(--brand))" stopOpacity={0.35} />
              <stop offset="100%" stopColor="rgb(var(--brand))" stopOpacity={0} />
            </linearGradient>
          </defs>

          {[0, 0.5, 1].map((f) => {
            const v = piso + span * f
            return (
              <g key={f}>
                <line
                  x1={padL}
                  x2={W - padR}
                  y1={y(v)}
                  y2={y(v)}
                  stroke="rgb(var(--line))"
                  strokeWidth={1}
                />
                {!vazio && (
                  <text
                    x={padL - 8}
                    y={y(v) + 4}
                    textAnchor="end"
                    fontSize={10}
                    fill="rgb(var(--faint))"
                  >
                    {compacto(v)}
                  </text>
                )}
              </g>
            )
          })}

          {/* a linha do zero so aparece quando algum mes ficou negativo */}
          {piso < 0 && (
            <line
              x1={padL}
              x2={W - padR}
              y1={y(0)}
              y2={y(0)}
              stroke="rgb(var(--faint))"
              strokeWidth={1}
              strokeDasharray="4 4"
            />
          )}

          <path d={area} fill="url(#areaSobra)" />
          <path
            d={linha}
            fill="none"
            stroke="rgb(var(--brand))"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {pontos.map((pt, i) => (
            <g key={pt.comp}>
              <circle
                cx={x(i)}
                cy={y(pt.saldo)}
                r={(ativo ?? pontos.length - 1) === i ? 6 : 4}
                fill="rgb(var(--brand))"
                stroke="rgb(var(--card))"
                strokeWidth={2}
                className="transition-[r] duration-150"
              />
              <text
                x={x(i)}
                y={H - 8}
                textAnchor="middle"
                fontSize={10}
                fill={
                  (ativo ?? pontos.length - 1) === i ? 'rgb(var(--ink))' : 'rgb(var(--faint))'
                }
              >
                {mesLabel(pt.comp, true)}
              </text>
              {/* alvo de toque bem maior que o ponto */}
              <rect
                x={x(i) - passo / 2}
                y={0}
                width={passo}
                height={H}
                fill="transparent"
                className="cursor-pointer"
                onMouseEnter={() => setAtivo(i)}
                onMouseLeave={() => setAtivo(null)}
              />
            </g>
          ))}
        </svg>
      </div>

    </div>
  )
}
