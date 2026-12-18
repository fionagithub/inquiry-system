const SITE_ORIGIN = 'https://inquiry-sys.pages.dev'
const SHARE_VERSION = '5'

export const onRequest = ({ request, next }) => {
  const url = new URL(request.url)
  const isLocal = ['localhost', '127.0.0.1'].includes(url.hostname)

  if (
    !isLocal &&
    url.pathname === '/' &&
    !url.searchParams.has('v')
  ) {
    return Response.redirect(`${SITE_ORIGIN}/?v=${SHARE_VERSION}`, 302)
  }

  return next()
}
