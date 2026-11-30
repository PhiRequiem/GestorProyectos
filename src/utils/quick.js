// Quick capture parser shared by every "add a task" input (Today, palette,
// task lists and project tasks). Understands, at the end of the text:
//   hoy · mañana · pasado mañana · (el|este|próximo) lunes…domingo
//   en N días · (la) próxima semana · la semana que viene → due date
//   a leading or trailing "!"         → high priority
import { inDays, dueLabel } from './dates'

const WEEKDAYS = { domingo: 0, lunes: 1, martes: 2, miercoles: 3, jueves: 4, viernes: 5, sabado: 6 }
const plain = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

const RULES = [
  // "pasado mañana" before "mañana"
  { re: /\s+(?:para\s+)?pasado\s+ma[ñn]ana$/iu, days: () => 2 },
  { re: /\s+(?:para\s+)?(hoy|ma[ñn]ana)$/iu, days: (m) => (plain(m[1]) === 'hoy' ? 0 : 1) },
  { re: /\s+en\s+(\d{1,3})\s+d[ií]as?$/iu, days: (m) => Number(m[1]) },
  {
    re: /\s+(?:para\s+)?(?:la\s+)?(?:pr[óo]xima\s+semana|semana\s+que\s+viene)$/iu,
    // Next Monday
    days: (m, now) => ((8 - now.getDay()) % 7) || 7,
  },
  {
    re: /\s+(?:para\s+)?(?:el\s+|este\s+)?(?:pr[óo]ximo\s+)?(lunes|martes|mi[ée]rcoles|jueves|viernes|s[áa]bado|domingo)$/iu,
    // "Junta de los lunes" is a recurring name, not a date
    skip: (m, rest) => /\blos$/i.test(rest),
    days: (m, now) => ((WEEKDAYS[plain(m[1])] - now.getDay() + 7) % 7) || 7,
  },
]

function stripPriority(text) {
  if (!/^!|!$/.test(text)) return [text, false]
  return [text.replace(/^!+\s*|\s*!+$/g, '').trim(), true]
}

function stripDate(text, now) {
  for (const r of RULES) {
    const m = text.match(r.re)
    if (!m) continue
    const rest = text.slice(0, m.index).trim()
    // "Mañana" or "el viernes" alone is the task's name, not a date
    if (!rest || /^(?:para|el|este|la|pr[óo]ximo)$/iu.test(rest) || r.skip?.(m, rest)) continue
    return [rest, inDays(r.days(m, now), now)]
  }
  return [text, null]
}

/** "Pagar renta el viernes !" → { text: 'Pagar renta', dueDate: '2026-12-04', priority: 'high' } */
export function parseQuick(raw, now = new Date()) {
  let text = (raw || '').trim()
  let dueDate = null
  let high = false
  // Two passes so "!" and the date can come in either order
  for (let i = 0; i < 2; i++) {
    let flag
    ;[text, flag] = stripPriority(text)
    high ||= flag
    if (!dueDate) [text, dueDate] = stripDate(text, now)
  }
  return { text, dueDate, priority: high ? 'high' : null }
}

/** Short preview of what was understood: "Viernes · prioridad alta" ('' if nothing). */
export function describeQuick(parsed) {
  return [parsed?.dueDate ? dueLabel(parsed.dueDate) : '', parsed?.priority === 'high' ? 'prioridad alta' : '']
    .filter(Boolean)
    .join(' · ')
}
