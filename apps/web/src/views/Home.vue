<template>
  <section class="home">
    <!-- 顶部上传区（参考截图1） -->
    <div class="upload-panel">
      <div
        class="upload-drop"
        :class="{ dragging }"
        role="button"
        tabindex="0"
        @click="openPicker"
        @keydown.enter.prevent="openPicker"
        @dragover.prevent="dragging = true"
        @dragleave.prevent="dragging = false"
        @drop.prevent="onDrop"
      >
        <template v-if="preview">
          <div class="file-icon" :class="`type-${preview.category}`">
            {{ categoryIcon(preview.category) }}
          </div>
          <div class="preview-name">{{ preview.name }}</div>
          <div class="preview-size">大小：{{ formatSize(preview.size) }}</div>
          <div v-if="preview.uploading" class="preview-hint">正在上传，请稍候...</div>
          <div v-else class="preview-hint">最近上传 · 点击此处选择新的文件或图片</div>
        </template>
        <template v-else>
          <div class="upload-badge">
            <svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true">
              <path
                d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5M4 17v1.5A2.5 2.5 0 0 0 6.5 21h11a2.5 2.5 0 0 0 2.5-2.5V17"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
          </div>
          <div class="preview-name">点击选择文件或图片</div>
          <div class="preview-size">也可以将文件直接拖拽到此处</div>
          <div class="preview-hint">
            支持 Excel / CSV / Word / PDF / 常见图片，单个文件不超过 20MB
          </div>
        </template>
      </div>

      <div class="action-row">
        <button class="btn btn-primary btn-lg" :disabled="uploading" @click="handleUploadClick">
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
            <path
              d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5M4 17v1.5A2.5 2.5 0 0 0 6.5 21h11a2.5 2.5 0 0 0 2.5-2.5V17"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
          {{ uploading ? '上传中...' : '上传附件' }}
        </button>
        <button class="btn btn-success btn-lg" :disabled="creating" @click="openCreateExcel">
          ＋ 创建Excel
        </button>
     
    <!--    <button class="btn btn-success" :disabled="!featuredFile" @click="copyAutoReply">
          复制自动回复
        </button>
        <button class="btn btn-success" :disabled="!featuredFile" @click="copyMiniPath">
          复制小程序路径
        </button>
        <button class="btn btn-success" :disabled="!featuredFile" @click="copyDirectLink">
          复制直达链接
        </button>-->
      </div>

      <input
        ref="fileInput"
        class="hidden-input"
        type="file"
        accept=".xlsx,.xls,.csv,.doc,.docx,.pdf,.png,.jpg,.jpeg,.gif,.webp,.bmp,.svg,image/*"
        @change="onFilePick"
      />
    </div>

    <div v-if="intentForm" class="intent-banner">
      <div>
        <strong>已填写加工意向</strong>
        <span>{{ intentSummary }}</span>
      </div>
      <button class="btn btn-plain btn-sm" type="button" @click="router.push({ name: 'intent' })">
        编辑意向
      </button>
    </div>

    <!-- 标签页 -->
    <div class="tab-bar">
      <button class="tab-btn" :class="{ active: tab === 'guide' }" @click="tab = 'guide'">
        使用教程
      </button>
      <button class="tab-btn" :class="{ active: tab === 'recent' }" @click="tab = 'recent'">
        最近上传
      </button>
    </div>

    <!-- 使用教程 -->
    <div v-if="tab === 'guide'" class="guide-card">
      <ol class="guide-steps">
        <li>
          <strong>上传文件或图片</strong>
          <span>
            点击「上传附件」选择本地文件（支持 Excel / CSV / Word / PDF / 图片），也可以直接拖拽文件到上传区域，选择后会自动上传。
          </span>
        </li>
        <li>
          <strong>查看上传记录</strong>
          <span>
            上传成功后，文件会显示在「最近上传」表格中
          </span>
    <!--  可复制自动回复、小程序路径和直达链接，也可直接下载或删除。 -->
        </li>
        <li>
          <strong>进入文件详情</strong>
          <span>
            点击表格中的文件名即可通过路由进入文件详情页；Excel / CSV 文件支持「表格视图 / 卡片视图」切换、关键字搜索以及导出 Excel。
          </span>
        </li>
      </ol>
    </div>

    <!-- 最近上传列表 -->
    <div v-else class="recent-panel">
      <div v-if="loading" class="state-box">正在加载上传记录...</div>
      <div v-else-if="loadError" class="state-box error">
        <p>{{ loadError }}</p>
        <button class="btn btn-primary" @click="loadList()">重新加载</button>
      </div>
      <div v-else-if="!visibleFiles.length" class="state-box">
        <p>还没有上传记录，点击上方「上传附件」开始上传文件或图片吧。</p>
      </div>
      <div v-else class="table-scroll">
        <table class="upload-table">
          <thead>
            <tr>
              <th>类型</th>
              <th>名称</th>
              <th>大小</th>
              <th>下载</th>
               <!--   <th>自动回复</th>
              <th>小程序路径</th>
              <th>直达链接</th> -->
              <th>时间</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="file in visibleFiles" :key="file.id" class="file-row" @click="openDetail(file)">
              <td>
                <div class="type-cell">
                  <span class="file-icon small" :class="`type-${file.category}`">
                    {{ categoryIcon(file.category) }}
                  </span>
                  <span class="type-label">{{ categoryLabel(file.category) }}</span>
                </div>
              </td>
              <td class="name-cell">
                <button class="file-link" @click.stop="openDetail(file)">
                  {{ file.originalName }}
                </button>
                <span v-if="file.rowCount" class="sub-info">{{ file.rowCount }} 条数据</span>
                <span v-if="isExpiring(file)" class="sub-info expiry-info">即将隐藏</span>
              </td>
              <td class="nowrap">{{ formatSize(file.size) }}</td>
              <td class="nowrap">{{ file.downloadCount ?? 0 }}</td>
                 <!--    <td>
                <button
                  class="mini-btn green"
                  @click.stop="copyWithToast(autoReplyText(file), '自动回复内容已复制')"
                >
                  复制
                </button>
              </td>
              <td>
                <button
                  class="mini-btn green"
                  @click.stop="copyWithToast(miniProgramPath(file), '小程序路径已复制')"
                >
                  复制
                </button>
              </td>
              <td>
                <button
                  class="mini-btn green"
                  @click.stop="copyWithToast(directLink(file), '直达链接已复制')"
                >
                  复制
                </button>
              </td> -->
              <td class="nowrap time-cell">{{ formatTime(file.createdAt) }}</td>
              <td>
                <div class="row-actions">
                  <button class="mini-btn green" @click.stop="openDetail(file)">详情</button>
                  <button class="mini-btn blue" @click.stop="downloadFile(file)">下载</button>
                  <button class="mini-btn red" @click.stop="removeFile(file)">删除</button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div v-if="createDialog" class="modal-mask" @click.self="closeCreateExcel">
      <div class="modal-card">
        <h3>创建 Excel 表格</h3>
        <p class="modal-tip">输入文件名，创建后进入详情页在线录入内容。</p>
        <input
          ref="createNameInput"
          v-model="newExcelName"
          class="modal-input"
          type="text"
          maxlength="120"
          placeholder="例如：客户需求清单"
          @keydown.enter.prevent="submitCreateExcel"
        />
        <div class="modal-actions">
          <button class="btn btn-plain" type="button" @click="closeCreateExcel">取消</button>
          <button class="btn btn-success" type="button" :disabled="creating" @click="submitCreateExcel">
            {{ creating ? '创建中...' : '创建并进入' }}
          </button>
        </div>
      </div>
    </div>

    <transition name="toast">
      <div v-if="toast" class="toast">
        <span>{{ toast }}</span>
        <button v-if="toastAction" type="button" class="toast-action" @click="runToastAction">
          {{ toastAction === 'settings' ? '重新设置' : '查看' }}
        </button>
      </div>
    </transition>
  </section>
