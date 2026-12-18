export function toSheetData(columns, rows, sheetName = 'Sheet1') {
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

  return [{ name: sheetName || 'Sheet1', rows: sheetRows }]
}

export function fromSheetData(sheets) {
  const sheet = Array.isArray(sheets) ? sheets[0] : null
  const sourceRows = sheet?.rows && typeof sheet.rows === 'object' ? sheet.rows : {}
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
      line[colIndex] = cells[key]?.text ?? ''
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

  return { columns: uniqueColumns, rows, sheetName: sheet?.name || 'Sheet1' }
}
