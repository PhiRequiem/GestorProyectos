<template>
  <div class="dashboard">
    <div class="dash-header">
      <div class="header-text">
        <h1>Proyectos</h1>
        <p>{{ summaryLine }}</p>
      </div>
      <div class="header-btns">
        <RouterLink to="/archive" class="btn-outline-sm" title="Proyectos cerrados y no aprobados">
          <Archive :size="15" />
          <span class="btn-label">Archivo</span>
        </RouterLink>
        <button class="btn-outline-sm" @click="exportCSV" title="Exportar a CSV">
          <Download :size="15" />
          <span class="btn-label">Exportar</span>
        </button>
        <button class="btn-new" title="Nuevo proyecto (N)" @click="openNewProject()">
          <Plus :size="16" />
          Nuevo proyecto
        </button>
      </div>
    </div>

    <!-- Pipeline: cada tarjeta filtra la tabla -->
    <div class="stats-grid">
      <button
        v-for="v in VIEWS"
        :key="v.value"
        class="stat-card"
        :class="{ selected: activeView === v.value && !isGlobalSearch }"
        :style="{ '--tone': v.color }"
        @click="selectView(v.value)"
      >
        <div class="stat-icon"><component :is="v.icon" :size="20" /></div>
        <div>
          <p class="stat-value">{{ viewCount(v.value) }}</p>
          <p class="stat-label">{{ v.label }}</p>
        </div>
      </button>
    </div>

    <!-- Finance bar: único lugar del dinero -->
    <div class="finance-bar">
      <div class="finance-item">
        <span class="fi-label">Total activo</span>
        <span class="fi-value">{{ money(totalRevenue) }}</span>
      </div>
      <div class="fi-sep"></div>
      <div class="finance-item">
        <span class="fi-label">Cobrado</span>
        <span class="fi-value collected">{{ money(totalCollected) }}</span>
      </div>
      <div class="fi-sep"></div>
      <div class="finance-item">
        <span class="fi-label">Por cobrar</span>
        <span class="fi-value pending">{{ money(totalPending) }}</span>
      </div>
      <template v-if="probonoCount">
        <div class="fi-sep"></div>
        <div class="finance-item">
          <span class="fi-label"><Heart :size="11" /> Pro bono</span>
          <span class="fi-value probono">{{ probonoCount }} proyecto{{ probonoCount !== 1 ? 's' : '' }}</span>
        </div>
      </template>
      <template v-if="grantsCount">
        <div class="fi-sep"></div>
        <div class="finance-item">
          <span class="fi-label"><Landmark :size="11" /> Grants en curso</span>
          <span class="fi-value grants">{{ money(grantsTotal) }} · {{ grantsCount }}</span>
        </div>
      </template>
      <div class="fi-progress">
        <div class="fi-bar" :style="{ width: collectedPct + '%' }"></div>
      </div>
    </div>

    <!-- Projects Table -->
    <div class="section-card">
      <div class="card-header">
        <h2>
          <LayoutList :size="16" />
          {{ isGlobalSearch ? 'Resultados' : currentView.label }}
          <span class="view-hint">{{ isGlobalSearch ? '' : currentView.hint }}</span>
        </h2>
        <div class="header-right">
          <div class="search-wrap">
            <Search :size="14" class="search-icon" />
            <input v-model="search" class="search-input" placeholder="Buscar proyecto, cliente u organismo..." />
          </div>
          <button
            class="grant-filter-btn"
            :class="{ active: grantOnly }"
            title="Mostrar solo grants"
            @click="grantOnly = !grantOnly"
          >
            <Landmark :size="14" /> Solo grants
          </button>
        </div>
      </div>

      <div v-if="isClientFilter" class="global-search-banner client-banner">
        <User :size="13" />
        Filtrando por cliente: <strong>{{ clientFilter }}</strong>
        <button @click="clientFilter = ''" class="clear-search">Limpiar <X :size="11" /></button>
      </div>

      <div v-if="isGlobalSearch" class="global-search-banner">
        <Search :size="13" />
        Buscando en todas las etapas (incluye archivo) — {{ filteredProjects.length }} resultado{{ filteredProjects.length !== 1 ? 's' : '' }}
        <button @click="search = ''" class="clear-search">Limpiar <X :size="11" /></button>
      </div>

      <div v-if="store.loading" class="loading-state">
        <Loader2 :size="24" class="spin" />
      </div>

      <div v-else-if="!filteredProjects.length" class="empty-state">
        <FolderOpen :size="32" />
        <p>{{ isGlobalSearch ? 'Sin resultados' : currentView.empty }}</p>
        <button v-if="!isGlobalSearch && (activeView === 'active' || activeView === 'proposal')" class="btn-new-sm" @click="openNewProject()">
          Nuevo proyecto
        </button>
      </div>

      <template v-else>
        <!-- Mobile cards -->
        <div class="mobile-cards">
          <div
            v-for="p in filteredProjects"
            :key="p.id + '-m'"
            class="mobile-card"
            @click="openProject(p)"
          >
            <div class="mc-top">
              <div class="mc-badges">
                <StatusBadge :project="p" />
                <span v-if="p.probono" class="probono-tag"><Heart :size="10" /></span>
                <span v-if="p.isPersonal" class="personal-tag">φ</span>
                <span v-if="p.isGrant" class="grant-tag"><Landmark :size="10" /> Grant</span>
              </div>
            </div>
            <p class="mc-title">{{ p.title }}</p>
            <p v-if="displayClient(p)" class="mc-client client-link" @click.stop="toggleClient(p)">{{ displayClient(p) }}</p>
            <div class="mc-footer">
              <span class="days-badge" :class="daysCls(p)">{{ daysText(p) }}</span>
              <span class="mc-amount">
                <span v-if="isUnpaid(p)" class="probono-amount">{{ p.probono ? 'Pro bono' : 'Propio' }}</span>
                <span v-else-if="p.priceUndefined && !p.totalAmount" class="undefined-amount">Por definir</span>
                <template v-else>
                  {{ money(p.totalAmount) }}
                  <span v-if="owes(p)" class="owes">falta {{ money(pendingOf(p)) }}</span>
                </template>
              </span>
              <PriorityBadge :priority="p.priority || 'medium'" />
            </div>
          </div>
        </div>

        <!-- Desktop table -->
        <div class="table-scroll">
        <table class="projects-table">
        <thead>
          <tr>
            <th @click="setSort('title')" class="sortable">
              <span class="th-inner">Proyecto <SortIcon field="title" /></span>
            </th>
            <th @click="setSort('client')" class="sortable">
              <span class="th-inner">Cliente <SortIcon field="client" /></span>
            </th>
            <th @click="setSort('daysLeft')" class="sortable">
              <span class="th-inner">Entrega <SortIcon field="daysLeft" /></span>
            </th>
            <th @click="setSort('totalAmount')" class="sortable">
              <span class="th-inner">Monto <SortIcon field="totalAmount" /></span>
            </th>
            <th @click="setSort('priority')" class="sortable">
              <span class="th-inner">Prioridad <SortIcon field="priority" /></span>
            </th>
            <th>Servicio</th>
            <th>Etapa</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="p in filteredProjects"
            :key="p.id"
            class="project-row"
            @click="openProject(p)"
          >
            <td class="td-title">
              <span class="title-text" :title="p.title">{{ p.title }}</span>
              <span v-if="p.probono" class="probono-tag" title="Pro bono"><Heart :size="10" /></span>
              <span v-if="p.isPersonal" class="personal-tag" title="Personal">φ</span>
              <span v-if="p.isGrant" class="grant-tag"><Landmark :size="10" /> Grant</span>
              <span class="content-indicators">
                <ListTodo v-if="p.todosCount > 0" :size="12" class="ind-icon" />
                <FileText v-if="p.notes?.trim()" :size="12" class="ind-icon" />
                <FolderOpen v-if="p.docsCount > 0" :size="12" class="ind-icon" />
              </span>
            </td>
            <td class="td-secondary">
              <span v-if="displayClient(p)" class="client-link" @click.stop="toggleClient(p)">
                {{ displayClient(p) }}
              </span>
            </td>
            <td class="td-secondary">
              <div class="due-cell">
                <span class="days-badge" :class="daysCls(p)">{{ daysText(p) }}</span>
                <span v-if="p.deliveryDate" class="due-date">{{ formatDate(p.deliveryDate) }}</span>
              </div>
            </td>
            <td class="td-amount">
              <span v-if="isUnpaid(p)" class="probono-amount">
                {{ p.probono ? 'Pro bono' : 'Propio' }}
              </span>
              <span v-else-if="p.priceUndefined && !p.totalAmount" class="undefined-amount">Por definir</span>
              <template v-else>
                <span>{{ money(p.totalAmount) }}</span>
                <span v-if="owes(p)" class="owes">falta {{ money(pendingOf(p)) }}</span>
              </template>
            </td>
            <td><PriorityBadge :priority="p.priority || 'medium'" /></td>
            <td><ServiceBadge v-if="p.serviceType" :service="p.serviceType" /></td>
            <td><StatusBadge :project="p" /></td>
          </tr>
        </tbody>
      </table>
      </div>
      </template>
    </div>

  </div>
