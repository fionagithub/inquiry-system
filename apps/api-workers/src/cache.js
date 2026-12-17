export const CACHE_KEYS = {
  inquiries: 'inquiries:list',
  files: 'files:list',
}

function resolveTtl(env) {
  const value = Number(env.CACHE_TTL_SECONDS)
  if (!Number.isFinite(value) || value <= 0) return 60
  return Math.max(60, Math.floor(value))
}

export async function cacheGet(env, key) {
  if (!env.CACHE) return null
  try {
    const raw = await env.CACHE.get(key)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export async function cacheSet(env, key, value) {
  if (!env.CACHE) return
  try {
    await env.CACHE.put(key, JSON.stringify(value), {
      expirationTtl: resolveTtl(env),
    })
  } catch {
    // 缓存失败不影响主流程
  }
}

export async function cacheDelete(env, ...keys) {
  if (!env.CACHE) return
  await Promise.allSettled(keys.map((key) => env.CACHE.delete(key)))
}
