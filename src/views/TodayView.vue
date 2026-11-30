<template>
  <div class="today">
    <header class="today-header">
      <div>
        <p class="today-date">{{ todayLabel }}</p>
        <h1>{{ greeting }}, {{ firstName }}</h1>
      </div>
      <button class="btn-new" title="Nuevo proyecto (N)" @click="openNewProject()">
        <Plus :size="16" /> <span>Proyecto</span>
      </button>
    </header>

    <!-- Captura rápida -->
    <form class="capture" @submit.prevent="capture">
      <CirclePlus :size="18" class="capture-icon" />
      <input
        v-model="captureText"
        class="capture-input"
        placeholder="Anota una tarea… (ej. «Llamar a Ana el viernes»)"
        enterkeyhint="done"
      />
    </form>
    <p v-if="captureParsed.text" class="capture-preview">
      → {{ tasks.defaultList?.name || 'Bandeja' }}<template v-if="capturePreview"> · {{ capturePreview }}</template>
    </p>

    <!-- Avisos -->
    <div v-if="showNotifBanner" class="notice">
      <Bell :size="15" />
      <span>Activa los avisos para enterarte de entregas y deadlines próximos.</span>
      <button class="notice-btn" @click="enableNotifications">Activar</button>
      <button class="notice-close" title="Ahora no" @click="dismissNotif"><X :size="14" /></button>
    </div>

    <!-- KPIs → llevan a la vista filtrada -->
    <div class="kpis">
      <RouterLink to="/projects?view=urgent" class="kpi" :class="{ alert: urgentProjects.length }">
        <AlertTriangle :size="16" />
        <strong>{{ urgentProjects.length }}</strong>
        <span>urgentes</span>
      </RouterLink>
      <RouterLink to="/projects" class="kpi">
        <Briefcase :size="16" />
        <strong>{{ countStage('active') }}</strong>
        <span>en curso</span>
      </RouterLink>
      <RouterLink to="/projects?view=proposal" class="kpi">
        <Lightbulb :size="16" />
        <strong>{{ countStage('proposal') }}</strong>
        <span>propuestas</span>
      </RouterLink>
      <RouterLink to="/projects?view=closing" class="kpi money">
        <Wallet :size="16" />
        <strong>{{ money(totalPending) }}</strong>
        <span>por cobrar</span>
      </RouterLink>
    </div>

    <div v-if="loading" class="loading"><Loader2 :size="24" class="spin" /></div>

    <div v-else class="today-grid">
      <!-- Columna principal -->
      <div class="col">
        <section class="block">
          <h2><CalendarClock :size="15" /> Entregas y deadlines <small>próximos 7 días</small></h2>
          <p v-if="!upcoming.length" class="empty">Nada vence esta semana. 🎉</p>
          <ul v-else class="rows">
            <li v-for="p in upcoming" :key="p.id">
              <RouterLink :to="`/projects/${p.id}`" class="row">
                <span class="days-badge" :class="urgencyClass(p.deliveryDate)">{{ daysShort(p.deliveryDate) }}</span>
                <span class="row-main">
                  <span class="row-title">{{ p.title }}</span>
                  <span class="row-sub">
                    <Landmark v-if="p.isGrant" :size="11" />
                    {{ displayClient(p) || '—' }} · {{ formatDate(p.deliveryDate, 'short') }}
                  </span>
                </span>
                <StatusBadge :project="p" />
              </RouterLink>
            </li>
          </ul>
        </section>

        <section class="block">
          <h2>
            <ListChecks :size="15" /> Tareas
            <RouterLink to="/tasks" class="h2-link">Ver todas</RouterLink>
          </h2>
          <p v-if="!taskGroups.length" class="empty">
            Sin tareas con fecha para esta semana. Escribe arriba «… mañana» o «… el viernes» para agendar una.
          </p>
          <div v-for="g in taskGroups" :key="g.key" class="task-group">
            <p class="group-label" :class="g.key">{{ g.label }}</p>
            <ul class="rows">
              <li v-for="t in g.items" :key="t.key" class="task-row">
                <button class="check" title="Completar" @click="completeItem(t)"><Check :size="11" /></button>
                <span class="row-main">
                  <span class="row-title">
                    <span v-if="t.priority === 'high'" class="prio">!</span>{{ t.text }}
                  </span>
                  <RouterLink :to="t.to" class="row-sub source">
                    <FolderOpen v-if="t.kind === 'project'" :size="11" />
                    <span v-else class="dot" :style="{ background: t.color }"></span>
                    {{ t.source }}<template v-if="g.key !== 'today'"> · {{ dueLabel(t.dueDate) }}</template>
                  </RouterLink>
                </span>
                <button v-if="g.key !== 'week'" class="snooze" title="Pasar a mañana" @click="postpone(t)">
                  <SkipForward :size="12" /> Mañana
                </button>
              </li>
            </ul>
          </div>
        </section>
      </div>

      <!-- Columna lateral -->
      <div class="col">
        <section class="block">
          <h2><Wallet :size="15" /> Por cobrar <small v-if="toCollect.length">{{ money(collectTotal) }}</small></h2>
          <p v-if="!toCollect.length" class="empty">Todo lo entregado está cobrado.</p>
          <ul v-else class="rows">
            <li v-for="p in toCollect" :key="p.id">
              <RouterLink :to="`/projects/${p.id}?tab=payments`" class="row">
                <span class="row-main">
                  <span class="row-title">{{ p.title }}</span>
                  <span class="row-sub">{{ displayClient(p) || '—' }} · {{ stageLabel(projectStage(p)) }}</span>
                </span>
                <span class="amount">{{ money(pendingOf(p)) }}</span>
              </RouterLink>
            </li>
          </ul>
        </section>

        <section class="block">
          <h2><Lightbulb :size="15" /> Propuestas sin respuesta</h2>
          <p v-if="!waiting.length" class="empty">No hay propuestas esperando.</p>
          <ul v-else class="rows">
            <li v-for="p in waiting" :key="p.id" class="row-wrap">
              <RouterLink :to="`/projects/${p.id}`" class="row">
                <span class="row-main">
                  <span class="row-title">{{ p.title }}</span>
                  <span class="row-sub">
                    <Landmark v-if="p.isGrant" :size="11" />
                    {{ displayClient(p) || '—' }}
                  </span>
                </span>
                <span
                  class="age"
                  :class="{ stale: p._age >= STALE_DAYS }"
                  :title="p._followed ? 'Días desde tu último seguimiento' : 'Días desde que la enviaste'"
                >
                  {{ p._followed ? 'seguimiento ' : '' }}{{ p._age === 0 ? 'hoy' : `hace ${p._age} d` }}
                </span>
              </RouterLink>
              <button
                class="follow-btn"
                :class="{ stale: p._age >= STALE_DAYS }"
                title="Ya di seguimiento (reinicia el contador)"
                @click="followUp(p)"
              >
                <MessageCircleReply :size="14" />
              </button>
            </li>
          </ul>
        </section>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { RouterLink } from 'vue-router'
