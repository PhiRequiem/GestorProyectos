<template>
  <div v-if="project" class="detail-page">
    <!-- Breadcrumb -->
    <div class="breadcrumb">
      <button class="back-btn" title="Volver" @click="goBack"><ArrowLeft :size="16" /></button>
      <RouterLink :to="inArchive ? '/archive' : '/projects'">{{ inArchive ? 'Archivo' : 'Proyectos' }}</RouterLink>
      <ChevronRight :size="14" />
      <span class="crumb-title">{{ project.title }}</span>
    </div>

    <!-- Header -->
    <div class="detail-header">
      <div class="header-left">
        <div class="badges-row">
          <StatusBadge :project="project" />
          <PriorityBadge :priority="project.priority || 'medium'" />
          <ServiceBadge v-if="project.serviceType" :service="project.serviceType" />
          <span v-if="project.isGrant" class="kind-badge grant-badge"><Landmark :size="11" /> Grant</span>
          <span v-else-if="project.probono" class="kind-badge probono-badge"><Heart :size="11" /> Pro bono</span>
          <span v-else-if="project.isPersonal" class="kind-badge personal-badge">φ Personal</span>
        </div>
        <h1>{{ project.title }}</h1>
        <p v-if="project.isGrant && project.funder" class="client-name"><Landmark :size="14" /> {{ project.funder }}</p>
        <p v-if="project.client && project.client !== 'φ'" class="client-name">
          <Building2 :size="14" /> {{ project.isGrant ? 'Postula: ' : '' }}{{ project.client }}
        </p>
        <a v-if="project.isGrant && project.grantUrl" :href="project.grantUrl" target="_blank" rel="noopener" class="grant-link">
          <ExternalLink :size="14" /> Ver convocatoria
        </a>
      </div>
      <div class="header-actions">
        <ProjectActions :project="project" />
        <button class="btn-outline" title="Editar datos del proyecto" @click="showModal = true">
          <Pencil :size="15" /> Editar
        </button>
        <button class="btn-outline" title="Nuevo proyecto con el mismo cliente, tipo y monto" @click="openNewProject(project)">
          <Copy :size="15" /> <span class="btn-label">Duplicar</span>
        </button>
        <button class="btn-outline delete" title="Eliminar permanentemente" @click="deleteProject">
          <Trash2 :size="15" />
        </button>
      </div>
    </div>

    <!-- Fechas -->
    <div v-if="project.startDate || project.deliveryDate || project.closedAt || tracksDeadline" class="dates-strip" :class="stripClass">
      <div class="dates-left">
        <span v-if="project.startDate" class="date-chip">
          <span class="date-lbl">Inicio</span> {{ formatDate(project.startDate, 'long') }}
        </span>
        <!-- La fecha de entrega se cambia aquí mismo (prórrogas) -->
        <label v-if="project.deliveryDate || tracksDeadline" class="date-chip editable" title="Cambiar fecha">
          <span class="date-lbl">{{ project.isGrant ? 'Deadline' : 'Entrega' }}</span>
          {{ project.deliveryDate ? formatDate(project.deliveryDate, 'long') : 'Poner fecha' }}
          <Pencil :size="11" class="date-edit-icon" />
          <input
            type="date"
            class="date-input"
            :value="toInputDate(project.deliveryDate)"
            @click="openPicker"
            @change="changeDelivery"
          />
        </label>
        <span v-if="isFinished && project.closedAt" class="date-chip">
          <span class="date-lbl">Cerrado</span> {{ formatDate(project.closedAt, 'long') }}
        </span>
      </div>
      <span v-if="tracksDeadline && project.deliveryDate" class="countdown-days">
        <Clock :size="15" /> {{ daysLong(project.deliveryDate) }}
      </span>
      <span v-else-if="stage === 'closing'" class="countdown-days muted">
        <PackageCheck :size="15" /> Entregado · falta cerrar
      </span>
    </div>

    <!-- Grid -->
    <!-- Móvil: una sección a la vez (pestañas en la URL) -->
    <div class="mobile-tabs">
      <button
        v-for="t in TABS"
        :key="t.value"
        class="mtab"
        :class="{ active: tab === t.value }"
        @click="setTab(t.value)"
      >
        <component :is="t.icon" :size="15" />
        {{ t.label }}
        <span v-if="t.count?.()" class="mtab-count">{{ t.count() }}</span>
      </button>
    </div>

    <div :key="projectId" class="detail-grid">
      <div class="card" :class="{ 'm-hidden': tab !== 'todos' }">
        <TodoList :projectId="projectId" />
      </div>

      <div class="card" :class="{ 'm-hidden': tab !== 'payments' }">
        <PaymentMilestones :project="project" />
      </div>

      <div class="card" :class="{ 'm-hidden': tab !== 'notes' }">
        <ProjectNotes :project="project" />
      </div>

      <div class="card" :class="{ 'm-hidden': tab !== 'docs' }">
        <DocumentsSection :projectId="projectId" />
      </div>
    </div>

    <ProjectModal v-if="showModal" :project="project" @close="showModal = false" />
  </div>

  <div v-else-if="loading" class="loading-page">
    <Loader2 :size="32" class="spin" />
  </div>

  <div v-else class="not-found">
    <p>Proyecto no encontrado.</p>
    <RouterLink to="/projects">Volver a Proyectos</RouterLink>
  </div>
