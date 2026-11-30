<template>
  <div class="settings">
    <h1><Settings :size="22" /> Ajustes</h1>

    <section class="block">
      <h2>App</h2>
      <div class="row">
        <div class="row-text">
          <strong>Instalar PhiProjects</strong>
          <span v-if="pwa.installed.value">Ya estás usando la app instalada.</span>
          <span v-else-if="pwa.canInstall.value">Ábrela como app desde tu escritorio o pantalla de inicio, funciona sin conexión.</span>
          <span v-else-if="isIos">En iPhone/iPad: botón Compartir → «Agregar a inicio».</span>
          <span v-else>Usa el menú del navegador → «Instalar app» o «Agregar a pantalla de inicio».</span>
        </div>
        <button v-if="pwa.canInstall.value" class="btn primary" @click="install"><Download :size="14" /> Instalar</button>
        <span v-else-if="pwa.installed.value" class="ok-chip"><Check :size="12" /> Instalada</span>
      </div>
      <div class="row">
        <div class="row-text">
          <strong>Tema</strong>
          <span>{{ dark ? 'Oscuro' : 'Claro' }}</span>
        </div>
        <button class="btn" @click="toggle">
          <Sun v-if="dark" :size="14" /><Moon v-else :size="14" /> Cambiar a {{ dark ? 'claro' : 'oscuro' }}
        </button>
      </div>
      <div class="row">
        <div class="row-text">
          <strong>Conexión</strong>
          <span>{{ pwa.online.value ? 'En línea: los cambios se sincronizan al instante.' : 'Sin conexión: los cambios se guardan y se sincronizan al volver.' }}</span>
        </div>
        <span class="ok-chip" :class="{ off: !pwa.online.value }"><Wifi v-if="pwa.online.value" :size="12" /><WifiOff v-else :size="12" /> {{ pwa.online.value ? 'En línea' : 'Offline' }}</span>
      </div>
    </section>

    <section class="block">
      <h2>Avisos de entregas</h2>
      <div class="row">
        <div class="row-text">
          <strong>Notificaciones</strong>
          <span>{{ notifText }}</span>
        </div>
        <button v-if="notifState === 'default'" class="btn primary" @click="enableNotifications"><Bell :size="14" /> Activar</button>
        <button v-else-if="notifState === 'granted'" class="btn" @click="testNotifications"><BellRing :size="14" /> Revisar ahora</button>
      </div>
    </section>

    <section class="block">
      <h2>Tareas rápidas</h2>
      <div class="row">
        <div class="row-text">
          <strong>Lista predeterminada</strong>
          <span>Donde caen las tareas que anotas desde Hoy o con <kbd>⌘K</kbd>.</span>
        </div>
        <select v-if="tasks.lists.length" class="select" :value="tasks.defaultList?.id" @change="tasks.setDefaultList($event.target.value)">
          <option v-for="l in tasks.lists" :key="l.id" :value="l.id">{{ l.name }}</option>
        </select>
        <span v-else class="muted">Se creará «Bandeja» al anotar la primera.</span>
      </div>
    </section>

    <section class="block">
      <h2>Tipos de servicio</h2>
      <ul class="chips">
        <li v-for="t in settings.serviceTypes" :key="t.value" class="chip">
          {{ t.label }}
          <span v-if="usage[t.value]" class="chip-count" :title="`${usage[t.value]} proyecto(s)`">{{ usage[t.value] }}</span>
          <button class="chip-del" :title="`Quitar ${t.label}`" @click="removeType(t)"><X :size="11" /></button>
        </li>
        <li v-if="!settings.serviceTypes.length" class="muted">Sin tipos todavía.</li>
      </ul>
      <form class="add-type" @submit.prevent="addType">
        <input v-model="newType" class="input" placeholder="Nuevo tipo (ej. Auditoría, Capacitación)" />
        <button class="btn" :disabled="!newType.trim()"><Plus :size="14" /> Agregar</button>
      </form>
    </section>

    <section class="block">
      <h2>Atajos de teclado</h2>
      <dl class="shortcuts">
        <div><dt><kbd>⌘</kbd><kbd>K</kbd> · <kbd>/</kbd></dt><dd>Buscar o crear lo que sea</dd></div>
        <div><dt><kbd>N</kbd></dt><dd>Nuevo proyecto</dd></div>
        <div><dt><kbd>T</kbd></dt><dd>Nueva tarea rápida</dd></div>
        <div><dt><kbd>G</kbd> luego <kbd>H</kbd> / <kbd>P</kbd> / <kbd>T</kbd> / <kbd>A</kbd></dt><dd>Ir a Hoy, Proyectos, Tareas o Archivo</dd></div>
        <div><dt><kbd>Esc</kbd></dt><dd>Cerrar ventana</dd></div>
      </dl>
    </section>

    <section class="block">
      <h2>Cuenta</h2>
      <div class="row">
        <div class="row-text">
          <strong>{{ user?.displayName || 'Sesión iniciada' }}</strong>
          <span>{{ user?.email }}</span>
        </div>
        <button class="btn danger" @click="logout"><LogOut :size="14" /> Cerrar sesión</button>
      </div>
    </section>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import {
  Settings, Download, Check, Sun, Moon, Wifi, WifiOff, Bell, BellRing, X, Plus, LogOut,
} from 'lucide-vue-next'
import { useAuthStore } from '@/stores/auth'
import { useSettingsStore } from '@/stores/settings'
import { useTasksStore } from '@/stores/tasks'
import { useProjectsStore } from '@/stores/projects'
import { useTheme } from '@/composables/useTheme'
import { usePwa } from '@/composables/usePwa'
import { useNotifications } from '@/composables/useNotifications'
import { useToast } from '@/composables/useToast'
import { useConfirm } from '@/composables/useConfirm'