</template>

<script setup>
import { computed, nextTick, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import request, { apiUrl } from '../api/request'
import {
  categoryIcon,
  categoryLabel,
  copyText,
  detectCategory,
  formatSize,
  formatTime,
  isFileExpiringSoon,
  isFileVisible,
} from '../utils/file'
import { EXPIRY_WARNING_DAYS, getSettings } from '../utils/settings'

const MAX_FILE_SIZE = 20 * 1024 * 1024
const EXPIRY_TOAST_KEY = 'inquiry-expiry-toast-date'
const INTENT_STORAGE_KEY = 'cnc-intent-form'

const router = useRouter()

const fileInput = ref(null)
const files = ref([])
const createDialog = ref(false)
const newExcelName = ref('')
const createNameInput = ref(null)
const creating = ref(false)
const loading = ref(false)
const loadError = ref('')
const uploading = ref(false)
const uploadingFile = ref(null)
const dragging = ref(false)
const tab = ref('recent')
const featuredId = ref(null)
const toast = ref('')
const toastAction = ref('')
const settings = getSettings()
const displayDays = ref(settings.fileDisplayDays)
const alwaysShowExpiryToast = ref(settings.alwaysShowExpiryToast)
const intentForm = ref(null)
let toastTimer = null

const intentSummary = computed(() => {
  const data = intentForm.value
  if (!data) return ''
  const parts = []
  if (data.materialProvided) parts.push(`来料加工：${data.materialProvided}`)
  if (data.leadTime) parts.push(`交期：${data.leadTime}`)
  if (data.contactName) parts.push(`联系人：${data.contactName}`)
  return parts.join(' · ') || '已保存意向信息，未填写具体字段'
})

const visibleFiles = computed(() =>
  files.value.filter((file) => isFileVisible(file, displayDays.value))
)

const expiringFiles = computed(() =>
  visibleFiles.value.filter((file) =>
    isFileExpiringSoon(file, displayDays.value, EXPIRY_WARNING_DAYS)
  )
)

const featuredFile = computed(() => {
  if (!visibleFiles.value.length) return null
  if (featuredId.value != null) {
    const hit = visibleFiles.value.find((item) => item.id === featuredId.value)
    if (hit) return hit
  }
  return visibleFiles.value[0]
})

const preview = computed(() => {
  if (uploadingFile.value) {
    return {
      name: uploadingFile.value.name,
      size: uploadingFile.value.size,
      category: uploadingFile.value.category,
      uploading: true,
    }
  }
  if (featuredFile.value) {
    return {
      name: featuredFile.value.originalName,
      size: featuredFile.value.size,
      category: featuredFile.value.category,
      uploading: false,
    }
  }
  return null
})

function showToast(message, duration = 2200, action = '') {
  toast.value = message
  toastAction.value = action
  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    toast.value = ''
    toastAction.value = ''
  }, duration)
}

