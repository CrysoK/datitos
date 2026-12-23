import { createRouter, createWebHistory } from "vue-router";
import App from "../App.vue";
import { trackPageView } from "../services/analytics";

const routes = [
  {
    path: "/",
    component: App,
  },
  {
    path: "/:pathMatch(.*)*",
    name: "NotFound",
    component: App
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

router.afterEach((to) => {
  trackPageView(to.fullPath)
})

export default router

