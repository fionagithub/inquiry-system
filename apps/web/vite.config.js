import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

const API_TARGET = 'http://127.0.0.1:8787'

const apiProxy = {
  '/api': {
    target: API_TARGET,
    changeOrigin: true,
    configure: (proxy) => {
      proxy.on('error', (error, _req, res) => {
        if (!res.headersSent) {
          res.writeHead(502, { 'Content-Type': 'application/json; charset=UTF-8' })
        }
        res.end(
          JSON.stringify({
            error: `无法访问后端 ${API_TARGET}，请在 apps/api-workers 中运行 npm run dev（${error.message}）`,
          })
        )
      })
    },
  },
}

export default defineConfig({
  plugins: [vue()],
  server: {
    host: true,
    allowedHosts: true,
    port: 5173,
    proxy: apiProxy,
  },
  preview: {
    host: true,
    allowedHosts: true,
    port: 4173,
    proxy: apiProxy,
  },
})
