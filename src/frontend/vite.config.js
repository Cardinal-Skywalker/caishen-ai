import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'path'
import fs from 'fs'

// Custom plugin to handle SPA routing fallback
function spaFallback() {
  return {
    name: 'spa-fallback',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        // Let Vite handle the request first
        next()
      })
    },
    configurePreview(server) {
      server.middlewares.use(async (req, res, next) => {
        // Let Vite handle the request first
        next()
      })
    }
  }
}

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
      'pages': resolve(__dirname, 'pages')
    }
  },
  optimizeDeps: {
    include: ['vue', 'vue-router']
  },
  server: {
    port: 8888,
    host: '0.0.0.0',
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true
      }
    }
  }
})