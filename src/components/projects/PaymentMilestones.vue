<template>
  <div class="milestones-section">
    <div class="section-header">
      <h3><DollarSign :size="16" /> Pagos</h3>
      <span v-if="!unpaid && !project.priceUndefined" class="pct-chip">{{ paidPct }}% cobrado</span>
    </div>

    <p v-if="unpaid" class="unpaid-note">
      <Heart v-if="project.probono" :size="13" />
      Sin cobro — {{ project.probono ? 'proyecto pro bono' : 'proyecto personal' }}.
    </p>

    <template v-else>
      <!-- Resumen -->
      <div class="summary">
        <div class="sum-item">
          <span class="sum-lbl">{{ project.isGrant ? 'Monto del grant' : 'Total' }}</span>
          <strong v-if="project.priceUndefined && !project.totalAmount" class="muted">Por definir</strong>
          <strong v-else>{{ money(project.totalAmount) }}</strong>
        </div>
        <div class="sum-item">
          <span class="sum-lbl">Cobrado</span>
          <strong class="green">{{ money(collected) }}</strong>
        </div>
        <div class="sum-item">
          <span class="sum-lbl">Por cobrar</span>
          <strong :class="pending === 0 ? 'green' : 'orange'">{{ money(pending) }}</strong>
        </div>
      </div>
      <div class="paid-progress"><div class="paid-bar" :style="{ width: paidPct + '%' }"></div></div>
      <!-- Siguiente paso natural cuando ya se cobró todo -->
      <div v-if="allPaid && stage === 'closing'" class="next-step">
        <span><PartyPopper :size="14" /> Todo cobrado. Ya puedes cerrar el proyecto.</span>
        <ProjectActions :project="project" compact />
      </div>
      <div v-else-if="allPaid && stage === 'active'" class="next-step soft">
        <span><Check :size="14" /> Todo cobrado. Cuando entregues, márcalo como entregado.</span>
      </div>

      <p v-if="project.advanceAmount > 0" class="legacy-note">
        Incluye un adelanto de {{ money(project.advanceAmount) }} registrado antes de los hitos.
      </p>

      <!-- Hitos -->
      <p v-if="!milestones.length" class="empty-hint">
        {{ baseTotal > 0 ? 'Elige cómo te van a pagar o registra un cobro.' : 'Registra los cobros aquí cuando lleguen.' }}
      </p>
      <ul class="milestone-list">
        <li v-for="(m, index) in sortedMilestones" :key="m.id" class="milestone-item" :class="{ extra: m.isExtra }">
          <button class="check-btn" :class="{ paid: m.paid }" :title="m.paid ? 'Marcar como no cobrado' : 'Marcar como cobrado'" @click="toggle(m)">
            <Check v-if="m.paid" :size="11" />
          </button>
          <div class="milestone-info">
            <div class="milestone-meta">
              <span class="milestone-label" :class="{ paid: m.paid }">{{ m.label }}</span>
              <span v-if="m.isExtra" class="extra-tag">+ cargo extra</span>
            </div>
            <span class="milestone-amount" :class="{ extra: m.isExtra }">
              {{ m.isExtra ? '+' : '' }}{{ money(m.amount) }}
            </span>
          </div>
          <div class="reorder-btns">
            <button class="reorder-btn" :disabled="index === 0" @click="move(index, -1)">
              <ChevronUp :size="11" />
            </button>
            <button class="reorder-btn" :disabled="index === sortedMilestones.length - 1" @click="move(index, 1)">
              <ChevronDown :size="11" />
            </button>
          </div>
          <button class="del-btn" title="Eliminar hito" @click="remove(m)"><X :size="13" /></button>
        </li>
      </ul>

      <!-- Plan de pagos en un toque (solo sin hitos) -->
      <div v-if="!milestones.length && baseTotal > 0" class="plans">
        <span class="plans-lbl">Plan de pagos</span>
        <button v-for="plan in PLANS" :key="plan.key" class="plan-btn" :disabled="busy" @click="applyPlan(plan)">
          {{ plan.label }}
        </button>
      </div>

      <!-- Cobro directo: sin hitos pendientes, registra lo que falta -->
      <button v-if="canCollectRest" class="collect-btn" :disabled="busy" @click="collectRest">
        <HandCoins :size="15" /> Registrar cobro de {{ money(pending) }}
      </button>

      <button v-if="!showAdd" class="add-toggle" @click="openAdd">
        <Plus :size="13" /> {{ milestones.length ? 'Agregar hito, cobro o cargo extra' : 'Otro monto o hito' }}
      </button>

      <form v-else class="add-form" @submit.prevent="addNew">
        <div class="add-inputs">
          <input ref="labelInput" v-model="newLabel" :placeholder="newPaid ? 'ej. Pago transferencia' : 'ej. Adelanto 50%, Entrega final...'" class="input-label" />
          <input v-model.number="newAmount" type="number" placeholder="$" min="0" step="0.01" class="input-amount" />
          <button type="submit" :disabled="!newLabel.trim() || busy" :class="{ 'btn-extra': newIsExtra }" title="Agregar">
            <Plus :size="15" />
          </button>
        </div>
        <div class="add-flags">
          <label class="flag" :class="{ active: newPaid }">
            <input v-model="newPaid" type="checkbox" /> <Check :size="11" /> Ya lo cobré
          </label>
          <label class="flag extra" :class="{ active: newIsExtra }" title="Trabajo adicional: suma este monto al total del proyecto">
            <input v-model="newIsExtra" type="checkbox" /> <TrendingUp :size="11" /> Cargo extra (suma al total)
          </label>
          <button type="button" class="flag-close" @click="showAdd = false">Cancelar</button>
        </div>
      </form>

      <p v-if="overLimitWarning" class="over-limit">
        Los hitos suman {{ money(regularMilestonesTotal) }}, más que el total acordado ({{ money(baseTotal) }}).
      </p>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, nextTick, onUnmounted } from 'vue'
