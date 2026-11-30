<template>
  <Teleport to="body">
    <div class="modal-backdrop">
      <div class="modal">
        <div class="modal-header">
          <h2>{{ isEdit ? 'Editar proyecto' : template ? 'Duplicar proyecto' : 'Nuevo proyecto' }}</h2>
          <button class="close-btn" @click="$emit('close')">
            <X :size="18" />
          </button>
        </div>

        <form class="modal-body" @submit.prevent="handleSubmit">
          <div class="form-grid">
            <!-- Tipo -->
            <div class="form-group col-span-2">
              <label>Tipo</label>
              <div class="segmented kinds">
                <button
                  v-for="k in KINDS"
                  :key="k.value"
                  type="button"
                  class="seg-btn"
                  :class="[k.value, { active: form.kind === k.value }]"
                  @click="setKind(k.value)"
                >
                  <component :is="k.icon" :size="14" />
                  <span class="seg-label">{{ k.label }}</span>
                  <span class="seg-hint">{{ k.hint }}</span>
                </button>
              </div>
            </div>

            <div class="form-group col-span-2">
              <label>{{ isGrant ? 'Nombre de la postulación *' : 'Título del proyecto *' }}</label>
              <input
                ref="titleInput"
                v-model="form.title"
                type="text"
                :placeholder="isGrant ? 'ej. Fondo de seguridad digital 2027' : 'ej. Auditoría de seguridad para Org XYZ'"
                required
              />
            </div>

            <template v-if="isGrant">
              <div class="form-group col-span-2">
                <label>Organismo / Fundación</label>
                <input v-model="form.funder" type="text" list="funder-options" autocomplete="off" placeholder="ej. Ford Foundation, NSF, Fundación XYZ" />
              </div>
              <div class="form-group col-span-2">
                <label>URL de la convocatoria</label>
                <input v-model="form.grantUrl" type="url" placeholder="https://..." />
              </div>
              <div class="form-group col-span-2">
                <label>Postula como <span class="optional-tag">opcional</span></label>
                <input v-model="form.client" type="text" list="client-options" autocomplete="off" placeholder="Organización o persona que postula" />
              </div>
            </template>

            <div v-else-if="form.kind !== 'personal'" class="form-group col-span-2">
              <label>Cliente</label>
              <input v-model="form.client" type="text" list="client-options" autocomplete="off" placeholder="Nombre del cliente u organización" />
            </div>

            <!-- Sugerencias: clientes y organismos que ya usaste (evita duplicados por typos) -->
            <datalist id="client-options">
              <option v-for="c in knownClients" :key="c" :value="c" />
            </datalist>
            <datalist id="funder-options">
              <option v-for="f in knownFunders" :key="f" :value="f" />
            </datalist>

            <!-- Monto -->
            <div v-if="!noPay" class="col-span-2 price-section">
              <div class="price-header">
                <label>{{ isGrant ? 'Monto solicitado ($)' : 'Monto acordado ($)' }}</label>
                <label class="undefined-toggle">
                  <input v-model="form.priceUndefined" type="checkbox" />
                  <span>Por definir</span>
                </label>
              </div>
              <input
                v-model.number="form.totalAmount"
                type="number"
                placeholder="0"
                min="0"
                :disabled="form.priceUndefined"
              />
              <p class="price-hint">Los adelantos y pagos parciales se registran después como hitos en "Pagos".</p>
            </div>

            <div class="form-group">
              <label>
                {{ isGrant ? 'Deadline' : 'Fecha de entrega' }}
                <span v-if="form.status === 'pending'" class="optional-tag">opcional</span>
              </label>
              <input v-model="form.deliveryDate" type="date" />
            </div>

            <!-- Etapa: solo al crear; después se cambia con las acciones del proyecto -->
            <div v-if="!isEdit" class="form-group">
              <label>Etapa</label>
              <div class="segmented">
                <button type="button" class="seg-btn small" :class="{ active: form.status === 'pending' }" @click="form.status = 'pending'">
                  {{ isGrant ? 'Postulación' : 'Propuesta' }}
                </button>
                <button type="button" class="seg-btn small" :class="{ active: form.status === 'active' }" @click="form.status = 'active'">
                  En curso
                </button>
              </div>
            </div>

            <button type="button" class="more-toggle col-span-2" @click="showMore = !showMore">
              <ChevronDown :size="14" :class="{ open: showMore }" />
              {{ showMore ? 'Menos detalles' : 'Más detalles' }}
              <span v-if="!showMore" class="more-hint">inicio, prioridad, servicio{{ isEdit ? '' : ', notas' }}</span>
            </button>

            <template v-if="showMore">
              <div class="form-group">
                <label>Fecha de inicio</label>
                <input v-model="form.startDate" type="date" />
              </div>

              <div class="form-group">
                <label>Prioridad</label>
                <select v-model="form.priority">
                  <option value="high">Alta</option>
                  <option value="medium">Media</option>
                  <option value="low">Baja</option>
                </select>
              </div>

              <div class="form-group col-span-2">
                <label>Tipo de servicio</label>
                <div class="service-row">
                  <select v-model="form.serviceType" class="service-select">
                    <option value="">Sin especificar</option>
                    <option v-for="t in settings.serviceTypes" :key="t.value" :value="t.value">
                      {{ t.label }}
                    </option>
                  </select>
                  <button type="button" class="add-type-btn" @click="showAddType = !showAddType" title="Agregar tipo">
                    <Plus :size="15" />
                  </button>
                </div>
                <div v-if="showAddType" class="add-type-form">
                  <input v-model="newTypeName" placeholder="Nombre del nuevo tipo..." @keydown.enter.prevent="saveNewType" />
                  <button type="button" @click="saveNewType" :disabled="!newTypeName.trim()">Agregar</button>
                </div>
              </div>

              <div v-if="!isEdit" class="form-group col-span-2">
                <label>Notas <span class="optional-tag">opcional</span></label>
                <textarea v-model="form.notes" rows="3" placeholder="Contexto, detalles, minutas..."></textarea>
              </div>
            </template>
          </div>

          <p v-if="validationError" class="validation-error">{{ validationError }}</p>

          <div class="modal-footer">
            <button type="button" class="btn-secondary" @click="$emit('close')">Cancelar</button>
            <button type="submit" class="btn-primary" :disabled="saving">
              <Loader2 v-if="saving" :size="15" class="spin" />
              {{ isEdit ? 'Guardar cambios' : 'Crear proyecto' }}
            </button>
          </div>
        </form>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { X, Loader2, Plus, Heart, User, Landmark, Briefcase, ChevronDown } from 'lucide-vue-next'
