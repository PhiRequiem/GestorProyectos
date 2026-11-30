<template>
  <Teleport to="body">
    <div class="toast-wrap" aria-live="polite">
      <TransitionGroup name="toast" tag="div" class="toast-list">
        <div
          v-for="t in toasts"
          :key="t.id"
          class="toast"
          :class="t.type"
          @click="remove(t.id)"
        >
          <CheckCircle2 v-if="t.type === 'success'" :size="16" class="toast-icon" />
          <XCircle      v-else-if="t.type === 'error'" :size="16" class="toast-icon" />
          <Info         v-else :size="16" class="toast-icon" />
          <span class="toast-msg">{{ t.message }}</span>
          <button v-if="t.action" class="toast-action" @click.stop="t.action.run()">
            <Undo2 :size="13" /> {{ t.action.label }}
          </button>
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>

<script setup>
import { CheckCircle2, XCircle, Info, Undo2 } from 'lucide-vue-next'
import { useToast } from '@/composables/useToast'
const { toasts, remove } = useToast()
</script>

<style scoped>
.toast-wrap {
  position: fixed;
  bottom: 24px;
  right: 24px;
  z-index: 9999;
  pointer-events: none;
}

.toast-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  align-items: flex-end;
}

.toast {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 11px 16px;
  border-radius: 10px;
  font-size: 0.85rem;
  font-weight: 500;
  color: white;
  cursor: pointer;
  pointer-events: all;
  box-shadow: 0 4px 16px rgba(0,0,0,0.3);
  max-width: 360px;
}

.toast.success { background: #059669; }
.toast.error   { background: #dc2626; }
.toast.info    { background: var(--color-brand); }

.toast-icon { flex-shrink: 0; }
.toast-msg { flex: 1; min-width: 0; }

.toast-action {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-left: 4px;
  padding: 4px 10px;
  border-radius: 7px;
  border: 1px solid rgba(255, 255, 255, 0.45);
  background: rgba(255, 255, 255, 0.14);
  color: white;
  font-size: 0.78rem;
  font-weight: 700;
  font-family: inherit;
  cursor: pointer;
  flex-shrink: 0;
  white-space: nowrap;
}
.toast-action:hover { background: rgba(255, 255, 255, 0.26); }

/* Mobile: above the bottom nav, full width */
@media (max-width: 767px) {
  .toast-wrap {
    left: 12px;
    right: 12px;
    bottom: calc(80px + env(safe-area-inset-bottom));
  }
  .toast-list { align-items: stretch; }
  .toast { max-width: none; }
}

.toast-enter-active { transition: all 0.25s ease; }
.toast-leave-active { transition: all 0.2s ease; }
.toast-enter-from   { opacity: 0; transform: translateY(12px) scale(0.95); }
.toast-leave-to     { opacity: 0; transform: translateX(20px); }
</style>
