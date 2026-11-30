<template>
  <span
    class="due-chip"
    :class="[modelValue ? dueTone(modelValue) : 'empty', { editable }]"
    :title="modelValue ? formatDate(modelValue, 'long') : (editable ? 'Poner fecha' : '')"
  >
    <CalendarClock :size="11" />
    <span>{{ modelValue ? dueLabel(modelValue) : placeholder }}</span>
    <!-- Invisible native picker over the chip: a tap opens the OS date picker -->
    <input
      v-if="editable"
      type="date"
      class="due-input"
      :value="toInputDate(modelValue)"
      :aria-label="modelValue ? 'Cambiar fecha' : 'Poner fecha'"
      @click="openPicker"
      @change="onChange"
    />
  </span>
</template>

<script setup>
import { CalendarClock } from 'lucide-vue-next'
import { dueLabel, dueTone, formatDate, toInputDate } from '@/utils/dates'

defineProps({
  modelValue: { type: [String, Object], default: null },
  editable: { type: Boolean, default: true },
  placeholder: { type: String, default: 'Fecha' },
})
const emit = defineEmits(['update:modelValue'])

function openPicker(e) {
  // Desktop browsers only open the calendar from its icon; showPicker opens it from anywhere
  try { e.target.showPicker?.() } catch { /* not allowed here: native behavior */ }
}

function onChange(e) {
  emit('update:modelValue', e.target.value || null)
}
</script>

<style scoped>
.due-chip {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 1px 6px;
  border-radius: 5px;
  font-size: 0.7rem;
  font-weight: 600;
  color: var(--color-text-muted);
  background: var(--color-bg-elevated);
  white-space: nowrap;
  flex-shrink: 0;
  line-height: 1.5;
}

.due-chip.editable { cursor: pointer; }
.due-chip.editable:hover { color: var(--color-text-primary); }

.due-chip.soon { color: var(--color-pending); }
.due-chip.today { color: var(--color-brand-light); background: color-mix(in srgb, var(--color-brand) 14%, transparent); }
.due-chip.overdue { color: var(--color-rejected); background: color-mix(in srgb, var(--color-rejected) 12%, transparent); }

.due-chip.empty {
  background: transparent;
  border: 1px dashed var(--color-border-light);
  opacity: 0.75;
}

.due-input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: pointer;
  border: 0;
  padding: 0;
  font-size: 16px; /* avoids iOS zoom */
}
.due-input::-webkit-calendar-picker-indicator {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  cursor: pointer;
}
</style>
