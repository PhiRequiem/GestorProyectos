<template>
  <nav class="bottom-nav">
    <RouterLink to="/" class="bnav-item" :class="{ active: route.name === 'Today' }">
      <span class="icon-wrap">
        <Home :size="21" />
        <span v-if="urgent" class="dot-badge">{{ urgent }}</span>
      </span>
      <span>Hoy</span>
    </RouterLink>
    <RouterLink to="/projects" class="bnav-item" :class="{ active: route.name === 'Projects' || route.meta.section === 'Projects' || route.name === 'Archive' }">
      <Briefcase :size="21" />
      <span>Proyectos</span>
    </RouterLink>

    <button class="fab" aria-label="Buscar o crear" @click="openPalette()">
      <Plus :size="24" />
    </button>

    <RouterLink to="/tasks" class="bnav-item" :class="{ active: route.name === 'Tasks' }">
      <span class="icon-wrap">
        <ListChecks :size="21" />
        <span v-if="tasksDue" class="dot-badge soft">{{ tasksDue }}</span>
      </span>
      <span>Tareas</span>
    </RouterLink>
    <RouterLink to="/settings" class="bnav-item" :class="{ active: route.name === 'Settings' }">
      <Settings :size="21" />
      <span>Ajustes</span>
    </RouterLink>
  </nav>
</template>

<script setup>
import { useRoute } from 'vue-router'
import { Home, Briefcase, ListChecks, Settings, Plus } from 'lucide-vue-next'
import { useUi } from '@/composables/useUi'
import { useBadges } from '@/composables/useBadges'

const route = useRoute()
const { openPalette } = useUi()
const { urgent, tasksDue } = useBadges()
</script>

<style scoped>
.bottom-nav {
  display: none;
}

@media (max-width: 767px) {
  .bottom-nav {
    display: flex;
    align-items: stretch;
    position: fixed;
    bottom: 0;
    left: 0;
    right: 0;
    background: color-mix(in srgb, var(--color-bg-sidebar) 92%, transparent);
    backdrop-filter: blur(12px);
    -webkit-backdrop-filter: blur(12px);
    border-top: 1px solid var(--color-border);
    z-index: 100;
    padding-bottom: env(safe-area-inset-bottom);
  }
}

.bnav-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  padding: 9px 4px 8px;
  color: var(--color-text-muted);
  text-decoration: none;
  font-size: 0.65rem;
  font-weight: 600;
  -webkit-tap-highlight-color: transparent;
  transition: color 0.15s;
}

.bnav-item.active {
  color: var(--color-brand-light);
}

.icon-wrap { position: relative; display: flex; }

.dot-badge {
  position: absolute;
  top: -5px;
  right: -9px;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  border-radius: 99px;
  background: var(--color-rejected);
  color: white;
  font-size: 0.6rem;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
}
.dot-badge.soft { background: var(--color-brand); }

.fab {
  align-self: center;
  width: 48px;
  height: 48px;
  margin: -14px 6px 0;
  border-radius: 16px;
  border: none;
  background: linear-gradient(135deg, var(--color-brand), var(--color-accent));
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 6px 18px color-mix(in srgb, var(--color-brand) 45%, transparent);
  cursor: pointer;
  flex-shrink: 0;
  -webkit-tap-highlight-color: transparent;
}
.fab:active { transform: scale(0.95); }
</style>
