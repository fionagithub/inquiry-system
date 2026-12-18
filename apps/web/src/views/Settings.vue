<template>
  <section class="settings-page">
    <div class="settings-topbar">
      <button class="back-btn" @click="goHome">
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
          <path
            d="M15 5l-7 7 7 7"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
        返回首页
      </button>
      <div class="settings-heading">
        <h2>系统设置</h2>
        <p>配置文件详情页自动同步缓存本地数据的间隔时间</p>
      </div>
    </div>

    <div class="settings-card">
      <div class="setting-row">
        <div class="setting-info">
          <h3>自动缓存本地数据间隔</h3>
          <p>
            系统默认每 <strong>2 分钟</strong> 自动将文件详情页中的表格 / 卡片数据同步保存到浏览器本地
            localStorage，防止意外关闭页面或断网导致数据丢失、需要重新录入。
          </p>
        </div>

        <div class="setting-control">
          <div class="minutes-input">
            <input
              v-model.number="minutes"
              type="number"
              :min="MIN_AUTO_SAVE_MINUTES"
              :max="MAX_AUTO_SAVE_MINUTES"
              step="0.5"
              @keyup.enter="save"
            />
            <span>分钟 / 次</span>
          </div>
          <div class="preset-row">
            <button
              v-for="preset in presets"
              :key="preset"
              type="button"
              class="preset-btn"
              :class="{ active: Number(minutes) === preset }"
              @click="minutes = preset"
            >
              {{ preset }} 分钟
            </button>
          </div>
          <p class="range-tip">
            可设置范围：{{ MIN_AUTO_SAVE_MINUTES }} ~ {{ MAX_AUTO_SAVE_MINUTES }} 分钟
          </p>
        </div>
      </div>

      <div class="setting-row">
        <div class="setting-info">
          <h3>文件列表显示天数</h3>
          <p>
            文件默认显示 <strong>{{ DEFAULT_SETTINGS.fileDisplayDays }} 天</strong>，到期后不再显示在首页列表中。到期前
            <strong>{{ EXPIRY_WARNING_DAYS }} 天</strong> 打开页面会 Toast 提醒，并可回到本页修改。数据库会在 30 天后删除文件及其分块数据。
          </p>
        </div>
        <div class="setting-control">
          <div class="minutes-input">
            <input
              v-model.number="displayDays"
              type="number"
              :min="MIN_FILE_DISPLAY_DAYS"
              :max="MAX_FILE_DISPLAY_DAYS"
              step="1"
              @keyup.enter="save"
            />
            <span>天</span>
          </div>
          <div class="preset-row">
            <button
              v-for="preset in displayPresets"
              :key="preset"
              type="button"
              class="preset-btn"
              :class="{ active: Number(displayDays) === preset }"
              @click="displayDays = preset"
            >
              {{ preset }} 天
            </button>
          </div>
          <label class="checkbox-row">
            <input v-model="alwaysShowExpiryToast" type="checkbox" />
            <span>总是显示到期 Toast（关闭后每天只提醒一次）</span>
          </label>
          <p class="range-tip">
            可设置范围：{{ MIN_FILE_DISPLAY_DAYS }} ~ {{ MAX_FILE_DISPLAY_DAYS }} 天
          </p>
        </div>
      </div>

      <div class="settings-actions">
        <button class="btn btn-primary" @click="save">保存设置</button>
        <button class="btn btn-plain" @click="resetDefault">
          恢复默认（{{ DEFAULT_SETTINGS.autoSaveMinutes }} 分钟 / {{ DEFAULT_SETTINGS.fileDisplayDays }} 天）
        </button>
      </div>

      <div class="current-setting">
        <span class="current-label">当前生效设置</span>
        <span class="current-value">
          每 {{ currentMinutes }} 分钟自动缓存；文件显示 {{ currentDisplayDays }} 天；到期 Toast
          {{ currentToastMode }}
        </span>
      </div>
    </div>

    <div class="settings-card draft-card">
      <div class="setting-row">
        <div class="setting-info">
          <h3>本地缓存数据管理</h3>
          <p>
            浏览器本地目前保存了 <strong>{{ draftCount }}</strong> 份文件数据缓存草稿。清除后，未保存到服务端的本地草稿将无法恢复。
          </p>
        </div>
        <div class="setting-control">
          <button class="btn btn-plain" :disabled="!draftCount" @click="clearDrafts">
            清空本地缓存草稿
          </button>
        </div>
      </div>
    </div>

    <transition name="toast">
      <div v-if="toast" class="toast">{{ toast }}</div>
    </transition>
  </section>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  DEFAULT_SETTINGS,
  EXPIRY_WARNING_DAYS,
  MAX_AUTO_SAVE_MINUTES,
  MAX_FILE_DISPLAY_DAYS,
  MIN_AUTO_SAVE_MINUTES,
  MIN_FILE_DISPLAY_DAYS,
  getSettings,
  saveSettings,
} from '../utils/settings'
import { clearAllDrafts, listDraftKeys } from '../utils/draft'

const presets = [1, 2, 5, 10, 30]
const displayPresets = [3, 7, 15, 30]

const router = useRouter()
const initialSettings = getSettings()
const minutes = ref(initialSettings.autoSaveMinutes)
const displayDays = ref(initialSettings.fileDisplayDays)
const alwaysShowExpiryToast = ref(initialSettings.alwaysShowExpiryToast)
const currentMinutes = ref(initialSettings.autoSaveMinutes)
const currentDisplayDays = ref(initialSettings.fileDisplayDays)
const currentAlwaysShowExpiryToast = ref(initialSettings.alwaysShowExpiryToast)
const draftCount = ref(listDraftKeys().length)
const toast = ref('')
let toastTimer = null