import { storeToRefs } from 'pinia'
import {
  Plus, CirclePlus, Bell, X, AlertTriangle, Briefcase, Lightbulb, Wallet, Loader2,
  CalendarClock, Landmark, ListChecks, Check, FolderOpen, SkipForward, MessageCircleReply,
} from 'lucide-vue-next'
import { useAuthStore } from '@/stores/auth'
import { useProjectsStore } from '@/stores/projects'
import { useTasksStore } from '@/stores/tasks'
import { useToast } from '@/composables/useToast'
import { useUi } from '@/composables/useUi'
import { useNotifications } from '@/composables/useNotifications'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import { projectStage, stageLabel, isBillable, pendingOf, displayClient, money } from '@/utils/project'
import { daysUntil, daysShort, urgencyClass, formatDate, toMillis, toInputDate, inDays, dueLabel } from '@/utils/dates'
import { parseQuick, describeQuick } from '@/utils/quick'

const { user } = storeToRefs(useAuthStore())
const projectsStore = useProjectsStore()
const tasks = useTasksStore()
const toast = useToast()
const { openNewProject } = useUi()
const notifications = useNotifications()

const projects = computed(() => projectsStore.projects)
const loading = computed(() => projectsStore.loading && !projects.value.length)

// ── Header ──
const firstName = computed(() => {
  const name = user.value?.displayName || user.value?.email || ''
  return name.split(/[\s@]/)[0] || 'hola'
})
const greeting = computed(() => {
  const h = new Date().getHours()
  if (h < 12) return 'Buenos días'
  if (h < 19) return 'Buenas tardes'
  return 'Buenas noches'
})
const todayLabel = new Date().toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' })

