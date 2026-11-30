import { daysUntil, formatDate } from '@/utils/dates'
import { projectStage } from '@/utils/project'

const CHECK_KEY = 'deadlineCheckDay'

export function useNotifications() {
  const supported = typeof window !== 'undefined' && 'Notification' in window

  /** Ask for permission (call from a user gesture). Returns the resulting permission. */
  async function requestPermission() {
    if (!supported) return 'unsupported'
    if (Notification.permission === 'default') return Notification.requestPermission()
    return Notification.permission
  }

  async function show(title, options) {
    // Android Chrome forbids `new Notification()`; go through the service worker when available
    try {
      const reg = await navigator.serviceWorker?.getRegistration()
      if (reg) return reg.showNotification(title, options)
    } catch { /* fall through */ }
    try { new Notification(title, options) } catch { /* unsupported context */ }
  }

  /** Notifies upcoming deadlines at most once per day (unless forced). */
  function checkDeadlines(projects, { force = false } = {}) {
    if (!supported || Notification.permission !== 'granted') return
    const today = new Date().toDateString()
    if (!force && localStorage.getItem(CHECK_KEY) === today) return
    localStorage.setItem(CHECK_KEY, today)

    // Work still ahead: in-progress projects and proposals/grant applications with a deadline
    const tracked = projects.filter((p) => {
      const s = projectStage(p)
      return (s === 'active' || s === 'proposal') && p.deliveryDate
    })

    for (const p of tracked) {
      const diff = daysUntil(p.deliveryDate)
      const what = p.isGrant ? 'Deadline' : 'Entrega'

      let title, body
      if (diff < 0) {
        title = `${what} vencida`
        body = `"${p.title}" venció hace ${Math.abs(diff)} día${Math.abs(diff) !== 1 ? 's' : ''}.`
      } else if (diff === 0) {
        title = `${what} hoy`
        body = `"${p.title}" vence hoy.`
      } else if (diff === 1) {
        title = `${what} mañana`
        body = `"${p.title}" vence mañana.`
      } else if (diff <= 3) {
        title = `${what} en ${diff} días`
        body = `"${p.title}" vence el ${formatDate(p.deliveryDate, 'short')}.`
      }

      if (title) {
        show(title, {
          body,
          icon: '/icons/icon-192.png',
          badge: '/icons/icon-192.png',
          tag: `deadline-${p.id}`,
          data: { url: `/projects/${p.id}` },
        })
      }
    }
  }

  return { supported, requestPermission, checkDeadlines }
}
