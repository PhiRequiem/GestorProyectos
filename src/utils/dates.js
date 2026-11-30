// Date helpers. Dates are stored either as 'YYYY-MM-DD' strings (forms),
// ISO strings (closedAt) or Firestore Timestamps (legacy / serverTimestamp).
// 'YYYY-MM-DD' must be read as a LOCAL calendar date — `new Date('2026-12-01')`
// parses as UTC midnight, which shows as the previous day west of UTC.

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/

export function toDate(val) {
  if (!val) return null
  if (typeof val?.toDate === 'function') return val.toDate()
  if (val instanceof Date) return val
  if (typeof val === 'string' && DATE_ONLY.test(val)) {
    const [y, m, d] = val.split('-').map(Number)
    return new Date(y, m - 1, d)
  }
  const d = new Date(val)
  return isNaN(d) ? null : d
}

function startOfDay(d) {
  const c = new Date(d)
  c.setHours(0, 0, 0, 0)
  return c
}

/** Whole calendar days from today to `val` (negative = past). null if no date. */
export function daysUntil(val) {
  const d = toDate(val)
  if (!d) return null
  return Math.round((startOfDay(d) - startOfDay(new Date())) / 86400000)
}

/** 'overdue' | 'critical' (≤3d) | 'warning' (≤7d) | 'ok' | 'neutral' */
export function urgencyClass(val) {
  const diff = daysUntil(val)
  if (diff === null) return 'neutral'
  if (diff < 0) return 'overdue'
  if (diff <= 3) return 'critical'
  if (diff <= 7) return 'warning'
  return 'ok'
}

export function daysShort(val) {
  const diff = daysUntil(val)
  if (diff === null) return '—'
  if (diff < 0) return `${Math.abs(diff)}d vencido`
  if (diff === 0) return 'Hoy'
  return `${diff}d`
}

export function daysLong(val) {
  const diff = daysUntil(val)
  if (diff === null) return '—'
  if (diff < 0) return `Vencido hace ${Math.abs(diff)} día${Math.abs(diff) !== 1 ? 's' : ''}`
  if (diff === 0) return 'Vence hoy'
  if (diff === 1) return 'Vence mañana'
  return `${diff} días restantes`
}

const FORMATS = {
  short: { day: '2-digit', month: 'short' },
  medium: { day: '2-digit', month: 'short', year: 'numeric' },
  long: { day: '2-digit', month: 'long', year: 'numeric' },
  month: { month: 'short', year: 'numeric' },
  numeric: undefined,
}

export function formatDate(val, style = 'medium') {
  const d = toDate(val)
  if (!d) return '—'
  return d.toLocaleDateString('es', FORMATS[style])
}

/** Value for <input type="date"> in local time. */
export function toInputDate(val) {
  const d = toDate(val)
  if (!d) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function toMillis(val, fallback = 0) {
  const d = toDate(val)
  return d ? d.getTime() : fallback
}

/** 'YYYY-MM-DD' for today + n days (local). */
export function inDays(n, from = new Date()) {
  const d = new Date(from)
  d.setDate(d.getDate() + n)
  return toInputDate(d)
}

const WEEKDAY_NAMES = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1)

/** Human due label: Ayer · Hoy · Mañana · Viernes (this week) · 12 dic. */
export function dueLabel(val) {
  const diff = daysUntil(val)
  if (diff === null) return ''
  if (diff === -1) return 'Ayer'
  if (diff === 0) return 'Hoy'
  if (diff === 1) return 'Mañana'
  if (diff > 1 && diff < 7) return cap(WEEKDAY_NAMES[toDate(val).getDay()])
  return formatDate(val, 'short')
}

/** 'overdue' | 'today' | 'soon' (≤2d) | '' — color for task due dates. */
export function dueTone(val) {
  const diff = daysUntil(val)
  if (diff === null) return ''
  if (diff < 0) return 'overdue'
  if (diff === 0) return 'today'
  if (diff <= 2) return 'soon'
  return ''
}
