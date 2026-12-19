const SITE_ORIGIN = 'https://inquiry-sys.pages.dev'
const SHARE_VERSION = '5'
const PAGES_HOST = 'inquiry-sys.pages.dev'

const isProduction = (hostname) =>
  hostname === PAGES_HOST || hostname.endsWith(`.${PAGES_HOST}`)

export const onRequest = ({ request, next }) => {
  const url = new URL(request.url)

  if (
    isProduction(url.hostname) &&
    url.pathname === '/' &&
    !url.searchParams.has('v')
  ) {
    return Response.redirect(`${SITE_ORIGIN}/?v=${SHARE_VERSION}`, 302)
  }

  return next()
}
