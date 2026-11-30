import { ref } from 'vue'

// Global UI surfaces mounted once in AppLayout and opened from anywhere.
const paletteOpen = ref(false)
const paletteMode = ref('search') // 'search' | 'task'
const newProjectOpen = ref(false)
const newProjectTitle = ref('')
// Fields to prefill the new-project form with ("Duplicar")
const newProjectTemplate = ref(null)

export function useUi() {
  function openPalette(mode = 'search') {
    paletteMode.value = mode
    paletteOpen.value = true
  }
  function closePalette() {
    paletteOpen.value = false
  }
  /** `title` (string) or a project to copy fields from. */
  function openNewProject(titleOrTemplate = '') {
    paletteOpen.value = false
    const isTemplate = titleOrTemplate && typeof titleOrTemplate === 'object' && !(titleOrTemplate instanceof Event)
    newProjectTitle.value = typeof titleOrTemplate === 'string' ? titleOrTemplate : ''
    newProjectTemplate.value = isTemplate ? titleOrTemplate : null
    newProjectOpen.value = true
  }
  function closeNewProject() {
    newProjectOpen.value = false
    newProjectTitle.value = ''
    newProjectTemplate.value = null
  }
  return {
    paletteOpen, paletteMode, newProjectOpen, newProjectTitle, newProjectTemplate,
    openPalette, closePalette, openNewProject, closeNewProject,
  }
}

/** True when the user is typing somewhere (shortcuts must not fire). */
export function isTyping(e) {
  const t = e.target
  return !!t && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))
}