</template>

<script setup>
import { ref, computed, h } from 'vue'
import { storeToRefs } from 'pinia'
import {
  Plus, Briefcase, Lightbulb, PackageCheck, AlertTriangle,
  LayoutList, FolderOpen, Loader2,
  ArrowUp, ArrowDown, ArrowUpDown, Heart, Search, X, User,
  ListTodo, FileText, Download, Landmark, Archive,
} from 'lucide-vue-next'
import { useRoute, useRouter, RouterLink } from 'vue-router'
import { useProjectsStore } from '@/stores/projects'
import { useToast } from '@/composables/useToast'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import PriorityBadge from '@/components/ui/PriorityBadge.vue'
import ServiceBadge from '@/components/ui/ServiceBadge.vue'
import { useUi } from '@/composables/useUi'
import {
  projectStage, stageLabel, isUnpaid, isBillable, collectedOf, pendingOf, displayClient, money,
} from '@/utils/project'
import { formatDate, daysShort, urgencyClass, daysUntil, toMillis } from '@/utils/dates'

const route = useRoute()
const router = useRouter()
const store = useProjectsStore()
const toast = useToast()
const { openNewProject } = useUi()
const { projects } = storeToRefs(store)

// ── URL-backed state: back/forward, reload and links keep the same view ──
function queryRef(key, fallback = '') {
  return computed({
    get: () => (route.query[key] ?? fallback),
    set: (v) => {
      const query = { ...route.query }
      if (v === fallback || v === '' || v === false) delete query[key]
      else query[key] = String(v)
      router.replace({ query })
    },
  })
}
const activeView = queryRef('view', 'active')
const search = queryRef('q')
const clientFilter = queryRef('client')
const grantsParam = queryRef('grants')
const grantOnly = computed({
  get: () => grantsParam.value === '1',
  set: (v) => { grantsParam.value = v ? '1' : '' },
})