import { DollarSign, Check, X, Plus, TrendingUp, ChevronUp, ChevronDown, Heart, PartyPopper, HandCoins } from 'lucide-vue-next'
import ProjectActions from '@/components/projects/ProjectActions.vue'
import { useProjectsStore } from '@/stores/projects'
import { useToast } from '@/composables/useToast'
import { isUnpaid, money, projectStage } from '@/utils/project'
import { formatDate } from '@/utils/dates'

const props = defineProps({
  project: { type: Object, required: true },
})

const store = useProjectsStore()
const toast = useToast()
const milestones = ref([])
const newLabel = ref('')
const newAmount = ref(0)
const newIsExtra = ref(false)
const newPaid = ref(false)
const showAdd = ref(false)
const busy = ref(false)
const labelInput = ref(null)

const unsub = store.subscribeMilestones(props.project.id, (data) => {
  milestones.value = data
})
onUnmounted(() => unsub())

const unpaid = computed(() => isUnpaid(props.project))
const stage = computed(() => projectStage(props.project))

const sortedMilestones = computed(() =>
  [...milestones.value].sort((a, b) => {
    const oa = a.order ?? a.createdAt?.seconds ?? 0
    const ob = b.order ?? b.createdAt?.seconds ?? 0
    return oa - ob
  })
)

// Live values (the denormalized milestonesCollected may lag a write behind)
const collected = computed(() => {
  const fromMilestones = milestones.value.filter((m) => m.paid).reduce((s, m) => s + (m.amount || 0), 0)
  return (props.project.advanceAmount || 0) + fromMilestones
})
const pending = computed(() => Math.max(0, (props.project.totalAmount || 0) - collected.value))
const allPaid = computed(() => (props.project.totalAmount || 0) > 0 && pending.value === 0)
const paidPct = computed(() => {
  const total = props.project.totalAmount || 0
  return total ? Math.min(100, Math.round((collected.value / total) * 100)) : 0
})

const extrasTotal = computed(() =>
  milestones.value.filter((m) => m.isExtra).reduce((s, m) => s + (m.amount || 0), 0)
)
const regularMilestonesTotal = computed(() =>
  milestones.value.filter((m) => !m.isExtra).reduce((s, m) => s + (m.amount || 0), 0)
)
// Agreed amount without extras (extras were added on top of totalAmount)
const baseTotal = computed(() => Math.max(0, (props.project.totalAmount || 0) - extrasTotal.value))

const overLimitWarning = computed(() => {
  if (!props.project.totalAmount) return false
  return regularMilestonesTotal.value > baseTotal.value
})

