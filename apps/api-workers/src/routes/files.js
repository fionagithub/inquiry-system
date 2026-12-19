import { cleanupExpiredFiles } from '../cleanup.js'
import { CACHE_KEYS, cacheDelete, cacheGet, cacheSet } from '../cache.js'
import { mapFileList, parseJsonArray, serializeFile } from '../db.js'
import { HttpError, binary, json, parseId, readJson } from '../http.js'
import { buildTableWithTotal, buildWorkbookBuffer, getExtension, normalizeCell, parseSpreadsheet } from '../spreadsheet.js'

const CATEGORY_BY_EXT = {
  xlsx: 'excel',
  xls: 'excel',
  csv: 'excel',
  doc: 'word',
  docx: 'word',
  pdf: 'pdf',
  png: 'image',
  jpg: 'image',
  jpeg: 'image',
  gif: 'image',
  webp: 'image',
  bmp: 'image',
  svg: 'image',
}

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
const CHUNK_SIZE = 1024 * 1024
const SELECT_COLUMNS = `
  id, original_name, stored_name, mime_type, category, size,
  sheet_name, columns_json, rows_json, row_count, download_count, created_at
`

export async function handleFiles(request, env, path) {
  const segments = path.split('/').filter(Boolean)

  if (segments.length === 2) {
    if (request.method === 'POST') return uploadFile(request, env)
    if (request.method === 'GET') return listFiles(env)
  }

  if (segments.length === 3 && segments[2] === 'upload' && request.method === 'POST') {
    return uploadFile(request, env)
  }

  if (segments.length === 3 && segments[2] === 'create-excel' && request.method === 'POST') {
    return createExcel(request, env)
  }

  const id = parseId(segments[2])
  if (!id) throw new HttpError('文件 ID 不合法', 400)

  const action = segments[3]
  if (segments.length === 3) {
    if (request.method === 'GET') return getFileDetail(env, id)
    if (request.method === 'PUT') return updateFile(request, env, id)
    if (request.method === 'PATCH') return renameFile(request, env, id)
    if (request.method === 'DELETE') return deleteFile(env, id)
  }
  if (segments.length === 4 && request.method === 'GET') {
    if (action === 'download') return downloadFile(env, id)
    if (action === 'raw') return previewFile(env, id)
    if (action === 'export') return exportFile(env, id)
    if (action === 'intent') return getIntentRoute(env, id)
  }
  if (segments.length === 4 && request.method === 'PUT') {
    if (action === 'intent') return saveIntentRoute(request, env, id)
  }

  return json({ error: 'Not Found' }, 404)
}

function normalizeOriginalName(name) {
  let result = String(name || '').replace(/\\/g, '/').split('/').pop().trim()
  if (result && /^[\u0080-\u00ff]+$/.test(result)) {
    try {
      const bytes = Uint8Array.from(result, (char) => char.charCodeAt(0))
      const decoded = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
      if (decoded) result = decoded
    } catch {
      // 保留原始文件名
    }
  }
  return result.replace(/[\\/]/g, '_').trim() || '未命名文件'
}

function detectCategory(name, mimeType = '') {
  const ext = getExtension(name)
  if (CATEGORY_BY_EXT[ext]) return CATEGORY_BY_EXT[ext]
  if (mimeType.startsWith('image/')) return 'image'
  if (mimeType === 'application/pdf') return 'pdf'
  if (mimeType === 'text/csv') return 'excel'
  return 'other'
}

function makeStoredName(ext = '') {
  const bytes = crypto.getRandomValues(new Uint8Array(6))
  const suffix = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return `${Date.now()}-${suffix}${ext ? `.${ext}` : ''}`
}

function stripExtension(name) {
  const ext = getExtension(name)
  if (!ext) return String(name || '文件')
  return String(name).slice(0, -(ext.length + 1)) || '文件'
}

function maxFileSize(env) {
  const value = Number(env.MAX_FILE_SIZE)
  return Number.isFinite(value) && value > 0 ? value : 20 * 1024 * 1024
}

async function findFile(env, id) {
  return env.DB.prepare(`SELECT ${SELECT_COLUMNS} FROM uploaded_files WHERE id = ?`)
    .bind(id)
    .first()
}

function parseIntent(value) {
  if (!value || typeof value !== 'string') return null
  try {
    const parsed = JSON.parse(value)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null
  } catch {
    return null
  }
}