// ── Views (pipeline) ──
const VIEWS = [
  { value: 'proposal', label: 'Propuestas', hint: 'esperando aprobación', icon: Lightbulb, color: 'var(--color-pending)', empty: 'No hay propuestas pendientes' },
  { value: 'active', label: 'En curso', hint: 'trabajo por entregar', icon: Briefcase, color: 'var(--color-active)', empty: 'No hay proyectos en curso' },
  { value: 'closing', label: 'Por cerrar', hint: 'entregados: cobrar y cerrar', icon: PackageCheck, color: '#06b6d4', empty: 'Nada pendiente de cerrar' },
  { value: 'urgent', label: 'Urgentes (≤ 3 días)', hint: 'entregas o deadlines vencidos o en 3 días', icon: AlertTriangle, color: 'var(--color-rejected)', empty: 'Sin entregas urgentes' },
]
const currentView = computed(() => VIEWS.find((v) => v.value === activeView.value) ?? VIEWS[1])

const stageOf = (p) => projectStage(p)
const isUrgent = (p) => {
  const s = stageOf(p)
  if (s !== 'active' && s !== 'proposal') return false
  const d = daysUntil(p.deliveryDate)
  return d !== null && d <= 3
}

function inView(p, view) {
  if (view === 'urgent') return isUrgent(p)
  return stageOf(p) === view
}

