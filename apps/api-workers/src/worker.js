import { cleanupExpiredFiles } from './cleanup.js'
import { handleFiles } from './routes/files.js'
import { handleInquiries } from './routes/inquiries.js'
import { CORS_HEADERS, HttpError, json } from './http.js'

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS })
    }

    const { pathname } = new URL(request.url)

    try {
      if (pathname === '/api/health') {
        return json({ status: 'ok', time: new Date().toISOString() })
      }
      if (pathname.startsWith('/api/inquiries')) {
        return await handleInquiries(request, env, pathname)
      }
      if (pathname.startsWith('/api/files')) {
        return await handleFiles(request, env, pathname)
      }
      return json({ error: 'Not Found' }, 404)
    } catch (error) {
      if (error instanceof HttpError) {
        return json({ error: error.message }, error.status)
      }
      console.error('[worker] 请求处理失败:', error)
      return json({ error: '服务器内部错误' }, 500)
    }
  },

  async scheduled(event, env, ctx) {
    ctx.waitUntil(cleanupExpiredFiles(env))
  },
}
