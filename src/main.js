import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
import './style.css'
import { useAuthStore } from './stores/auth'
import { usePwa } from './composables/usePwa'

const savedTheme = localStorage.getItem('theme') || 'dark'
document.documentElement.setAttribute('data-theme', savedTheme)

const app = createApp(App)
const pinia = createPinia()
app.use(pinia)

// Start auth listener immediately so it's ready before the first route resolves
useAuthStore().init()

// Register the service worker / install listeners as early as possible
usePwa()

app.use(router)
app.mount('#app')