async function toggle(m) {
  await store.toggleMilestone(props.project.id, m.id, !m.paid)
}

// ── One-tap flows ──
const round2 = (n) => Math.round(n * 100) / 100
/** Splits the agreed amount; the last part takes the rounding remainder. */
function split(total, parts) {
  const out = parts.map(([label, pct]) => ({ label, amount: round2(total * pct) }))
  out[out.length - 1].amount = round2(total - out.slice(0, -1).reduce((s, m) => s + m.amount, 0))
  return out
}
const PLANS = [
  { key: 'single', label: 'Pago único', parts: [['Pago único', 1]] },
  { key: '50-50', label: '50 / 50', parts: [['Adelanto 50%', 0.5], ['Entrega 50%', 0.5]] },
  { key: '30-70', label: '30 / 70', parts: [['Adelanto 30%', 0.3], ['Entrega 70%', 0.7]] },
]

const nextOrder = () => Math.max(-1, ...milestones.value.map((m) => m.order ?? m.createdAt?.seconds ?? 0)) + 1

async function applyPlan(plan) {
  busy.value = true
  try {
    const list = split(baseTotal.value, plan.parts).map((m, i) => ({ ...m, order: i }))
    const ids = await store.addMilestones(props.project.id, list)
    toast.undoable(`Plan ${plan.label}: marca cada pago al cobrarlo`, () =>
      Promise.all(ids.map((id) => store.deleteMilestone(props.project.id, id)))
    )
  } finally {
    busy.value = false
  }
}

// Nothing planned is left unpaid, but money is still owed → record it in one tap
const canCollectRest = computed(() => pending.value > 0 && !milestones.value.some((m) => !m.paid))

async function collectRest() {
  busy.value = true
  try {
    const amount = pending.value
    const id = await store.addMilestone(props.project.id, {
      label: `Cobro ${formatDate(new Date(), 'short')}`,
      amount,
      paid: true,
      order: nextOrder(),
    })
    toast.undoable(`Cobro de ${money(amount)} registrado`, () => store.deleteMilestone(props.project.id, id))
  } finally {
    busy.value = false
  }
}

async function openAdd() {
  showAdd.value = true
  await nextTick()
  labelInput.value?.focus()
}

async function move(index, direction) {
  const list = sortedMilestones.value
  const targetIndex = index + direction
  if (targetIndex < 0 || targetIndex >= list.length) return
  // Swap, then renormalize order to contiguous positions (0..n-1) so mixed/legacy
  // data (order vs createdAt fallback) can't desync. Only write the ones that changed.
  const reordered = [...list]
  ;[reordered[index], reordered[targetIndex]] = [reordered[targetIndex], reordered[index]]
  await Promise.all(
    reordered
      .map((m, i) => ({ id: m.id, newOrder: i, oldOrder: m.order }))
      .filter((u) => u.newOrder !== u.oldOrder)
      .map((u) => store.updateMilestone(props.project.id, u.id, { order: u.newOrder }))
  )
}

async function remove(m) {
  const id = props.project.id
  const adjustsTotal = m.isExtra && m.amount && props.project.totalAmount != null
  const totalBefore = props.project.totalAmount
  await store.deleteMilestone(id, m.id)
  if (adjustsTotal) {
    await store.updateProject(id, { totalAmount: Math.max(0, totalBefore - m.amount) })
  }
  toast.undoable(`«${m.label}» eliminado`, async () => {
    await store.restoreMilestone(id, m)
    if (adjustsTotal) await store.updateProject(id, { totalAmount: totalBefore })
  })
}

async function addNew() {
  if (!newLabel.value.trim()) return
  // nextOrder() uses the same effective-order key as sortedMilestones, so the new
  // milestone lands last even on legacy (orderless) data.
  const label = newLabel.value.trim()
  const amount = newAmount.value || 0
  const isExtra = newIsExtra.value
  const paid = newPaid.value
  newLabel.value = ''
  newAmount.value = 0
  newIsExtra.value = false
  newPaid.value = false
  showAdd.value = false
  await store.addMilestone(props.project.id, { label, amount, isExtra, paid, order: nextOrder() })
  if (isExtra && amount > 0) {
    await store.updateProject(props.project.id, {
      totalAmount: (props.project.totalAmount || 0) + amount,
    })
  }
}
</script>

