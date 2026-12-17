import { AlertTriangle, Clock } from 'lucide-react'
import type { Frescor } from '@/lib/calc'
import { diaMesLabel } from '@/lib/format'
import { ImportarOFX } from './ImportarOFX'
import { cn } from './ui'

/** "hoje", "ontem", "há 9 dias" */
export function quandoFoi(diasAtras: number | null): string {
  if (diasAtras === null) return 'sem data'
  if (diasAtras <= 0) return 'hoje'
  if (diasAtras === 1) return 'ontem'
  return `há ${diasAtras} dias`
}

/**
 * Carimbo discreto de validade, para colar embaixo de um numero.
 * Um valor calculado a partir de lancamentos vale ate a data do ultimo deles —
 * exibi-lo como se fosse de hoje e o jeito mais facil de perder a confianca.
 */
export function AteQuando({ f, className }: { f: Frescor; className?: string }) {
  if (!f.ate) return null
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 text-xs',
        f.defasado ? 'font-medium text-negativo' : 'text-faint',
        className,
      )}
      title={`Último lançamento ${f.doBanco ? 'do banco ' : ''}em ${diaMesLabel(f.ate)}`}
    >
      <Clock size={11} />
      até {diaMesLabel(f.ate)}
      {f.defasado && ` · ${quandoFoi(f.diasAtras)}`}
    </span>
  )
}

/**
 * Aviso de topo quando os dados envelheceram. Traz o botao de importar junto:
 * avisar sem oferecer a saida so gera culpa.
 */
export function AvisoDefasado({ f }: { f: Frescor }) {
  if (!f.defasado || !f.ate) return null

  const atrasadas = f.porConta
    .filter((c) => c.diasAtras !== null && c.diasAtras >= 4 && c.conta.tipo !== 'cartao')
    .map((c) => `${c.conta.nome} (${quandoFoi(c.diasAtras)})`)

  return (
    <section className="rounded-2xl bg-negativo/10 p-4 ring-1 ring-inset ring-negativo/25">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-sm font-semibold text-ink">
            <AlertTriangle size={16} className="shrink-0 text-negativo" />
            Seus números param em {diaMesLabel(f.ate)}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            {f.doBanco
              ? `O último extrato foi ${quandoFoi(f.diasAtras)}. O que você gastou desde então não está aqui — os valores abaixo estão por baixo.`
              : `O último lançamento foi ${quandoFoi(f.diasAtras)}. Traga o extrato para fechar o que falta.`}
            {atrasadas.length > 1 && ` Atrasadas: ${atrasadas.join(', ')}.`}
          </p>
        </div>
        <div className="shrink-0">
          <ImportarOFX />
        </div>
      </div>
    </section>
  )
}