// ── Projects ──
const stageOf = (p) => projectStage(p)
const countStage = (s) => projects.value.filter((p) => stageOf(p) === s).length
const workAhead = (p) => ['active', 'proposal'].includes(stageOf(p))

const upcoming = computed(() =>
  projects.value
    .filter((p) => workAhead(p) && p.deliveryDate && daysUntil(p.deliveryDate) <= 7)
    .sort((a, b) => toMillis(a.deliveryDate) - toMillis(b.deliveryDate))
)
const urgentProjects = computed(() => upcoming.value.filter((p) => daysUntil(p.deliveryDate) <= 3))

const billableLive = computed(() => projects.value.filter((p) => p.status === 'active' && isBillable(p)))
const totalPending = computed(() => billableLive.value.reduce((s, p) => s + pendingOf(p), 0))

// Delivered first, then partially paid in-progress work
const toCollect = computed(() =>
  billableLive.value
    .filter((p) => pendingOf(p) > 0 && (stageOf(p) === 'closing' || (p.milestonesCollected || p.advanceAmount)))
    .sort((a, b) => (stageOf(b) === 'closing') - (stageOf(a) === 'closing') || pendingOf(b) - pendingOf(a))
)
const collectTotal = computed(() => toCollect.value.reduce((s, p) => s + pendingOf(p), 0))

// Proposals awaiting a reply: days since sent, or since the last follow-up
const STALE_DAYS = 14
const waiting = computed(() =>
  projects.value
    .filter((p) => stageOf(p) === 'proposal')
    .map((p) => {
      const since = p.followUpAt || p.createdAt
      return { ...p, _age: since ? Math.max(0, -daysUntil(since)) : 0, _followed: !!p.followUpAt }
    })
    .sort((a, b) => b._age - a._age)
)

async function followUp(p) {
  const prev = p.followUpAt ?? null
  await projectsStore.updateProject(p.id, { followUpAt: toInputDate(new Date()) })
  toast.undoable(`Seguimiento anotado · ${p.title}`, () => projectsStore.updateProject(p.id, { followUpAt: prev }))
}

// ── Tasks: task lists + project tasks with a date, in one place ──
const dueItems = computed(() => [
  ...tasks.allTasks
    .filter((t) => !t.completed && t.dueDate)
    .map((t) => ({
      key: `l:${t.listId}:${t.id}`, kind: 'list', id: t.id, listId: t.listId,
      text: t.text, priority: t.priority, dueDate: t.dueDate,
      source: t.listName, color: t.listColor || '#6366f1', to: `/tasks?list=${t.listId}`,
    })),
  ...projectsStore.allTodos
    .filter((t) => !t.completed && t.dueDate)
    .map((t) => ({
      key: `p:${t.projectId}:${t.id}`, kind: 'project', id: t.id, projectId: t.projectId,
      text: t.text, priority: t.priority, dueDate: t.dueDate,
      source: t.projectTitle, to: `/projects/${t.projectId}`,
    })),
])

const taskGroups = computed(() => {
  const open = dueItems.value
  const groups = [
    { key: 'overdue', label: 'Vencidas', items: [] },
    { key: 'today', label: 'Hoy', items: [] },
    { key: 'week', label: 'Próximos 7 días', items: [] },
  ]
  for (const t of open) {
    const d = daysUntil(t.dueDate)
    if (d < 0) groups[0].items.push(t)
    else if (d === 0) groups[1].items.push(t)
    else if (d <= 7) groups[2].items.push(t)
  }
  const order = { high: 0, medium: 1, low: 2 }
  for (const g of groups) {
    g.items.sort((a, b) => toMillis(a.dueDate) - toMillis(b.dueDate) || (order[a.priority] ?? 3) - (order[b.priority] ?? 3))
  }
  return groups.filter((g) => g.items.length)
})

const setDone = (t, completed) => (t.kind === 'list'
  ? tasks.toggleTask(t.listId, t.id, completed)
  : projectsStore.toggleTodo(t.projectId, t.id, completed))
const setDue = (t, dueDate) => (t.kind === 'list'
  ? tasks.updateTask(t.listId, t.id, { dueDate })
  : projectsStore.updateTodo(t.projectId, t.id, { dueDate }))

async function completeItem(t) {
  await setDone(t, true)
  toast.undoable('Tarea completada', () => setDone(t, false))
}

async function postpone(t) {
  const prev = t.dueDate
  await setDue(t, inDays(1))
  toast.undoable('Pasada a mañana', () => setDue(t, prev))
}

