<template>
  <div class="notes">
    <div v-if="showTitle" class="notes-header">
      <h3><FileText :size="15" /> Notas</h3>
      <span class="save-state" :class="state">{{ stateLabel }}</span>
    </div>
    <textarea
      v-model="value"
      class="notes-editor"
      :style="{ minHeight: minHeight }"
      placeholder="Contexto, acuerdos, minutas, accesos pendientes..."
      @input="schedule"
      @blur="flush"
    ></textarea>
    <p v-if="!showTitle" class="save-hint" :class="state">{{ stateLabel || 'Se guarda automáticamente.' }}</p>
  </div>
</template>

<script setup>
import { ref, computed, watch, onBeforeUnmount } from 'vue'
import { FileText } from 'lucide-vue-next'
import { useProjectsStore } from '@/stores/projects'
import { useToast } from '@/composables/useToast'

const props = defineProps({
  project: { type: Object, required: true },
  showTitle: { type: Boolean, default: true },
  minHeight: { type: String, default: '180px' },
})

const store = useProjectsStore()
const toast = useToast()
const value = ref(props.project.notes || '')
const state = ref('') // '' | 'dirty' | 'saving' | 'saved' | 'error'
let timer = null

const stateLabel = computed(() => ({
  dirty: 'Sin guardar…', saving: 'Guardando…', saved: 'Guardado', error: 'Error al guardar',
}[state.value] ?? ''))

// Follow remote changes only while the user isn't editing
watch(() => props.project.notes, (v) => {
  if (state.value !== 'dirty' && state.value !== 'saving') value.value = v || ''
})

function schedule() {
  state.value = 'dirty'
  clearTimeout(timer)
  timer = setTimeout(flush, 1200)
}

async function flush() {
  clearTimeout(timer)
  if (value.value === (props.project.notes || '')) {
    if (state.value === 'dirty') state.value = ''
    return
  }
  state.value = 'saving'
  try {
    await store.updateProject(props.project.id, { notes: value.value })
    state.value = 'saved'
  } catch {
    state.value = 'error'
    toast.error('No se pudieron guardar las notas')
  }
}

onBeforeUnmount(() => { if (state.value === 'dirty') flush() })
</script>

<style scoped>
.notes { display: flex; flex-direction: column; gap: 10px; height: 100%; }

.notes-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.notes-header h3 {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.875rem;
  font-weight: 700;
  color: var(--color-text-primary);
  margin: 0;
}

.save-state, .save-hint {
  font-size: 0.7rem;
  color: var(--color-text-muted);
  margin: 0;
}
.save-state.saved, .save-hint.saved { color: var(--color-active); }
.save-state.error, .save-hint.error { color: var(--color-rejected); }

.notes-editor {
  flex: 1;
  width: 100%;
  background: var(--color-bg-elevated);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  color: var(--color-text-primary);
  padding: 10px 12px;
  font-size: 0.875rem;
  font-family: inherit;
  line-height: 1.65;
  outline: none;
  resize: vertical;
  transition: border-color 0.15s;
}
.notes-editor:focus { border-color: var(--color-brand); }
</style>
