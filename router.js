import { createRouter, createWebHistory } from 'vue-router'
import AIConsultation from './AIConsultation.vue'
import HomePage from './pages/HomePage.vue'
import LoginPage from './pages/LoginPage.vue'
import ProfilePage from './pages/ProfilePage.vue'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'home', component: HomePage },
    { path: '/login', name: 'login', component: LoginPage, meta: { standalone: true } },
    { path: '/consultation', redirect: '/consultation/photo' },
    {
      path: '/consultation/:step(photo|style|archive)',
      name: 'consultation-step',
      component: AIConsultation,
      props: { customerId: 'C001' },
    },
    { path: '/profile', name: 'profile', component: ProfilePage },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
})

export default router
