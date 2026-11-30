<template>
  <div class="stage-actions" :class="{ compact }">
    <button
      v-for="a in actions"
      :key="a.key"
      class="stage-btn"
      :class="[a.primary ? 'primary' : 'secondary', a.tone]"
      :disabled="busy"
      :title="a.hint"
      @click="run(a)"
    >
      <component :is="a.icon" :size="compact ? 13 : 15" />
      <span>{{ a.label }}</span>
    </button>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { CheckCircle2, XCircle, PackageCheck, CheckCheck, Undo2, RefreshCw } from 'lucide-vue-next'
import { useProjectsStore } from '@/stores/projects'
import { useToast } from '@/composables/useToast'
import { useConfirm } from '@/composables/useConfirm'
import { projectStage, pendingOf, isBillable, money } from '@/utils/project'

const props = defineProps({
  project: { type: Object, required: true },
  compact: { type: Boolean, default: false },
})
const emit = defineEmits(['changed'])

const store = useProjectsStore()
const toast = useToast()
const { confirm } = useConfirm()
const busy = ref(false)

const now = () => new Date().toISOString()

const ACTIONS = {
  approve: {
    label: 'Aprobar', icon: CheckCircle2, tone: 'green',
    hint: 'La propuesta fue aceptada: pasa a En curso',
    patch: () => ({ status: 'active', waitingClose: false }),
    toast: 'Propuesta aprobada · En curso',
  },
  reject: {
    label: 'No aprobada', icon: XCircle, tone: 'red',
    hint: 'Mover al Archivo como propuesta no aprobada',
    patch: () => ({ status: 'not_approved', waitingClose: false, closedAt: now() }),
    toast: 'Movida al Archivo como no aprobada',
  },
  deliver: {
    label: 'Marcar entregado', icon: PackageCheck, tone: 'cyan',
    hint: 'El trabajo está entregado; queda pendiente cobrar o cerrar',
    patch: () => ({ waitingClose: true }),
    toast: 'Entregado · Por cerrar',
  },
  reopen: {
    label: 'Reabrir', icon: Undo2, tone: '',
    hint: 'Volver a En curso',
    patch: () => ({ waitingClose: false }),
    toast: 'De vuelta a En curso',
  },
  close: {
    label: 'Cerrar proyecto', icon: CheckCheck, tone: 'cyan',
    hint: 'Terminado y cobrado: se mueve al Archivo',
    // Only ask when there's money left; otherwise it's one click with "Deshacer"
    confirm: (p) => {
      const left = isBillable(p) ? pendingOf(p) : 0
      return left > 0
        ? `"${p.title}" aún tiene ${money(left)} por cobrar. ¿Cerrarlo de todos modos? Se moverá al Archivo.`
        : null
    },
    patch: () => ({ status: 'archived', waitingClose: false, closedAt: now() }),
    toast: 'Proyecto cerrado y archivado',
  },
  reactivate: {
    label: 'Reactivar', icon: RefreshCw, tone: 'green',
    hint: 'Devolver al flujo activo',
    patch: (p) => p.status === 'not_approved'
      ? { status: 'pending', waitingClose: false, closedAt: null }
      : { status: 'active', waitingClose: false, closedAt: null },
    toast: (p) => p.status === 'not_approved' ? 'De vuelta como Propuesta' : 'Proyecto reactivado',
  },
}

const BY_STAGE = {
  proposal: [['approve', true], ['reject', false]],
  active: [['deliver', true], ['close', false]],
  closing: [['close', true], ['reopen', false]],
  closed: [['reactivate', true]],
  rejected: [['reactivate', true]],
}

const actions = computed(() =>
  (BY_STAGE[projectStage(props.project)] ?? []).map(([key, primary]) => ({ key, primary, ...ACTIONS[key] }))
)

async function run(a) {
  const p = props.project
  const question = a.confirm?.(p)
  if (question && !(await confirm(question))) return
  // Every stage change can be undone from the toast (instead of "¿Seguro?")
  const before = { status: p.status, waitingClose: !!p.waitingClose, closedAt: p.closedAt ?? null }
  busy.value = true
  try {
    await store.updateProject(p.id, a.patch(p))
    toast.undoable(typeof a.toast === 'function' ? a.toast(p) : a.toast, () => store.updateProject(p.id, before))
    emit('changed', a.key)
  } catch {
    toast.error('No se pudo actualizar el proyecto')
  } finally {
    busy.value = false
  }
}
</script>

<style scoped>
.stage-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.stage-btn {
  --tone: var(--color-brand-light);
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  border-radius: 8px;
  font-size: 0.8rem;
  font-weight: 600;
  font-family: inherit;
  cursor: pointer;
  transition: all 0.15s;
  white-space: nowrap;
}

.stage-btn.green { --tone: var(--color-active); }
.stage-btn.red   { --tone: var(--color-rejected); }
.stage-btn.cyan  { --tone: #06b6d4; }

.stage-btn.primary {
  border: 1px solid color-mix(in srgb, var(--tone) 45%, transparent);
  background: color-mix(in srgb, var(--tone) 12%, transparent);
  color: var(--tone);
}
.stage-btn.primary:hover:not(:disabled) {
  background: color-mix(in srgb, var(--tone) 22%, transparent);
}

.stage-btn.secondary {
  border: 1px solid var(--color-border-light);
  background: var(--color-bg-elevated);
  color: var(--color-text-secondary);
}
.stage-btn.secondary:hover:not(:disabled) {
  border-color: var(--tone);
  color: var(--tone);
}

.stage-btn:disabled { opacity: 0.5; cursor: wait; }

.compact { gap: 6px; }
.compact .stage-btn { padding: 5px 10px; font-size: 0.75rem; border-radius: 7px; }
</style>
