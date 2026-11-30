<template>
  <span class="badge" :style="{ '--badge-color': STAGES[current]?.color }">{{ stageLabel(current) }}</span>
</template>

<script setup>
import { computed } from 'vue'
import { STAGES, projectStage, stageLabel } from '@/utils/project'

const props = defineProps({
  project: { type: Object, default: null },
  // Explicit stage key (proposal | active | closing | closed | rejected)
  stage: { type: String, default: null },
})

const current = computed(() => props.stage ?? projectStage(props.project))
</script>

<style scoped>
.badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 10px;
  border-radius: 99px;
  font-size: 0.72rem;
  font-weight: 600;
  letter-spacing: 0.02em;
  white-space: nowrap;
  color: var(--badge-color);
  background: color-mix(in srgb, var(--badge-color) 15%, transparent);
}
.badge::before {
  content: '';
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: currentColor;
}
</style>
