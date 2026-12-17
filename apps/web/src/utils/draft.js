const DRAFT_PREFIX = 'inquiry-system:file-draft:'

function keyFor(fileId) {
  return `${DRAFT_PREFIX}${fileId}`
}

export function getDraft(fileId) {
  try {
    const raw = window.localStorage.getItem(keyFor(fileId))
    if (!raw) return null
    const draft = JSON.parse(raw)
    if (!draft || typeof draft !== 'object') return null
    return {
      columns: Array.isArray(draft.columns) ? draft.columns : [],
      rows: Array.isArray(draft.rows) ? draft.rows : [],
      savedAt: draft.savedAt || null,
      intervalMinutes: draft.intervalMinutes ?? null,
    }
  } catch {
    return null
  }
}

// 保存本地草稿，成功返回保存时间戳，失败返回 null
export function saveDraft(fileId, data) {
  const savedAt = Date.now()
  try {
    window.localStorage.setItem(
      keyFor(fileId),
      JSON.stringify({
        columns: data.columns,
        rows: data.rows,
        intervalMinutes: data.intervalMinutes ?? null,
        savedAt,
      })
    )
    return savedAt
  } catch {
    return null
  }
}

export function removeDraft(fileId) {
  try {
    window.localStorage.removeItem(keyFor(fileId))
  } catch {
    // 忽略本地存储异常
  }
}

export function listDraftKeys() {
  try {
    const keys = []
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i)
      if (key && key.startsWith(DRAFT_PREFIX)) keys.push(key)
    }
    return keys
  } catch {
    return []
  }
}

export function clearAllDrafts() {
  try {
    listDraftKeys().forEach((key) => window.localStorage.removeItem(key))
    return true
  } catch {
    return false
  }
}
