import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    tanstackRouter({ target: 'react', autoCodeSplitting: true }),
    react(),
    tailwindcss(),
  ],
  server: {
    proxy: {
      '/toxiproxy': {
        target: "http://localhost:8474",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/toxiproxy/, ''),
        headers: { 'User-Agent': 'ds-project-dev-proxy' },
      }
    }
  }
})
