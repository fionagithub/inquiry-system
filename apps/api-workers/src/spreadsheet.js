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
