import { ref } from 'vue'

const toasts = ref([])
let nextId = 0
const MAX_VISIBLE = 3

export function useToast() {
  function add(message, type = 'success', duration = 3500, action = null) {
    const id = ++nextId
    toasts.value.push({ id, message, type, action })
    if (toasts.value.length > MAX_VISIBLE) toasts.value.splice(0, toasts.value.length - MAX_VISIBLE)
    setTimeout(() => remove(id), duration)
    return id
  }

  function remove(id) {
    const i = toasts.value.findIndex((t) => t.id === id)
    if (i !== -1) toasts.value.splice(i, 1)
  }

  const success = (msg) => add(msg, 'success')
  const error   = (msg) => add(msg, 'error')
  const info    = (msg) => add(msg, 'info')

  /**
   * Success toast with a "Deshacer" button. Used instead of confirm dialogs for
   * anything reversible: the action happens right away and can be undone.
   */
  function undoable(message, undo, { label = 'Deshacer', duration = 6000 } = {}) {
    let used = false
    const id = add(message, 'success', duration, {
      label,
      run: async () => {
        if (used) return
        used = true
        remove(id)
        try {
          await undo()
          add('Listo, deshecho', 'info', 2000)
        } catch {
          add('No se pudo deshacer', 'error')
        }
      },
    })
    return id
  }

  return { toasts, add, remove, success, error, info, undoable }
}
