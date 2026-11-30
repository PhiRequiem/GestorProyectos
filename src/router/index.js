import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const routes = [
  {
    path: '/login',
    name: 'Login',
    component: () => import('@/views/LoginView.vue'),
    meta: { public: true, title: 'Iniciar sesión' },
  },
  {
    path: '/',
    component: () => import('@/components/layout/AppLayout.vue'),
    meta: { requiresAuth: true },
    children: [
      {
        path: '',
        name: 'Today',
        component: () => import('@/views/TodayView.vue'),
        meta: { title: 'Hoy' },
      },
      {
        path: 'projects',
        name: 'Projects',
        component: () => import('@/views/ProjectsView.vue'),
        meta: { title: 'Proyectos' },
      },
      {
        path: 'projects/:id',
        name: 'ProjectDetail',
        component: () => import('@/views/ProjectDetailView.vue'),
        meta: { title: 'Proyecto', section: 'Projects' },
      },
      {
        path: 'tasks',
        name: 'Tasks',
        component: () => import('@/views/TasksView.vue'),
        meta: { title: 'Tareas' },
      },
      {
        path: 'archive',
        name: 'Archive',
        component: () => import('@/views/ArchiveView.vue'),
        meta: { title: 'Archivo' },
      },
      {
        path: 'settings',
        name: 'Settings',
        component: () => import('@/views/SettingsView.vue'),
        meta: { title: 'Ajustes' },
      },
    ],
  },
  { path: '/:pathMatch(.*)*', redirect: '/' },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior(to, from, saved) {
    if (saved) return saved
    // Query-only changes (filters, tabs) keep the scroll position
    if (to.path === from.path) return false
    return { top: 0 }
  },
})

router.beforeEach(async (to) => {
  const authStore = useAuthStore()
  if (authStore.loading) await authStore.init()

  if (to.meta.requiresAuth && !authStore.user) return { path: '/login', query: to.fullPath !== '/' ? { next: to.fullPath } : {} }
  if (to.meta.public && authStore.user) return '/'
})

router.afterEach((to, from) => {
  // Query-only changes (filters, tabs) keep whatever title the view set
  if (to.path === from.path && from.matched.length) return
  const title = to.matched.at(-1)?.meta?.title
  document.title = title ? `${title} · PhiProjects` : 'PhiProjects'
})

// A stale lazy chunk after a deploy (old index.html cached) → reload once
router.onError((err, to) => {
  if (/Failed to fetch dynamically imported module|Importing a module script failed/i.test(err?.message)) {
    if (!sessionStorage.getItem('chunk-reload')) {
      sessionStorage.setItem('chunk-reload', '1')
      window.location.assign(to.fullPath)
    }
  }
})
router.afterEach(() => sessionStorage.removeItem('chunk-reload'))

export default router
