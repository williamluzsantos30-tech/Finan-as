import { useCallback, useEffect, useState } from 'react'
import type { Visao } from '@/lib/calc'

const CHAVE = 'financas.visao'

/**
 * Por compra x por pagamento. Fica no localStorage para o Painel e o Ano
 * falarem a mesma lingua — dois numeros do mesmo mes em bases diferentes,
 * em telas diferentes, e pior do que nao ter a opcao.
 *
 * Padrao: pagamento. E a base que combina com "livre para gastar", e evita o
 * susto de ver gasto de dezembro que so sai da conta em janeiro.
 */
export function useVisao() {
  const [visao, setVisao] = useState<Visao>(() => {
    const salvo = localStorage.getItem(CHAVE)
    return salvo === 'compra' || salvo === 'pagamento' ? salvo : 'pagamento'
  })

  useEffect(() => {
    localStorage.setItem(CHAVE, visao)
  }, [visao])

  // sincroniza entre abas abertas do mesmo app
  useEffect(() => {
    const aoMudar = (e: StorageEvent) => {
      if (e.key === CHAVE && (e.newValue === 'compra' || e.newValue === 'pagamento')) {
        setVisao(e.newValue)
      }
    }
    window.addEventListener('storage', aoMudar)
    return () => window.removeEventListener('storage', aoMudar)
  }, [])

  const alternar = useCallback(
    (v: Visao) => setVisao(v),
    [],
  )

  return { visao, alternar, porPagamento: visao === 'pagamento' }
}
