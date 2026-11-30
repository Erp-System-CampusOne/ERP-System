import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'url'

const VENDOR_PACKAGES = ['react', 'react-dom', 'react-router', 'react-router-dom']
const UI_PACKAGES = ['@radix-ui/react-dialog', '@radix-ui/react-popover', '@radix-ui/react-slot', 'lucide-react']
const CHART_PACKAGES = ['recharts', 'd3-array', 'd3-color', 'd3-ease', 'd3-format', 'd3-interpolate', 'd3-path', 'd3-scale', 'd3-shape', 'd3-time', 'd3-time-format', 'victory-vendor']

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      }
    }
  },
  build: {
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalized = id.replace(/\\/g, '/')
          if (VENDOR_PACKAGES.some((pkg) => normalized.includes(`/node_modules/${pkg}/`))) {
            return 'vendor'
          }
          if (UI_PACKAGES.some((pkg) => normalized.includes(`/node_modules/${pkg}/`))) {
            return 'ui'
          }
          if (CHART_PACKAGES.some((pkg) => normalized.includes(`/node_modules/${pkg}/`))) {
            return 'charts'
          }
        }
      }
    }
  }
})
