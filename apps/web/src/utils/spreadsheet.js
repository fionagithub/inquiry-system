import cell from 'x-data-spreadsheet/src/core/cell'
import { baseFormulas, formulam } from 'x-data-spreadsheet/src/core/formula'

/* 注册相乘函数：工具栏「函数」下拉、表格渲染与卡片视图共用一个公式表 */
if (!formulam.PRODUCT) {
  const product = {
    key: 'PRODUCT',
    title: '相乘',
    render: (values) => {
      let result = 1
      let count = 0
      const list = values || []
      list.forEach((value) => {
        const text = String(value ?? '').trim()
        if (!text) return
        const num = Number(text)
        if (!Number.isFinite(num)) return
        result *= num
        count += 1
      })
      return count ? result : 0
    },
  }
  baseFormulas.push(product)
  formulam.PRODUCT = product
}

export function evaluateCellText(text, getCellText) {
  const src = text == null ? '' : String(text)
  if (!src.startsWith('=')) return src
  try {
    const result = cell.render(src, formulam, getCellText)
    return result === undefined || result === null ? '' : String(result)
  } catch {
    return src
  }
}

export function evaluateModelFormula(text, columns, rows) {
  const getCellText = (ci, ri) => {
    if (ri === 0) return String(columns[ci] ?? '')
    const row = rows[ri - 1]
    const col = columns[ci]
    if (!row || col == null) return ''
    const value = row[col]
    return value == null ? '' : String(value)
  }
  return evaluateCellText(text, getCellText)
}

export function evaluateRowData(columns, rows) {
  const cols = Array.isArray(columns) ? columns : []
  const source = Array.isArray(rows) ? rows : []
  const formulas = {}
  const getCellText = (ci, ri) => {
    if (ri === 0) return String(cols[ci] ?? '')
    const row = source[ri - 1]
    const col = cols[ci]
    if (!row || col == null) return ''
    const raw = row[col]
    return raw == null ? '' : String(raw)
  }

  const evaluated = source.map((row, rowIndex) => {
    const next = {}
    cols.forEach((col, colIndex) => {
      const raw = row?.[col] == null ? '' : String(row[col])
      if (raw.startsWith('=')) {
        formulas[`${rowIndex + 1}:${colIndex}`] = raw
        next[col] = evaluateCellText(raw, getCellText)
      } else {
        next[col] = row?.[col] ?? ''
      }
    })
    return next
  })

  return { rows: evaluated, formulas }
}

export function toSheetData(columns, rows, sheetName = 'Sheet1', formulas = {}) {
  const cols = Array.isArray(columns) ? columns : []
  const dataRows = Array.isArray(rows) ? rows : []
  const sheetRows = {}

  function setCell(rowIndex, colIndex, value) {
    if (value === null || value === undefined || String(value) === '') return
    if (!sheetRows[rowIndex]) sheetRows[rowIndex] = { cells: {} }
    sheetRows[rowIndex].cells[colIndex] = { text: String(value) }
  }

  cols.forEach((col, colIndex) => setCell(0, colIndex, col))
  dataRows.forEach((row, rowIndex) => {
    cols.forEach((col, colIndex) => setCell(rowIndex + 1, colIndex, row?.[col]))
  })

  Object.entries(formulas).forEach(([key, text]) => {
    const [ri, ci] = key.split(':').map(Number)
    if (!Number.isInteger(ri) || !Number.isInteger(ci) || ri < 0 || ci < 0) return
    const formula = String(text ?? '').trim()
    if (!formula.startsWith('=')) return
    if (!sheetRows[ri]) sheetRows[ri] = { cells: {} }
    sheetRows[ri].cells[ci] = { text: formula }
  })

  return [{ name: sheetName || 'Sheet1', rows: sheetRows }]
}

export function fromSheetData(sheets, options = {}) {
  const evaluate = options.evaluate !== false
  const sheet = Array.isArray(sheets) ? sheets[0] : null
  const sourceRows = sheet?.rows && typeof sheet.rows === 'object' ? sheet.rows : {}
  const getCellText = (ci, ri) => {
    const text = sourceRows[ri]?.cells?.[ci]?.text
    return text == null ? '' : String(text)
  }
  const formulas = {}
  const rowIndices = Object.keys(sourceRows)
    .map(Number)
    .filter((index) => Number.isInteger(index) && index >= 0)
    .sort((a, b) => a - b)

  const matrix = []
  let maxCols = 0
  rowIndices.forEach((rowIndex) => {
    const cells = sourceRows[rowIndex]?.cells || {}
    const line = []
    Object.keys(cells).forEach((key) => {
      const colIndex = Number(key)
      if (!Number.isInteger(colIndex) || colIndex < 0) return
      const raw = getCellText(colIndex, rowIndex)
      if (raw.startsWith('=')) formulas[`${rowIndex}:${colIndex}`] = raw
      line[colIndex] = evaluate ? evaluateCellText(raw, getCellText) : raw
      maxCols = Math.max(maxCols, colIndex + 1)
    })
    matrix[rowIndex] = line
  })

  const uniqueColumns = []
  const used = new Set()
  for (let colIndex = 0; colIndex < maxCols; colIndex++) {
    const raw = matrix[0]?.[colIndex]
    const base = raw === undefined || String(raw).trim() === '' ? `列${colIndex + 1}` : String(raw).trim()
    let title = base
    let suffix = 2
    while (used.has(title)) title = `${base}(${suffix++})`
    used.add(title)
    uniqueColumns.push(title)
  }

  const rows = []
  const maxRow = matrix.reduce((max, line, index) => (line ? Math.max(max, index) : max), -1)
  for (let rowIndex = 1; rowIndex <= maxRow; rowIndex++) {
    const line = matrix[rowIndex]
    if (!line) continue
    const hasValue = uniqueColumns.some((_, colIndex) => {
      const value = line[colIndex]
      return value !== undefined && value !== null && String(value) !== ''
    })
    if (!hasValue) continue
    const row = {}
    uniqueColumns.forEach((col, colIndex) => {
      row[col] = line[colIndex] === undefined || line[colIndex] === null ? '' : String(line[colIndex])
    })
    rows.push(row)
  }

  return { columns: uniqueColumns, rows, sheetName: sheet?.name || 'Sheet1', formulas }
}