function runToastAction() {
  if (toastAction.value === 'settings') {
    router.push({ name: 'settings' })
  }
  toast.value = ''
  toastAction.value = ''
}

function getErrorMessage(err, fallback) {
  return err?.response?.data?.message || err?.message || fallback
}

async function loadList(silent = false) {
  if (!silent) loading.value = true
  if (!silent) loadError.value = ''
  try {
    const list = await request.get('/files')
    files.value = Array.isArray(list) ? list : []
  } catch (err) {
    if (!silent) {
      loadError.value = getErrorMessage(err, '文件列表加载失败，请检查后端服务')
    }
  } finally {
    if (!silent) loading.value = false
  }
}

function isExpiring(file) {
  return isFileExpiringSoon(file, displayDays.value, EXPIRY_WARNING_DAYS)
}

function notifyExpiringFiles() {
  if (!expiringFiles.value.length) return

  if (!alwaysShowExpiryToast.value) {
    const today = new Date().toISOString().slice(0, 10)
    try {
      if (localStorage.getItem(EXPIRY_TOAST_KEY) === today) return
      localStorage.setItem(EXPIRY_TOAST_KEY, today)
    } catch {
      // localStorage 不可用时仍然显示本次提醒
    }
  }

  showToast(
    `${expiringFiles.value.length} 个文件将在 1 个月内从列表隐藏，是否重新设置文件到期时间？`,
    8000,
    'settings'
  )
}

function openPicker() {
  if (uploading.value) return
  fileInput.value?.click()
}

function openCreateExcel() {
  if (creating.value) return
  newExcelName.value = ''
  createDialog.value = true
  nextTick(() => createNameInput.value?.focus())
}

function closeCreateExcel() {
  if (creating.value) return
  createDialog.value = false
}

async function submitCreateExcel() {
  if (creating.value) return
  const name = newExcelName.value.trim()
  if (!name) {
    showToast('请输入文件名')
    return
  }
  creating.value = true
  try {
    const created = await request.post('/files/create-excel', { name })
    createDialog.value = false
    newExcelName.value = ''
    showToast('Excel 已创建')
    router.push({ name: 'file-detail', params: { id: created.id } })
  } catch (err) {
    showToast(getErrorMessage(err, '创建失败，请稍后重试'))
  } finally {
    creating.value = false
  }
}

async function acceptPickedFile(file) {
  if (!file || uploading.value) return
  if (file.size > MAX_FILE_SIZE) {
    showToast('文件大小不能超过 20MB')
    return
  }
  uploadingFile.value = {
    name: file.name,
    size: file.size,
    category: detectCategory(file.name, file.type || ''),
  }
  uploading.value = true
  try {
    const formData = new FormData()
    formData.append('file', file)
    if (intentForm.value) {
      formData.append('intent', JSON.stringify(intentForm.value))
    }
    const uploaded = await request.post('/files/upload', formData, { timeout: 30000 })
    featuredId.value = uploaded?.id ?? null
    if (intentForm.value) {
      try {
        localStorage.removeItem(INTENT_STORAGE_KEY)
      } catch {
        // 忽略本地存储清理失败
      }
      intentForm.value = null
    }
    showToast('上传成功')
    await loadList()
  } catch (err) {
    showToast(getErrorMessage(err, '上传失败，请稍后重试'))
  } finally {
    uploading.value = false
    uploadingFile.value = null
  }
}