const currentToastMode = computed(() =>
  currentAlwaysShowExpiryToast.value ? '总是显示' : '每天一次'
)

function showToast(message) {
  toast.value = message
  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    toast.value = ''
  }, 2200)
}

function save() {
  const value = Number(minutes.value)
  if (
    !Number.isFinite(value) ||
    value < MIN_AUTO_SAVE_MINUTES ||
    value > MAX_AUTO_SAVE_MINUTES
  ) {
    showToast(`请输入 ${MIN_AUTO_SAVE_MINUTES} ~ ${MAX_AUTO_SAVE_MINUTES} 之间的分钟数`)
    return
  }

  const days = Number(displayDays.value)
  if (
    !Number.isInteger(days) ||
    days < MIN_FILE_DISPLAY_DAYS ||
    days > MAX_FILE_DISPLAY_DAYS
  ) {
    showToast(`请输入 ${MIN_FILE_DISPLAY_DAYS} ~ ${MAX_FILE_DISPLAY_DAYS} 之间的天数`)
    return
  }

  try {
    const saved = saveSettings({
      autoSaveMinutes: value,
      fileDisplayDays: days,
      alwaysShowExpiryToast: alwaysShowExpiryToast.value,
    })
    minutes.value = saved.autoSaveMinutes
    displayDays.value = saved.fileDisplayDays
    alwaysShowExpiryToast.value = saved.alwaysShowExpiryToast
    currentMinutes.value = saved.autoSaveMinutes
    currentDisplayDays.value = saved.fileDisplayDays
    currentAlwaysShowExpiryToast.value = saved.alwaysShowExpiryToast
    showToast(`设置已保存：文件显示 ${saved.fileDisplayDays} 天`)
  } catch {
    showToast('保存失败，请检查浏览器本地存储权限')
  }
}

function resetDefault() {
  minutes.value = DEFAULT_SETTINGS.autoSaveMinutes
  displayDays.value = DEFAULT_SETTINGS.fileDisplayDays
  alwaysShowExpiryToast.value = DEFAULT_SETTINGS.alwaysShowExpiryToast
  save()
}

function clearDrafts() {
  if (!window.confirm('确定清空所有本地缓存草稿吗？清除后未保存到服务端的修改将无法恢复。')) {
    return
  }
  clearAllDrafts()
  draftCount.value = listDraftKeys().length
  showToast('本地缓存草稿已清空')
}

function goHome() {
  router.push({ name: 'home' })
}
</script>

<style scoped>
.settings-page {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.settings-topbar {
  background: #fff;
  border-radius: 12px;
  padding: 14px 18px;
  box-shadow: 0 2px 10px rgba(15, 45, 90, 0.06);
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.back-btn {
  align-self: flex-start;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border: none;
  background: #f2f6fc;
  color: var(--primary);
  border-radius: 999px;
  padding: 6px 12px;
  font-size: 13px;
  cursor: pointer;
  transition: background 0.15s;
}

.back-btn:hover {
  background: #e4efff;
}

.settings-heading h2 {
  font-size: 19px;
  font-weight: 600;
  color: #1f2937;
}

.settings-heading p {
  margin-top: 6px;
  font-size: 13px;
  color: #6b7280;
}

.settings-card {
  background: #fff;
  border-radius: 12px;
  padding: 20px 22px;
  box-shadow: 0 2px 10px rgba(15, 45, 90, 0.06);
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.setting-row {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 18px;
}

.setting-info {
  flex: 1 1 320px;
  min-width: 0;
}

.setting-info h3 {
  font-size: 15px;
  font-weight: 600;
  color: #1f2937;
  margin-bottom: 8px;
}

.setting-info p {
  font-size: 13px;
  line-height: 1.8;
  color: #6b7280;
}

.setting-info strong {
  color: var(--primary);
}

.setting-control {
  flex: 0 1 320px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.minutes-input {
  display: flex;
  align-items: center;
  gap: 10px;
}

.minutes-input input {
  width: 120px;
  height: 38px;
  border: 1px solid #d7e0ec;
  border-radius: 8px;
  padding: 0 10px;
  font-size: 15px;
  font-weight: 600;
  color: #1f2937;
  outline: none;
  transition: border-color 0.15s, box-shadow 0.15s;
}

.minutes-input input:focus {
  border-color: var(--primary);
  box-shadow: 0 0 0 3px rgba(47, 123, 255, 0.12);
}

.minutes-input span {
  font-size: 13px;
  color: #6b7280;
}

.preset-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.preset-btn {
  border: 1px solid #d7e0ec;
  background: #fff;
  color: #4b5563;
  border-radius: 999px;
  padding: 5px 12px;
  font-size: 12.5px;
  cursor: pointer;
  transition: all 0.15s;
}

.preset-btn:hover {
  border-color: #9fc0ff;
  color: var(--primary);
}

.preset-btn.active {
  border-color: var(--primary);
  background: #eef4ff;
  color: var(--primary);
  font-weight: 600;
}

.range-tip {
  font-size: 12px;
  color: #9ca3af;
}

.checkbox-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: #4b5563;
  cursor: pointer;
}

.checkbox-row input {
  width: 16px;
  height: 16px;
  accent-color: var(--primary);
}

.settings-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.current-setting {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  background: #f5f9ff;
  border: 1px solid #e0ecff;
  border-radius: 8px;
  font-size: 13px;
}

.current-label {
  color: #6b7280;
}

.current-value {
  color: var(--primary);
  font-weight: 600;
}

.draft-card .btn {
  align-self: flex-start;
}

@media (max-width: 640px) {
  .settings-topbar,
  .settings-card {
    padding: 14px;
  }
  .settings-heading h2 {
    font-size: 17px;
  }
  .setting-control {
    flex: 1 1 100%;
  }
}
</style>
