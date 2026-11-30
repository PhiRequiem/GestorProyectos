<template>
  <aside class="sidebar">
    <div class="sidebar-logo">
      <div class="logo-icon">
        <svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect width="32" height="32" rx="8" fill="url(#grad-sb)" />
          <text x="16" y="23" text-anchor="middle" font-family="Georgia, serif" font-size="20" font-weight="700" fill="white">φ</text>
          <defs>
            <linearGradient id="grad-sb" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
              <stop stop-color="#6366f1"/>
              <stop offset="1" stop-color="#8b5cf6"/>
            </linearGradient>
          </defs>
        </svg>
      </div>
      <span class="logo-text">PhiProjects</span>
      <button class="theme-icon-btn" @click="toggle" :title="dark ? 'Modo claro' : 'Modo oscuro'">
        <Sun v-if="dark" :size="15" />
        <Moon v-else :size="15" />
      </button>
    </div>

    <button class="search-btn" title="Buscar o crear (⌘K)" @click="openPalette()">
      <Search :size="15" />
      <span>Buscar o crear…</span>
      <kbd>⌘K</kbd>
    </button>

    <nav class="sidebar-nav">
      <RouterLink
        v-for="item in NAV"
        :key="item.to"
        :to="item.to"
        class="nav-item"
        :class="{ active: isActive(item) }"
        :title="item.label"
      >
        <component :is="item.icon" :size="18" />
        <span>{{ item.label }}</span>
        <span v-if="item.badge?.value" class="nav-badge" :class="item.tone">{{ item.badge.value }}</span>
      </RouterLink>

      <button class="new-btn" title="Nuevo proyecto (N)" @click="openNewProject()">
        <Plus :size="16" />
        <span>Nuevo proyecto</span>
      </button>
    </nav>

    <div class="sidebar-footer">
      <RouterLink to="/settings" class="user-info" title="Ajustes">
        <div class="user-avatar-placeholder">
          {{ user?.displayName?.[0] || user?.email?.[0] || 'U' }}
        </div>
        <div class="user-details">
          <p class="user-name">{{ user?.displayName || 'Mi cuenta' }}</p>
          <p class="user-email">{{ user?.email }}</p>
        </div>
      </RouterLink>
      <RouterLink to="/settings" class="logout-btn" :class="{ active: route.name === 'Settings' }" title="Ajustes">
        <Settings :size="16" />
      </RouterLink>
    </div>
  </aside>
</template>

<script setup>
import { useRoute, RouterLink } from 'vue-router'
import { storeToRefs } from 'pinia'
import { Home, Briefcase, ListChecks, Archive, Settings, Sun, Moon, Search, Plus } from 'lucide-vue-next'
import { useAuthStore } from '@/stores/auth'
import { useTheme } from '@/composables/useTheme'
import { useUi } from '@/composables/useUi'
import { useBadges } from '@/composables/useBadges'

const route = useRoute()
const { user } = storeToRefs(useAuthStore())
const { dark, toggle } = useTheme()
const { openPalette, openNewProject } = useUi()
const { urgent, tasksDue } = useBadges()

const NAV = [
  { to: '/', name: 'Today', label: 'Hoy', icon: Home, badge: urgent, tone: 'red' },
  { to: '/projects', name: 'Projects', label: 'Proyectos', icon: Briefcase },
  { to: '/tasks', name: 'Tasks', label: 'Tareas', icon: ListChecks, badge: tasksDue },
  { to: '/archive', name: 'Archive', label: 'Archivo', icon: Archive },
]

const isActive = (item) => route.name === item.name || route.meta.section === item.name
</script>

<style scoped>
.sidebar {
  width: 240px;
  min-height: 100vh;
  background: var(--color-bg-sidebar);
  border-right: 1px solid var(--color-border);
  display: flex;
  flex-direction: column;
  padding: 24px 0;
  flex-shrink: 0;
}

@media (max-width: 767px) {
  .sidebar { display: none; }
}

@media (min-width: 768px) and (max-width: 1023px) {
  .sidebar { width: 64px; }
  .logo-text, .nav-section-label, .nav-item span,
  .user-details, .theme-icon-btn { display: none; }
  .sidebar-logo { justify-content: center; padding: 0 0 20px; }
  .nav-item { justify-content: center; padding: 10px; }
  .sidebar-footer { justify-content: center; padding: 16px 0 0; }
  .user-info { justify-content: center; }
}