function onFilePick(event) {
  const file = event.target.files?.[0]
  event.target.value = ''
  acceptPickedFile(file)
}

function onDrop(event) {
  dragging.value = false
  const file = event.dataTransfer?.files?.[0]
  acceptPickedFile(file)
}

function handleUploadClick() {
  if (uploading.value) return
  openPicker()
}

function directLink(file) {
  return `${window.location.origin}/files/${file.id}`
}

function miniProgramPath(file) {
  return `/pages/file/detail?id=${file.id}`
}

function autoReplyText(file) {
  return `文件《${file.originalName}》已上传成功，下载地址：${apiUrl(`/files/${file.id}/download`)}`
}

async function copyWithToast(text, successMessage) {
  const ok = await copyText(text)
  showToast(ok ? successMessage : '复制失败，请手动复制')
}

function copyAutoReply() {
  if (!featuredFile.value) {
    showToast('请先上传文件')
    return
  }
  copyWithToast(autoReplyText(featuredFile.value), '自动回复内容已复制')
}

function copyMiniPath() {
  if (!featuredFile.value) {
    showToast('请先上传文件')
    return
  }
  copyWithToast(miniProgramPath(featuredFile.value), '小程序路径已复制')
}

function copyDirectLink() {
  if (!featuredFile.value) {
    showToast('请先上传文件')
    return
  }
  copyWithToast(directLink(featuredFile.value), '直达链接已复制')
}

function openDetail(file) {
  router.push({ name: 'file-detail', params: { id: file.id } })
}

function downloadFile(file) {
  const link = document.createElement('a')
  link.href = apiUrl(`/files/${file.id}/download`)
  link.download = file.originalName || 'download'
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => {
    loadList(true)
  }, 800)
}

async function removeFile(file) {
  if (!window.confirm(`确定删除文件「${file.originalName}」吗？删除后不可恢复。`)) return
  try {
    await request.delete(`/files/${file.id}`)
    showToast('删除成功')
    if (featuredId.value === file.id) featuredId.value = null
    await loadList()
  } catch (err) {
    showToast(getErrorMessage(err, '删除失败'))
  }
}

function loadIntent() {
  try {
    const raw = localStorage.getItem(INTENT_STORAGE_KEY)
    intentForm.value = raw ? JSON.parse(raw) : null
  } catch {
    intentForm.value = null
  }
}

onMounted(async () => {
  loadIntent()
  await loadList()
  notifyExpiringFiles()
})
</script>

<style scoped>
.home {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.intent-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  padding: 12px 16px;
  border-radius: 10px;
  background: #eef4ff;
  border: 1px solid #d9e6ff;
  color: #374151;
  font-size: 13px;
}

.intent-banner strong {
  display: block;
  margin-bottom: 3px;
  color: #1f2937;
}

.intent-banner span {
  color: #6b7280;
}

.upload-panel {
  background: #fff;
  border-radius: 12px;
  padding: 16px 18px 18px;
  box-shadow: 0 2px 10px rgba(15, 45, 90, 0.06);
}

.upload-drop {
  min-height: 190px;
  border: 1.5px dashed transparent;
  border-radius: 10px;
  background: #f7f8fa;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 22px 16px;
  cursor: pointer;
  text-align: center;
  transition: background 0.15s, border-color 0.15s;
}

.upload-drop:hover {
  background: #f2f5f9;
}

.upload-drop.dragging {
  border-color: var(--primary);
  background: #eef4ff;
}

.upload-badge {
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: #eaf2ff;
  color: var(--primary);
  display: flex;
  align-items: center;
  justify-content: center;
}

.preview-name {
  font-size: 16px;
  font-weight: 600;
  color: #1f2937;
  word-break: break-all;
  max-width: 90%;
}

.preview-size {
  font-size: 13px;
  color: #6b7280;
}

.preview-hint {
  font-size: 12px;
  color: #9ca3af;
  max-width: 560px;
  line-height: 1.6;
}

.action-row {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 16px;
}

.hidden-input {
  display: none;
}

.tab-bar {
  display: flex;
  gap: 28px;
  padding: 4px 4px 0;
  border-bottom: 1px solid #e5eaf1;
}

