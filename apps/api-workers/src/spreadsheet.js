import * as XLSX from 'xlsx'

export function normalizeCell(value) {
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
  if (typeof value === 'number') return Number.isFinite(value) ? value : ''
  if (typeof value === 'boolean') return value ? '是' : '否'
  if (typeof value === 'string') return value.trim()
  return String(value)
}

export function parseSpreadsheet(arrayBuffer, filename) {
  const ext = getExtension(filename)
  const options = { type: 'array', cellDates: true }
  if (ext === 'csv') options.codepage = 65001

  const workbook = XLSX.read(new Uint8Array(arrayBuffer), options)
  const sheetName = workbook.SheetNames?.[0] || null
  if (!sheetName) return { sheetName: null, columns: [], rows: [] }

  const sheet = workbook.Sheets[sheetName]
  const matrix = XLSX.utils.sheet_to_json(sheet, {
    header: 1,
    defval: '',
    raw: true,
    blankrows: false,
  })

  const isNotEmpty = (cell) =>
    cell !== null && cell !== undefined && String(cell).trim() !== ''
  const headerIndex = matrix.findIndex(
    (row) => Array.isArray(row) && row.some(isNotEmpty)
  )
  if (headerIndex === -1) return { sheetName, columns: [], rows: [] }

  const headerRow = matrix[headerIndex] || []
  const maxCols = matrix.reduce(
    (max, row) => Math.max(max, Array.isArray(row) ? row.length : 0),
    headerRow.length
  )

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

const FIELD_WORDS = {
  total: ['总计', '合计', '汇总', '总额', '共计', '总和', '总数', '累计', '小计', '合共', '总金额', '总价', '全额'],
  amount: ['金额', '价款', '费用', '价钱'],
  quantity: ['数量', '件数', '个数', '数目'],
  price: ['单价', '价格', '售价', '单位价'],
}

function columnKind(col) {
  const name = String(col ?? '')
  for (const [kind, words] of Object.entries(FIELD_WORDS)) {
    if (words.some((word) => name.includes(word))) return kind
  }
  return ''
}

function toNumber(value) {
  if (value === '' || value === null || value === undefined) return null
  const text = String(value).trim()
  if (!text || !/^-?\d+(\.\d+)?$/.test(text)) return null
  const num = Number(text)
  return Number.isFinite(num) ? num : null
}

function roundAmount(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

/* 只在生成下载 / 导出的本地文件时追加合计行；平台文件数据保持原样 */
export function buildTableWithTotal(columns, rows) {
  const cols = (Array.isArray(columns) ? columns : []).map(String)
  const source = Array.isArray(rows) ? rows : []
  const exportCols = cols.filter((col) => columnKind(col) !== 'total')
  const base = { columns: exportCols, rows: source, total: null }
  if (!exportCols.length) return base

  const amountCol = exportCols.find((col) => columnKind(col) === 'amount')
  const totalCols = cols.filter((col) => columnKind(col) === 'total')
  const quantityCol = cols.find((col) => columnKind(col) === 'quantity')
  const priceCol = cols.find((col) => columnKind(col) === 'price')

  let sum = 0
  let found = false
  const prepared = source.map((row) => {
    const next = {}
    exportCols.forEach((col) => {
      next[col] = row?.[col] ?? ''
    })
    let amount = amountCol ? toNumber(row?.[amountCol]) : null
    if (amount === null && quantityCol && priceCol) {
      const quantity = toNumber(row?.[quantityCol])
      const price = toNumber(row?.[priceCol])
      if (quantity !== null && price !== null) amount = roundAmount(quantity * price)
    }
    const rawAmount = amountCol ? row?.[amountCol] : null
    const isFormula = typeof rawAmount === 'string' && rawAmount.trim().startsWith('=')
    if (amount !== null && amountCol && (isFormula || rawAmount === '' || rawAmount == null)) {
      next[amountCol] = amount
    }
    if (amount !== null) {
      sum += amount
      found = true
    }
    return next
  })

  let total = found ? roundAmount(sum) : null
  if (total === null) {
    for (let index = source.length - 1; index >= 0 && total === null; index--) {
      for (const col of totalCols) {
        const value = toNumber(source[index]?.[col])
        if (value !== null) {
          total = value
          break
        }
      }
    }
  }
  if (total === null || !(amountCol || totalCols.length)) {
    return { columns: exportCols, rows: prepared, total: null }
  }

  const valueCol = amountCol || exportCols[exportCols.length - 1]
  const valueIndex = exportCols.indexOf(valueCol)
  if (valueIndex <= 0) return { columns: exportCols, rows: prepared, total: null }

  const summaryRow = {}
  exportCols.forEach((col) => {
    summaryRow[col] = ''
  })
  summaryRow[exportCols[valueIndex - 1]] = '合计'
  summaryRow[valueCol] = total
  return { columns: exportCols, rows: [...prepared, summaryRow], total }
}

export function buildWorkbookBuffer(columns, rows, sheetName = 'Sheet1') {
  const aoa = [columns, ...rows.map((row) => columns.map((col) => row?.[col] ?? ''))]
  const sheet = XLSX.utils.aoa_to_sheet(aoa)
  sheet['!cols'] = columns.map((col) => {
    let width = String(col).length * 2 + 4
    for (const row of rows) {
      const len = String(row?.[col] ?? '').length * 2 + 2
      if (len > width) width = len
    }
    return { wch: Math.min(Math.max(width, 8), 50) }
  })

  const workbook = XLSX.utils.book_new()
  const safeSheetName = (sheetName || 'Sheet1').slice(0, 31) || 'Sheet1'
  XLSX.utils.book_append_sheet(workbook, sheet, safeSheetName)
  const output = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' })
  return new Uint8Array(output).buffer
}

export function getExtension(name = '') {
  const clean = String(name).replace(/\\/g, '/')
  const base = clean.slice(clean.lastIndexOf('/') + 1)
  const index = base.lastIndexOf('.')
  return index === -1 ? '' : base.slice(index + 1).toLowerCase()
}