const router = useRouter()
const authStore = useAuthStore()
const { user } = storeToRefs(authStore)
const settings = useSettingsStore()
const tasks = useTasksStore()
const projects = useProjectsStore()
const { dark, toggle } = useTheme()
const pwa = usePwa()
const notifications = useNotifications()
const toast = useToast()
const { confirm } = useConfirm()

const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent)

async function install() {
  if (await pwa.install()) toast.success('¡Instalada!')
}

// ── Notifications ──
const notifState = ref(notifications.supported ? Notification.permission : 'unsupported')
const notifText = computed(() => ({
  default: 'Te avisamos de entregas y deadlines vencidos o en los próximos 3 días (una vez al día).',
  granted: 'Activadas. Se revisan una vez al día al abrir la app.',
  denied: 'Bloqueadas en este navegador. Actívalas desde la configuración del sitio.',
  unsupported: 'Este navegador no soporta notificaciones.',
}[notifState.value]))

async function enableNotifications() {
  notifState.value = await notifications.requestPermission()
  if (notifState.value === 'granted') testNotifications()
}
function testNotifications() {
  notifications.checkDeadlines(projects.projects, { force: true })
  toast.info('Revisión hecha: si hay algo próximo, te llegó un aviso.')
}

// ── Service types ──
const newType = ref('')
const usage = computed(() => {
  const m = {}
  for (const p of projects.projects) if (p.serviceType) m[p.serviceType] = (m[p.serviceType] || 0) + 1
  return m
})

async function addType() {
  if (!newType.value.trim()) return
  await settings.addServiceType(newType.value)
  newType.value = ''
}

async function removeType(t) {
  const n = usage.value[t.value] || 0
  const msg = n
    ? `«${t.label}» se usa en ${n} proyecto(s). Si lo quitas, esos proyectos mostrarán el código interno. ¿Quitarlo?`
    : `¿Quitar «${t.label}»?`
  if (!(await confirm(msg, { danger: n > 0 }))) return
  await settings.removeServiceType(t.value)
}

