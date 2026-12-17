import { useState } from 'react'
import { BellRing, CalendarPlus, Check } from 'lucide-react'
import {
  DIAS,
  baixarICS,
  lerConfig,
  proximaVez,
  salvarConfig,
  type ConfigLembrete,
} from '@/lib/lembrete'
import { Escolha } from './ui'
import { Button } from './ui'

const formatarProxima = (c: ConfigLembrete) =>
  proximaVez(c).toLocaleString('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })

export function Lembrete() {
  const [config, setConfig] = useState<ConfigLembrete>(lerConfig)
  const [baixou, setBaixou] = useState(false)

  const atualizar = (patch: Partial<ConfigLembrete>) => {
    const novo = { ...config, ...patch }
    setConfig(novo)
    salvarConfig(novo)
    setBaixou(false)
  }

  const instalar = () => {
    const url = window.location.origin
    baixarICS(config, url)
    const novo = { ...config, instaladoEm: new Date().toISOString() }
    setConfig(novo)
    salvarConfig(novo)
    setBaixou(true)
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted">
        O app não consegue te avisar sozinho com ele fechado — isso exigiria um servidor mandando
        notificação. Então quem lembra é o calendário do seu celular: você instala um evento
        semanal uma vez e ele cobra você toda semana, para sempre.
      </p>

      <div className="grid grid-cols-2 gap-3">
        <Escolha
          label="Todo"
          value={String(config.dia)}
          onChange={(e) => atualizar({ dia: Number(e.target.value) })}
        >
          {DIAS.map((d) => (
            <option key={d.valor} value={d.valor}>
              {d.nome}
            </option>
          ))}
        </Escolha>
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold text-muted">às</span>
          <input
            type="time"
            value={config.hora}
            onChange={(e) => atualizar({ hora: e.target.value || '20:00' })}
            className="w-full rounded-xl bg-card px-3.5 py-2.5 text-ink ring-1 ring-inset ring-line focus:outline-none focus:ring-2 focus:ring-brand"
          />
        </label>
      </div>

      <p className="flex items-center gap-1.5 text-xs text-faint">
        <BellRing size={12} />
        Primeiro toque: {formatarProxima(config)}
      </p>

      <Button onClick={instalar} className="self-start">
        {baixou ? <Check size={15} /> : <CalendarPlus size={15} />}
        {baixou ? 'Baixado — abra o arquivo' : 'Adicionar ao calendário'}
      </Button>

      {baixou && (
        <p className="rounded-xl bg-surface px-3 py-2 text-xs leading-relaxed text-muted">
          Abra o arquivo que acabou de baixar e confirme no seu calendário. No celular ele abre
          direto no app de Calendário; no computador, no Google Agenda ou Outlook. O evento traz o
          link do app, então dá para abrir pelo próprio lembrete.
        </p>
      )}

      {config.instaladoEm && !baixou && (
        <p className="text-xs text-faint">
          Você já instalou um lembrete. Se mudar o dia ou a hora acima, baixe de novo — o novo
          substitui o antigo no calendário.
        </p>
      )}
    </div>
  )
}