</template>

<script setup>
import { ref, computed, watch, defineAsyncComponent } from 'vue'
import { useRoute, RouterLink, useRouter } from 'vue-router'
import {
  ChevronRight, Building2, Pencil, Clock, Loader2, Heart, Trash2,
  Landmark, ExternalLink, PackageCheck, ArrowLeft, ListTodo, DollarSign, FileText, FolderOpen, Copy,
} from 'lucide-vue-next'
import { useProjectsStore } from '@/stores/projects'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import PriorityBadge from '@/components/ui/PriorityBadge.vue'
import ServiceBadge from '@/components/ui/ServiceBadge.vue'
import { useConfirm } from '@/composables/useConfirm'
import { useToast } from '@/composables/useToast'
import TodoList from '@/components/projects/TodoList.vue'
import PaymentMilestones from '@/components/projects/PaymentMilestones.vue'
import DocumentsSection from '@/components/projects/DocumentsSection.vue'
import ProjectNotes from '@/components/projects/ProjectNotes.vue'
import ProjectActions from '@/components/projects/ProjectActions.vue'
import { projectStage } from '@/utils/project'
import { formatDate, daysLong, urgencyClass, toInputDate } from '@/utils/dates'
import { useUi } from '@/composables/useUi'

const ProjectModal = defineAsyncComponent(() => import('@/components/projects/ProjectModal.vue'))

const route = useRoute()
const router = useRouter()
const store = useProjectsStore()
const { confirm } = useConfirm()
const toast = useToast()
const { openNewProject } = useUi()
const projectId = computed(() => route.params.id)
const loading = computed(() => store.loading)
const showModal = ref(false)

const project = computed(() =>
  store.projects.find((p) => p.id === projectId.value) ?? null
)

const stage = computed(() => projectStage(project.value))
const inArchive = computed(() => stage.value === 'closed' || stage.value === 'rejected')
const isFinished = inArchive
// The countdown only matters while work is still ahead
const tracksDeadline = computed(() => stage.value === 'proposal' || stage.value === 'active')
const stripClass = computed(() =>
  tracksDeadline.value && project.value?.deliveryDate ? urgencyClass(project.value.deliveryDate) : 'neutral'
)

// ── Navigation ──
function goBack() {
  // Real back when we came from inside the app; otherwise go to the list
  if (window.history.state?.back) router.back()
  else router.push(inArchive.value ? '/archive' : '/projects')
}

const TABS = [
  { value: 'todos', label: 'Tareas', icon: ListTodo, count: () => project.value?.todosCount },
  { value: 'payments', label: 'Pagos', icon: DollarSign },
  { value: 'notes', label: 'Notas', icon: FileText },
  { value: 'docs', label: 'Archivos', icon: FolderOpen, count: () => project.value?.docsCount },
]
const tab = computed(() => (TABS.some((t) => t.value === route.query.tab) ? route.query.tab : 'todos'))
function setTab(value) {
  router.replace({ query: { ...route.query, tab: value === 'todos' ? undefined : value } })
}

