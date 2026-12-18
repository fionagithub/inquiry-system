const PROD_API_ORIGIN = 'https://inquiry-api.543633378.workers.dev'
const LOCAL_API_ORIGIN = 'http://127.0.0.1:8787'

export const onRequest = async ({ request }) => {
  const url = new URL(request.url)
  const isLocal = ['localhost', '127.0.0.1'].includes(url.hostname)
  const apiOrigin = isLocal ? LOCAL_API_ORIGIN : PROD_API_ORIGIN
  const target = `${apiOrigin}${url.pathname}${url.search}`

  const headers = new Headers(request.headers)
  headers.delete('host')

  const hasBody = !['GET', 'HEAD'].includes(request.method)
  return fetch(target, {
    method: request.method,
    headers,
    body: hasBody ? request.body : undefined,
  })
}
