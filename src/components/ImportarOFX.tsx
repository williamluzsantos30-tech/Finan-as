import { useMemo, useRef, useState } from 'react'
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Banknote,
  Check,
  Link2,
  Loader2,
} from 'lucide-react'
import { useStore } from '@/lib/store'
import type { Conta } from '@/types'
import type { PreviaOFX } from '@/lib/importar-ofx'
import { brl, diaMesLabel } from '@/lib/format'
import { Button, Escolha, Modal, cn } from './ui'

export function ImportarOFX() {
  const { dados, substituirTudo } = useStore()
  const arquivoRef = useRef<HTMLInputElement>(null)

  const [lendo, setLendo] = useState(false)
  const [erro, setErro] = useState('')
  const [feito, setFeito] = useState('')
  const [buffer, setBuffer] = useState<ArrayBuffer | null>(null)
  const [previa, setPrevia] = useState<PreviaOFX | null>(null)
  const [contaId, setContaId] = useState('')
  const [inverter, setInverter] = useState(false)

  const contas = dados.contas.filter((c) => !c.arquivada)
  const conta = contas.find((c) => c.id === contaId)

  /** reanalisa quando voce troca a conta ou inverte os sinais */
  const reanalisar = async (buf: ArrayBuffer, alvo: Conta, inv: boolean) => {
    const { analisarOFX } = await import('@/lib/importar-ofx')
    setPrevia(analisarOFX(buf, dados, alvo, inv))
  }

  const escolher = async (f: File) => {
    setLendo(true)
    setErro('')
    setFeito('')
    try {
      const buf = await f.arrayBuffer()
      const { analisarOFX, contaSugerida, pareceInvertido } = await import('@/lib/importar-ofx')
      const { lerOFX } = await import('@/lib/ofx')
      const extrato = lerOFX(buf)
      const alvo = contaSugerida(extrato, dados.contas)
      if (!alvo) {
        setErro('Cadastre uma conta antes de importar um extrato.')
        return
      }
      const inv = pareceInvertido(extrato)
      setBuffer(buf)
      setContaId(alvo.id)
      setInverter(inv)
      setPrevia(analisarOFX(buf, dados, alvo, inv))
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não consegui ler esse arquivo.')
    } finally {
      setLendo(false)
    }
  }

  const confirmar = async () => {
    if (!previa || !conta) return
    const { aplicarOFX, lembrarConta } = await import('@/lib/importar-ofx')
    const r = aplicarOFX(previa, dados, conta, inverter)
    substituirTudo(r.dados)
    lembrarConta(previa.extrato.acctid, conta.id)
    const partes = [
      r.criados ? `${r.criados} novo${r.criados > 1 ? 's' : ''}` : '',
      r.conciliados ? `${r.conciliados} conciliado${r.conciliados > 1 ? 's' : ''}` : '',
    ].filter(Boolean)
    setFeito(partes.length ? partes.join(' e ') + ' em ' + conta.nome + '.' : 'Nada a fazer.')
    fechar()
    window.setTimeout(() => setFeito(''), 8000)
  }

  const fechar = () => {
    setPrevia(null)
    setBuffer(null)
  }

  const marcar = (fitid: string, incluir: boolean) => {
    setPrevia((p) =>
      p
        ? {
            ...p,
            linhas: p.linhas.map((l) =>
              l.transacao.fitid === fitid ? { ...l, incluir } : l,
            ),
          }
        : p,
    )
  }

  const selecionadas = useMemo(
    () => previa?.linhas.filter((l) => l.incluir && l.situacao !== 'ja_importado').length ?? 0,
    [previa],
  )

  return (
    <>
      <Button variante="secundario" onClick={() => arquivoRef.current?.click()} disabled={lendo}>
        {lendo ? <Loader2 size={15} className="animate-spin" /> : <Banknote size={15} />}
        {lendo ? 'Lendo…' : 'Importar extrato do banco (.ofx)'}
      </Button>
      <input
        ref={arquivoRef}
        type="file"
        accept=".ofx,.qfx,application/x-ofx"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) void escolher(f)
          e.target.value = ''
        }}
      />

      {erro && <p className="mt-2 text-sm font-medium text-negativo">{erro}</p>}
      {feito && <p className="mt-2 text-sm font-medium text-positivo">{feito}</p>}

      {previa && conta && (
        <Modal aberto aoFechar={fechar} titulo="Conferir o extrato" largura="max-w-2xl">
          <div className="flex flex-col gap-4">
            <p className="text-sm text-muted">
              {previa.linhas.length} transações de {diaMesLabel(previa.periodo.de)} a{' '}
              {diaMesLabel(previa.periodo.ate)}
              {previa.extrato.acctid && ` · conta ${previa.extrato.acctid}`}
            </p>

            <Escolha
              label="Lançar em qual conta"
              value={contaId}
              onChange={(e) => {
                const nova = contas.find((c) => c.id === e.target.value)
                setContaId(e.target.value)
                if (buffer && nova) void reanalisar(buffer, nova, inverter)
              }}
            >
              {contas.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </Escolha>

            <div className="grid grid-cols-1 gap-2 min-[380px]:grid-cols-3">
              <Numero rotulo="Novos" valor={String(previa.novos)} destaque />
              <Numero rotulo="Já estavam lá" valor={String(previa.concilia)} />
              <Numero rotulo="Já importados" valor={String(previa.jaImportados)} />
            </div>

            {previa.transferencias > 0 && (
              <p className="rounded-xl bg-surface p-3 text-xs leading-relaxed text-muted">
                <ArrowLeftRight size={13} className="mr-1 inline text-brand" />
                <strong className="text-ink">{previa.transferencias}</strong> parecem dinheiro
                andando entre contas suas (mesmo valor, data próxima, a outra ponta já está no
                app). Vão entrar como transferência: mexem no saldo, mas não contam como gasto
                nem como receita.
              </p>
            )}

            {previa.concilia > 0 && (
              <p className="rounded-xl bg-surface p-3 text-xs leading-relaxed text-muted">
                <Link2 size={13} className="mr-1 inline text-brand" />
                <strong className="text-ink">{previa.concilia}</strong> transações batem com
                lançamentos que você já tinha digitado (mesmo valor, data próxima). Em vez de
                duplicar, vou marcá-las como vindas do banco — assim elas não voltam numa próxima
                importação.
              </p>
            )}

            {previa.jaImportados > 0 && (
              <p className="text-xs text-faint">
                {previa.jaImportados} já vieram num extrato anterior e serão ignoradas. Pode
                reimportar o mesmo arquivo à vontade.
              </p>
            )}

            <label className="flex items-start gap-2.5 rounded-xl bg-surface px-3 py-2.5">
              <input
                type="checkbox"
                checked={inverter}
                onChange={(e) => {
                  setInverter(e.target.checked)
                  if (buffer && conta) void reanalisar(buffer, conta, e.target.checked)
                }}
                className="mt-0.5 h-4 w-4 accent-[rgb(var(--brand))]"
              />
              <span className="text-sm text-ink">
                Inverter entradas e saídas
                <span className="mt-0.5 block text-xs text-faint">
                  Alguns bancos exportam a fatura com o sinal trocado. Confira na lista abaixo se
                  as compras estão como saída.
                </span>
              </span>
            </label>

            {/* ---------------------------------------------------- lista */}
            <div className="max-h-72 overflow-y-auto rounded-xl bg-surface">
              <ul className="divide-y divide-line">
                {previa.linhas.map((l) => {
                  const cat = dados.categorias.find((c) => c.id === l.categoria_id)
                  const jaImportado = l.situacao === 'ja_importado'
                  return (
                    <li
                      key={l.transacao.fitid}
                      className={cn(
                        'flex items-center gap-3 px-3 py-2',
                        jaImportado && 'opacity-45',
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={l.incluir}
                        disabled={jaImportado}
                        onChange={(e) => marcar(l.transacao.fitid, e.target.checked)}
                        className="h-4 w-4 shrink-0 accent-[rgb(var(--brand))]"
                      />
                      <span className="w-10 shrink-0 text-xs text-faint tabular">
                        {diaMesLabel(l.transacao.data)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm text-ink">{l.descricao}</span>
                        <span className="flex items-center gap-1.5 text-xs text-faint">
                          {l.situacao === 'transferencia' && (
                            <span className="flex items-center gap-1 font-medium text-brand">
                              <ArrowLeftRight size={11} /> entre suas contas
                            </span>
                          )}
                          {l.situacao === 'concilia' && (
                            <span className="flex items-center gap-1 font-medium text-brand">
                              <Link2 size={11} /> já lançado
                            </span>
                          )}
                          {jaImportado && (
                            <span className="flex items-center gap-1">
                              <Check size={11} /> já importado
                            </span>
                          )}
                          {l.situacao === 'novo' && (cat?.nome ?? 'sem categoria')}
                        </span>
                      </span>
                      <span
                        className={cn(
                          'flex shrink-0 items-center gap-1 text-sm font-semibold tabular',
                          l.tipo === 'receita' ? 'text-positivo' : 'text-ink',
                        )}
                      >
                        {l.tipo === 'receita' ? (
                          <ArrowDownLeft size={13} />
                        ) : (
                          <ArrowUpRight size={13} />
                        )}
                        {brl(Math.abs(inverter ? -l.transacao.valor : l.transacao.valor))}
                      </span>
                    </li>
                  )
                })}
              </ul>
            </div>

            <div className="rounded-xl bg-surface p-3 text-sm">
              <p className="flex justify-between gap-3">
                <span className="text-muted">Entra (novos)</span>
                <strong className="tabular text-positivo">{brl(previa.totalEntradas)}</strong>
              </p>
              <p className="mt-1 flex justify-between gap-3">
                <span className="text-muted">Sai (novos)</span>
                <strong className="tabular text-negativo">{brl(previa.totalSaidas)}</strong>
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <Button onClick={() => void confirmar()} disabled={!selecionadas}>
                {selecionadas ? `Importar ${selecionadas}` : 'Nada selecionado'}
              </Button>
              <Button variante="fantasma" onClick={fechar}>
                Cancelar
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}

function Numero({
  rotulo,
  valor,
  destaque,
}: {
  rotulo: string
  valor: string
  destaque?: boolean
}) {
  return (
    <div
      className={cn(
        'rounded-xl border p-2.5',
        destaque ? 'border-brand/40 bg-brand/5' : 'border-line bg-surface',
      )}
    >
      <p className="text-xs text-muted">{rotulo}</p>
      <p className="mt-0.5 text-lg font-bold tabular text-ink">{valor}</p>
    </div>
  )
}