.sidebar-logo {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 20px 24px;
  border-bottom: 1px solid var(--color-border);
}

.theme-icon-btn {
  margin-left: auto;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 7px;
  border: 1px solid var(--color-border);
  background: transparent;
  color: var(--color-text-muted);
  cursor: pointer;
  flex-shrink: 0;
  transition: all 0.15s ease;
}

.theme-icon-btn:hover {
  border-color: var(--color-brand);
  color: var(--color-brand-light);
}

.logo-icon svg {
  width: 32px;
  height: 32px;
}

.logo-text {
  font-size: 1rem;
  font-weight: 700;
  color: var(--color-text-primary);
  letter-spacing: -0.02em;
}

.sidebar-nav {
  flex: 1;
  padding: 20px 12px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.nav-section-label {
  font-size: 0.65rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--color-text-muted);
  padding: 0 8px;
  margin: 0 0 8px;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 12px;
  border-radius: 8px;
  color: var(--color-text-secondary);
  text-decoration: none;
  font-size: 0.875rem;
  font-weight: 500;
  transition: all 0.15s ease;
}

.nav-item:hover {
  background: var(--color-bg-elevated);
  color: var(--color-text-primary);
}

.nav-item.active {
  background: color-mix(in srgb, var(--color-brand) 15%, transparent);
  color: var(--color-brand-light);
}

.sidebar-footer {
  padding: 16px 12px 0;
  border-top: 1px solid var(--color-border);
  display: flex;
  align-items: center;
  gap: 8px;
}

.user-info {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: 0;
}

.user-avatar {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  object-fit: cover;
  flex-shrink: 0;
}

.user-avatar-placeholder {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: linear-gradient(135deg, var(--color-brand), var(--color-accent));
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.8rem;
  font-weight: 700;
  color: white;
  flex-shrink: 0;
  text-transform: uppercase;
}

.user-details {
  min-width: 0;
}

.user-name {
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--color-text-primary);
  margin: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.user-email {
  font-size: 0.7rem;
  color: var(--color-text-muted);
  margin: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.logout-btn {
  padding: 6px;
  border-radius: 6px;
  border: none;
  background: transparent;
  color: var(--color-text-muted);
  cursor: pointer;
  transition: all 0.15s ease;
  flex-shrink: 0;
}




.search-btn {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 16px 12px 0;
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid var(--color-border);
  background: var(--color-bg-elevated);
  color: var(--color-text-muted);
  font-size: 0.8rem;
  font-family: inherit;
  cursor: pointer;
  transition: border-color 0.15s;
}
.search-btn:hover { border-color: var(--color-brand); color: var(--color-text-secondary); }
.search-btn span { flex: 1; text-align: left; }
.search-btn kbd {
  font-family: inherit;
  font-size: 0.65rem;
  font-weight: 600;
  padding: 1px 5px;
  border-radius: 4px;
  border: 1px solid var(--color-border-light);
}

.nav-badge {
  margin-left: auto;
  min-width: 18px;
  padding: 0 6px;
  border-radius: 99px;
  font-size: 0.68rem;
  font-weight: 700;
  text-align: center;
  background: var(--color-bg-elevated);
  color: var(--color-text-secondary);
}
.nav-badge.red { background: color-mix(in srgb, var(--color-rejected) 18%, transparent); color: var(--color-rejected); }

.new-btn {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 12px;
  padding: 9px 12px;
  border-radius: 8px;
  border: 1px dashed var(--color-border-light);
  background: transparent;
  color: var(--color-text-secondary);
  font-size: 0.85rem;
  font-weight: 600;
  font-family: inherit;
  cursor: pointer;
  transition: all 0.15s;
}
.new-btn:hover { border-color: var(--color-brand); color: var(--color-brand-light); border-style: solid; }

.user-info { text-decoration: none; }
.logout-btn { display: flex; }
.logout-btn:hover, .logout-btn.active {
  background: color-mix(in srgb, var(--color-brand) 15%, transparent);
  color: var(--color-brand-light);
}

.sidebar { position: sticky; top: 0; height: 100vh; height: 100dvh; min-height: 0; }

@media (min-width: 768px) and (max-width: 1023px) {
  .search-btn span, .search-btn kbd, .new-btn span, .nav-badge { display: none; }
  .search-btn, .new-btn { justify-content: center; margin-left: 8px; margin-right: 8px; }
}
</style>