// ── Quick capture ──
const captureText = ref('')
const captureParsed = computed(() => parseQuick(captureText.value))
const capturePreview = computed(() => describeQuick(captureParsed.value))

async function capture() {
  const text = captureText.value
  if (!parseQuick(text).text) return
  captureText.value = ''
  const res = await tasks.quickAdd(text)
  if (!res) return
  const when = res.dueDate ? ` · ${dueLabel(res.dueDate).toLowerCase()}` : ''
  toast.undoable(`Agregada a ${res.listName}${when}`, () => tasks.deleteTask(res.listId, res.id))
}

// ── Notifications opt-in (asked from a button, never on load) ──
const notifState = ref(typeof Notification !== 'undefined' ? Notification.permission : 'unsupported')
const notifDismissed = ref(localStorage.getItem('notifBannerDismissed') === '1')
const showNotifBanner = computed(() => notifState.value === 'default' && !notifDismissed.value)

async function enableNotifications() {
  notifState.value = await notifications.requestPermission()
  if (notifState.value === 'granted') {
    toast.success('Avisos activados')
    notifications.checkDeadlines(projects.value, { force: true })
  }
}
function dismissNotif() {
  notifDismissed.value = true
  localStorage.setItem('notifBannerDismissed', '1')
}
</script>

<style scoped>
.today {
  padding: 32px;
  max-width: 1200px;
  margin: 0 auto;
}

.today-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 18px;
}

.today-date {
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--color-text-muted);
  text-transform: capitalize;
  margin: 0 0 2px;
}

.today-header h1 {
  font-size: 1.6rem;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: var(--color-text-primary);
  margin: 0;
}

.btn-new {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 10px 16px;
  background: var(--color-brand);
  border: none;
  border-radius: 10px;
  color: white;
  font-size: 0.85rem;
  font-weight: 600;
  font-family: inherit;
  cursor: pointer;
}
.btn-new:hover { background: var(--color-brand-dark); }

/* Capture */
.capture {
  position: relative;
  display: flex;
  align-items: center;
  margin-bottom: 14px;
}
.capture-icon { position: absolute; left: 14px; color: var(--color-brand-light); pointer-events: none; }
.capture-input {
  width: 100%;
  padding: 13px 14px 13px 42px;
  background: var(--color-bg-card);
  border: 1px solid var(--color-border);
  border-radius: 12px;
  color: var(--color-text-primary);
  font-size: 0.9rem;
  font-family: inherit;
  outline: none;
  transition: border-color 0.15s;
}
.capture-input:focus { border-color: var(--color-brand); }
.capture-preview {
  margin: -8px 0 14px 14px;
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--color-brand-light);
}

/* Notice */
.notice {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  margin-bottom: 14px;
  border-radius: 10px;
  font-size: 0.8rem;
  color: var(--color-text-secondary);
  background: color-mix(in srgb, var(--color-brand) 8%, var(--color-bg-card));
  border: 1px solid color-mix(in srgb, var(--color-brand) 25%, transparent);
}
.notice span { flex: 1; }
.notice-btn {
  padding: 5px 12px;
  border-radius: 7px;
  border: none;
  background: var(--color-brand);
  color: white;
  font-size: 0.75rem;
  font-weight: 600;
  font-family: inherit;
  cursor: pointer;
}
.notice-close {
  background: transparent;
  border: none;
  color: var(--color-text-muted);
  cursor: pointer;
  display: flex;
}

/* KPIs */
.kpis {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
  margin-bottom: 22px;
}
.kpi {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 14px;
  border-radius: 12px;
  background: var(--color-bg-card);
  border: 1px solid var(--color-border);
  color: var(--color-text-secondary);
  text-decoration: none;
  font-size: 0.78rem;
  transition: border-color 0.15s;
  min-width: 0;
}
.kpi:hover { border-color: var(--color-brand); }
.kpi strong { font-size: 1.15rem; font-weight: 800; color: var(--color-text-primary); letter-spacing: -0.02em; }
.kpi.alert { border-color: color-mix(in srgb, var(--color-rejected) 45%, transparent); color: var(--color-rejected); }
.kpi.alert strong { color: var(--color-rejected); }
.kpi.money strong { color: var(--color-pending); }

/* Grid */
.today-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}
.col { display: flex; flex-direction: column; gap: 16px; min-width: 0; }

