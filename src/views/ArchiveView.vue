<template>
  <div class="archive-page">
    <div class="page-header">
      <div>
        <h1><Archive :size="22" /> Archivo</h1>
        <p>Proyectos cerrados y propuestas que no se aprobaron.</p>
      </div>
      <div class="search-wrap">
        <Search :size="14" class="search-icon" />
        <input v-model="search" class="search-input" placeholder="Buscar en el archivo..." />
      </div>
    </div>

    <!-- Resumen anual (solo cerrados) -->
    <div v-if="activeTab === 'archived' && yearSummaries.length && !search" class="year-summaries">
      <div v-for="ys in yearSummaries" :key="ys.year" class="year-card">
        <span class="year-label">{{ ys.year }}</span>
        <div class="year-stats">
          <div class="ys-stat">
            <span class="ys-val">{{ ys.count }}</span>
            <span class="ys-lbl">cerrado{{ ys.count !== 1 ? 's' : '' }}</span>
          </div>
          <div class="ys-sep"></div>
          <div class="ys-stat">
            <span class="ys-val green">{{ money(ys.revenue) }}</span>
            <span class="ys-lbl">facturado a clientes</span>
          </div>
          <template v-if="ys.grants">
            <div class="ys-sep"></div>
            <div class="ys-stat">
              <span class="ys-val amber">{{ money(ys.grantsAmount) }}</span>
              <span class="ys-lbl">{{ ys.grants }} grant{{ ys.grants !== 1 ? 's' : '' }}</span>
            </div>
          </template>
          <template v-if="ys.probono">
            <div class="ys-sep"></div>
            <div class="ys-stat">
              <span class="ys-val pink">{{ ys.probono }}</span>
              <span class="ys-lbl">pro bono</span>
            </div>
          </template>
        </div>
      </div>
    </div>

    <div class="filter-bar">
      <button
        v-for="tab in tabs"
        :key="tab.value"
        class="tab-btn"
        :class="{ active: activeTab === tab.value }"
        @click="activeTab = tab.value"
      >
        {{ tab.label }}
        <span class="tab-count">{{ countByStatus(tab.value) }}</span>
      </button>
    </div>

    <div v-if="store.loading" class="loading-state">
      <Loader2 :size="24" class="spin" />
    </div>

    <div v-else-if="!filteredProjects.length" class="empty-state">
      <FolderOpen :size="36" />
      <p>{{ search ? 'Sin resultados.' : 'No hay proyectos en esta categoría.' }}</p>
    </div>

    <div v-else class="projects-grid">
      <div
        v-for="p in filteredProjects"
        :key="p.id"
        class="archive-card"
        @click="router.push(`/projects/${p.id}`)"
      >
        <div class="card-top">
          <StatusBadge :project="p" />
          <ServiceBadge v-if="p.serviceType" :service="p.serviceType" />
          <span v-if="p.isGrant" class="kind-tag amber">Grant</span>
          <span v-else-if="p.probono" class="kind-tag pink">Pro bono</span>
          <span v-else-if="p.isPersonal" class="kind-tag brand">φ Personal</span>
        </div>

        <h3>{{ p.title }}</h3>
        <p class="client">{{ displayClient(p) }}</p>

        <div class="card-stats">
          <div class="stat">
            <span class="stat-lbl">{{ amountLabel(p) }}</span>
            <span class="stat-val" :class="{ pink: p.probono, amber: p.isGrant }">{{ amountValue(p) }}</span>
          </div>
          <div class="stat">
            <span class="stat-lbl">{{ p.status === 'not_approved' ? 'Fecha' : 'Cierre' }}</span>
            <span class="stat-val">{{ formatDate(p.closedAt || p.updatedAt, 'month') }}</span>
          </div>
        </div>

        <div class="card-footer" @click.stop>
          <ProjectActions :project="p" compact />
          <button class="del-btn" title="Eliminar permanentemente" @click="confirmDelete(p)">
            <Trash2 :size="13" />
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { Archive, FolderOpen, Loader2, Trash2, Search } from 'lucide-vue-next'
import { useProjectsStore } from '@/stores/projects'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import ServiceBadge from '@/components/ui/ServiceBadge.vue'
import ProjectActions from '@/components/projects/ProjectActions.vue'
import { useToast } from '@/composables/useToast'
import { useConfirm } from '@/composables/useConfirm'
import { isBillable, isUnpaid, displayClient, money } from '@/utils/project'
import { toDate, formatDate, toMillis } from '@/utils/dates'

