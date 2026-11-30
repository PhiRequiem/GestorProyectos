<template>
  <div class="app-layout">
    <Sidebar />
    <main class="main-content">
      <!-- Estado de la app -->
      <div v-if="!pwa.online.value" class="app-banner offline">
        <WifiOff :size="14" />
        Sin conexión — puedes seguir trabajando; los cambios se sincronizan al volver.
      </div>
      <div v-if="pwa.updateReady.value" class="app-banner update">
        <Sparkles :size="14" />
        Hay una nueva versión de PhiProjects.
        <button @click="pwa.applyUpdate()">Actualizar</button>
      </div>

      <RouterView />
    </main>
  </div>
  <BottomNav />
  <CommandPalette />
  <ProjectModal
    v-if="newProjectOpen"
    :initial-title="newProjectTitle"
    :template="newProjectTemplate"
    @close="closeNewProject()"
    @created="onProjectCreated"
  />
  <ToastContainer />
  <ConfirmModal />
</template>

<script setup>
import { onMounted, onUnmounted, watch, defineAsyncComponent } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { WifiOff, Sparkles } from 'lucide-vue-next'
import Sidebar from './Sidebar.vue'
import BottomNav from './BottomNav.vue'
import CommandPalette from './CommandPalette.vue'
import ToastContainer from '@/components/ui/ToastContainer.vue'
import ConfirmModal from '@/components/ui/ConfirmModal.vue'
import { useProjectsStore } from '@/stores/projects'
import { useSettingsStore } from '@/stores/settings'
import { useTasksStore } from '@/stores/tasks'
import { useNotifications } from '@/composables/useNotifications'
import { usePwa } from '@/composables/usePwa'
import { useUi, isTyping } from '@/composables/useUi'

// Only loaded the first time someone creates a project
const ProjectModal = defineAsyncComponent(() => import('@/components/projects/ProjectModal.vue'))

const route = useRoute()
const router = useRouter()
const projects = useProjectsStore()
const settings = useSettingsStore()
const tasks = useTasksStore()
const pwa = usePwa()
const { checkDeadlines } = useNotifications()
const { paletteOpen, newProjectOpen, newProjectTitle, newProjectTemplate, openPalette, openNewProject, closeNewProject } = useUi()
const { projects: projectList } = storeToRefs(projects)

// Deadline notifications: once per day, only if the user already granted permission
const stopWatch = watch(projectList, (list) => {
  if (list.length) {
    checkDeadlines(list)
    stopWatch()
  }
})

// Home-screen shortcut / deep link: /projects?new=1
watch(() => route.query.new, (v) => {
  if (v) {
    openNewProject()
    const query = { ...route.query }
    delete query.new
    router.replace({ query })
  }
}, { immediate: true })

function onProjectCreated(id) {
  closeNewProject()
  router.push(`/projects/${id}`)
}

// ── Keyboard shortcuts ──
let pendingG = 0
const GO = { h: '/', p: '/projects', t: '/tasks', a: '/archive', s: '/settings' }

function onKeyDown(e) {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    paletteOpen.value ? (paletteOpen.value = false) : openPalette()
    return
  }
  if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e)) return
  if (paletteOpen.value || newProjectOpen.value || document.querySelector('.modal-backdrop, .confirm-backdrop')) return

  const key = e.key.toLowerCase()
  if (pendingG && Date.now() - pendingG < 1200 && GO[key]) {
    e.preventDefault()
    pendingG = 0
    router.push(GO[key])
    return
  }
  pendingG = 0
  if (key === 'g') { pendingG = Date.now(); return }
  if (key === '/') { e.preventDefault(); openPalette() }
  else if (key === 'n') { e.preventDefault(); openNewProject() }
  else if (key === 't') { e.preventDefault(); openPalette('task') }
}

onMounted(() => {
  projects.subscribe()
  settings.subscribe()
  tasks.subscribeLists()
  document.addEventListener('keydown', onKeyDown)
})
onUnmounted(() => {
  document.removeEventListener('keydown', onKeyDown)
  projects.unsubscribeAll()
  settings.unsubscribeAll()
  tasks.unsubscribeAll()
})
</script>

<style scoped>
.app-layout {
  display: flex;
  min-height: 100vh;
  min-height: 100dvh;
  background: var(--color-bg-base);
}

.main-content {
  flex: 1;
  min-width: 0;
  padding-top: env(safe-area-inset-top);
}

.app-banner {
  position: sticky;
  top: 0;
  z-index: 50;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 8px 16px;
  font-size: 0.78rem;
  font-weight: 600;
  text-align: center;
}

.app-banner.offline {
  background: color-mix(in srgb, var(--color-pending) 18%, var(--color-bg-base));
  color: var(--color-pending);
  border-bottom: 1px solid color-mix(in srgb, var(--color-pending) 35%, transparent);
}

.app-banner.update {
  background: color-mix(in srgb, var(--color-brand) 18%, var(--color-bg-base));
  color: var(--color-brand-light);
  border-bottom: 1px solid color-mix(in srgb, var(--color-brand) 35%, transparent);
}

.app-banner button {
  padding: 4px 12px;
  border-radius: 7px;
  border: none;
  background: var(--color-brand);
  color: white;
  font-size: 0.75rem;
  font-weight: 700;
  font-family: inherit;
  cursor: pointer;
}

@media (max-width: 767px) {
  .main-content {
    padding-bottom: calc(72px + env(safe-area-inset-bottom));
  }
}
</style>
