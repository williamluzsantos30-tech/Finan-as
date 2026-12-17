import type { Visao } from '@/lib/calc'
import { Alternador } from './ui'

const OPCOES: { valor: Visao; label: string }[] = [
  { valor: 'pagamento', label: 'Por pagamento' },
  { valor: 'compra', label: 'Por compra' },
]

export function SeletorVisao({
  visao,
  aoMudar,
  className,
}: {
  visao: Visao
  aoMudar: (v: Visao) => void
  className?: string
}) {
  return (
    <Alternador
      valor={visao}
      opcoes={OPCOES}
      aoMudar={aoMudar}
      className={className}
    />
  )
}

/** a frase que explica o que o numero acima quer dizer */
export function ExplicaVisao({ visao }: { visao: Visao }) {
  return (
    <p className="text-xs leading-relaxed text-faint">
      {visao === 'pagamento'
        ? 'Compra no cartão pesa no mês em que a fatura vence — é o dinheiro saindo da conta.'
        : 'Compra no cartão pesa no mês em que você comprou, mesmo que a fatura só venha depois.'}
    </p>
  )
}
