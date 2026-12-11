/**
 * router/index.ts
 *
 * Manual routes for ./src/pages/*.vue
 */

// Composables
import { createRouter, createWebHistory } from 'vue-router'
import Index from '@/pages/index.vue'

const Gym = () => import('@/pages/gym.vue')
const GymIntegrationHelper = () => import('@/pages/gym-integration-helper.vue')
const SprayWall = () => import('@/pages/spray-wall.vue')
const SprayWallIntegrationHelper = () => import('@/pages/spray-wall-integration-helper.vue')

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      component: Index,
    },
    {
      path: '/gyms/:id/:name',
      component: Gym,
    },
    {
      path: '/gyms/:id/:name/integration-helper',
      component: GymIntegrationHelper,
    },
    {
      path: '/gyms/:id/:name/spray-walls/:sprayWallId',
      component: SprayWall,
    },
    {
      path: '/gyms/:id/:name/spray-walls/:sprayWallId/integration-helper',
      component: SprayWallIntegrationHelper,
    },
  ],
})

export default router
