const PROD_API_ORIGIN = 'https://inquiry-api.543633378.workers.dev'
const LOCAL_API_ORIGIN = 'http://127.0.0.1:8787'
const PAGES_HOST = 'inquiry-sys.pages.dev'

const isProduction = (hostname) =>
  hostname === PAGES_HOST || hostname.endsWith(`.${PAGES_HOST}`)

export const onRequest = async ({ request, env }) => {
  const url = new URL(request.url)
  const apiOrigin =
    env?.API_ORIGIN || (isProduction(url.hostname) ? PROD_API_ORIGIN : LOCAL_API_ORIGIN)
  const target = `${apiOrigin}${url.pathname}${url.search}`

  const headers = new Headers(request.headers)
  headers.delete('host')

  const hasBody = !['GET', 'HEAD'].includes(request.method)
  try {
    return await fetch(target, {
      method: request.method,
      headers,
      body: hasBody ? request.body : undefined,
      signal: AbortSignal.timeout(30000),
    })
  } catch (error) {
    return new Response(
      JSON.stringify({
        error: `无法访问后端 ${apiOrigin}，请在 apps/api-workers 中运行 npm run dev（${error.message}）`,
      }),
      {
        status: 502,
        headers: {
          'Content-Type': 'application/json; charset=UTF-8',
          'Access-Control-Allow-Origin': '*',
        },
      }
    )
  }
}