function viewCount(view) {
  return projects.value.filter((p) => inView(p, view)).length
}

function selectView(view) {
  const query = { ...route.query }
  delete query.q
  if (view === 'active') delete query.view
  else query.view = view
  router.replace({ query })
}

// ── Header ──
const summaryLine = computed(() => {
  const u = viewCount('urgent')
  const c = viewCount('closing')
  const parts = []
  if (u) parts.push(`${u} entrega${u !== 1 ? 's' : ''} urgente${u !== 1 ? 's' : ''}`)
  if (c) parts.push(`${c} por cerrar`)
  return parts.length ? `Tienes ${parts.join(' y ')}.` : 'Todo al día.'
})

// ── Finance (client billing only; grants tracked aside) ──
const liveProjects = computed(() => projects.value.filter((p) => p.status === 'active'))
const billableActive = computed(() => liveProjects.value.filter(isBillable))
const totalRevenue = computed(() => billableActive.value.reduce((sum, p) => sum + (p.totalAmount || 0), 0))
const totalCollected = computed(() => billableActive.value.reduce((sum, p) => sum + collectedOf(p), 0))
const totalPending = computed(() => billableActive.value.reduce((sum, p) => sum + pendingOf(p), 0))
const probonoCount = computed(() => liveProjects.value.filter((p) => p.probono).length)
const collectedPct = computed(() =>
  totalRevenue.value ? Math.min(100, Math.round((totalCollected.value / totalRevenue.value) * 100)) : 0
)

const liveGrants = computed(() => projects.value.filter((p) => p.isGrant && (p.status === 'active' || p.status === 'pending')))
const grantsCount = computed(() => liveGrants.value.length)
const grantsTotal = computed(() => liveGrants.value.reduce((sum, p) => sum + (p.totalAmount || 0), 0))

/** Show "falta $X" when something is partially paid or delivered but unpaid */
const owes = (p) => isBillable(p) && pendingOf(p) > 0 && (collectedOf(p) > 0 || stageOf(p) === 'closing')

// ── Row helpers ──
function daysText(p) {
  if (stageOf(p) === 'closing') return 'Entregado'
  return daysShort(p.deliveryDate)
}
function daysCls(p) {
  if (stageOf(p) === 'closing') return 'delivered'
  return urgencyClass(p.deliveryDate)
}

function toggleClient(p) {
  const c = displayClient(p)
  clientFilter.value = clientFilter.value === c ? '' : c
}

// ── Sorting (default: soonest deadline first) ──
const sortKey = ref('daysLeft')
const sortDir = ref('asc')

const SortIcon = (props) => {
  if (sortKey.value !== props.field) return h(ArrowUpDown, { size: 12, style: 'opacity:0.3' })
  return sortDir.value === 'asc' ? h(ArrowUp, { size: 12 }) : h(ArrowDown, { size: 12 })
}

function setSort(key) {
  if (sortKey.value === key) {
    sortDir.value = sortDir.value === 'asc' ? 'desc' : 'asc'
  } else {
    sortKey.value = key
    sortDir.value = 'asc'
  }
}

const PRIORITY_ORDER = { high: 3, medium: 2, low: 1 }

function sortValue(p, key) {
  switch (key) {
    case 'daysLeft': return toMillis(p.deliveryDate, Infinity)
    case 'priority': return PRIORITY_ORDER[p.priority] ?? 0
    case 'totalAmount': return p.totalAmount || 0
    case 'client': return displayClient(p).toLowerCase()
    default: return String(p[key] ?? '').toLowerCase()
  }
}

