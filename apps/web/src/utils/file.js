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

const CATEGORY_LABELS = {
  excel: 'Excel',
  word: 'Word',
  pdf: 'PDF',
  image: '图片',
  other: '文件',
}

const CATEGORY_ICONS = {
  excel: 'X',
  word: 'W',
  pdf: 'P',
  image: '图',
  other: '文',
}

export function detectCategory(name = '', mime = '') {
  const ext = String(name).includes('.') ? String(name).split('.').pop().toLowerCase() : ''
  if (CATEGORY_BY_EXT[ext]) return CATEGORY_BY_EXT[ext]
  if (String(mime).startsWith('image/')) return 'image'
  if (mime === 'application/pdf') return 'pdf'
  return 'other'
}

export function categoryLabel(category) {
  return CATEGORY_LABELS[category] || CATEGORY_LABELS.other
}

export function categoryIcon(category) {
  return CATEGORY_ICONS[category] || CATEGORY_ICONS.other
}

export function formatSize(bytes) {
  const size = Number(bytes) || 0
  if (size < 1024) return `${size}B`
  if (size < 1024 * 1024) {
    const kb = size / 1024
    return `${kb >= 10 ? Math.round(kb) : Number(kb.toFixed(1))}KB`
  }
  const mb = size / 1024 / 1024
  return `${Number(mb.toFixed(1))}MB`
}

export function formatTime(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '-'
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}/${pad(date.getMonth() + 1)}/${pad(date.getDate())} ${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

export const DAY_MS = 24 * 60 * 60 * 1000

export function getFileCreatedTime(file) {
  const time = new Date(file?.createdAt).getTime()
  return Number.isFinite(time) ? time : null
}

export function getFileRemainingDays(file, displayDays) {
  const createdAt = getFileCreatedTime(file)
  if (createdAt == null) return null
  return (createdAt + Number(displayDays) * DAY_MS - Date.now()) / DAY_MS
}

export function isFileVisible(file, displayDays) {
  const remaining = getFileRemainingDays(file, displayDays)
  return remaining == null || remaining > 0
}

export function isFileExpiringSoon(file, displayDays, warningDays) {
  const remaining = getFileRemainingDays(file, displayDays)
  return remaining != null && remaining > 0 && remaining <= Number(warningDays)
}

export async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // 降级到 execCommand
  }
  try {
    const textarea = document.createElement('textarea')
    textarea.value = text
    textarea.style.position = 'fixed'
    textarea.style.top = '-9999px'
    textarea.style.opacity = '0'
    document.body.appendChild(textarea)
    textarea.focus()
    textarea.select()
    const ok = document.execCommand('copy')
    textarea.remove()
    return ok
  } catch {
    return false
  }
}