<style scoped>
.milestones-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.empty-hint {
  font-size: 0.78rem;
  color: var(--color-text-muted);
  font-style: italic;
  margin: 0;
}

.section-header h3 {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 0.875rem;
  font-weight: 700;
  color: var(--color-text-primary);
  margin: 0;
}

.milestone-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.milestone-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  border-radius: 6px;
  transition: background 0.1s;
}

.milestone-item:hover { background: var(--color-bg-elevated); }
.milestone-item:hover .del-btn { opacity: 1; }

.milestone-item.extra {
  border-left: 2px solid var(--color-accent);
  padding-left: 6px;
}

.check-btn {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  border: 1.5px solid var(--color-border-light);
  background: transparent;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  transition: all 0.15s;
  color: white;
}

.check-btn.paid {
  background: var(--color-active);
  border-color: var(--color-active);
}

.milestone-info {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
}

.milestone-meta {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
}

.milestone-label {
  font-size: 0.875rem;
  color: var(--color-text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.milestone-label.paid {
  text-decoration: line-through;
  color: var(--color-text-muted);
}

.extra-tag {
  font-size: 0.62rem;
  font-weight: 700;
  color: var(--color-accent);
  background: color-mix(in srgb, var(--color-accent) 12%, transparent);
  padding: 1px 5px;
  border-radius: 4px;
  white-space: nowrap;
  flex-shrink: 0;
}

.milestone-amount {
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--color-active);
  flex-shrink: 0;
}

.milestone-amount.extra { color: var(--color-accent); }

.reorder-btns {
  display: flex;
  flex-direction: column;
  gap: 1px;
  opacity: 0;
  transition: opacity 0.15s;
}

.milestone-item:hover .reorder-btns { opacity: 1; }

.reorder-btn {
  background: transparent;
  border: none;
  color: var(--color-text-muted);
  cursor: pointer;
  padding: 1px;
  display: flex;
  line-height: 1;
  transition: color 0.15s;
}

.reorder-btn:hover:not(:disabled) { color: var(--color-text-primary); }
.reorder-btn:disabled { opacity: 0.2; cursor: default; }

.del-btn {
  background: transparent;
  border: none;
  color: var(--color-text-muted);
  cursor: pointer;
  padding: 2px;
  display: flex;
  opacity: 0;
  transition: all 0.15s;
}

.del-btn:hover { color: var(--color-rejected); }

.add-form {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.add-inputs {
  display: flex;
  gap: 5px;
  align-items: center;
}

.input-label { flex: 1; }
.input-amount { width: 72px; }

.add-form input {
  background: var(--color-bg-elevated);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  color: var(--color-text-primary);
  padding: 7px 10px;
  font-size: 0.8rem;
  font-family: inherit;
  outline: none;
  transition: border-color 0.15s;
}

.add-form input:focus { border-color: var(--color-brand); }

.add-form button[type="submit"] {
  background: var(--color-brand);
  border: none;
  border-radius: 8px;
  color: white;
  padding: 7px 10px;
  cursor: pointer;
  display: flex;
  align-items: center;
  flex-shrink: 0;
  transition: background 0.15s;
}

.add-form button[type="submit"]:hover:not(:disabled) { background: var(--color-brand-dark); }
.add-form button[type="submit"]:disabled { opacity: 0.4; cursor: not-allowed; }
.add-form button.btn-extra { background: var(--color-accent); }
.add-form button.btn-extra:hover:not(:disabled) { background: #7c3aed; }

.add-flags {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  margin-top: 8px;
}

.flag {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 9px;
  border-radius: 99px;
  border: 1px solid var(--color-border);
  font-size: 0.72rem;
  font-weight: 600;
  color: var(--color-text-muted);
  cursor: pointer;
  user-select: none;
  transition: all 0.15s;
}
.flag input { display: none; }
.flag:hover { color: var(--color-text-primary); border-color: var(--color-border-light); }
.flag.active {
  color: var(--color-active);
  border-color: color-mix(in srgb, var(--color-active) 45%, transparent);
  background: color-mix(in srgb, var(--color-active) 10%, transparent);
}
.flag.extra.active {
  color: var(--color-accent);
  border-color: color-mix(in srgb, var(--color-accent) 45%, transparent);
  background: color-mix(in srgb, var(--color-accent) 10%, transparent);
}

.flag-close {
  margin-left: auto;
  background: none;
  border: none;
  color: var(--color-text-muted);
  font-size: 0.72rem;
  font-family: inherit;
  cursor: pointer;
}
.flag-close:hover { color: var(--color-text-primary); }

/* One-tap flows */
.plans {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  margin: 4px 0 10px;
}
.plans-lbl {
  font-size: 0.7rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--color-text-muted);
  margin-right: 2px;
}
.plan-btn {
  padding: 6px 12px;
  border-radius: 8px;
  border: 1px solid color-mix(in srgb, var(--color-brand) 40%, var(--color-border));
  background: color-mix(in srgb, var(--color-brand) 10%, transparent);
  color: var(--color-brand-light);
  font-size: 0.78rem;
  font-weight: 700;
  font-family: inherit;
  cursor: pointer;
  transition: all 0.15s;
}
.plan-btn:hover:not(:disabled) { background: color-mix(in srgb, var(--color-brand) 20%, transparent); }
.plan-btn:disabled { opacity: 0.5; cursor: wait; }

.collect-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  width: 100%;
  margin: 4px 0 8px;
  padding: 10px 14px;
  border-radius: 10px;
  border: none;
  background: var(--color-active);
  color: white;
  font-size: 0.85rem;
  font-weight: 700;
  font-family: inherit;
  cursor: pointer;
  transition: filter 0.15s;
}
.collect-btn:hover:not(:disabled) { filter: brightness(1.08); }
.collect-btn:disabled { opacity: 0.6; cursor: wait; }

.add-toggle {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-top: 6px;
  padding: 6px 2px;
  background: none;
  border: none;
  color: var(--color-text-muted);
  font-size: 0.78rem;
  font-weight: 600;
  font-family: inherit;
  cursor: pointer;
}
.add-toggle:hover { color: var(--color-brand-light); }

.over-limit {
  font-size: 0.75rem;
  color: var(--color-pending);
  margin: 0;
  padding: 6px 10px;
  background: color-mix(in srgb, var(--color-pending) 10%, transparent);
  border-radius: 6px;
}

/* Summary */
.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.pct-chip {
  font-size: 0.72rem;
  font-weight: 700;
  color: var(--color-text-muted);
  background: var(--color-bg-elevated);
  padding: 2px 8px;
  border-radius: 99px;
}

.summary {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}

.sum-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 10px 12px;
  border-radius: 9px;
  background: var(--color-bg-elevated);
  min-width: 0;
}