// ── Filtering ──
const isGlobalSearch = computed(() => search.value.trim().length > 0)
const isClientFilter = computed(() => clientFilter.value.length > 0)

const filteredProjects = computed(() => {
  const q = search.value.toLowerCase().trim()
  let list

  if (q) {
    list = projects.value.filter((p) =>
      [p.title, p.client, p.funder].some((v) => v?.toLowerCase().includes(q))
    )
  } else {
    list = projects.value.filter((p) => inView(p, activeView.value))
  }

  if (clientFilter.value) list = list.filter((p) => displayClient(p) === clientFilter.value)
  if (grantOnly.value) list = list.filter((p) => p.isGrant)

  const dir = sortDir.value === 'asc' ? 1 : -1
  return [...list].sort((a, b) => {
    const va = sortValue(a, sortKey.value)
    const vb = sortValue(b, sortKey.value)
    if (va < vb) return -dir
    if (va > vb) return dir
    return 0
  })
})

// ── Actions ──
function openProject(p) {
  router.push(`/projects/${p.id}`)
}

function exportCSV() {
  const PRIORITY = { high: 'Alta', medium: 'Media', low: 'Baja' }
  const fmt = (v) => (v ? formatDate(v, 'numeric') : '')
  const rows = [
    ['Titulo', 'Cliente', 'Etapa', 'Prioridad', 'Servicio', 'Monto', 'Cobrado', 'Pendiente', 'Inicio', 'Entrega', 'Cierre', 'Pro Bono', 'Personal', 'Grant', 'URL grant', 'Organismo'],
    ...projects.value.map((p) => {
      const unpaid = isUnpaid(p)
      return [
        p.title,
        p.client,
        stageLabel(projectStage(p)),
        PRIORITY[p.priority] ?? '',
        p.serviceType ?? '',
        unpaid ? '' : (p.totalAmount ?? ''),
        unpaid ? '' : collectedOf(p),
        unpaid ? '' : pendingOf(p),
        fmt(p.startDate),
        fmt(p.deliveryDate),
        fmt(p.closedAt),
        p.probono ? 'Si' : '',
        p.isPersonal ? 'Si' : '',
        p.isGrant ? 'Si' : '',
        p.isGrant ? (p.grantUrl ?? '') : '',
        p.isGrant ? (p.funder ?? '') : '',
      ]
    }),
  ]
  const csv = rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }))
  a.download = `phiprojects_${new Date().toISOString().split('T')[0]}.csv`
  a.click()
  toast.success('CSV exportado')
}
</script>

<style scoped>
.dashboard {
  padding: 32px;
  max-width: 1400px;
  margin: 0 auto;
}

.dash-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 28px;
  gap: 16px;
}

.header-text h1 {
  font-size: 1.6rem;
  font-weight: 800;
  color: var(--color-text-primary);
  margin: 0 0 4px;
  letter-spacing: -0.02em;
}

.header-text p {
  font-size: 0.875rem;
  color: var(--color-text-secondary);
  margin: 0;
}

.header-btns {
  display: flex;
  gap: 8px;
  align-items: center;
  flex-shrink: 0;
}

.btn-outline-sm {
  text-decoration: none;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 9px 14px;
  background: var(--color-bg-elevated);
  border: 1px solid var(--color-border-light);
  border-radius: 10px;
  color: var(--color-text-secondary);
  font-size: 0.875rem;
  font-weight: 600;
  font-family: inherit;
  cursor: pointer;
  transition: all 0.15s;
}

.btn-outline-sm:hover {
  border-color: var(--color-brand);
  color: var(--color-brand-light);
}

.btn-new {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 10px 18px;
  background: var(--color-brand);
  border: none;
  border-radius: 10px;
  color: white;
  font-size: 0.875rem;
  font-weight: 600;
  font-family: inherit;
  cursor: pointer;
  transition: background 0.15s;
  flex-shrink: 0;
}