// Tab title shows the project name
watch(() => project.value?.title, (t) => { if (t) document.title = `${t} · PhiProjects` }, { immediate: true })

// ── Inline delivery date ──
function openPicker(e) {
  try { e.target.showPicker?.() } catch { /* native fallback */ }
}
async function changeDelivery(e) {
  const p = project.value
  const prev = p.deliveryDate ?? null
  const next = e.target.value || null
  if (next === prev) return
  if (next && p.startDate && next < toInputDate(p.startDate)) {
    toast.error('La entrega no puede ser antes del inicio')
    e.target.value = toInputDate(prev)
    return
  }
  await store.updateProject(p.id, { deliveryDate: next })
  toast.undoable(next ? `Nueva fecha: ${formatDate(next, 'long')}` : 'Fecha quitada', () =>
    store.updateProject(p.id, { deliveryDate: prev })
  )
}

async function deleteProject() {
  const ok = await confirm(`¿Eliminar "${project.value?.title}" permanentemente? No se puede deshacer.`, { danger: true })
  if (!ok) return
  await store.deleteProject(projectId.value)
  toast.success('Proyecto eliminado')
  router.replace(inArchive.value ? '/archive' : '/projects')
}
</script>

<style scoped>
.detail-page {
  padding: 32px;
  max-width: 1200px;
  margin: 0 auto;
}

.loading-page,
.not-found {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 50vh;
  gap: 16px;
  color: var(--color-text-muted);
}

.not-found a { color: var(--color-brand-light); }

.breadcrumb {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.8rem;
  color: var(--color-text-muted);
  margin-bottom: 20px;
}

.breadcrumb a {
  color: var(--color-text-secondary);
  text-decoration: none;
  transition: color 0.15s;
}

.breadcrumb a:hover { color: var(--color-brand-light); }

.detail-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 20px;
  gap: 16px;
}

.badges-row {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 8px;
  flex-wrap: wrap;
}

.kind-badge {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 3px 8px;
  border-radius: 99px;
  font-size: 0.72rem;
  font-weight: 700;
}

