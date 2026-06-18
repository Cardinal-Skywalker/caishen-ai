import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'path'

export default defineConfig({
  base: './',  // 相对路径，部署到子目录也能跑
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
  // 移动端兼容性：覆盖范围广、压缩后体积小
  build: {
    target: 'es2018',  // 覆盖 iOS Safari 11+ / Android Chrome 65+
    cssTarget: 'chrome60',
    minify: 'esbuild',
    cssCodeSplit: true,
    assetsInlineLimit: 4096,
    rollupOptions: {
      output: {
        // 拆包，减少首屏加载
        manualChunks: {
          vue: ['vue', 'vue-router']
        }
      }
    }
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
  },
  preview: {
    port: 4173,
    host: '0.0.0.0'
  }
})