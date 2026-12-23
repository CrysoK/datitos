import './assets/normalize.css'

import './style.css'
import { createApp } from 'vue'
import App from './App.vue'
import router from './router'

import { initAnalytics } from './services/analytics'

initAnalytics()

const app = createApp(App)
app.use(router)
app.mount('#app')

