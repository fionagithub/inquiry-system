import { Router } from 'express'
import multer from 'multer'
import fs from 'node:fs'
import fsp from 'node:fs/promises'
import path from 'node:path'
import crypto from 'node:crypto'
import * as XLSXNamespace from 'xlsx'
import { prisma } from '../prisma.js'
import { redis } from '../redis.js'

// 兼容 xlsx 的 CJS / ESM 导出形态
const XLSX = XLSXNamespace.default || XLSXNamespace

const router = Router()
const CACHE_KEY = 'files:list'
const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR || 'uploads')
const MAX_FILE_SIZE = 20 * 1024 * 1024

// 确保上传目录存在
fs.mkdirSync(UPLOAD_DIR, { recursive: true })

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE, files: 1 },
})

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

const LIST_SELECT = {
  id: true,
  originalName: true,
  mimeType: true,
  category: true,
  size: true,
  sheetName: true,
  rowCount: true,
  downloadCount: true,
  createdAt: true,
}

function parseId(value) {
  const id = Number(value)
  return Number.isInteger(id) && id > 0 ? id : null
}

// multer / busboy 默认按 latin1 解码文件名，中文名需要还原为 UTF-8
function normalizeOriginalName(name) {
  if (!name) return '未命名文件'
  let result = String(name)
  if (/[\u0080-\u00ff]/.test(result) && !/[^\u0000-\u00ff]/.test(result)) {
    const decoded = Buffer.from(result, 'latin1').toString('utf8')
    if (decoded && !decoded.includes('\uFFFD')) {
      result = decoded
    }
  }
  result = result.replace(/[\\/]/g, '_').trim()
  return result || '未命名文件'
}

function detectCategory(name = '', mimeType = '') {
  const ext = path.extname(name).slice(1).toLowerCase()
  if (CATEGORY_BY_EXT[ext]) return CATEGORY_BY_EXT[ext]
  if ((mimeType || '').startsWith('image/')) return 'image'
  if (mimeType === 'application/pdf') return 'pdf'
  if (mimeType === 'text/csv') return 'excel'
  return 'other'
}

function normalizeCell(value) {
  if (value === null || value === undefined) return ''
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return ''
    const pad = (n) => String(n).padStart(2, '0')
    const datePart = `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`
    const hasTime = value.getHours() || value.getMinutes() || value.getSeconds()
    return hasTime
      ? `${datePart} ${pad(value.getHours())}:${pad(value.getMinutes())}`
      : datePart
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : ''
  }
  if (typeof value === 'boolean') return value ? '是' : '否'
  if (typeof value === 'string') return value.trim()
  return String(value)
}

// 解析 Excel / CSV 首个工作表：首行作为表头，其余行作为记录
function parseSpreadsheet(buffer, filename) {
  const ext = path.extname(filename).slice(1).toLowerCase()
  const options = { type: 'buffer', cellDates: true }
  if (ext === 'csv') options.codepage = 65001
  const workbook = XLSX.read(buffer, options)
  const sheetName = workbook.SheetNames?.[0] || null
  if (!sheetName) return { sheetName: null, columns: [], rows: [] }

  const sheet = workbook.Sheets[sheetName]
  const matrix = XLSX.utils.sheet_to_json(sheet, {
    header: 1,
    defval: '',
    raw: true,
    blankrows: false,
  })
  const isNotEmpty = (cell) => cell !== null && cell !== undefined && String(cell).trim() !== ''
  const headerIndex = matrix.findIndex((row) => Array.isArray(row) && row.some(isNotEmpty))
  if (headerIndex === -1) return { sheetName, columns: [], rows: [] }

  const headerRow = matrix[headerIndex] || []
  const maxCols = matrix.reduce(
    (max, row) => Math.max(max, Array.isArray(row) ? row.length : 0),
    headerRow.length
  )

  // 去掉末尾没有任何表头和数据全空的列
  let effectiveCols = maxCols
  while (effectiveCols > 0) {
    const colIdx = effectiveCols - 1
    const hasHeader = isNotEmpty(headerRow[colIdx])
    const hasData = matrix
      .slice(headerIndex + 1)
      .some((row) => Array.isArray(row) && isNotEmpty(row[colIdx]))
    if (hasHeader || hasData) break
    effectiveCols -= 1
  }

  const columns = []
  const used = new Map()
  for (let i = 0; i < effectiveCols; i++) {
    let title = isNotEmpty(headerRow[i]) ? String(headerRow[i]).trim() : `列${i + 1}`
    const count = used.get(title) || 0
    used.set(title, count + 1)
    if (count > 0) title = `${title}(${count + 1})`
    columns.push(title)
  }
  if (!columns.length) return { sheetName, columns: [], rows: [] }

  const rows = []
  for (let r = headerIndex + 1; r < matrix.length; r++) {
    const rawRow = matrix[r]
    if (!Array.isArray(rawRow) || !rawRow.slice(0, effectiveCols).some(isNotEmpty)) continue
    const row = {}
    columns.forEach((col, i) => {
      row[col] = normalizeCell(rawRow[i])
    })
    rows.push(row)
  }

  return { sheetName, columns, rows }
}