.block {
  background: var(--color-bg-card);
  border: 1px solid var(--color-border);
  border-radius: 14px;
  padding: 16px 18px;
}
.block h2 {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 0.875rem;
  font-weight: 700;
  color: var(--color-text-primary);
  margin: 0 0 10px;
}
.block h2 small { font-size: 0.72rem; font-weight: 600; color: var(--color-text-muted); }
.h2-link {
  margin-left: auto;
  font-size: 0.72rem;
  font-weight: 600;
  color: var(--color-brand-light);
  text-decoration: none;
}

.empty { font-size: 0.8rem; color: var(--color-text-muted); margin: 4px 0; }

.rows { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }

.row, .task-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 6px;
  border-radius: 8px;
  text-decoration: none;
  color: inherit;
  transition: background 0.1s;
}
.row:hover { background: var(--color-bg-elevated); }

.row-main { flex: 1; display: flex; flex-direction: column; gap: 1px; min-width: 0; }
.row-title {
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--color-text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.row-sub {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 0.72rem;
  color: var(--color-text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.row-wrap { display: flex; align-items: center; gap: 4px; }
.row-wrap .row { flex: 1; min-width: 0; }

a.row-sub.source { text-decoration: none; align-self: flex-start; max-width: 100%; }
a.row-sub.source:hover { color: var(--color-brand-light); }

.snooze,
.follow-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
  border: 1px solid var(--color-border);
  background: transparent;
  color: var(--color-text-muted);
  font-family: inherit;
  cursor: pointer;
  transition: all 0.15s;
}
.snooze {
  padding: 4px 8px;
  border-radius: 7px;
  font-size: 0.7rem;
  font-weight: 600;
  opacity: 0;
}
.task-row:hover .snooze, .snooze:focus-visible { opacity: 1; }
.follow-btn {
  width: 30px;
  height: 30px;
  justify-content: center;
  border-radius: 8px;
}
.snooze:hover,
.follow-btn:hover { border-color: var(--color-brand); color: var(--color-brand-light); }
.follow-btn.stale { border-color: color-mix(in srgb, var(--color-pending) 45%, transparent); color: var(--color-pending); }

@media (hover: none) {
  .snooze { opacity: 1; }
}

.amount { font-size: 0.85rem; font-weight: 800; color: var(--color-pending); white-space: nowrap; }
.age { font-size: 0.72rem; font-weight: 700; color: var(--color-text-muted); white-space: nowrap; }
.age.stale { color: var(--color-pending); }

.days-badge {
  display: inline-block;
  min-width: 58px;
  text-align: center;
  padding: 3px 8px;
  border-radius: 6px;
  font-size: 0.72rem;
  font-weight: 700;
  white-space: nowrap;
}
.days-badge.ok       { background: color-mix(in srgb, var(--color-active) 12%, transparent); color: var(--color-active); }
.days-badge.warning  { background: color-mix(in srgb, var(--color-pending) 15%, transparent); color: var(--color-pending); }
.days-badge.critical { background: color-mix(in srgb, var(--color-rejected) 15%, transparent); color: var(--color-rejected); }
.days-badge.overdue  { background: color-mix(in srgb, var(--color-rejected) 22%, transparent); color: var(--color-rejected); font-weight: 800; }

/* Tasks */
.task-group + .task-group { margin-top: 8px; }
.group-label {
  font-size: 0.66rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--color-text-muted);
  margin: 4px 6px 2px;
}
.group-label.overdue { color: var(--color-rejected); }
.group-label.today { color: var(--color-brand-light); }

.check {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  border: 1.5px solid var(--color-border-light);
  background: transparent;
  color: transparent;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  transition: all 0.15s;
}
.check:hover { border-color: var(--color-active); color: var(--color-active); }

.prio { color: var(--color-rejected); font-weight: 800; margin-right: 4px; }
.dot { width: 7px; height: 7px; border-radius: 50%; flex-shrink: 0; }

.loading { display: flex; justify-content: center; padding: 48px; color: var(--color-text-muted); }
.spin { animation: spin 0.8s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }

@media (max-width: 900px) {
  .today-grid { grid-template-columns: minmax(0, 1fr); }
}

@media (max-width: 767px) {
  .today { padding: 16px; }
  .today-header h1 { font-size: 1.3rem; }
  .btn-new span { display: none; }
  .btn-new { padding: 10px; }
  .kpis { grid-template-columns: 1fr 1fr; gap: 8px; }
}
</style>