.btn-new:hover { background: var(--color-brand-dark); }

.stats-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
  margin-bottom: 24px;
}

.stat-card {
  background: var(--color-bg-card);
  border: 1px solid var(--color-border);
  border-radius: 14px;
  padding: 20px;
  display: flex;
  align-items: center;
  gap: 16px;
  transition: border-color 0.15s;
}

.stat-card {
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  color: inherit;
}

.stat-card:hover { border-color: color-mix(in srgb, var(--tone) 45%, transparent); }

.stat-card.selected {
  border-color: color-mix(in srgb, var(--tone) 60%, transparent);
  background: color-mix(in srgb, var(--tone) 7%, var(--color-bg-card));
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--tone) 30%, transparent);
}

.stat-icon {
  width: 44px;
  height: 44px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  background: color-mix(in srgb, var(--tone) 15%, transparent);
  color: var(--tone);
}

.stat-value {
  font-size: 1.5rem;
  font-weight: 800;
  color: var(--color-text-primary);
  margin: 0;
  letter-spacing: -0.02em;
}

.stat-label {
  font-size: 0.75rem;
  color: var(--color-text-secondary);
  margin: 0;
  font-weight: 500;
}

.finance-bar {
  display: flex;
  align-items: center;
  gap: 0;
  background: var(--color-bg-card);
  border: 1px solid var(--color-border);
  border-radius: 12px;
  padding: 14px 24px;
  margin-bottom: 20px;
  position: relative;
  overflow: hidden;
}

.finance-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1;
}

.fi-sep {
  width: 1px;
  height: 32px;
  background: var(--color-border);
  margin: 0 24px;
  flex-shrink: 0;
}

.fi-label {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 0.7rem;
  font-weight: 600;
  color: var(--color-text-muted);
  text-transform: uppercase;
  letter-spacing: 0.06em;
}

.fi-value {
  font-size: 1.1rem;
  font-weight: 800;
  letter-spacing: -0.02em;
}

