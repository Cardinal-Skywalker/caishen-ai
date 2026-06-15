import { createRouter, createWebHistory } from 'vue-router'
import { isLoggedIn, getToken, verifyToken, removeToken } from '../utils/auth'

// Public routes that don't require auth
const publicRoutes = ['/login', '/register', '/admin_login', '/admin', '/fortune-select']

const routes = [
  {
    path: '/login',
    name: 'login',
    component: () => import('../../pages/login/login.vue'),
    meta: { requiresAuth: false }
  },
  {
    path: '/register',
    name: 'register',
    component: () => import('../../pages/register/register.vue'),
    meta: { requiresAuth: false }
  },
  {
    path: '/',
    name: 'home',
    component: () => import('../../pages/index/index.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/diary',
    name: 'diary',
    component: () => import('../../pages/diary/diary.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/growth',
    name: 'growth',
    component: () => import('../../pages/growth/growth.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/my',
    name: 'my',
    component: () => import('../../pages/my/my.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/chat',
    name: 'chat',
    component: () => import('../../pages/chat/chat.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/diary-detail',
    name: 'diary-detail',
    component: () => import('../../pages/diary-detail/diary-detail.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/shop',
    name: 'shop',
    component: () => import('../../pages/shop/shop.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/admin_login',
    name: 'admin-login',
    component: () => import('../../pages/admin_login/admin-login.vue'),
    meta: { requiresAuth: false }
  },
  {
    path: '/admin',
    name: 'admin',
    component: () => import('../../pages/admin/admin.vue'),
    meta: { requiresAuth: false, requiresAdmin: true }
  },
  {
    path: '/settings',
    name: 'settings',
    component: () => import('../../pages/settings/settings.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/inventory',
    name: 'inventory',
    component: () => import('../../pages/inventory/inventory.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/fortune-select',
    name: 'fortune-select',
    component: () => import('../../pages/fortune-select/fortune-select.vue'),
    meta: { requiresAuth: false, public: true }
  },
  {
    path: '/fortune-evolution',
    name: 'fortune-evolution',
    component: () => import('../../pages/fortune-evolution/fortune-evolution.vue'),
    meta: { requiresAuth: true }
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

// Flag to track if token has been verified this session
let tokenVerified = false

// Navigation guard with auth protection
router.beforeEach(async (to, from, next) => {
  console.log('Route guard:', to.path, 'from:', from.path)

  // Check if route requires auth (default to true if not specified)
  const requiresAuth = to.meta.requiresAuth !== false
  const requiresAdmin = to.meta.requiresAdmin === true

  // Check admin access FIRST (before public routes check)
  if (to.path === '/admin' || to.path === '/admin_login') {
    console.log('Admin route detected')
    if (to.path === '/admin_login') {
      next()
      return
    }
    // For /admin, check admin token
    const adminToken = localStorage.getItem('admin_token')
    console.log('Admin token:', adminToken ? 'exists' : 'missing')
    if (!adminToken) {
      next('/admin_login')
      return
    }
    next()
    return
  }

  // Allow access to other public routes
  if (publicRoutes.includes(to.path)) {
    next()
    return
  }

  // If route requires auth but user is not logged in locally
  if (requiresAuth && !isLoggedIn()) {
    next('/login')
    return
  }

  // If user is logged in but token not verified this session
  if (isLoggedIn() && !tokenVerified) {
    try {
      const result = await verifyToken()
      if (!result.success) {
        // Token verification failed, remove token and redirect to login
        removeToken()
        next('/login')
        return
      }
      tokenVerified = true
    } catch (error) {
      // Verification error, allow access but mark as verified to prevent infinite loop
      console.warn('Token verification error:', error)
      tokenVerified = true
    }
  }

  next()
})

export default router