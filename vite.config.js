import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 9998,
    proxy: {
      '/api': 'http://localhost:9999',
      '/mcp': 'http://localhost:9999',
    }
  },
  build: {
    outDir: 'dist',
  }
})