.tab-btn {
  position: relative;
  background: none;
  border: none;
  padding: 10px 2px;
  font-size: 15px;
  color: #4b5563;
  cursor: pointer;
}

.tab-btn.active {
  color: #22b573;
  font-weight: 600;
}

.tab-btn.active::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: -1px;
  height: 2.5px;
  border-radius: 2px;
  background: #22b573;
}

.guide-card {
  background: #fff;
  border-radius: 12px;
  padding: 20px 22px;
  box-shadow: 0 2px 10px rgba(15, 45, 90, 0.06);
}

.guide-steps {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding-left: 20px;
  color: #374151;
  font-size: 14px;
  line-height: 1.7;
}

.guide-steps strong {
  display: block;
  margin-bottom: 2px;
  color: #1f2937;
}

.guide-steps span {
  color: #6b7280;
}

.recent-panel {
  background: #fff;
  border-radius: 12px;
  box-shadow: 0 2px 10px rgba(15, 45, 90, 0.06);
  overflow: hidden;
}

.table-scroll {
  overflow-x: auto;
}

.upload-table {
  width: 100%;
  min-width: 980px;
  border-collapse: collapse;
  font-size: 13px;
}

.upload-table th {
  text-align: left;
  font-weight: 500;
  color: #6b7280;
  background: #fafbfc;
  padding: 12px 10px;
  border-bottom: 1px solid #eef1f5;
  white-space: nowrap;
}

.upload-table td {
  padding: 12px 10px;
  border-bottom: 1px solid #f1f4f8;
  vertical-align: middle;
  color: #374151;
}

.upload-table tbody tr:last-child td {
  border-bottom: none;
}

.file-row {
  cursor: pointer;
  transition: background 0.15s;
}

.file-row:hover {
  background: #f7fbff;
}

.type-cell {
  display: flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}

.type-label {
  color: #4b5563;
}

.name-cell {
  max-width: 280px;
  min-width: 180px;
}

.file-link {
  background: none;
  border: none;
  padding: 0;
  color: #1f6fe0;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  text-align: left;
  word-break: break-all;
}

.file-link:hover {
  text-decoration: underline;
  color: var(--primary-dark);
}

.sub-info {
  display: block;
  margin-top: 3px;
  color: #9ca3af;
  font-size: 12px;
}

.expiry-info {
  color: #d97706;
  font-weight: 600;
}

.nowrap {
  white-space: nowrap;
}

.time-cell {
  color: #6b7280;
  font-size: 12.5px;
}

.mini-btn {
  border: 1px solid transparent;
  background: #fff;
  border-radius: 4px;
  padding: 4px 10px;
  font-size: 12px;
  line-height: 1.4;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.15s;
}

.mini-btn.green {
  color: #1e9e61;
  border-color: #a5dfc2;
  background: #f2fbf6;
}

.mini-btn.green:hover {
  background: #e2f6ec;
}

.mini-btn.blue {
  color: #2f7bff;
  border-color: #b7d0ff;
  background: #f2f7ff;
}

.mini-btn.blue:hover {
  background: #e3efff;
}

.mini-btn.red {
  color: #e5484d;
  border-color: #f6bcc0;
  background: #fef3f3;
}

.mini-btn.red:hover {
  background: #fde5e6;
}

.row-actions {
  display: flex;
  gap: 6px;
}

.modal-mask {
  position: fixed;
  inset: 0;
  z-index: 900;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background: rgba(17, 24, 39, 0.45);
}

.modal-card {
  width: 100%;
  max-width: 420px;
  background: #fff;
  border-radius: 14px;
  padding: 22px;
  box-shadow: 0 18px 48px rgba(15, 45, 90, 0.28);
}

.modal-card h3 {
  font-size: 17px;
  color: #1f2937;
  margin-bottom: 6px;
}

.modal-tip {
  font-size: 13px;
  color: #6b7280;
  margin-bottom: 14px;
}

.modal-input {
  width: 100%;
  border: 1px solid #d7e0ec;
  border-radius: 8px;
  padding: 10px 12px;
  font-size: 14px;
  outline: none;
}

.modal-input:focus {
  border-color: var(--primary);
  box-shadow: 0 0 0 3px rgba(47, 123, 255, 0.12);
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 18px;
}

@media (max-width: 640px) {
  .upload-panel {
    padding: 12px;
  }
  .upload-drop {
    min-height: 160px;
    padding: 18px 12px;
  }
  .action-row {
    gap: 8px;
  }
  .action-row .btn {
    flex: 1 1 calc(50% - 8px);
    padding: 9px 10px;
  }
  .preview-name {
    font-size: 14px;
  }
}
</style>