function serializeDetail(file) {
  return {
    id: file.id,
    originalName: file.originalName,
    mimeType: file.mimeType,
    category: file.category,
    size: file.size,
    sheetName: file.sheetName,
    columns: Array.isArray(file.columns) ? file.columns : [],
    rows: Array.isArray(file.rows) ? file.rows : [],
    rowCount: file.rowCount,
    downloadCount: file.downloadCount,
    createdAt: file.createdAt,
    rawUrl: `/api/files/${file.id}/raw`,
    downloadUrl: `/api/files/${file.id}/download`,
  }
}

// 根据表头与行数据生成 .xlsx 文件内容
function buildWorkbookBuffer(columns, rows, sheetName = 'Sheet1') {
  const aoa = [columns, ...rows.map((row) => columns.map((col) => row?.[col] ?? ''))]
  const sheet = XLSX.utils.aoa_to_sheet(aoa)
  sheet['!cols'] = columns.map((col) => {
    let width = String(col).length * 2 + 4
    rows.forEach((row) => {
      const len = String(row?.[col] ?? '').length * 2 + 2
      if (len > width) width = len
    })
    return { wch: Math.min(Math.max(width, 8), 50) }
  })
  const workbook = XLSX.utils.book_new()
  const safeSheetName = (sheetName || 'Sheet1').slice(0, 31) || 'Sheet1'
  XLSX.utils.book_append_sheet(workbook, sheet, safeSheetName)
  return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' })
}

async function findFileWithPath(id) {
  const file = await prisma.uploadedFile.findUnique({ where: { id } })
  if (!file) return { file: null, filePath: null }
  const filePath = path.join(UPLOAD_DIR, file.storedName)
  const exists = await fsp
    .access(filePath)
    .then(() => true)
    .catch(() => false)
  return { file, filePath: exists ? filePath : null }
}

// 上传文件或图片（multipart/form-data，字段名 file）
router.post(
  '/upload',
  (req, res, next) => {
    upload.single('file')(req, res, (err) => {
      if (err) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return res.status(413).json({ message: '文件大小不能超过 20MB' })
        }
        return res.status(400).json({ message: err.message || '文件上传失败' })
      }
      next()
    })
  },
  async (req, res, next) => {
    let storedName = null
    try {
      const rawFile = req.file
      if (!rawFile) {
        return res.status(400).json({ message: '请选择要上传的文件' })
      }
      const originalName = normalizeOriginalName(rawFile.originalname)
      const category = detectCategory(originalName, rawFile.mimetype)
      const rawExt = path.extname(originalName).toLowerCase()
      const safeExt = /^\.[a-z0-9]{1,10}$/.test(rawExt) ? rawExt : ''
      storedName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${safeExt}`
      await fsp.writeFile(path.join(UPLOAD_DIR, storedName), rawFile.buffer)

      let parsed = { sheetName: null, columns: [], rows: [] }
      if (category === 'excel') {
        try {
          parsed = parseSpreadsheet(rawFile.buffer, originalName)
        } catch (parseErr) {
          console.warn('[files] 表格解析失败，仅保存原始文件:', parseErr.message)
        }
      }

      const record = await prisma.uploadedFile.create({
        data: {
          originalName,
          storedName,
          mimeType: rawFile.mimetype || null,
          category,
          size: rawFile.size,
          sheetName: parsed.sheetName || null,
          columns: parsed.columns,
          rows: parsed.rows,
          rowCount: parsed.rows.length,
        },
      })
      if (redis) await redis.del(CACHE_KEY).catch(() => {})
      res.status(201).json(serializeDetail(record))
    } catch (err) {
      if (storedName) {
        await fsp.unlink(path.join(UPLOAD_DIR, storedName)).catch(() => {})
      }
      next(err)
    }
  }
)

// 上传记录列表（带 30 秒缓存）
router.get('/', async (req, res, next) => {
  try {
    if (redis) {
      const cached = await redis.get(CACHE_KEY).catch(() => null)
      if (cached) return res.json(JSON.parse(cached))
    }
    const list = await prisma.uploadedFile.findMany({
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 100,
      select: LIST_SELECT,
    })
    if (redis) {
      redis.set(CACHE_KEY, JSON.stringify(list), 'EX', 30).catch(() => {})
    }
    res.json(list)
  } catch (err) {
    next(err)
  }
})

// 导出解析后的表格数据为 Excel
router.get('/:id/export', async (req, res, next) => {
  try {
    const id = parseId(req.params.id)
    if (!id) return res.status(400).json({ message: '文件 ID 不合法' })
    const file = await prisma.uploadedFile.findUnique({ where: { id } })
    if (!file) return res.status(404).json({ message: '文件不存在' })

    const columns = Array.isArray(file.columns) ? file.columns : []
    const rows = Array.isArray(file.rows) ? file.rows : []
    if (!columns.length) {
      return res.status(400).json({ message: '该文件没有可导出的表格数据' })
    }

    const buffer = buildWorkbookBuffer(columns, rows, file.sheetName || 'Sheet1')

    const baseName = path.basename(file.originalName, path.extname(file.originalName)) || '导出数据'
    const exportName = `${baseName}.xlsx`
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    )
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="export-${id}.xlsx"; filename*=UTF-8''${encodeURIComponent(exportName)}`
    )
    res.send(buffer)
  } catch (err) {
    next(err)
  }
})

