<template>
  <Teleport to="body">
    <Transition name="palette">
      <div v-if="paletteOpen" class="palette-backdrop" @mousedown.self="closePalette()">
        <div class="palette" role="dialog" aria-label="Buscar o crear">
          <div class="palette-input-wrap">
            <Search v-if="paletteMode === 'search'" :size="17" class="pi-icon" />
            <CirclePlus v-else :size="17" class="pi-icon task" />
            <input
              ref="inputRef"
              v-model="query"
              class="palette-input"
              :placeholder="paletteMode === 'task' ? 'Nueva tarea… (termina con «hoy» o «mañana»)' : 'Buscar proyecto, ir a… o escribir para crear'"
              enterkeyhint="go"
              @keydown.down.prevent="move(1)"
              @keydown.up.prevent="move(-1)"
              @keydown.enter.prevent="runActive"
              @keydown.esc.prevent="closePalette()"
            />
            <kbd class="esc">Esc</kbd>
            <button class="cancel" @click="closePalette()">Cancelar</button>
          </div>

          <div ref="listRef" class="palette-list">
            <template v-for="g in groups" :key="g.name">
              <p class="group-name">{{ g.name }}</p>
              <button
                v-for="item in g.items"
                :key="item.id"
                class="item"
                :class="{ active: item._index === active }"
                :data-index="item._index"
                @mousemove="active = item._index"
                @click="run(item)"
              >
                <component :is="item.icon" :size="15" class="item-icon" :style="item.color ? { color: item.color } : null" />
                <span class="item-label">{{ item.label }}</span>
                <span v-if="item.sub" class="item-sub">{{ item.sub }}</span>
                <StatusBadge v-if="item.project" :project="item.project" class="item-badge" />
                <kbd v-if="item.kbd" class="item-kbd">{{ item.kbd }}</kbd>
              </button>
            </template>
            <p v-if="!flat.length" class="no-results">Sin resultados</p>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { ref, computed, watch, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import {
  Search, CirclePlus, FolderPlus, ListPlus, Sun, Home, Briefcase, ListChecks, Archive,
  Settings, FolderOpen, Landmark,
} from 'lucide-vue-next'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import { useUi } from '@/composables/useUi'
import { useTheme } from '@/composables/useTheme'
import { useToast } from '@/composables/useToast'
import { useProjectsStore } from '@/stores/projects'
import { useTasksStore } from '@/stores/tasks'
import { projectStage, displayClient } from '@/utils/project'
import { daysUntil, formatDate, dueLabel } from '@/utils/dates'
import { parseQuick, describeQuick } from '@/utils/quick'

const router = useRouter()
const { paletteOpen, paletteMode, closePalette, openNewProject } = useUi()
const { toggle: toggleTheme } = useTheme()
const toast = useToast()
const projects = useProjectsStore()
const tasks = useTasksStore()

const query = ref('')
const active = ref(0)
const inputRef = ref(null)
const listRef = ref(null)

watch(paletteOpen, async (open) => {
  if (!open) return
  query.value = ''
  active.value = 0
  await nextTick()
  inputRef.value?.focus()
})
watch(query, () => { active.value = 0 })

const NAV = [
  { id: 'go-today', label: 'Hoy', icon: Home, to: '/', kbd: 'G H' },
  { id: 'go-projects', label: 'Proyectos', icon: Briefcase, to: '/projects', kbd: 'G P' },
  { id: 'go-tasks', label: 'Tareas', icon: ListChecks, to: '/tasks', kbd: 'G T' },
  { id: 'go-archive', label: 'Archivo', icon: Archive, to: '/archive', kbd: 'G A' },
  { id: 'go-settings', label: 'Ajustes', icon: Settings, to: '/settings' },
]

const norm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

function projectItem(p) {
  const d = p.deliveryDate && ['active', 'proposal'].includes(projectStage(p)) ? daysUntil(p.deliveryDate) : null
  return {
    id: 'p-' + p.id,
    label: p.title,
    sub: [displayClient(p), d !== null ? formatDate(p.deliveryDate, 'short') : ''].filter(Boolean).join(' · '),
    icon: p.isGrant ? Landmark : FolderOpen,
    project: p,
    run: () => router.push(`/projects/${p.id}`),
  }
}

const groups = computed(() => {
  const q = query.value.trim()
  const nq = norm(q)
  const out = []

  if (paletteMode.value === 'task') {
    const parsed = parseQuick(q)
    out.push({
      name: 'Crear',
      items: [{
        id: 'new-task',
        label: parsed.text ? `Crear tarea «${parsed.text}»` : 'Escribe la tarea y presiona Enter',
        sub: parsed.text ? taskSub(parsed) : 'Termina con «mañana», «el viernes» o «en 3 días» · «!» = prioridad alta',
        icon: ListPlus,
        run: parsed.text ? () => createTask(q) : null,
      }],
    })
    return index(out)
  }

  if (!q) {
    out.push({
      name: 'Crear',
      items: [
        { id: 'new-project', label: 'Nuevo proyecto', icon: FolderPlus, kbd: 'N', run: () => openNewProject() },
        { id: 'new-task', label: 'Nueva tarea rápida', icon: ListPlus, kbd: 'T', run: () => { paletteMode.value = 'task'; inputRef.value?.focus() }, keepOpen: true },
      ],
    })
    // Most relevant projects: soonest deadlines among work still ahead
    const relevant = projects.projects
      .filter((p) => ['active', 'proposal', 'closing'].includes(projectStage(p)))
      .sort((a, b) => (daysUntil(a.deliveryDate) ?? 1e9) - (daysUntil(b.deliveryDate) ?? 1e9))
      .slice(0, 5)
    if (relevant.length) out.push({ name: 'Proyectos', items: relevant.map(projectItem) })
    out.push({ name: 'Ir a', items: NAV.map((n) => ({ ...n, run: () => router.push(n.to) })) })
    out.push({ name: 'Acciones', items: [{ id: 'theme', label: 'Cambiar tema claro/oscuro', icon: Sun, run: toggleTheme }] })
    return index(out)
  }

  const matches = projects.projects
    .filter((p) => [p.title, p.client, p.funder].some((v) => norm(v).includes(nq)))
    .sort((a, b) => {
      // Live work before archive, title-starts-with first
      const live = (p) => (['closed', 'rejected'].includes(projectStage(p)) ? 1 : 0)
      return live(a) - live(b) || (norm(b.title).startsWith(nq) - norm(a.title).startsWith(nq))
    })
    .slice(0, 8)
  if (matches.length) out.push({ name: 'Proyectos', items: matches.map(projectItem) })

  const nav = NAV.filter((n) => norm(n.label).includes(nq))
  if (nav.length) out.push({ name: 'Ir a', items: nav.map((n) => ({ ...n, run: () => router.push(n.to) })) })

  const parsed = parseQuick(q)
  out.push({
    name: 'Crear',
    items: [
      { id: 'create-task', label: `Crear tarea «${parsed.text || q}»`, sub: taskSub(parsed), icon: ListPlus, run: () => createTask(q) },
      { id: 'create-project', label: `Crear proyecto «${q}»`, icon: FolderPlus, run: () => openNewProject(q) },
    ],
  })
  return index(out)
})

function index(gs) {
  let i = 0
  for (const g of gs) for (const it of g.items) it._index = i++
  return gs
}

const flat = computed(() => groups.value.flatMap((g) => g.items))

function move(delta) {
  const n = flat.value.length
  if (!n) return
  active.value = (active.value + delta + n) % n
  nextTick(() => {
    listRef.value?.querySelector(`[data-index="${active.value}"]`)?.scrollIntoView({ block: 'nearest' })
  })
}

function runActive() {
  const item = flat.value[active.value]
  if (item) run(item)
}

function run(item) {
  if (!item.run) return
  if (!item.keepOpen) closePalette()
  item.run()
}

function taskSub(parsed) {
  return [tasks.defaultList?.name || 'Bandeja', describeQuick(parsed)].filter(Boolean).join(' · ')
}

async function createTask(text) {
  const res = await tasks.quickAdd(text)
  if (!res) return
  const when = res.dueDate ? ` · ${dueLabel(res.dueDate).toLowerCase()}` : ''
  toast.undoable(`Agregada a ${res.listName}${when}`, () => tasks.deleteTask(res.listId, res.id))
}
</script>

<style scoped>
.palette-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1500;
  background: rgba(0, 0, 0, 0.55);
  backdrop-filter: blur(3px);
  display: flex;
  justify-content: center;
  align-items: flex-start;
  padding: 12vh 16px 16px;
}