import { useProjectsStore } from '@/stores/projects'
import { useSettingsStore } from '@/stores/settings'
import { useToast } from '@/composables/useToast'
import { projectKind, projectStage } from '@/utils/project'
import { toInputDate } from '@/utils/dates'

const props = defineProps({
  project: { type: Object, default: null },
  initialTitle: { type: String, default: '' },
  // "Duplicar": a project whose kind, client, amount and details prefill a NEW project
  template: { type: Object, default: null },
})

const emit = defineEmits(['close', 'saved', 'created'])

function onKeyDown(e) { if (e.key === 'Escape' && !saving.value) emit('close') }
onMounted(() => {
  document.addEventListener('keydown', onKeyDown)
  if (!props.project) {
    titleInput.value?.focus()
    // Duplicating: the copied title is selected so typing replaces it
    if (props.template) titleInput.value?.select()
  }
})
onUnmounted(() => document.removeEventListener('keydown', onKeyDown))

const store = useProjectsStore()
const settings = useSettingsStore()
const toast = useToast()
const saving = ref(false)
const titleInput = ref(null)
const isEdit = computed(() => !!props.project)
const showAddType = ref(false)
// Edit mode shows everything; creating starts with just the essentials
const showMore = ref(!!props.project)
const newTypeName = ref('')
const validationError = ref('')

const KINDS = [
  { value: 'client', label: 'Cliente', hint: 'Con cobro', icon: Briefcase },
  { value: 'probono', label: 'Pro bono', hint: 'Sin cobro', icon: Heart },
  { value: 'personal', label: 'Personal', hint: 'Propio', icon: User },
  { value: 'grant', label: 'Grant', hint: 'Postulación', icon: Landmark },
]

// Editing → the project; duplicating → the template minus dates, stage and notes
const p = props.project || props.template
const copying = !props.project && !!props.template
const form = ref({
  kind: projectKind(p),
  title: p?.title || props.initialTitle || '',
  client: p?.client || '',
  grantUrl: p?.grantUrl || '',
  funder: p?.funder || '',
  priceUndefined: p?.priceUndefined || false,
  totalAmount: p?.totalAmount || 0,
  startDate: copying ? '' : toInputDate(p?.startDate),
  deliveryDate: copying ? '' : toInputDate(p?.deliveryDate),
  status: copying ? (p?.isGrant ? 'pending' : 'active') : (p?.status || 'active'),
  priority: p?.priority || 'medium',
  serviceType: p?.serviceType || '',
  notes: '',
})

// ── Suggestions from existing projects ──
const uniqueSorted = (values) =>
  [...new Set(values.map((v) => (v || '').trim()).filter((v) => v && v !== 'φ'))].sort((a, b) => a.localeCompare(b, 'es'))
const knownClients = computed(() => uniqueSorted(store.projects.map((x) => x.client)))
const knownFunders = computed(() => uniqueSorted(store.projects.filter((x) => x.isGrant).map((x) => x.funder)))

