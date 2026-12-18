const SETTINGS_KEY = 'inquiry-system-settings'

export const DEFAULT_SETTINGS = {
  autoSaveMinutes: 2,
  fileDisplayDays: 7,
  alwaysShowExpiryToast: true,
}

export const MIN_AUTO_SAVE_MINUTES = 0.5
export const MAX_AUTO_SAVE_MINUTES = 30
export const MIN_FILE_DISPLAY_DAYS = 1
export const MAX_FILE_DISPLAY_DAYS = 30
export const EXPIRY_WARNING_DAYS = 2

function clampNumber(value, min, max, fallback) {
  const number = Number(value)
  if (!Number.isFinite(number)) return fallback
  return Math.min(max, Math.max(min, number))
}

function normalizeSettings(value = {}) {
  const autoSaveMinutes = clampNumber(
    value.autoSaveMinutes,
    MIN_AUTO_SAVE_MINUTES,
    MAX_AUTO_SAVE_MINUTES,
    DEFAULT_SETTINGS.autoSaveMinutes
  )

  const fileDisplayDays = Math.round(
    clampNumber(
      value.fileDisplayDays,
      MIN_FILE_DISPLAY_DAYS,
      MAX_FILE_DISPLAY_DAYS,
      DEFAULT_SETTINGS.fileDisplayDays
    )
  )

  return {
    autoSaveMinutes,
    fileDisplayDays,
    alwaysShowExpiryToast: value.alwaysShowExpiryToast !== false,
  }
}

export function getSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    if (!raw) return { ...DEFAULT_SETTINGS }
    return normalizeSettings(JSON.parse(raw))
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

export function saveSettings(patch = {}) {
  try {
    const next = normalizeSettings({ ...getSettings(), ...patch })
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(next))
    return next
  } catch {
    return getSettings()
  }
}