.palette {
  width: 100%;
  max-width: 600px;
  background: var(--color-bg-card);
  border: 1px solid var(--color-border-light);
  border-radius: 14px;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.45);
  overflow: hidden;
  display: flex;
  flex-direction: column;
  max-height: 70vh;
}

.palette-input-wrap {
  position: relative;
  display: flex;
  align-items: center;
  border-bottom: 1px solid var(--color-border);
}

.pi-icon { position: absolute; left: 16px; color: var(--color-text-muted); }
.pi-icon.task { color: var(--color-brand-light); }

.palette-input {
  flex: 1;
  padding: 16px 60px 16px 46px;
  background: transparent;
  border: none;
  outline: none;
  color: var(--color-text-primary);
  font-size: 1rem;
  font-family: inherit;
}

.esc { position: absolute; right: 14px; }
.cancel {
  display: none;
  background: transparent;
  border: none;
  color: var(--color-brand-light);
  font-size: 0.85rem;
  font-weight: 600;
  font-family: inherit;
  padding: 0 16px;
  cursor: pointer;
}

.palette-list {
  overflow-y: auto;
  padding: 6px;
}

.group-name {
  font-size: 0.66rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--color-text-muted);
  margin: 8px 10px 4px;
}

.item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 10px;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: var(--color-text-primary);
  font-family: inherit;
  font-size: 0.85rem;
  text-align: left;
  cursor: pointer;
}