.sum-lbl {
  font-size: 0.66rem;
  font-weight: 600;
  color: var(--color-text-muted);
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.sum-item strong {
  font-size: 0.95rem;
  font-weight: 800;
  color: var(--color-text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
}

.sum-item strong.green  { color: var(--color-active); }
.sum-item strong.orange { color: var(--color-pending); }
.sum-item strong.muted  { color: var(--color-text-muted); font-weight: 600; font-style: italic; font-size: 0.8rem; }

.paid-progress {
  height: 5px;
  background: var(--color-border);
  border-radius: 3px;
  overflow: hidden;
}

.paid-bar {
  height: 100%;
  background: linear-gradient(90deg, var(--color-active), #34d399);
  border-radius: 3px;
  transition: width 0.5s ease;
}

.legacy-note {
  font-size: 0.72rem;
  color: var(--color-text-muted);
  margin: 0;
}

.unpaid-note {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.8rem;
  color: var(--color-text-muted);
  margin: 0;
  padding: 10px 12px;
  border-radius: 9px;
  background: var(--color-bg-elevated);
}

/* Touch screens have no hover: keep row controls visible */
@media (hover: none) {
  .del-btn, .reorder-btns { opacity: 1 !important; }
}

.next-step {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 9px;
  font-size: 0.8rem;
  font-weight: 600;
  color: #06b6d4;
  background: color-mix(in srgb, #06b6d4 10%, transparent);
  border: 1px solid color-mix(in srgb, #06b6d4 30%, transparent);
}
.next-step span { display: inline-flex; align-items: center; gap: 6px; }
.next-step.soft {
  color: var(--color-active);
  background: color-mix(in srgb, var(--color-active) 8%, transparent);
  border-color: color-mix(in srgb, var(--color-active) 25%, transparent);
}
</style>