const isGrant = computed(() => form.value.kind === 'grant')
const noPay = computed(() => form.value.kind === 'probono' || form.value.kind === 'personal')

function setKind(kind) {
  const prev = form.value.kind
  form.value.kind = kind
  if (kind === 'personal' && !form.value.client) form.value.client = 'φ'
  if (prev === 'personal' && kind !== 'personal' && form.value.client === 'φ') form.value.client = ''
  // A new grant usually starts as an application awaiting a decision
  if (!isEdit.value && kind === 'grant' && prev !== 'grant') form.value.status = 'pending'
}

async function saveNewType() {
  if (!newTypeName.value.trim()) return
  const value = await settings.addServiceType(newTypeName.value)
  if (value) form.value.serviceType = value
  newTypeName.value = ''
  showAddType.value = false
}

async function handleSubmit() {
  validationError.value = ''
  const f = form.value

  if (f.startDate && f.deliveryDate && f.deliveryDate < f.startDate) {
    validationError.value = 'La fecha de entrega no puede ser antes que la de inicio.'
    return
  }

  const payload = {
    title: f.title.trim(),
    client: f.kind === 'personal' ? (f.client || 'φ') : f.client.trim(),
    probono: f.kind === 'probono',
    isPersonal: f.kind === 'personal',
    isGrant: f.kind === 'grant',
    grantUrl: f.kind === 'grant' ? f.grantUrl.trim() : '',
    funder: f.kind === 'grant' ? f.funder.trim() : '',
    priceUndefined: noPay.value ? false : f.priceUndefined,
    totalAmount: noPay.value ? 0 : (f.priceUndefined ? null : (f.totalAmount || 0)),
    startDate: f.startDate || null,
    deliveryDate: f.deliveryDate || null,
    priority: f.priority,
    serviceType: f.serviceType,
  }
  if (!isEdit.value) {
    Object.assign(payload, { status: f.status, notes: f.notes, advanceAmount: 0 })
  }

  saving.value = true
  try {
    if (isEdit.value) {
      await store.updateProject(props.project.id, payload)
      toast.success('Proyecto actualizado')
      emit('saved', projectStage(props.project))
    } else {
      const id = await store.createProject(payload)
      toast.success('Proyecto creado')
      emit('saved', projectStage(payload))
      emit('created', id)
    }
    emit('close')
  } catch {
    toast.error('Error al guardar. Intenta de nuevo.')
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.7);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 20px;
}

.modal {
  background: var(--color-bg-card);
  border: 1px solid var(--color-border-light);
  border-radius: 16px;
  width: 100%;
  max-width: 560px;
  max-height: 90vh;
  overflow-y: auto;
}

.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20px 24px;
  border-bottom: 1px solid var(--color-border);
}

.modal-header h2 {
  font-size: 1rem;
  font-weight: 700;
  color: var(--color-text-primary);
  margin: 0;
}

.close-btn {
  background: transparent;
  border: none;
  color: var(--color-text-muted);
  cursor: pointer;
  padding: 4px;
  border-radius: 6px;
  display: flex;
  transition: color 0.15s;
}

.close-btn:hover {
  color: var(--color-text-primary);
}

.modal-body {
  padding: 24px;
}

.form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
  margin-bottom: 20px;
}

.col-span-2 {
  grid-column: 1 / -1;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
  transition: opacity 0.2s;
}

.form-group.dimmed {
  opacity: 0.35;
  pointer-events: none;
}

.form-group label {
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--color-text-secondary);
  letter-spacing: 0.02em;
}

.form-group input,
.form-group select,
.form-group textarea {
  background: var(--color-bg-elevated);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  color: var(--color-text-primary);
  padding: 9px 12px;
  font-size: 0.875rem;
  font-family: inherit;
  outline: none;
  transition: border-color 0.15s;
  width: 100%;
}

.form-group input:focus,
.form-group select:focus,
.form-group textarea:focus {
  border-color: var(--color-brand);
}

.form-group textarea { resize: vertical; }

.form-group select option {
  background: var(--color-bg-card);
}

input[type="date"]::-webkit-calendar-picker-indicator {
  filter: invert(0.5);
}

/* Service type */
.service-row {
  display: flex;
  gap: 6px;
}

.service-select {
  flex: 1;
}

.add-type-btn {
  padding: 0 10px;
  background: var(--color-bg-elevated);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  color: var(--color-text-secondary);
  cursor: pointer;
  display: flex;
  align-items: center;
  transition: all 0.15s;
  flex-shrink: 0;
}

.add-type-btn:hover {
  border-color: var(--color-brand);
  color: var(--color-brand-light);
}

.add-type-form {
  display: flex;
  gap: 6px;
  margin-top: 6px;
}

.add-type-form input {
  flex: 1;
}