.item.active { background: color-mix(in srgb, var(--color-brand) 14%, transparent); }
.item-icon { color: var(--color-text-muted); flex-shrink: 0; }
.item.active .item-icon { color: var(--color-brand-light); }
.item-label { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.item-sub {
  flex: 1;
  font-size: 0.72rem;
  color: var(--color-text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.item-badge, .item-kbd { margin-left: auto; flex-shrink: 0; }
.item-sub + .item-badge, .item-sub + .item-kbd { margin-left: 0; }

.no-results { padding: 20px; text-align: center; color: var(--color-text-muted); font-size: 0.85rem; margin: 0; }

kbd {
  display: inline-block;
  padding: 1px 6px;
  border-radius: 5px;
  border: 1px solid var(--color-border-light);
  border-bottom-width: 2px;
  background: var(--color-bg-elevated);
  font-family: inherit;
  font-size: 0.66rem;
  font-weight: 600;
  color: var(--color-text-muted);
}

.palette-enter-active, .palette-leave-active { transition: opacity 0.12s; }
.palette-enter-active .palette, .palette-leave-active .palette { transition: transform 0.12s; }
.palette-enter-from, .palette-leave-to { opacity: 0; }
.palette-enter-from .palette { transform: translateY(-8px) scale(0.98); }

@media (max-width: 767px) {
  .palette-backdrop { padding: 0; align-items: stretch; }
  .palette { max-width: 100%; max-height: 100%; border-radius: 0; border: none; padding-top: env(safe-area-inset-top); }
  .esc { display: none; }
  .cancel { display: block; }
  .palette-input { padding-right: 16px; }
  .item-kbd { display: none; }
}
</style>
