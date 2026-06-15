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
      'pages': resolve(__dirname, 'pages'),
      './router': resolve(__dirname, 'src/router'),
      './router/index.js': resolve(__dirname, 'src/router/index.js'),
      '../utils/auth': resolve(__dirname, 'src/utils/auth.js')
    }
  },
  optimizeDeps: {
    include: ['vue', 'vue-router']
  },
  server: {
    port: 5173,
    host: '0.0.0.0',
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true
      },
      '/uploads': {
        target: 'http://localhost:3000',
        changeOrigin: true
      }
    }
  }
})