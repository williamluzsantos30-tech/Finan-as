import type { Conta } from '@/types'
import { acharBanco } from '@/lib/bancos'
import { Icone } from '@/lib/icones'
import { cn } from './ui'

/**
 * O selo de uma conta, em ordem de preferencia:
 *  1. imagem que voce subiu
 *  2. cor + inicial da marca do banco
 *  3. icone generico
 */
export function MarcaConta({
  conta,
  size = 36,
  className,
}: {
  conta: Conta
  size?: number
  className?: string
}) {
  const banco = acharBanco(conta.banco)
  const classe = cn('grid shrink-0 place-items-center overflow-hidden rounded-xl', className)

  if (conta.imagem) {
    return (
      <span className={classe} style={{ width: size, height: size }}>
        <img
          src={conta.imagem}
          alt=""
          width={size}
          height={size}
          className="h-full w-full object-cover"
        />
      </span>
    )
  }

  if (banco) {
    // a sigla encolhe quando e longa, para "Itaú" caber do mesmo jeito que "BB"
    const fonte = Math.max(9, Math.round((size * 0.9) / Math.max(banco.sigla.length, 2)))
    return (
      <span
        className={classe}
        style={{ width: size, height: size, background: banco.cor, color: banco.corTexto }}
        title={banco.nome}
      >
        <span className="font-bold leading-none" style={{ fontSize: fonte }}>
          {banco.sigla}
        </span>
      </span>
    )
  }

  return (
    <span
      className={classe}
      style={{ width: size, height: size, background: conta.cor + '1f', color: conta.cor }}
      aria-hidden
    >
      <Icone nome={conta.icone} size={Math.round(size * 0.46)} />
    </span>
  )
}
