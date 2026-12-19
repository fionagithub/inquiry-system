const FONT = '"Microsoft YaHei", "PingFang SC", "Helvetica Neue", Arial, sans-serif'
const PADDING = 24
const CELL_PADDING = 14
const HEADER_HEIGHT = 46
const ROW_HEIGHT = 44
const MIN_COL_WIDTH = 110
const MAX_COL_WIDTH = 300
const FONT_SIZE = 15
const SCALE = 2
const MAX_ROWS = 200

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

/* 图片里删除最右侧的合计列，只在最后一行生成一条合计记录 */
export function buildTableWithTotal(columns, rows) {
  const cols = (Array.isArray(columns) ? columns : []).map(String)
  const source = Array.isArray(rows) ? rows : []
  const exportCols = cols.filter((col) => columnKind(col) !== 'total')
  const base = { columns: exportCols, rows: source, summaryRow: null, total: null }
  if (!exportCols.length) return base

  const amountCol = exportCols.find((col) => columnKind(col) === 'amount')
  const totalCols = cols.filter((col) => columnKind(col) === 'total')
  const quantityCol = exportCols.find((col) => columnKind(col) === 'quantity')
  const priceCol = exportCols.find((col) => columnKind(col) === 'price')
  const dataRows = source.filter(
    (row) => !/^(合计|总计|小计|汇总)/.test(String(row?.[exportCols[0]] ?? '').trim())
  )

  let sum = 0
  let found = false
  const prepared = dataRows.map((row) => {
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
    return { columns: exportCols, rows: prepared, summaryRow: null, total: null }
  }

  const valueCol = amountCol || exportCols[exportCols.length - 1]
  const summaryRow = {}
  exportCols.forEach((col) => {
    summaryRow[col] = ''
  })
  summaryRow[exportCols[0]] = '合计'
  summaryRow[valueCol] = total
  return { columns: exportCols, rows: prepared, summaryRow, total }
}

function cellText(row, col) {
  const value = row?.[col]
  return value === null || value === undefined ? '' : String(value)
}

function drawText(ctx, text, x, width, y, height, align, font, color) {
  ctx.save()
  ctx.beginPath()
  ctx.rect(x, y, width, height)
  ctx.clip()
  ctx.font = font
  ctx.fillStyle = color
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  const textX = align === 'left' ? x + CELL_PADDING : x + width - CELL_PADDING
  ctx.fillText(text, textX, y + height / 2)
  ctx.restore()
}

export function renderTableImageBlob(columns, rows) {
  const { columns: cols, rows: prepared, summaryRow } = buildTableWithTotal(columns, rows)
  if (!cols.length) return Promise.reject(new Error('没有可生成图片的表格数据'))
  const limited = prepared.length > MAX_ROWS
  const dataRows = limited ? prepared.slice(0, MAX_ROWS) : [...prepared]
  if (summaryRow) dataRows.push(summaryRow)

  const measure = document.createElement('canvas').getContext('2d')
  measure.font = `${FONT_SIZE}px ${FONT}`
  const colWidths = cols.map((col) => {
    let max = measure.measureText(col).width
    dataRows.forEach((row) => {
      max = Math.max(max, measure.measureText(cellText(row, col)).width)
    })
    return Math.min(MAX_COL_WIDTH, Math.max(MIN_COL_WIDTH, Math.ceil(max + CELL_PADDING * 2)))
  })

  const footnote = limited ? `仅显示前 ${MAX_ROWS} 条，共 ${prepared.length} 条数据` : ''
  const footnoteHeight = footnote ? 30 : 0
  const tableWidth = colWidths.reduce((sum, width) => sum + width, 0)
  const width = PADDING * 2 + tableWidth
  const height = PADDING * 2 + HEADER_HEIGHT + Math.max(dataRows.length, 1) * ROW_HEIGHT + footnoteHeight

  const canvas = document.createElement('canvas')
  canvas.width = width * SCALE
  canvas.height = height * SCALE
  const ctx = canvas.getContext('2d')
  ctx.scale(SCALE, SCALE)
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, width, height)

  const left = PADDING
  const top = PADDING
  const headerFont = `600 ${FONT_SIZE}px ${FONT}`
  const bodyFont = `400 ${FONT_SIZE}px ${FONT}`

  ctx.fillStyle = '#f7f9fc'
  ctx.fillRect(left, top, tableWidth, HEADER_HEIGHT)
  ctx.strokeStyle = '#e6eaf0'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(left, top + 0.5)
  ctx.lineTo(left + tableWidth, top + 0.5)
  ctx.moveTo(left, top + HEADER_HEIGHT + 0.5)
  ctx.lineTo(left + tableWidth, top + HEADER_HEIGHT + 0.5)
  ctx.stroke()

  let colX = left
  cols.forEach((col, index) => {
    const align = index === 0 ? 'left' : 'right'
    drawText(ctx, col, colX, colWidths[index], top, HEADER_HEIGHT, align, headerFont, '#374151')
    colX += colWidths[index]
  })

  if (!dataRows.length) {
    ctx.font = bodyFont
    ctx.fillStyle = '#9ca3af'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('暂无数据', left + tableWidth / 2, top + HEADER_HEIGHT + ROW_HEIGHT / 2)
  }

  dataRows.forEach((row, rowIndex) => {
    const rowTop = top + HEADER_HEIGHT + rowIndex * ROW_HEIGHT
    const summary = /合计|总计|小计/.test(cellText(row, cols[0]))
    if (summary) {
      ctx.fillStyle = '#fafbfd'
      ctx.fillRect(left, rowTop, tableWidth, ROW_HEIGHT)
    }
    ctx.strokeStyle = '#eef1f6'
    ctx.beginPath()
    ctx.moveTo(left, rowTop + ROW_HEIGHT + 0.5)
    ctx.lineTo(left + tableWidth, rowTop + ROW_HEIGHT + 0.5)
    ctx.stroke()
    let x = left
    cols.forEach((col, index) => {
      const align = index === 0 ? 'left' : 'right'
      drawText(
        ctx,
        cellText(row, col),
        x,
        colWidths[index],
        rowTop,
        ROW_HEIGHT,
        align,
        summary ? `600 ${FONT_SIZE}px ${FONT}` : bodyFont,
        '#1f2937'
      )
      x += colWidths[index]
    })
  })

  if (footnote) {
    ctx.font = `400 12px ${FONT}`
    ctx.fillStyle = '#9ca3af'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillText(footnote, left, height - PADDING - footnoteHeight / 2)
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('图片生成失败'))
    }, 'image/png')
  })
}

export function imageFileName(name) {
  const base = String(name || '文件数据').replace(/\.[^./\\]+$/, '').trim() || '文件数据'
  return `${base}.png`
}

export function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
