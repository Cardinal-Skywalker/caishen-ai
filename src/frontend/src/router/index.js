import { createRouter, createWebHistory } from 'vue-router'
import { isLoggedIn, getToken } from '../utils/auth'

// Public routes that don't require auth
const publicRoutes = ['/login', '/register', '/admin_login']

const routes = [
  {
    path: '/login',
    name: 'login',
    component: () => import('../../pages/login/login.vue')
  },
  {
    path: '/register',
    name: 'register',
    component: () => import('../../pages/register/register.vue')
  },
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
  },
  {
    path: '/admin_login',
    name: 'admin-login',
    component: () => import('../../pages/admin_login/admin-login.vue')
  },
  {
    path: '/admin',
    name: 'admin',
    component: () => import('../../pages/admin/admin.vue')
  },
  {
    path: '/settings',
    name: 'settings',
    component: () => import('../../pages/settings/settings.vue')
  },
  {
    path: '/inventory',
    name: 'inventory',
    component: () => import('../../pages/inventory/inventory.vue')
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

// Simple navigation guard - only check localStorage exists
// API verification happens in background when making API calls
router.beforeEach((to, from, next) => {
  // Allow access to public routes
  if (publicRoutes.includes(to.path)) {
    next()
    return
  }

  // Check if token exists locally
  if (!getToken()) {
    next('/login')
    return
  }

  next()
})

export default router