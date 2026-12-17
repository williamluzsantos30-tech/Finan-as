/**
 * Lembrete semanal.
 *
 * Um app web nao consegue te avisar sozinho com a aba fechada: nao existe API
 * de notificacao agendada que de para confiar, e push de verdade exige
 * servidor. Entao quem lembra e o calendario do proprio aparelho — um evento
 * semanal recorrente, instalado uma vez, que sobrevive a tudo.
 */

const CHAVE = 'financas.lembrete'

export interface ConfigLembrete {
  /** 0 = domingo ... 6 = sabado */
  dia: number
  /** HH:MM */
  hora: string
  /** quando voce instalou no calendario, so para a tela saber o que mostrar */
  instaladoEm?: string | null
}

export const PADRAO: ConfigLembrete = { dia: 0, hora: '20:00', instaladoEm: null }

export const DIAS = [
  { valor: 0, nome: 'Domingo', ics: 'SU' },
  { valor: 1, nome: 'Segunda', ics: 'MO' },
  { valor: 2, nome: 'Terça', ics: 'TU' },
  { valor: 3, nome: 'Quarta', ics: 'WE' },
  { valor: 4, nome: 'Quinta', ics: 'TH' },
  { valor: 5, nome: 'Sexta', ics: 'FR' },
  { valor: 6, nome: 'Sábado', ics: 'SA' },
]

export function lerConfig(): ConfigLembrete {
  try {
    const raw = localStorage.getItem(CHAVE)
    if (!raw) return PADRAO
    const c = JSON.parse(raw) as ConfigLembrete
    if (typeof c?.dia !== 'number' || !c?.hora) return PADRAO
    return { ...PADRAO, ...c }
  } catch {
    return PADRAO
  }
}

export function salvarConfig(c: ConfigLembrete) {
  localStorage.setItem(CHAVE, JSON.stringify(c))
}

/** proxima ocorrencia do dia/hora escolhidos, a partir de agora */
export function proximaVez(c: ConfigLembrete): Date {
  const [h, m] = c.hora.split(':').map(Number)
  const d = new Date()
  d.setSeconds(0, 0)
  d.setHours(h, m)
  const falta = (c.dia - d.getDay() + 7) % 7
  d.setDate(d.getDate() + (falta === 0 && d.getTime() <= Date.now() ? 7 : falta))
  return d
}

const doisDigitos = (n: number) => String(n).padStart(2, '0')

/** AAAAMMDDTHHMMSS em horario local (sem Z e sem TZID: "floating time") */
function carimbo(d: Date): string {
  return (
    `${d.getFullYear()}${doisDigitos(d.getMonth() + 1)}${doisDigitos(d.getDate())}` +
    `T${doisDigitos(d.getHours())}${doisDigitos(d.getMinutes())}00`
  )
}

function carimboUTC(d: Date): string {
  return (
    `${d.getUTCFullYear()}${doisDigitos(d.getUTCMonth() + 1)}${doisDigitos(d.getUTCDate())}` +
    `T${doisDigitos(d.getUTCHours())}${doisDigitos(d.getUTCMinutes())}00Z`
  )
}

/**
 * Monta o .ics. Usa horario flutuante de proposito: assim o lembrete toca as
 * 20h onde voce estiver, e o arquivo nao precisa carregar um bloco VTIMEZONE
 * que varios aplicativos de calendario leem mal.
 */
export function montarICS(c: ConfigLembrete, url: string): string {
  const inicio = proximaVez(c)
  const dia = DIAS.find((d) => d.valor === c.dia) ?? DIAS[0]
  const uid = `lembrete-${c.dia}-${c.hora.replace(':', '')}@minhas-financas`

  // CRLF e exigencia do formato; linhas curtas evitam ter que dobrar
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Minhas Financas//PT-BR//',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${carimboUTC(new Date())}`,
    `DTSTART:${carimbo(inicio)}`,
    'DURATION:PT10M',
    `RRULE:FREQ=WEEKLY;BYDAY=${dia.ics}`,
    'SUMMARY:Atualizar Minhas Finanças',
    'DESCRIPTION:Baixe o extrato OFX do banco e importe no app.',
    `URL:${url}`,
    `LOCATION:${url}`,
    'BEGIN:VALARM',
    'TRIGGER:PT0M',
    'ACTION:DISPLAY',
    'DESCRIPTION:Atualizar Minhas Finanças',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n')
}

export function baixarICS(c: ConfigLembrete, url: string) {
  const blob = new Blob([montarICS(c, url)], { type: 'text/calendar;charset=utf-8' })
  const href = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = href
  a.download = 'minhas-financas-lembrete.ics'
  a.click()
  setTimeout(() => URL.revokeObjectURL(href), 1000)
}

/**
 * Contador no icone do app instalado. Nao avisa com o app fechado, mas quando
 * voce desbloqueia o celular o numero esta la.
 */
export function marcarIcone(pendentes: number) {
  const nav = navigator as Navigator & {
    setAppBadge?: (n?: number) => Promise<void>
    clearAppBadge?: () => Promise<void>
  }
  try {
    if (pendentes > 0) void nav.setAppBadge?.(pendentes)
    else void nav.clearAppBadge?.()
  } catch {
    /* navegador sem suporte: o app funciona igual */
  }
}
