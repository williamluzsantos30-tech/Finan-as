import type { Conta, Lancamento } from '@/types'
import { acharBanco } from '@/lib/bancos'
import { brl, diaMesLabel, hojeISO } from '@/lib/format'
import { statusFatura, vencimentoFatura } from '@/lib/fatura'
import { cn } from './ui'

/**
 * O cartao desenhado como cartao: a referencia que o William mandou mostra
 * numero, titular e validade, mas o app nao guarda nada disso — nem deve, e
 * um dado que nao serve para controlar gasto e so cria risco. No lugar deles
 * vai o que ele realmente precisa saber de relance: quanto a fatura ja
 * acumulou, quando vence e quanto do limite ja foi.
 *
 * A cor vem da marca do banco, a mesma do selo da conta.
 */
export function CartaoCredito({
  conta,
  total,
  competencia,
  lancamentos,
  className,
}: {
  conta: Conta
  total: number
  competencia: string
  lancamentos: Lancamento[]
  className?: string
}) {
  const banco = acharBanco(conta.banco)
  const base = banco?.cor ?? conta.cor
  const tinta = banco?.corTexto ?? '#ffffff'
  const st = statusFatura(competencia, conta, lancamentos, hojeISO())
  const usoLimite = conta.limite && conta.limite > 0 ? total / conta.limite : null

  return (
    <div
      className={cn(
        'relative flex aspect-[1.6/1] min-w-[230px] flex-col justify-between overflow-hidden rounded-2xl p-4',
        className,
      )}
      style={{
        color: tinta,
        backgroundImage: `linear-gradient(135deg, ${base} 0%, ${escurecer(base, 0.42)} 100%)`,
      }}
    >
      {/* brilho diagonal: o que da o aspecto de plastico, sem imagem nenhuma */}
      <span
        aria-hidden
        className="pointer-events-none absolute -right-8 -top-14 h-40 w-40 rounded-full"
        style={{ background: 'rgba(255,255,255,0.13)' }}
      />

      <div className="relative flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-bold leading-tight">{conta.nome}</p>
          <p className="text-[0.68rem] opacity-75">
            {st === 'paga' ? 'paga' : st === 'fechada' ? 'fechada' : 'aberta'} · vence{' '}
            {diaMesLabel(vencimentoFatura(competencia, conta))}
          </p>
        </div>
        {/* o "chip": so geometria, nenhuma marca de bandeira */}
        <span
          aria-hidden
          className="mt-0.5 grid h-6 w-8 shrink-0 grid-cols-2 gap-px overflow-hidden rounded-md p-px"
          style={{ background: 'rgba(255,255,255,0.3)' }}
        >
          {Array.from({ length: 4 }).map((_, i) => (
            <span key={i} style={{ background: 'rgba(255,255,255,0.45)' }} />
          ))}
        </span>
      </div>

      <div className="relative">
        <p className="text-[0.68rem] font-medium uppercase tracking-wide opacity-75">
          Fatura desta competência
        </p>
        <p className="text-xl font-bold leading-tight tabular">{brl(total)}</p>

        {usoLimite !== null && (
          <div className="mt-2">
            <div
              className="h-1.5 w-full overflow-hidden rounded-full"
              style={{ background: 'rgba(255,255,255,0.25)' }}
            >
              <div
                className="h-full rounded-full transition-[width] duration-500"
                style={{
                  width: `${Math.min(Math.max(usoLimite, 0), 1) * 100}%`,
                  background: tinta,
                }}
              />
            </div>
            <p className="mt-1 text-[0.68rem] tabular opacity-75">
              {(usoLimite * 100).toFixed(0)}% de {brl(conta.limite!)}
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

/** mistura a cor com preto, para o gradiente sair da propria marca */
function escurecer(hex: string, forca: number) {
  const h = hex.replace('#', '')
  if (h.length !== 6) return hex
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16))
  const m = (v: number) => Math.round(v * (1 - forca))
  return `rgb(${m(r)}, ${m(g)}, ${m(b)})`
}