.probono-badge {
  background: color-mix(in srgb, #ec4899 12%, transparent);
  color: #ec4899;
  border: 1px solid color-mix(in srgb, #ec4899 30%, transparent);
}

.personal-badge {
  background: color-mix(in srgb, var(--color-brand) 15%, transparent);
  color: var(--color-brand-light);
  border: 1px solid color-mix(in srgb, var(--color-brand) 30%, transparent);
}

.grant-badge {
  background: color-mix(in srgb, #f59e0b 12%, transparent);
  color: #f59e0b;
  border: 1px solid color-mix(in srgb, #f59e0b 30%, transparent);
}

.grant-link {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 0.8rem;
  font-weight: 600;
  color: #f59e0b;
  text-decoration: none;
  margin-top: 6px;
  transition: opacity 0.15s;
}

.grant-link:hover { opacity: 0.75; text-decoration: underline; }

.detail-header h1 {
  font-size: 1.8rem;
  font-weight: 800;
  color: var(--color-text-primary);
  margin: 0 0 6px;
  letter-spacing: -0.02em;
}

.client-name {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 0.875rem;
  color: var(--color-text-secondary);
  margin: 0 0 2px;
}

.header-actions {
  display: flex;
  gap: 8px;
  flex-shrink: 0;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.btn-outline {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  border-radius: 8px;
  border: 1px solid var(--color-border-light);
  background: var(--color-bg-elevated);
  color: var(--color-text-secondary);
  font-size: 0.8rem;
  font-weight: 600;
  font-family: inherit;
  cursor: pointer;
  transition: all 0.15s;
}

.btn-outline:hover {
  border-color: var(--color-brand);
  color: var(--color-brand-light);
}

.btn-outline.delete { padding: 8px 10px; }

.btn-outline.delete:hover {
  border-color: var(--color-rejected);
  color: var(--color-rejected);
}

/* Dates strip */
.dates-strip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 12px 18px;
  border-radius: 12px;
  border: 1px solid;
  margin-bottom: 20px;
}

.dates-strip.ok {
  background: color-mix(in srgb, var(--color-active) 8%, transparent);
  border-color: color-mix(in srgb, var(--color-active) 25%, transparent);
}

.dates-strip.warning {
  background: color-mix(in srgb, var(--color-pending) 8%, transparent);
  border-color: color-mix(in srgb, var(--color-pending) 30%, transparent);
}

.dates-strip.critical,
.dates-strip.overdue {
  background: color-mix(in srgb, var(--color-rejected) 8%, transparent);
  border-color: color-mix(in srgb, var(--color-rejected) 30%, transparent);
}

.dates-strip.neutral {
  background: var(--color-bg-card);
  border-color: var(--color-border);
}

.dates-left {
  display: flex;
  align-items: center;
  gap: 20px;
  flex-wrap: wrap;
}

.date-chip {
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--color-text-primary);
}

.date-chip.editable {
  position: relative;
  display: inline-flex;
  align-items: baseline;
  gap: 4px;
  padding: 2px 6px;
  margin: -2px -6px;
  border-radius: 6px;
  cursor: pointer;
  transition: background 0.15s;
}
.date-chip.editable:hover { background: color-mix(in srgb, var(--color-text-primary) 7%, transparent); }
.date-edit-icon { opacity: 0.45; align-self: center; }
.date-chip.editable:hover .date-edit-icon { opacity: 0.9; }

/* Invisible native picker over the chip */
.date-input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  border: 0;
  padding: 0;
  cursor: pointer;
  font-size: 16px;
}
.date-input::-webkit-calendar-picker-indicator {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  cursor: pointer;
}

.date-lbl {
  font-size: 0.68rem;
  font-weight: 600;
  color: var(--color-text-muted);
  text-transform: uppercase;
  letter-spacing: 0.06em;
  margin-right: 4px;
}

.countdown-days {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 0.95rem;
  font-weight: 800;
  color: var(--color-text-primary);
}

.countdown-days.muted {
  font-size: 0.85rem;
  font-weight: 700;
  color: #06b6d4;
}

.detail-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}

.card {
  background: var(--color-bg-card);
  border: 1px solid var(--color-border);
  border-radius: 14px;
  padding: 20px;
  min-width: 0;
  transition: border-color 0.15s;
}

.card:hover { border-color: var(--color-border-light); }

.spin { animation: spin 0.8s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }

@media (max-width: 767px) {
  .detail-page { padding: 16px; overflow-x: hidden; }
  .detail-grid { grid-template-columns: minmax(0, 1fr); gap: 12px; }
  .card { padding: 16px; }
  .detail-header { flex-direction: column; gap: 12px; }
  .header-actions { justify-content: flex-start; gap: 6px; }
  .detail-header h1 { font-size: 1.3rem; }
  .dates-strip { flex-direction: column; align-items: flex-start; gap: 8px; }
  .btn-label { display: none; }
}

.back-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  margin-right: 4px;
  border-radius: 8px;
  border: 1px solid var(--color-border);
  background: var(--color-bg-elevated);
  color: var(--color-text-secondary);
  cursor: pointer;
  transition: all 0.15s;
}
.back-btn:hover { border-color: var(--color-brand); color: var(--color-brand-light); }

.crumb-title { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }

.mobile-tabs { display: none; }

@media (max-width: 767px) {
  .mobile-tabs {
    display: flex;
    gap: 4px;
    position: sticky;
    top: env(safe-area-inset-top);
    z-index: 20;
    margin: 0 -16px 12px;
    padding: 8px 16px;
    background: color-mix(in srgb, var(--color-bg-base) 92%, transparent);
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);
    border-bottom: 1px solid var(--color-border);
    overflow-x: auto;
  }
  .mtab {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    padding: 8px 6px;
    border-radius: 8px;
    border: 1px solid transparent;
    background: transparent;
    color: var(--color-text-muted);
    font-size: 0.75rem;
    font-weight: 600;
    font-family: inherit;
    white-space: nowrap;
    cursor: pointer;
  }
  .mtab.active {
    background: color-mix(in srgb, var(--color-brand) 15%, transparent);
    border-color: color-mix(in srgb, var(--color-brand) 30%, transparent);
    color: var(--color-brand-light);
  }
  .mtab-count {
    font-size: 0.62rem;
    padding: 0 5px;
    border-radius: 99px;
    background: var(--color-bg-elevated);
  }
  .card.m-hidden { display: none; }
}
</style>
