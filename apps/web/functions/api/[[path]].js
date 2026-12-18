const API_ORIGIN = 'https://inquiry-api.543633378.workers.dev'

export const onRequest = async ({ request }) => {
  const url = new URL(request.url)
  const target = `${API_ORIGIN}${url.pathname}${url.search}`

  const headers = new Headers(request.headers)
  headers.delete('host')

  const hasBody = !['GET', 'HEAD'].includes(request.method)
  return fetch(target, {
    method: request.method,
    headers,
    body: hasBody ? request.body : undefined,
  })
}
