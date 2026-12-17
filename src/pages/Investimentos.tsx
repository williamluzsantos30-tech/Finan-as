import { useMemo, useState } from 'react'
import { PiggyBank, Plus, Scale, TrendingUp, Trash2 } from 'lucide-react'
import { useStore } from '@/lib/store'
import type { Aporte, DestinoInvestimento, SaldoInvestimento } from '@/types'
import {
  DESTINOS,
  aportesInvestimentoNoAno,
  evolucaoPatrimonio,
  patrimonio,
  rotuloDestino,
  totalPatrimonio,
} from '@/lib/calc'
import { brl, diaMesLabel, hojeISO, mesLabel } from '@/lib/format'
import { Icone } from '@/lib/icones'
import { LinhaPatrimonioGrafico } from '@/components/Charts'
import { Button, Campo, Cartao, Escolha, Modal, Vazio, cn } from '@/components/ui'

const NOMES_MES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
]

const ICONE_DESTINO: Record<DestinoInvestimento, string> = {
  reserva: 'cofrinho',
  renda_fixa: 'banco',
  renda_variavel: 'investimento',
}

export function Investimentos() {
  const { dados, salvarAporte, excluirAporte, salvarSaldo, excluirSaldo } = useStore()
  const ano = Number(hojeISO().slice(0, 4))

  const [editandoAporte, setEditandoAporte] = useState<Aporte | 'novo' | null>(null)
  const [editandoSaldo, setEditandoSaldo] = useState<SaldoInvestimento | 'novo' | null>(null)

  const linhas = useMemo(() => patrimonio(dados), [dados])
  const total = useMemo(() => totalPatrimonio(linhas), [linhas])
  const evolucao = useMemo(() => evolucaoPatrimonio(dados, 12), [dados])
  const porMes = useMemo(() => aportesInvestimentoNoAno(dados, ano), [dados, ano])
  const totalAno = porMes.reduce((s, m) => s + m.total, 0)

  const movimentos = useMemo(() => {
    const a = dados.aportes
      .filter((x) => x.destino !== 'meta')
      .map((x) => ({ tipo: 'aporte' as const, data: x.data, item: x }))
    const s = dados.saldos.map((x) => ({ tipo: 'saldo' as const, data: x.data, item: x }))
    return [...a, ...s].sort((x, y) => y.data.localeCompare(x.data)).slice(0, 14)
  }, [dados.aportes, dados.saldos])

  const vazio = !dados.aportes.some((a) => a.destino !== 'meta') && !dados.saldos.length

  return (
    <div className="flex flex-col gap-4">
      {/* ------------------------------------------------------- abertura */}
      <section className="fundo-marca rounded-2xl p-5 sm:p-6">
        <p className="flex items-center gap-2 text-sm font-medium text-white/70">
          <PiggyBank size={16} />
          Patrimônio hoje
        </p>
        <p className="mt-1.5 text-3xl font-bold tracking-tight text-white tabular">
          {brl(total.valorAtual)}
        </p>
        {total.algumaLeitura ? (
          <p className="mt-1 text-sm text-white/70">
            Você depositou {brl(total.aportado)} ·{' '}
            <strong className={total.rendimento >= 0 ? 'text-white' : 'text-white'}>
              {total.rendimento >= 0 ? 'rendeu' : 'perdeu'} {brl(Math.abs(total.rendimento))}
            </strong>{' '}
            ({(total.rentabilidade * 100).toFixed(1).replace('.', ',')}%)
          </p>
        ) : (
          <p className="mt-1 text-sm text-white/70">
            Isto é só a soma do que você depositou. Informe quanto vale hoje para ver o
            rendimento.
          </p>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={() => setEditandoAporte('novo')}>
            <Plus size={15} /> Guardar dinheiro
          </Button>
          <Button variante="secundario" onClick={() => setEditandoSaldo('novo')}>
            <Scale size={15} /> Atualizar quanto vale
          </Button>
        </div>
      </section>

      {vazio ? (
        <Cartao>
          <Vazio
            icone={<TrendingUp size={26} />}
            titulo="Nada guardado ainda"
            texto="Registre o quanto separou para reserva, renda fixa ou renda variável. Depois informe quanto aquilo vale e o app calcula o rendimento."
          />
        </Cartao>
      ) : (
        <>
          {/* -------------------------------------------------- por destino */}
          <div className="grid grid-cols-1 gap-3 min-[560px]:grid-cols-3">
            {linhas.map((l) => (
              <div key={l.destino} className="cartao p-4">
                <p className="flex items-center gap-2 text-xs font-medium text-muted">
                  <span style={{ color: l.cor }}>
                    <Icone nome={ICONE_DESTINO[l.destino]} size={14} />
                  </span>
                  {l.rotulo}
                </p>
                <p className="mt-1.5 text-xl font-bold tabular text-ink">{brl(l.valorAtual)}</p>
                {l.temLeitura ? (
                  <p className="mt-1 text-xs text-faint">
                    depositou {brl(l.aportado)} ·{' '}
                    <span
                      className={cn(
                        'font-semibold',
                        l.rendimento >= 0 ? 'text-positivo' : 'text-negativo',
                      )}
                    >
                      {l.rendimento >= 0 ? '+' : '−'}
                      {brl(Math.abs(l.rendimento))}
                    </span>
                    {l.ultimaLeitura && ` · visto ${diaMesLabel(l.ultimaLeitura)}`}
                  </p>
                ) : (
                  <p className="mt-1 text-xs text-faint">
                    {l.aportado > 0 ? 'só depósitos — valor de hoje não informado' : 'sem nada aqui'}
                  </p>
                )}
              </div>
            ))}
          </div>

          {/* --------------------------------------------------- evolucao */}
          <Cartao titulo="Como evoluiu">
            <LinhaPatrimonioGrafico pontos={evolucao} />
          </Cartao>

          {/* ------------------------------------------- quanto guardou no ano */}
          {totalAno > 0 && (
            <Cartao titulo={`Quanto você guardou em ${ano}`}>
              <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
                <table className="w-full min-w-[30rem] text-sm tabular">
                  <thead>
                    <tr className="border-b border-line text-xs text-muted">
                      <th className="py-2 text-left font-semibold">Mês</th>
                      <th className="py-2 text-right font-semibold">Reserva</th>
                      <th className="py-2 text-right font-semibold">Renda fixa</th>
                      <th className="py-2 text-right font-semibold">Renda variável</th>
                      <th className="py-2 text-right font-semibold">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {porMes
                      .filter((m) => m.total > 0)
                      .map((m) => (
                        <tr key={m.comp} className="border-b border-line last:border-0">
                          <td className="py-2 text-left font-medium">{NOMES_MES[m.mes - 1]}</td>
                          <td className="py-2 text-right text-muted">{brl(m.reserva)}</td>
                          <td className="py-2 text-right text-muted">{brl(m.renda_fixa)}</td>
                          <td className="py-2 text-right text-muted">{brl(m.renda_variavel)}</td>
                          <td className="py-2 text-right font-semibold">{brl(m.total)}</td>
                        </tr>
                      ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-line font-semibold">
                      <td className="py-2.5 text-left">Total</td>
                      <td className="py-2.5 text-right">
                        {brl(porMes.reduce((s, m) => s + m.reserva, 0))}
                      </td>
                      <td className="py-2.5 text-right">
                        {brl(porMes.reduce((s, m) => s + m.renda_fixa, 0))}
                      </td>
                      <td className="py-2.5 text-right">
                        {brl(porMes.reduce((s, m) => s + m.renda_variavel, 0))}
                      </td>
                      <td className="py-2.5 text-right">{brl(totalAno)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </Cartao>
          )}

          {/* -------------------------------------------------- movimentos */}
          <Cartao titulo="Últimos movimentos">
            <ul className="divide-y divide-line">
              {movimentos.map((m) => {
                const ehSaldo = m.tipo === 'saldo'
                const destino = ehSaldo
                  ? (m.item as SaldoInvestimento).destino
                  : ((m.item as Aporte).destino as DestinoInvestimento)
                const cor = DESTINOS.find((d) => d.valor === destino)?.cor ?? '#8c8a85'
                return (
                  <li key={m.item.id} className="flex items-center gap-3 py-2.5">
                    <button
                      onClick={() =>
                        ehSaldo
                          ? setEditandoSaldo(m.item as SaldoInvestimento)
                          : setEditandoAporte(m.item as Aporte)
                      }
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      <span
                        className="grid h-9 w-9 shrink-0 place-items-center rounded-xl"
                        style={{ background: cor + '1f', color: cor }}
                      >
                        {ehSaldo ? <Scale size={16} /> : <PiggyBank size={16} />}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-ink">
                          {ehSaldo ? 'Saldo conferido' : 'Depósito'} · {rotuloDestino(destino)}
                        </span>
                        <span className="block text-xs text-faint">{diaMesLabel(m.data)}</span>
                      </span>
                    </button>
                    <span className="shrink-0 text-sm font-semibold text-ink tabular">
                      {brl(m.item.valor)}
                    </span>
                  </li>
                )
              })}
            </ul>
          </Cartao>
        </>
      )}

      {editandoAporte && (
        <ModalAporte
          aporte={editandoAporte === 'novo' ? null : editandoAporte}
          aoFechar={() => setEditandoAporte(null)}
          aoSalvar={(a) => {
            salvarAporte(a)
            setEditandoAporte(null)
          }}
          aoExcluir={() => {
            if (editandoAporte !== 'novo') excluirAporte(editandoAporte.id)
            setEditandoAporte(null)
          }}
        />
      )}

      {editandoSaldo && (
        <ModalSaldo
          saldo={editandoSaldo === 'novo' ? null : editandoSaldo}
          aoFechar={() => setEditandoSaldo(null)}
          aoSalvar={(s) => {
            salvarSaldo(s)
            setEditandoSaldo(null)
          }}
          aoExcluir={() => {
            if (editandoSaldo !== 'novo') excluirSaldo(editandoSaldo.id)
            setEditandoSaldo(null)
          }}
        />
      )}
    </div>
  )
}

// ------------------------------------------------------------- modais

function ModalAporte({
  aporte,
  aoFechar,
  aoSalvar,
  aoExcluir,
}: {
  aporte: Aporte | null
  aoFechar: () => void
  aoSalvar: (a: Omit<Aporte, 'id' | 'criado_em'> & { id?: string }) => void
  aoExcluir: () => void
}) {
  const { dados } = useStore()
  const [valorTexto, setValorTexto] = useState(
    aporte ? aporte.valor.toFixed(2).replace('.', ',') : '',
  )
  const [data, setData] = useState(aporte?.data ?? hojeISO())
  const [destino, setDestino] = useState<DestinoInvestimento>(
    (aporte?.destino as DestinoInvestimento) ?? 'reserva',
  )
  const [contaId, setContaId] = useState(aporte?.conta_id ?? '')
  const [obs, setObs] = useState(aporte?.obs ?? '')

  const valor = Number(valorTexto.replace(/\./g, '').replace(',', '.'))
  const valido = Number.isFinite(valor) && valor > 0 && Boolean(data)

  return (
    <Modal aberto aoFechar={aoFechar} titulo={aporte ? 'Editar depósito' : 'Guardar dinheiro'}>
      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-3">
          <Campo
            label="Quanto"
            inputMode="decimal"
            placeholder="0,00"
            value={valorTexto}
            onChange={(e) => setValorTexto(e.target.value)}
            autoFocus
          />
          <Campo label="Quando" type="date" value={data} onChange={(e) => setData(e.target.value)} />
        </div>

        <Escolha
          label="Para onde foi"
          value={destino}
          onChange={(e) => setDestino(e.target.value as DestinoInvestimento)}
        >
          {DESTINOS.filter((d) => d.valor !== 'meta').map((d) => (
            <option key={d.valor} value={d.valor}>
              {d.label}
            </option>
          ))}
        </Escolha>

        <Escolha label="Saiu de qual conta" value={contaId} onChange={(e) => setContaId(e.target.value)}>
          <option value="">Não descontar de nenhuma conta</option>
          {dados.contas
            .filter((c) => c.tipo !== 'cartao' && !c.arquivada)
            .map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
        </Escolha>

        <Campo
          label="Observação"
          placeholder="opcional"
          value={obs}
          onChange={(e) => setObs(e.target.value)}
        />

        <p className="rounded-xl bg-surface px-3 py-2 text-xs text-muted">
          Depósito <strong className="text-ink">não é gasto</strong> — o dinheiro mudou de lugar.
          Se escolher uma conta, ele sai do saldo em caixa.
        </p>

        <div className="mt-1 flex flex-col gap-2">
          <Button
            disabled={!valido}
            onClick={() =>
              aoSalvar({
                id: aporte?.id,
                data,
                valor: Math.round(valor * 100) / 100,
                destino,
                meta_id: null,
                conta_id: contaId || null,
                obs: obs || null,
              })
            }
          >
            Salvar
          </Button>
          {aporte && (
            <Button variante="fantasma" onClick={aoExcluir}>
              <Trash2 size={15} /> Excluir
            </Button>
          )}
        </div>
      </div>
    </Modal>
  )
}

function ModalSaldo({
  saldo,
  aoFechar,
  aoSalvar,
  aoExcluir,
}: {
  saldo: SaldoInvestimento | null
  aoFechar: () => void
  aoSalvar: (s: Omit<SaldoInvestimento, 'id' | 'criado_em'> & { id?: string }) => void
  aoExcluir: () => void
}) {
  const [valorTexto, setValorTexto] = useState(
    saldo ? saldo.valor.toFixed(2).replace('.', ',') : '',
  )
  const [data, setData] = useState(saldo?.data ?? hojeISO())
  const [destino, setDestino] = useState<DestinoInvestimento>(saldo?.destino ?? 'reserva')

  const valor = Number(valorTexto.replace(/\./g, '').replace(',', '.'))
  const valido = Number.isFinite(valor) && valor > 0 && Boolean(data)

  return (
    <Modal aberto aoFechar={aoFechar} titulo={saldo ? 'Editar saldo' : 'Quanto vale hoje'}>
      <div className="flex flex-col gap-3">
        <Escolha
          label="Qual investimento"
          value={destino}
          onChange={(e) => setDestino(e.target.value as DestinoInvestimento)}
        >
          {DESTINOS.filter((d) => d.valor !== 'meta').map((d) => (
            <option key={d.valor} value={d.valor}>
              {d.label}
            </option>
          ))}
        </Escolha>

        <div className="grid grid-cols-2 gap-3">
          <Campo
            label="Quanto vale"
            inputMode="decimal"
            placeholder="0,00"
            value={valorTexto}
            onChange={(e) => setValorTexto(e.target.value)}
            autoFocus
          />
          <Campo
            label="Conferido em"
            type="date"
            value={data}
            onChange={(e) => setData(e.target.value)}
          />
        </div>

        <p className="rounded-xl bg-surface px-3 py-2 text-xs text-muted">
          Abra o app do banco ou da corretora e copie o valor de hoje. A diferença entre isso e o
          que você depositou é o <strong className="text-ink">rendimento</strong>. Pode registrar
          de vez em quando — o app usa sempre a leitura mais recente.
        </p>

        <div className="mt-1 flex flex-col gap-2">
          <Button
            disabled={!valido}
            onClick={() =>
              aoSalvar({
                id: saldo?.id,
                data,
                destino,
                valor: Math.round(valor * 100) / 100,
                obs: saldo?.obs ?? null,
              })
            }
          >
            Salvar
          </Button>
          {saldo && (
            <Button variante="fantasma" onClick={aoExcluir}>
              <Trash2 size={15} /> Excluir
            </Button>
          )}
        </div>
      </div>
    </Modal>
  )
}

export { mesLabel }