async function getIntent(env, id) {
  const row = await env.DB.prepare(`
    SELECT payload_json FROM file_intents WHERE file_id = ?
  `)
    .bind(id)
    .first()
  return row ? parseIntent(row.payload_json) : null
}

async function saveIntent(env, id, payload) {
  const now = new Date().toISOString()
  await env.DB.prepare(`
    INSERT INTO file_intents (file_id, payload_json, created_at, updated_at)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(file_id) DO UPDATE SET
      payload_json = excluded.payload_json,
      updated_at = excluded.updated_at
  `)
    .bind(id, JSON.stringify(payload), now, now)
    .run()
}

function chunkStatements(env, fileId, buffer) {
  const statements = []
  for (let offset = 0, index = 0; offset < buffer.byteLength; offset += CHUNK_SIZE, index++) {
    const end = Math.min(offset + CHUNK_SIZE, buffer.byteLength)
    statements.push(
      env.DB.prepare(`
        INSERT INTO file_chunks (file_id, chunk_index, data)
        VALUES (?, ?, ?)
      `).bind(fileId, index, buffer.slice(offset, end))
    )
  }
  return statements
}

async function writeChunks(env, fileId, buffer) {
  const statements = chunkStatements(env, fileId, buffer)
  if (statements.length) await env.DB.batch(statements)
}

async function deleteChunks(env, fileId) {
  await env.DB.prepare('DELETE FROM file_chunks WHERE file_id = ?').bind(fileId).run()
}

function toUint8Array(value) {
  if (value instanceof ArrayBuffer) return new Uint8Array(value)
  if (ArrayBuffer.isView(value)) {
    return new Uint8Array(value.buffer, value.byteOffset, value.byteLength)
  }
  if (Array.isArray(value)) return Uint8Array.from(value)
  return new Uint8Array()
}

async function readFileBuffer(env, row) {
  const { results } = await env.DB.prepare(`
    SELECT data FROM file_chunks WHERE file_id = ? ORDER BY chunk_index
  `)
    .bind(row.id)
    .all()

  const chunks = results.map((result) => toUint8Array(result.data))
  const total = chunks.reduce((sum, chunk) => sum + chunk.byteLength, 0)
  if (total !== row.size) throw new HttpError('文件内容已丢失', 404)

  const output = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    output.set(chunk, offset)
    offset += chunk.byteLength
  }
  return output.buffer
}