.fi-value.collected { color: var(--color-active); }
.fi-value.pending   { color: var(--color-pending); }
.fi-value.probono   { color: #ec4899; font-size: 0.95rem; }
.fi-value.grants    { color: #f59e0b; font-size: 0.95rem; }

.fi-progress {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  height: 3px;
  background: var(--color-border);
}

.fi-bar {
  height: 100%;
  background: linear-gradient(90deg, var(--color-active), #34d399);
  transition: width 0.6s ease;
}

.header-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.search-wrap {
  position: relative;
  display: flex;
  align-items: center;
}

.search-icon {
  position: absolute;
  left: 9px;
  color: var(--color-text-muted);
  pointer-events: none;
}

.search-input {
  background: var(--color-bg-elevated);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  color: var(--color-text-primary);
  padding: 6px 10px 6px 30px;
  font-size: 0.8rem;
  font-family: inherit;
  outline: none;
  width: 200px;
  transition: border-color 0.15s, width 0.2s;
}

.search-input:focus {
  border-color: var(--color-brand);
  width: 240px;
}

.section-card {
  background: var(--color-bg-card);
  border: 1px solid var(--color-border);
  border-radius: 14px;
  overflow: hidden;
}

.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 18px 24px;
  border-bottom: 1px solid var(--color-border);
  gap: 16px;
  flex-wrap: wrap;
}

.card-header h2 {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 0.9rem;
  font-weight: 700;
  color: var(--color-text-primary);
  margin: 0;
}

.loading-state,
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 48px 24px;
  color: var(--color-text-muted);
  font-size: 0.875rem;
}

.btn-new-sm {
  padding: 8px 16px;
  background: var(--color-brand);
  border: none;
  border-radius: 8px;
  color: white;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
  font-family: inherit;
}

.table-scroll {
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
}

.projects-table {
  width: 100%;
  min-width: 720px;
  border-collapse: collapse;
}

.projects-table thead tr {
  border-bottom: 1px solid var(--color-border);
}

.projects-table th {
  padding: 10px 20px;
  text-align: left;
  font-size: 0.7rem;
  font-weight: 600;
  color: var(--color-text-muted);
  text-transform: uppercase;
  letter-spacing: 0.06em;
  white-space: nowrap;
  user-select: none;
}

.projects-table th.sortable {
  cursor: pointer;
  display: table-cell;
}

.projects-table th.sortable:hover {
  color: var(--color-text-secondary);
}

th.sortable {
  cursor: pointer;
}

th.sortable:hover { color: var(--color-text-secondary); }

.th-inner {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.project-row {
  cursor: pointer;
  border-bottom: 1px solid var(--color-border);
  transition: background 0.1s;
}

.project-row:last-child { border-bottom: none; }

.project-row:hover { background: var(--color-bg-elevated); }

.project-row.row-selected {
  background: color-mix(in srgb, var(--color-brand) 8%, transparent);
}

.project-row td {
  padding: 12px 20px;
  font-size: 0.8rem;
  vertical-align: middle;
}

.td-title {
  font-weight: 700;
  color: var(--color-text-primary);
  white-space: nowrap;
  display: flex;
  align-items: center;
  gap: 6px;
}

.title-text {
  max-width: clamp(120px, 18vw, 220px);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.content-indicators {
  display: flex;
  align-items: center;
  gap: 3px;
  margin-left: 2px;
}

.ind-icon {
  color: var(--color-text-muted);
  flex-shrink: 0;
}

.probono-tag {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 0.65rem;
  font-weight: 700;
  color: #ec4899;
  background: color-mix(in srgb, #ec4899 12%, transparent);
  padding: 1px 6px;
  border-radius: 99px;
}

.probono-amount {
  font-size: 0.72rem;
  font-weight: 700;
  color: #ec4899;
}

.grant-tag {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 0.65rem;
  font-weight: 700;
  color: #f59e0b;
  background: color-mix(in srgb, #f59e0b 12%, transparent);
  padding: 1px 6px;
  border-radius: 99px;
}

.grant-filter-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 7px 12px;
  border-radius: 8px;
  border: 1px solid var(--color-border);
  background: var(--color-bg-elevated);
  color: var(--color-text-secondary);
  font-size: 0.8rem;
  font-weight: 600;
  font-family: inherit;
  cursor: pointer;
  transition: all 0.15s;
  flex-shrink: 0;
}

.grant-filter-btn:hover {
  border-color: color-mix(in srgb, #f59e0b 50%, transparent);
  color: #f59e0b;
}

.grant-filter-btn.active {
  border-color: color-mix(in srgb, #f59e0b 50%, transparent);
  background: color-mix(in srgb, #f59e0b 12%, transparent);
  color: #f59e0b;
}

.client-link {
  cursor: pointer;
  border-radius: 4px;
  padding: 1px 4px;
  margin: -1px -4px;
  transition: all 0.15s;
}

.client-link:hover {
  background: color-mix(in srgb, var(--color-brand) 12%, transparent);
  color: var(--color-brand-light);
}

.client-banner {
  background: color-mix(in srgb, #06b6d4 6%, transparent);
}

.global-search-banner {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 24px;
  font-size: 0.78rem;
  color: var(--color-text-secondary);
  background: color-mix(in srgb, var(--color-brand) 6%, transparent);
  border-bottom: 1px solid var(--color-border);
}

.clear-search {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  margin-left: auto;
  background: transparent;
  border: 1px solid var(--color-border);
  border-radius: 6px;
  color: var(--color-text-muted);
  font-size: 0.72rem;
  padding: 2px 8px;
  cursor: pointer;
  font-family: inherit;
  transition: all 0.15s;
}

.clear-search:hover {
  border-color: var(--color-brand);
  color: var(--color-brand-light);
}

.undefined-amount {
  font-size: 0.72rem;
  font-weight: 600;
  color: var(--color-text-muted);
  font-style: italic;
}

.personal-tag {
  display: inline-flex;
  align-items: center;
  font-size: 0.65rem;
  font-weight: 700;
  color: var(--color-brand-light);
  background: color-mix(in srgb, var(--color-brand) 15%, transparent);
  border: 1px solid color-mix(in srgb, var(--color-brand) 30%, transparent);
  padding: 1px 6px;
  border-radius: 99px;
  font-family: Georgia, serif;
  letter-spacing: 0.03em;
}

.td-secondary { color: var(--color-text-secondary); white-space: nowrap; }

.td-amount {
  font-weight: 700;
  color: var(--color-text-primary);
  white-space: nowrap;
}

.days-badge {
  display: inline-block;
  padding: 3px 8px;
  border-radius: 6px;
  font-size: 0.72rem;
  font-weight: 700;
  white-space: nowrap;
}

.days-badge.neutral { color: var(--color-text-muted); }
.days-badge.ok      { background: color-mix(in srgb, var(--color-active) 12%, transparent); color: var(--color-active); }
.days-badge.warning { background: color-mix(in srgb, var(--color-pending) 15%, transparent); color: var(--color-pending); }
.days-badge.critical{ background: color-mix(in srgb, var(--color-rejected) 15%, transparent); color: var(--color-rejected); }
.days-badge.delivered { background: color-mix(in srgb, #06b6d4 12%, transparent); color: #06b6d4; }
.days-badge.overdue { background: color-mix(in srgb, var(--color-rejected) 20%, transparent); color: var(--color-rejected); font-weight: 800; }


.spin { animation: spin 0.8s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }

/* ── Responsive ── */
.mobile-cards { display: none; }

@media (max-width: 767px) {
  .dashboard { padding: 16px; }

  .stats-grid { grid-template-columns: 1fr 1fr; gap: 10px; }
  .stat-card { padding: 14px; gap: 10px; }
  .stat-icon { width: 36px; height: 36px; }
  .stat-value { font-size: 1.2rem; }

  .finance-bar { flex-wrap: wrap; gap: 12px; padding: 12px 16px; }
  .fi-sep { display: none; }
  .finance-item { flex: 1; min-width: 100px; }

  .dash-header { flex-direction: column; gap: 12px; }
  .dash-header h1 { font-size: 1.3rem; }
  .header-btns { width: 100%; }
  .btn-new { flex: 1; justify-content: center; }
  .btn-outline-sm .btn-label { display: none; }
  .btn-outline-sm { padding: 9px; }

  .card-header { flex-direction: column; align-items: flex-start; gap: 10px; }
  .header-right { width: 100%; }
  .search-input { width: 100%; }
  .search-input:focus { width: 100%; }

  .mobile-cards { display: flex; flex-direction: column; gap: 0; }
  .table-scroll { display: none; }
}

.mobile-card {
  padding: 14px 16px;
  border-bottom: 1px solid var(--color-border);
  cursor: pointer;
  transition: background 0.1s;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.mobile-card:last-child { border-bottom: none; }
.mobile-card:active { background: var(--color-bg-elevated); }

.mc-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.mc-badges {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}

.mc-title {
  font-size: 0.9rem;
  font-weight: 700;
  color: var(--color-text-primary);
  margin: 0;
}

.mc-client {
  font-size: 0.78rem;
  color: var(--color-text-secondary);
  margin: 0;
}

.mc-footer {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.mc-amount {
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--color-text-primary);
  margin-left: auto;
}

@media (min-width: 768px) and (max-width: 1023px) {
  .dashboard { padding: 20px; }
  .stats-grid { grid-template-columns: 1fr 1fr; }
}
.view-hint {
  font-size: 0.75rem;
  font-weight: 500;
  color: var(--color-text-muted);
}

.due-cell {
  display: flex;
  align-items: center;
  gap: 8px;
}

.due-date {
  font-size: 0.75rem;
  color: var(--color-text-muted);
}

.owes {
  display: block;
  font-size: 0.68rem;
  font-weight: 600;
  color: var(--color-pending);
}

.mc-amount .owes { display: inline; margin-left: 4px; }
</style>
