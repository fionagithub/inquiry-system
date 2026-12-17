import { CACHE_KEYS, cacheDelete, cacheGet, cacheSet } from '../cache.js'
import { mapInquiry } from '../db.js'
import { HttpError, json, parseId, readJson } from '../http.js'

const SELECT_COLUMNS = `
  id, product_name, spec, quantity, contact, remark,
  price, quote_note, status, created_at, updated_at
`

export async function handleInquiries(request, env, path) {
  const segments = path.split('/').filter(Boolean)

  if (segments.length === 2) {
    if (request.method === 'POST') return createInquiry(request, env)
    if (request.method === 'GET') return listInquiries(env)
  }

  if (segments.length === 4 && segments[3] === 'quote' && request.method === 'PATCH') {
    return quoteInquiry(request, env, parseId(segments[2]))
  }

  return json({ error: 'Not Found' }, 404)
}

async function createInquiry(request, env) {
  const body = await readJson(request)
  const productName = String(body.productName || '').trim()
  if (!productName) throw new HttpError('产品名称不能为空', 400)

  const quantity = body.quantity == null || body.quantity === ''
    ? null
    : Number(body.quantity)
  if (quantity !== null && !Number.isInteger(quantity)) {
    throw new HttpError('数量必须是整数', 400)
  }

  const result = await env.DB.prepare(`
    INSERT INTO inquiries (product_name, spec, quantity, contact, remark)
    VALUES (?, ?, ?, ?, ?)
  `)
    .bind(
      productName,
      body.spec || null,
      quantity,
      body.contact || null,
      body.remark || null
    )
    .run()

  const id = Number(result.meta?.last_row_id)
  const row = await env.DB.prepare(`SELECT ${SELECT_COLUMNS} FROM inquiries WHERE id = ?`)
    .bind(id)
    .first()

  await cacheDelete(env, CACHE_KEYS.inquiries)
  return json(mapInquiry(row), 201)
}

async function listInquiries(env) {
  const cached = await cacheGet(env, CACHE_KEYS.inquiries)
  if (cached) return json(cached)

  const { results } = await env.DB.prepare(`
    SELECT ${SELECT_COLUMNS}
    FROM inquiries
    ORDER BY created_at DESC, id DESC
    LIMIT 100
  `).all()
  const list = results.map(mapInquiry)

  await cacheSet(env, CACHE_KEYS.inquiries, list)
  return json(list)
}

async function quoteInquiry(request, env, id) {
  if (!id) throw new HttpError('询价单 ID 不合法', 400)

  const body = await readJson(request)
  const price = Number(body.price)
  if (body.price == null || body.price === '' || !Number.isFinite(price)) {
    throw new HttpError('报价金额不合法', 400)
  }

  const result = await env.DB.prepare(`
    UPDATE inquiries
    SET price = ?, quote_note = ?, status = 'QUOTED',
        updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
    WHERE id = ?
  `)
    .bind(price, body.quoteNote || null, id)
    .run()

  if (!result.meta?.changes) throw new HttpError('询价单不存在', 404)

  const row = await env.DB.prepare(`SELECT ${SELECT_COLUMNS} FROM inquiries WHERE id = ?`)
    .bind(id)
    .first()

  await cacheDelete(env, CACHE_KEYS.inquiries)
  return json(mapInquiry(row))
}
