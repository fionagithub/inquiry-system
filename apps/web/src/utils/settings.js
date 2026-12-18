const SETTINGS_KEY = 'inquiry-system-settings'

export const DEFAULT_SETTINGS = {
  autoSaveMinutes: 2,
  fileDisplayDays: 90,
  alwaysShowExpiryToast: true,
}

export const MIN_AUTO_SAVE_MINUTES = 0.5
export const MAX_AUTO_SAVE_MINUTES = 30
export const MIN_FILE_DISPLAY_DAYS = 30
export const MAX_FILE_DISPLAY_DAYS = 730
export const EXPIRY_WARNING_DAYS = 30

export const FILE_DISPLAY_PRESETS = [
  { label: '3个月', days: 90 },
  { label: '6个月', days: 180 },
  { label: '1年', days: 365 },
  { label: '2年', days: 730 },
]

function clampNumber(value, min, max, fallback) {
  const number = Number(value)
  if (!Number.isFinite(number)) return fallback
  return Math.min(max, Math.max(min, number))
}

function normalizeDisplayDays(value) {
  if (value === undefined || value === null || value === '') return DEFAULT_SETTINGS.fileDisplayDays
  const days = Math.round(Number(value))
  if (!Number.isFinite(days)) return DEFAULT_SETTINGS.fileDisplayDays
  const exact = FILE_DISPLAY_PRESETS.find((preset) => preset.days === days)
  if (exact) return exact.days
  return clampNumber(days, MIN_FILE_DISPLAY_DAYS, MAX_FILE_DISPLAY_DAYS, DEFAULT_SETTINGS.fileDisplayDays)
}

export function formatDisplayPeriod(days) {
  const preset = FILE_DISPLAY_PRESETS.find((item) => item.days === Number(days))
  return preset ? preset.label : `${Math.round(Number(days) / 30)}个月`
}

function normalizeSettings(value = {}) {
  const autoSaveMinutes = clampNumber(
    value.autoSaveMinutes,
    MIN_AUTO_SAVE_MINUTES,
    MAX_AUTO_SAVE_MINUTES,
    DEFAULT_SETTINGS.autoSaveMinutes
  )

  return {
    autoSaveMinutes,
    fileDisplayDays: normalizeDisplayDays(value.fileDisplayDays),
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