async function uploadFile(request, env) {
  let form
  try {
    form = await request.formData()
  } catch {
    throw new HttpError('请求格式不正确，需要 multipart/form-data', 400)
  }

  const file = form.get('file')
  if (!file || typeof file.arrayBuffer !== 'function') {
    throw new HttpError('请选择要上传的文件', 400)
  }

  const buffer = await file.arrayBuffer()
  if (buffer.byteLength > maxFileSize(env)) {
    throw new HttpError('文件大小不能超过 20MB', 413)
  }

  const intent = parseIntent(form.get('intent'))
  const originalName = normalizeOriginalName(file.name)
  const mimeType = file.type || null
  const category = detectCategory(originalName, mimeType || '')
  const rawExt = getExtension(originalName)
  const storedName = makeStoredName(/^[a-z0-9]{1,10}$/.test(rawExt) ? rawExt : '')

  let parsed = { sheetName: null, columns: [], rows: [] }
  if (category === 'excel') {
    try {
      parsed = parseSpreadsheet(buffer, originalName)
    } catch (error) {
      console.warn('[files] 表格解析失败，仅保存原始文件:', error.message)
    }
  }

  let id = null
  try {
    const result = await env.DB.prepare(`
      INSERT INTO uploaded_files (
        original_name, stored_name, mime_type, category, size,
        sheet_name, columns_json, rows_json, row_count
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
      .bind(
        originalName,
        storedName,
        mimeType,
        category,
        buffer.byteLength,
        parsed.sheetName || null,
        JSON.stringify(parsed.columns),
        JSON.stringify(parsed.rows),
        parsed.rows.length
      )
      .run()

    id = Number(result.meta?.last_row_id)
    await writeChunks(env, id, buffer)
    if (intent) await saveIntent(env, id, intent)

    const row = await findFile(env, id)
    await cacheDelete(env, CACHE_KEYS.files)
    return json(serializeFile(row, intent), 201)
  } catch (error) {
    if (id) {
      await deleteChunks(env, id).catch(() => {})
      await env.DB.prepare('DELETE FROM file_intents WHERE file_id = ?')
        .bind(id)
        .run()
        .catch(() => {})
      await env.DB.prepare('DELETE FROM uploaded_files WHERE id = ?')
        .bind(id)
        .run()
        .catch(() => {})
    }
    throw error
  }
}

async function createExcel(request, env) {
  const body = await readJson(request)
  let originalName = normalizeOriginalName(body?.name || body?.originalName || '新建表格')
  if (!/\.(xlsx|xls)$/i.test(originalName)) originalName = `${originalName}.xlsx`

  const columns = ['列1', '列2', '列3']
  const rows = [
    { 列1: '', 列2: '', 列3: '' },
    { 列1: '', 列2: '', 列3: '' },
  ]
  const buffer = buildWorkbookBuffer(columns, rows, 'Sheet1')

  const result = await env.DB.prepare(`
    INSERT INTO uploaded_files (
      original_name, stored_name, mime_type, category, size,
      sheet_name, columns_json, rows_json, row_count
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)
    .bind(
      originalName,
      makeStoredName('xlsx'),
      XLSX_MIME,
      'excel',
      buffer.byteLength,
      'Sheet1',
      JSON.stringify(columns),
      JSON.stringify(rows),
      rows.length
    )
    .run()
  const id = Number(result.meta?.last_row_id)
  await writeChunks(env, id, buffer)
  await cacheDelete(env, CACHE_KEYS.files)
  return json(serializeFile(await findFile(env, id)), 201)
}

async function listFiles(env) {
  await cleanupExpiredFiles(env)

  const cached = await cacheGet(env, CACHE_KEYS.files)
  if (cached) return json(cached)

  const { results } = await env.DB.prepare(`
    SELECT id, original_name, mime_type, category, size,
           sheet_name, row_count, download_count, created_at
    FROM uploaded_files
    ORDER BY created_at DESC, id DESC
    LIMIT 100
  `).all()
  const list = results.map(mapFileList)

  await cacheSet(env, CACHE_KEYS.files, list)
  return json(list)
}

async function getFileDetail(env, id) {
  const row = await findFile(env, id)
  if (!row) throw new HttpError('文件不存在', 404)
  const intent = await getIntent(env, id)
  return json(serializeFile(row, intent))
}

async function getIntentRoute(env, id) {
  const row = await findFile(env, id)
  if (!row) throw new HttpError('文件不存在', 404)
  return json({ intent: await getIntent(env, id) })
}

async function saveIntentRoute(request, env, id) {
  const row = await findFile(env, id)
  if (!row) throw new HttpError('文件不存在', 404)
  const body = await readJson(request)
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError('意向数据格式不正确', 400)
  }
  await saveIntent(env, id, body)
  return json({ success: true, intent: body })
}

async function exportFile(env, id) {
  const row = await findFile(env, id)
  if (!row) throw new HttpError('文件不存在', 404)

  const columns = parseJsonArray(row.columns_json)
  const rows = parseJsonArray(row.rows_json)
  if (!columns.length) throw new HttpError('该文件没有可导出的表格数据', 400)

  const exportData = buildTableWithTotal(columns, rows)
  const buffer = buildWorkbookBuffer(exportData.columns, exportData.rows, row.sheet_name || 'Sheet1')
  const exportName = `${stripExtension(row.original_name)}.xlsx`
  return binary(buffer, {
    'Content-Type': XLSX_MIME,
    'Content-Disposition': `attachment; filename="export-${id}.xlsx"; filename*=UTF-8''${encodeURIComponent(exportName)}`,
  })
}

async function downloadFile(env, id) {
  const row = await findFile(env, id)
  if (!row) throw new HttpError('文件不存在', 404)

  const columns = row.category === 'excel' ? parseJsonArray(row.columns_json) : []
  let buffer
  let mimeType = row.mime_type || 'application/octet-stream'
  let downloadName = row.original_name
  if (columns.length) {
    const rows = parseJsonArray(row.rows_json)
    const downloadData = buildTableWithTotal(columns, rows)
    buffer = buildWorkbookBuffer(downloadData.columns, downloadData.rows, row.sheet_name || 'Sheet1')
    mimeType = XLSX_MIME
    downloadName = `${stripExtension(row.original_name)}.xlsx`
  } else {
    buffer = await readFileBuffer(env, row)
  }

  await env.DB.prepare('UPDATE uploaded_files SET download_count = download_count + 1 WHERE id = ?')
    .bind(id)
    .run()
  await cacheDelete(env, CACHE_KEYS.files)

  const ext = getExtension(downloadName)
  const suffix = ext ? `.${ext}` : ''
  return binary(buffer, {
    'Content-Type': mimeType,
    'Content-Length': String(buffer.byteLength),
    'Content-Disposition': `attachment; filename="download-${id}${suffix}"; filename*=UTF-8''${encodeURIComponent(downloadName)}`,
  })
}

async function previewFile(env, id) {
  const row = await findFile(env, id)
  if (!row) throw new HttpError('文件不存在', 404)
  const buffer = await readFileBuffer(env, row)

  return binary(buffer, {
    'Content-Type': row.mime_type || 'application/octet-stream',
    'Content-Length': String(buffer.byteLength),
    'Content-Disposition': `inline; filename="preview-${id}"; filename*=UTF-8''${encodeURIComponent(row.original_name)}`,
  })
}

async function updateFile(request, env, id) {
  const row = await findFile(env, id)
  if (!row) throw new HttpError('文件不存在', 404)
  if (row.category !== 'excel') throw new HttpError('仅表格类文件支持编辑保存', 400)

  const body = await readJson(request)
  const rawColumns = body.columns
  const rawRows = body.rows
  if (!Array.isArray(rawColumns) || !rawColumns.length) {
    throw new HttpError('表头数据不能为空', 400)
  }
  if (!Array.isArray(rawRows)) throw new HttpError('表格数据格式不正确', 400)
  if (rawColumns.length > 200 || rawRows.length > 5000) {
    throw new HttpError('表格数据过大，最多支持 200 列 5000 行', 400)
  }

  const columns = []
  const seen = new Set()
  for (const rawColumn of rawColumns) {
    if (rawColumn === null || rawColumn === undefined) continue
    const title = String(rawColumn).trim() || `列${columns.length + 1}`
    let unique = title
    let suffix = 2
    while (seen.has(unique)) unique = `${title}(${suffix++})`
    seen.add(unique)
    columns.push(unique)
  }
  if (!columns.length) throw new HttpError('表头数据不能为空', 400)

  const rows = rawRows.map((rawRow) => {
    const source = rawRow && typeof rawRow === 'object' && !Array.isArray(rawRow) ? rawRow : {}
    const record = {}
    for (const column of columns) {
      record[column] = normalizeCell(
        Object.prototype.hasOwnProperty.call(source, column) ? source[column] : ''
      )
    }
    return record
  })

  const buffer = buildWorkbookBuffer(columns, rows, row.sheet_name || 'Sheet1')
  let storedName = row.stored_name
  let mimeType = row.mime_type
  let originalName = row.original_name

  if (getExtension(storedName) !== 'xlsx') {
    storedName = makeStoredName('xlsx')
    mimeType = XLSX_MIME
    originalName = `${stripExtension(row.original_name)}.xlsx`
  }

  await deleteChunks(env, id)
  await writeChunks(env, id, buffer)

  await env.DB.prepare(`
    UPDATE uploaded_files
    SET original_name = ?, stored_name = ?, mime_type = ?, size = ?,
        columns_json = ?, rows_json = ?, row_count = ?
    WHERE id = ?
  `)
    .bind(
      originalName,
      storedName,
      mimeType,
      buffer.byteLength,
      JSON.stringify(columns),
      JSON.stringify(rows),
      rows.length,
      id
    )
    .run()

  await cacheDelete(env, CACHE_KEYS.files)
  return json(serializeFile(await findFile(env, id), await getIntent(env, id)))
}

async function renameFile(request, env, id) {
  const row = await findFile(env, id)
  if (!row) throw new HttpError('文件不存在', 404)

  const body = await readJson(request)
  const name = normalizeOriginalName(body?.name ?? body?.originalName)
  if (!name) throw new HttpError('文件名不能为空', 400)
  if (name.length > 255) throw new HttpError('文件名不能超过 255 个字符', 400)

  await env.DB.prepare('UPDATE uploaded_files SET original_name = ? WHERE id = ?')
    .bind(name, id)
    .run()
  await cacheDelete(env, CACHE_KEYS.files)
  return json(serializeFile(await findFile(env, id), await getIntent(env, id)))
}

async function deleteFile(env, id) {
  const row = await findFile(env, id)
  if (!row) throw new HttpError('文件不存在', 404)

  await env.DB.prepare('DELETE FROM uploaded_files WHERE id = ?').bind(id).run()
  await deleteChunks(env, id)
  await cacheDelete(env, CACHE_KEYS.files)
  return json({ success: true, id })
}
