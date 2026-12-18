import { CACHE_KEYS, cacheDelete } from './cache.js'

const DAY_MS = 24 * 60 * 60 * 1000
const BATCH_SIZE = 50

function retentionDays(env) {
  const value = Number(env.FILE_RETENTION_DAYS)
  return Number.isFinite(value) && value > 0 ? value : 365
}

export async function cleanupExpiredFiles(env, now = Date.now()) {
  if (!env.DB) return 0

  const cutoff = new Date(now - retentionDays(env) * DAY_MS).toISOString()
  const { results } = await env.DB.prepare(`
    SELECT id FROM uploaded_files WHERE created_at < ?
  `)
    .bind(cutoff)
    .all()

  if (!results.length) return 0

  const statements = results.map((row) =>
    env.DB.prepare('DELETE FROM file_chunks WHERE file_id = ?').bind(row.id)
  )
  statements.push(
    env.DB.prepare('DELETE FROM uploaded_files WHERE created_at < ?').bind(cutoff)
  )

  for (let i = 0; i < statements.length; i += BATCH_SIZE) {
    await env.DB.batch(statements.slice(i, i + BATCH_SIZE))
  }

  await cacheDelete(env, CACHE_KEYS.files)
  return results.length
}