// ── Account ──
async function logout() {
  if (!(await confirm('¿Cerrar sesión en este dispositivo?'))) return
  await authStore.logout()
  router.push('/login')
}
</script>

<style scoped>
.settings {
  padding: 32px;
  max-width: 760px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

h1 {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 1.5rem;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: var(--color-text-primary);
  margin: 0 0 4px;
}

.block {
  background: var(--color-bg-card);
  border: 1px solid var(--color-border);
  border-radius: 14px;
  padding: 16px 18px;
}

.block h2 {
  font-size: 0.72rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--color-text-muted);
  margin: 0 0 6px;
}

.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 10px 0;
}
.row + .row { border-top: 1px solid var(--color-border); }

.row-text { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.row-text strong { font-size: 0.875rem; color: var(--color-text-primary); }
.row-text span { font-size: 0.78rem; color: var(--color-text-secondary); }

.btn {
  display: inline-flex;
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
  white-space: nowrap;
  flex-shrink: 0;
  transition: all 0.15s;
}
.btn:hover:not(:disabled) { border-color: var(--color-brand); color: var(--color-brand-light); }
.btn:disabled { opacity: 0.4; cursor: not-allowed; }
.btn.primary { background: var(--color-brand); border-color: var(--color-brand); color: white; }
.btn.primary:hover { background: var(--color-brand-dark); color: white; }
.btn.danger:hover { border-color: var(--color-rejected); color: var(--color-rejected); }

.ok-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 0.72rem;
  font-weight: 700;
  color: var(--color-active);
  background: color-mix(in srgb, var(--color-active) 12%, transparent);
  padding: 3px 9px;
  border-radius: 99px;
  white-space: nowrap;
}
.ok-chip.off { color: var(--color-pending); background: color-mix(in srgb, var(--color-pending) 12%, transparent); }

.select, .input {
  background: var(--color-bg-elevated);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  color: var(--color-text-primary);
  padding: 8px 10px;
  font-size: 0.82rem;
  font-family: inherit;
  outline: none;
}
.select:focus, .input:focus { border-color: var(--color-brand); }
.input { flex: 1; min-width: 0; }

.muted { font-size: 0.78rem; color: var(--color-text-muted); }

.chips { list-style: none; padding: 0; margin: 6px 0 12px; display: flex; flex-wrap: wrap; gap: 6px; }
.chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 6px 5px 11px;
  border-radius: 99px;
  background: var(--color-bg-elevated);
  border: 1px solid var(--color-border);
  font-size: 0.78rem;
  color: var(--color-text-primary);
}
.chip-count {
  font-size: 0.66rem;
  font-weight: 700;
  color: var(--color-text-muted);
}
.chip-del {
  display: flex;
  background: transparent;
  border: none;
  color: var(--color-text-muted);
  cursor: pointer;
  padding: 2px;
  border-radius: 50%;
}
.chip-del:hover { color: var(--color-rejected); }

.add-type { display: flex; gap: 8px; }

.shortcuts { margin: 4px 0 0; display: flex; flex-direction: column; gap: 8px; }
.shortcuts div { display: flex; justify-content: space-between; gap: 12px; font-size: 0.8rem; }
.shortcuts dt { color: var(--color-text-secondary); }
.shortcuts dd { margin: 0; color: var(--color-text-muted); text-align: right; }

kbd {
  display: inline-block;
  min-width: 20px;
  padding: 1px 6px;
  margin: 0 1px;
  border-radius: 5px;
  border: 1px solid var(--color-border-light);
  border-bottom-width: 2px;
  background: var(--color-bg-elevated);
  font-family: inherit;
  font-size: 0.7rem;
  font-weight: 600;
  text-align: center;
  color: var(--color-text-secondary);
}

@media (max-width: 767px) {
  .settings { padding: 16px; }
  .row { flex-wrap: wrap; }
}
</style>