// 下载原文件
router.get('/:id/download', async (req, res, next) => {
  try {
    const id = parseId(req.params.id)
    if (!id) return res.status(400).json({ message: '文件 ID 不合法' })
    const { file, filePath } = await findFileWithPath(id)
    if (!file) return res.status(404).json({ message: '文件不存在' })
    if (!filePath) return res.status(404).json({ message: '文件内容已丢失' })

    // 下载计数 +1，并清理列表缓存
    prisma.uploadedFile
      .update({ where: { id: file.id }, data: { downloadCount: { increment: 1 } } })
      .then(() => {
        if (redis) redis.del(CACHE_KEY).catch(() => {})
      })
      .catch(() => {})

    const ext = path.extname(file.originalName) || ''
    res.setHeader('Content-Type', file.mimeType || 'application/octet-stream')
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="download-${file.id}${ext}"; filename*=UTF-8''${encodeURIComponent(file.originalName)}`
    )
    res.sendFile(filePath, (err) => {
      if (err && !res.headersSent) next(err)
    })
  } catch (err) {
    next(err)
  }
})

// 在线预览原文件（图片 / PDF）
router.get('/:id/raw', async (req, res, next) => {
  try {
    const id = parseId(req.params.id)
    if (!id) return res.status(400).json({ message: '文件 ID 不合法' })
    const { file, filePath } = await findFileWithPath(id)
    if (!file) return res.status(404).json({ message: '文件不存在' })
    if (!filePath) return res.status(404).json({ message: '文件内容已丢失' })
    res.setHeader('Content-Type', file.mimeType || 'application/octet-stream')
    res.setHeader(
      'Content-Disposition',
      `inline; filename="preview-${file.id}"; filename*=UTF-8''${encodeURIComponent(file.originalName)}`
    )
    res.sendFile(filePath, (err) => {
      if (err && !res.headersSent) next(err)
    })
  } catch (err) {
    next(err)
  }
})

// 重命名文件：仅修改展示文件名，不影响实际存储文件
router.patch('/:id', async (req, res, next) => {
  try {
    const id = parseId(req.params.id)
    if (!id) return res.status(400).json({ message: '文件 ID 不合法' })
    const file = await prisma.uploadedFile.findUnique({ where: { id } })
    if (!file) return res.status(404).json({ message: '文件不存在' })
    const raw = req.body?.name ?? req.body?.originalName
    if (!String(raw ?? '').trim()) return res.status(400).json({ message: '文件名不能为空' })
    const name = normalizeOriginalName(raw)
    if (name.length > 255) return res.status(400).json({ message: '文件名不能超过 255 个字符' })
    const updated = await prisma.uploadedFile.update({
      where: { id },
      data: { originalName: name },
      select: LIST_SELECT,
    })
    if (redis) await redis.del(CACHE_KEY).catch(() => {})
    res.json(updated)
  } catch (err) {
    next(err)
  }
})

// 保存更新表格数据：同步更新数据库记录与本地保存的 Excel 文件
router.put('/:id', async (req, res, next) => {
  try {
    const id = parseId(req.params.id)
    if (!id) return res.status(400).json({ message: '文件 ID 不合法' })
    const file = await prisma.uploadedFile.findUnique({ where: { id } })
    if (!file) return res.status(404).json({ message: '文件不存在' })
    if (file.category !== 'excel') {
      return res.status(400).json({ message: '仅表格类文件支持编辑保存' })
    }

    const { columns: rawColumns, rows: rawRows } = req.body || {}
    if (!Array.isArray(rawColumns) || !rawColumns.length) {
      return res.status(400).json({ message: '表头数据不能为空' })
    }
    if (!Array.isArray(rawRows)) {
      return res.status(400).json({ message: '表格数据格式不正确' })
    }
    if (rawColumns.length > 200 || rawRows.length > 5000) {
      return res.status(400).json({ message: '表格数据过大，最多支持 200 列 5000 行' })
    }

    const columns = []
    const seen = new Set()
    for (const rawCol of rawColumns) {
      if (rawCol === null || rawCol === undefined) continue
      const title = String(rawCol).trim() || `列${columns.length + 1}`
      let unique = title
      let suffix = 2
      while (seen.has(unique)) {
        unique = `${title}(${suffix++})`
      }
      seen.add(unique)
      columns.push(unique)
    }
    if (!columns.length) return res.status(400).json({ message: '表头数据不能为空' })

    const rows = rawRows.map((rawRow) => {
      const source =
        rawRow && typeof rawRow === 'object' && !Array.isArray(rawRow) ? rawRow : {}
      const row = {}
      columns.forEach((col) => {
        const value = Object.prototype.hasOwnProperty.call(source, col) ? source[col] : ''
        row[col] = normalizeCell(value)
      })
      return row
    })

    const buffer = buildWorkbookBuffer(columns, rows, file.sheetName || 'Sheet1')
    const oldPath = path.join(UPLOAD_DIR, file.storedName)
    const oldExt = path.extname(file.storedName).toLowerCase()
    let storedName = file.storedName
    let mimeType = file.mimeType
    let originalName = file.originalName

    if (oldExt === '.xlsx') {
      await fsp.writeFile(oldPath, buffer)
    } else {
      // 原文件为 csv/xls 时，保存为新的 xlsx 文件并替换旧文件
      storedName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}.xlsx`
      await fsp.writeFile(path.join(UPLOAD_DIR, storedName), buffer)
      await fsp.unlink(oldPath).catch(() => {})
      mimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      const baseName = path.basename(file.originalName, path.extname(file.originalName)) || '文件'
      originalName = `${baseName}.xlsx`
    }

    const updated = await prisma.uploadedFile.update({
      where: { id },
      data: {
        originalName,
        storedName,
        mimeType,
        size: buffer.length,
        columns,
        rows,
        rowCount: rows.length,
      },
    })
    if (redis) await redis.del(CACHE_KEY).catch(() => {})
    res.json(serializeDetail(updated))
  } catch (err) {
    next(err)
  }
})

// 文件详情（包含解析出的表头与表格数据）
router.get('/:id', async (req, res, next) => {
  try {
    const id = parseId(req.params.id)
    if (!id) return res.status(400).json({ message: '文件 ID 不合法' })
    const file = await prisma.uploadedFile.findUnique({ where: { id } })
    if (!file) return res.status(404).json({ message: '文件不存在' })
    res.json(serializeDetail(file))
  } catch (err) {
    next(err)
  }
})

// 删除上传记录及本地文件
router.delete('/:id', async (req, res, next) => {
  try {
    const id = parseId(req.params.id)
    if (!id) return res.status(400).json({ message: '文件 ID 不合法' })
    const file = await prisma.uploadedFile.findUnique({ where: { id } })
    if (!file) return res.status(404).json({ message: '文件不存在' })
    await prisma.uploadedFile.delete({ where: { id } })
    await fsp.unlink(path.join(UPLOAD_DIR, file.storedName)).catch(() => {})
    if (redis) await redis.del(CACHE_KEY).catch(() => {})
    res.json({ success: true, id })
  } catch (err) {
    next(err)
  }
})

export default router