const router = useRouter()
const store = useProjectsStore()
const { projects } = storeToRefs(store)
const activeTab = ref('archived')
const search = ref('')
const toast = useToast()
const { confirm } = useConfirm()

const tabs = [
  { label: 'Cerrados', value: 'archived' },
  { label: 'No aprobadas', value: 'not_approved' },
]

const filteredProjects = computed(() => {
  const q = search.value.toLowerCase().trim()
  return projects.value
    .filter((p) => p.status === activeTab.value)
    .filter((p) => !q || [p.title, p.client, p.funder].some((v) => v?.toLowerCase().includes(q)))
    .sort((a, b) => toMillis(b.closedAt || b.updatedAt) - toMillis(a.closedAt || a.updatedAt))
})

const yearSummaries = computed(() => {
  const map = {}
  for (const p of projects.value.filter((x) => x.status === 'archived')) {
    const d = toDate(p.closedAt ?? p.updatedAt)
    const year = d ? d.getFullYear() : 'Sin fecha'
    if (!map[year]) map[year] = { year, count: 0, revenue: 0, probono: 0, grants: 0, grantsAmount: 0 }
    const y = map[year]
    y.count++
    if (p.isGrant) { y.grants++; y.grantsAmount += p.totalAmount || 0 }
    else if (p.probono) y.probono++
    else if (isBillable(p)) y.revenue += p.totalAmount || 0
  }
  return Object.values(map).sort((a, b) => {
    if (a.year === 'Sin fecha') return 1
    if (b.year === 'Sin fecha') return -1
    return b.year - a.year
  })
})

function amountLabel(p) {
  if (p.isGrant) return p.status === 'not_approved' ? 'Solicitado' : 'Grant'
  if (isUnpaid(p)) return 'Tipo'
  return p.status === 'not_approved' ? 'Cotizado' : 'Facturado'
}

function amountValue(p) {
  if (!p.isGrant && p.probono) return 'Pro bono'
  if (!p.isGrant && p.isPersonal) return 'Propio'
  if (p.priceUndefined && !p.totalAmount) return 'Por definir'
  return money(p.totalAmount)
}

function countByStatus(status) {
  return projects.value.filter((p) => p.status === status).length
}

async function confirmDelete(p) {
  const ok = await confirm(`¿Eliminar permanentemente "${p.title}"? No se puede deshacer.`, { danger: true })
  if (!ok) return
  await store.deleteProject(p.id)
  toast.success('Proyecto eliminado')
}
</script>

<style scoped>
.archive-page {
  padding: 32px;
  max-width: 1200px;
  margin: 0 auto;
}

.page-header {
  margin-bottom: 20px;
}

.page-header h1 {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 1.5rem;
  font-weight: 800;
  color: var(--color-text-primary);
  margin: 0 0 4px;
  letter-spacing: -0.02em;
}

.page-header p {
  font-size: 0.875rem;
  color: var(--color-text-secondary);
  margin: 0;
}

/* Year summaries */
.year-summaries {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 20px;
}

.year-card {
  display: flex;
  align-items: center;
  gap: 20px;
  padding: 12px 20px;
  background: var(--color-bg-card);
  border: 1px solid var(--color-border);
  border-radius: 10px;
}

.year-label {
  font-size: 1rem;
  font-weight: 800;
  color: var(--color-text-primary);
  letter-spacing: -0.02em;
  min-width: 48px;
}

.year-stats {
  display: flex;
  align-items: center;
  gap: 12px;
}

.ys-stat {
  display: flex;
  align-items: center;
  gap: 5px;
}

.ys-val {
  font-size: 0.9rem;
  font-weight: 700;
  color: var(--color-text-primary);
}

.ys-val.green { color: var(--color-active); }
.ys-val.pink  { color: #ec4899; }

.ys-lbl {
  font-size: 0.75rem;
  color: var(--color-text-muted);
}

.ys-sep {
  width: 1px;
  height: 16px;
  background: var(--color-border);
}

/* Filter */
.filter-bar {
  display: flex;
  gap: 4px;
  margin-bottom: 20px;
}

.tab-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 14px;
  border-radius: 8px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--color-text-muted);
  font-size: 0.8rem;
  font-weight: 500;
  font-family: inherit;
  cursor: pointer;
  transition: all 0.15s;
}

