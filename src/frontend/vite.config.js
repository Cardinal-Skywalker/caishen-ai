import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  optimizeDeps: {
    include: ['vue', 'vue-router']
  },
  server: {
    port: 8080,
    host: '0.0.0.0'
  }
})