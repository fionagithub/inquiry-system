const SETTINGS_KEY = 'inquiry-system:settings'

export const DEFAULT_SETTINGS = { autoSaveMinutes: 2 }
export const MIN_AUTO_SAVE_MINUTES = 0.1
export const MAX_AUTO_SAVE_MINUTES = 120

function normalizeMinutes(value, fallback = DEFAULT_SETTINGS.autoSaveMinutes) {
  const num = Number(value)
  if (!Number.isFinite(num)) return fallback
  const clamped = Math.min(Math.max(num, MIN_AUTO_SAVE_MINUTES), MAX_AUTO_SAVE_MINUTES)
  return Math.round(clamped * 100) / 100
}

export function getSettings() {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY)
    if (!raw) return { ...DEFAULT_SETTINGS }
    const parsed = JSON.parse(raw)
    return { autoSaveMinutes: normalizeMinutes(parsed?.autoSaveMinutes) }
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

export function saveSettings(patch = {}) {
  const current = getSettings()
  const next = {
    ...current,
    ...patch,
    autoSaveMinutes: normalizeMinutes(patch.autoSaveMinutes ?? current.autoSaveMinutes),
  }
  window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(next))
  return next
}

export function getAutoSaveIntervalMs() {
  const { autoSaveMinutes } = getSettings()
  return Math.max(autoSaveMinutes, MIN_AUTO_SAVE_MINUTES) * 60 * 1000
}
