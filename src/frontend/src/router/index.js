import { createRouter, createWebHistory } from 'vue-router'

const routes = [
  {
    path: '/',
    name: 'home',
    component: () => import('../../pages/index/index.vue')
  },
  {
    path: '/diary',
    name: 'diary',
    component: () => import('../../pages/diary/diary.vue')
  },
  {
    path: '/growth',
    name: 'growth',
    component: () => import('../../pages/growth/growth.vue')
  },
  {
    path: '/my',
    name: 'my',
    component: () => import('../../pages/my/my.vue')
  },
  {
    path: '/chat',
    name: 'chat',
    component: () => import('../../pages/chat/chat.vue')
  },
  {
    path: '/diary-detail',
    name: 'diary-detail',
    component: () => import('../../pages/diary-detail/diary-detail.vue')
  },
  {
    path: '/shop',
    name: 'shop',
    component: () => import('../../pages/shop/shop.vue')
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

export default router