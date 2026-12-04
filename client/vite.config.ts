import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath, URL } from 'url'

// https://vitejs.dev/config/
export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  // On Vercel the frontend is a static site with no /api proxy, so the build must know the
  // backend URL. Fail the build loudly instead of shipping a site whose API calls hit index.html.
  if (command === 'build' && process.env.VERCEL && !env.VITE_API_URL) {
    throw new Error('VITE_API_URL is not set. Set it in the Vercel project (e.g. https://<service>.onrender.com/api).')
  }

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url))
      }
    },
    build: {
      rollupOptions: {
        output: {
          // Split the big libraries out of the app entry so they download in parallel and stay cached
          // across deploys. Charts load only with the dashboards that draw them.
          manualChunks(id) {
            const path = id.replace(/\\/g, '/') // Windows ids use backslashes
            if (!path.includes('/node_modules/')) return undefined
            if (/\/node_modules\/(react|react-dom|scheduler)\//.test(path)) return 'vendor-react'
            if (/\/node_modules\/(react-router|react-router-dom)\//.test(path)) return 'vendor-router'
            if (path.includes('/node_modules/@supabase/')) return 'vendor-supabase'
            if (path.includes('/node_modules/@tanstack/')) return 'vendor-query'
            if (/\/node_modules\/(recharts|d3-[^/]+|victory-vendor|decimal\.js-light|es-toolkit|immer|redux|react-redux|@reduxjs)\//.test(path)) return 'vendor-charts'
            return undefined
          },
        },
      },
    },
    server: {
      port: 5173,
      // Bind to all interfaces so the dev server is reachable from outside a container.
      host: true,
      // Bind mounts on Windows/macOS do not deliver file events to the container.
      watch: env.CHOKIDAR_USEPOLLING ? { usePolling: true } : undefined,
      proxy: {
        '/api': {
          // Local: http://localhost:3000. Docker Compose sets VITE_PROXY_TARGET=http://server:3000
          // (the internal service name; the browser never sees it).
          target: env.VITE_PROXY_TARGET || 'http://localhost:3000',
          changeOrigin: true,
        }
      }
    }
  }
})