.tab-btn:hover { color: var(--color-text-secondary); }

.tab-btn.active {
  background: color-mix(in srgb, var(--color-brand) 15%, transparent);
  color: var(--color-brand-light);
  border-color: color-mix(in srgb, var(--color-brand) 30%, transparent);
}

.tab-count {
  background: var(--color-bg-elevated);
  border-radius: 99px;
  padding: 0 6px;
  font-size: 0.7rem;
  font-weight: 700;
}

.loading-state,
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 64px 24px;
  color: var(--color-text-muted);
  font-size: 0.875rem;
}

/* Cards */
.projects-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 16px;
}

.archive-card {
  background: var(--color-bg-card);
  border: 1px solid var(--color-border);
  border-radius: 14px;
  padding: 20px;
  cursor: pointer;
  transition: all 0.15s;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.archive-card:hover {
  border-color: var(--color-border-light);
  transform: translateY(-1px);
}

.card-top {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.probono-tag {
  font-size: 0.65rem;
  font-weight: 700;
  color: #ec4899;
  background: color-mix(in srgb, #ec4899 12%, transparent);
  padding: 1px 6px;
  border-radius: 99px;
}

.archive-card h3 {
  font-size: 0.95rem;
  font-weight: 700;
  color: var(--color-text-primary);
  margin: 0;
}

.client {
  font-size: 0.8rem;
  color: var(--color-text-secondary);
  margin: 0;
}

.card-stats {
  display: flex;
  gap: 20px;
  padding: 10px 0;
  border-top: 1px solid var(--color-border);
  border-bottom: 1px solid var(--color-border);
}

.stat { display: flex; flex-direction: column; gap: 2px; }

.stat-lbl {
  font-size: 0.68rem;
  font-weight: 600;
  color: var(--color-text-muted);
  text-transform: uppercase;
  letter-spacing: 0.06em;
}

.stat-val {
  font-size: 0.875rem;
  font-weight: 700;
  color: var(--color-text-primary);
}

.stat-val.pink { color: #ec4899; }

.card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.restore-btn {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 5px 12px;
  border-radius: 6px;
  border: 1px solid color-mix(in srgb, var(--color-active) 30%, transparent);
  background: color-mix(in srgb, var(--color-active) 8%, transparent);
  color: var(--color-active);
  font-size: 0.75rem;
  font-weight: 600;
  font-family: inherit;
  cursor: pointer;
  transition: all 0.15s;
}

.restore-btn:hover {
  background: color-mix(in srgb, var(--color-active) 15%, transparent);
}

.del-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 6px;
  border: 1px solid var(--color-border);
  background: transparent;
  color: var(--color-text-muted);
  cursor: pointer;
  transition: all 0.15s;
}

.del-btn:hover {
  border-color: var(--color-rejected);
  color: var(--color-rejected);
}

.spin { animation: spin 0.8s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }

@media (max-width: 767px) {
  .archive-page { padding: 16px; }
  .page-header h1 { font-size: 1.2rem; }
  .year-card { flex-direction: column; align-items: flex-start; gap: 8px; }
  .projects-grid { grid-template-columns: 1fr; }
}

.page-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.search-wrap { position: relative; display: flex; align-items: center; }
.search-icon { position: absolute; left: 9px; color: var(--color-text-muted); pointer-events: none; }
.search-input {
  background: var(--color-bg-elevated);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  color: var(--color-text-primary);
  padding: 7px 10px 7px 30px;
  font-size: 0.8rem;
  font-family: inherit;
  outline: none;
  width: 240px;
  transition: border-color 0.15s;
}
.search-input:focus { border-color: var(--color-brand); }

.ys-val.amber, .stat-val.amber { color: #f59e0b; }

.kind-tag {
  font-size: 0.65rem;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 99px;
}
.kind-tag.amber { color: #f59e0b; background: color-mix(in srgb, #f59e0b 12%, transparent); }
.kind-tag.pink  { color: #ec4899; background: color-mix(in srgb, #ec4899 12%, transparent); }
.kind-tag.brand { color: var(--color-brand-light); background: color-mix(in srgb, var(--color-brand) 15%, transparent); }

.card-footer { cursor: default; }

@media (max-width: 767px) {
  .search-wrap, .search-input { width: 100%; }
}
</style>