.add-type-form button {
  padding: 8px 14px;
  background: var(--color-brand);
  border: none;
  border-radius: 8px;
  color: white;
  font-size: 0.8rem;
  font-weight: 600;
  font-family: inherit;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.15s;
}

.add-type-form button:hover:not(:disabled) {
  background: var(--color-brand-dark);
}

.add-type-form button:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.modal-footer {
  display: flex;
  gap: 10px;
  justify-content: flex-end;
}

.btn-primary,
.btn-secondary {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 9px 18px;
  border-radius: 8px;
  font-size: 0.875rem;
  font-weight: 600;
  cursor: pointer;
  border: none;
  transition: all 0.15s ease;
}

.btn-primary {
  background: var(--color-brand);
  color: white;
}

.btn-primary:hover:not(:disabled) {
  background: var(--color-brand-dark);
}

.btn-primary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-secondary {
  background: var(--color-bg-elevated);
  color: var(--color-text-secondary);
  border: 1px solid var(--color-border);
}

.btn-secondary:hover {
  color: var(--color-text-primary);
}

.validation-error {
  font-size: 0.8rem;
  color: var(--color-rejected);
  background: color-mix(in srgb, var(--color-rejected) 10%, transparent);
  border: 1px solid color-mix(in srgb, var(--color-rejected) 25%, transparent);
  border-radius: 8px;
  padding: 8px 12px;
  margin: 0 0 12px;
}

.spin {
  animation: spin 0.8s linear infinite;
}
@keyframes spin {
  to { transform: rotate(360deg); }
}

@media (max-width: 600px) {
  .modal-backdrop { padding: 0; align-items: flex-end; }
  .modal {
    max-width: 100%;
    max-height: 92vh;
    border-radius: 16px 16px 0 0;
  }
  .modal-header { padding: 16px 18px; }
  .modal-body { padding: 18px; }
  .form-grid { grid-template-columns: 1fr; gap: 14px; }
  .modal-footer { position: sticky; bottom: 0; }
  .btn-primary, .btn-secondary { flex: 1; justify-content: center; }
}

.optional-tag {
  font-size: 0.68rem;
  font-weight: 500;
  color: var(--color-text-muted);
  margin-left: 6px;
  font-style: italic;
}

/* Segmented selectors */
.segmented {
  display: flex;
  gap: 6px;
}

.seg-btn {
  --tone: var(--color-brand-light);
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 9px 6px;
  border-radius: 9px;
  border: 1px solid var(--color-border);
  background: var(--color-bg-elevated);
  color: var(--color-text-secondary);
  font-family: inherit;
  cursor: pointer;
  transition: all 0.15s;
  min-width: 0;
}

.seg-btn.small {
  flex-direction: row;
  justify-content: center;
  font-size: 0.8rem;
  font-weight: 600;
  padding: 8px 6px;
}

.seg-btn.probono  { --tone: #ec4899; }
.seg-btn.personal { --tone: var(--color-accent); }
.seg-btn.grant    { --tone: #f59e0b; }

.seg-btn:hover { border-color: color-mix(in srgb, var(--tone) 50%, transparent); }

.seg-btn.active {
  border-color: color-mix(in srgb, var(--tone) 55%, transparent);
  background: color-mix(in srgb, var(--tone) 12%, var(--color-bg-elevated));
  color: var(--tone);
}

.seg-label { font-size: 0.8rem; font-weight: 700; }
.seg-hint  { font-size: 0.65rem; color: var(--color-text-muted); }

/* Price */
.price-section {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.price-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.price-header > label {
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--color-text-secondary);
}

.undefined-toggle {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 0.75rem;
  color: var(--color-text-muted);
  cursor: pointer;
}

.undefined-toggle input {
  width: 13px;
  height: 13px;
  accent-color: var(--color-brand);
  cursor: pointer;
  margin: 0;
}

.price-section input[type="number"] {
  background: var(--color-bg-elevated);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  color: var(--color-text-primary);
  padding: 9px 12px;
  font-size: 0.875rem;
  font-family: inherit;
  outline: none;
  transition: border-color 0.15s;
  width: 100%;
}

.price-section input:focus { border-color: var(--color-brand); }
.price-section input:disabled { opacity: 0.5; }

.price-hint {
  font-size: 0.72rem;
  color: var(--color-text-muted);
  margin: 0;
}

@media (max-width: 600px) {
  .segmented.kinds { display: grid; grid-template-columns: 1fr 1fr; }
}

.more-toggle {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 0;
  background: transparent;
  border: none;
  color: var(--color-brand-light);
  font-size: 0.8rem;
  font-weight: 600;
  font-family: inherit;
  cursor: pointer;
  text-align: left;
}
.more-toggle svg { transition: transform 0.15s; }
.more-toggle svg.open { transform: rotate(180deg); }
.more-hint { color: var(--color-text-muted); font-weight: 500; font-size: 0.72rem; }
</style>
