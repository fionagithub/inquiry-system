<template>
  <section class="detail-page">
    <div v-if="file" class="panel file-head-card">
      <div class="file-head-main">
        <span class="file-icon heading-icon" :class="`type-${file.category}`">
          {{ categoryIcon(file.category) }}
        </span>
        <div class="heading-text">
          <div class="file-name-row">
            <input
              v-model="fileName"
              class="file-name-input"
              type="text"
              aria-label="文件名"
              @keydown.enter.prevent="saveFile"
            />
            <span v-if="dirty" class="dirty-tag">● 有未保存修改</span>
          </div>
          <div class="meta-row">
            <span class="meta-chip">{{ categoryLabel(file.category) }}</span>
            <span class="meta-chip">{{ formatSize(file.size) }}</span>
            <span v-if="hasTable" class="meta-chip">{{ rows.length }} 条记录</span>
            <span class="meta-time">上传于 {{ formatTime(file.createdAt) }}</span>
          </div>
        </div>
      </div>
      <button
        class="btn btn-primary save-head-btn"
        type="button"
        :disabled="saving || loading"
        @click="saveFile"
      >
        {{ saving ? '保存中...' : '保存' }}
      </button>
    </div>

    <div v-if="file?.intent" class="panel intent-panel">
      <div class="panel-toolbar">
        <span class="panel-title">CNC 加工意向</span>
      </div>
      <div v-if="intentItems.length" class="intent-grid">
        <div v-for="item in intentItems" :key="item.label" class="intent-item">
          <span>{{ item.label }}</span>
          <strong>{{ item.value }}</strong>
        </div>
      </div>
      <div v-else class="intent-empty">已关联意向记录，但未填写具体字段。</div>
    </div>

    <div v-if="loading" class="state-box panel">正在加载文件详情...</div>
    <div v-else-if="error" class="state-box error panel">
      <p>{{ error }}</p>
      <div class="state-actions">
        <button class="btn btn-primary" @click="loadDetail">重新加载</button>
        <button class="btn btn-plain" @click="goHome">返回首页</button>
      </div>
    </div>

    <template v-else-if="file">
      <div v-if="isImage" class="panel">
        <div class="panel-toolbar">
          <span class="panel-title">图片预览</span>
          <div class="toolbar-actions">
            <button class="btn btn-plain" @click="downloadFile">下载原图</button>
          </div>
        </div>
        <div class="image-stage">
          <img :src="rawUrl" :alt="file.originalName" />
        </div>
      </div>

      <div v-else-if="hasTable" class="panel spreadsheet-panel">
        <div class="panel-toolbar">
          <span class="panel-title">在线 Excel 编辑</span>
          <div class="toolbar-actions">
            <button class="btn btn-success btn-sm" type="button" :disabled="exporting" @click="exportExcel">
              {{ exporting ? '导出中...' : '导出Excel' }}
            </button>
            <button class="btn btn-plain btn-sm" type="button" @click="downloadFile">下载原文件</button>
          </div>
        </div>
        <div class="spreadsheet-hint">可直接编辑单元格、插入行列、使用公式；修改后点击右上角「保存」。</div>
        <div ref="spreadsheetRef" class="spreadsheet-host"></div>
      </div>

      <div v-else-if="isPdf" class="panel">
        <div class="panel-toolbar">
          <span class="panel-title">PDF 预览</span>
          <div class="toolbar-actions">
            <button class="btn btn-plain" @click="downloadFile">下载原文件</button>
          </div>
        </div>
        <iframe class="pdf-frame" :src="rawUrl" :title="file.originalName"></iframe>
      </div>

      <div v-else class="panel">
        <div class="panel-toolbar">
          <span class="panel-title">文件信息</span>
          <div class="toolbar-actions">
            <button class="btn btn-plain" @click="downloadFile">下载原文件</button>
          </div>
        </div>
        <div class="other-state">
          <span class="file-icon large" :class="`type-${file.category}`">
            {{ categoryIcon(file.category) }}
          </span>
          <p class="other-title">{{ file.originalName }}</p>
          <p class="other-tip">
            {{
              isExcel
                ? '该表格未解析到可用数据（可能是空表或仅包含图片），可点击「下载原文件」查看具体内容。'
                : '该类型文件暂不支持在线解析表格数据，可点击「下载原文件」查看具体内容。'
            }}
          </p>
        </div>
      </div>
    </template>

    <transition name="toast">
      <div v-if="toast" class="toast">{{ toast }}</div>
    </transition>
  </section>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Spreadsheet from 'x-data-spreadsheet'
import zhCN from 'x-data-spreadsheet/dist/locale/zh-cn'
import 'x-data-spreadsheet/dist/xspreadsheet.css'
import request, { apiUrl } from '../api/request'
import { categoryIcon, categoryLabel, formatSize, formatTime } from '../utils/file'
import { fromSheetData, toSheetData } from '../utils/spreadsheet'

Spreadsheet.locale('zh-cn', zhCN)

const route = useRoute()
const router = useRouter()

const loading = ref(true)
const error = ref('')
const file = ref(null)
const fileName = ref('')
const columns = ref([])
const rows = ref([])
const saving = ref(false)
const exporting = ref(false)
const dirty = ref(false)
const toast = ref('')
const spreadsheetRef = ref(null)

let spreadsheet = null
let toastTimer = null

const fileId = computed(() => route.params.id)
const hasTable = computed(() => file.value?.category === 'excel' && columns.value.length > 0)
const isImage = computed(() => file.value?.category === 'image')
const isPdf = computed(() => file.value?.category === 'pdf')
const isExcel = computed(() => file.value?.category === 'excel')
const rawUrl = computed(() => (file.value ? apiUrl(`/files/${file.value.id}/raw`) : ''))

const intentItems = computed(() => {
  const intent = file.value?.intent
  if (!intent) return []
  const labels = {
    materialProvided: '是否来料加工',
    pickupAddress: '取货 / 送货地址',
    locationAddress: '定位地址',
    locationNote: '位置备注',
    pickupTime: '预计取货时间',
    contactName: '联系人',
    contactPhone: '电话号',
    leadTime: '加工周期',
    extraProcess: '额外加工',
    tolerance: '公差',
    polishing: '打磨',
    remark: '备注',
  }
  return Object.keys(labels)
    .map((key) => ({ label: labels[key], value: intent[key] }))
    .filter((item) => item.value)
})

function showToast(message) {
  toast.value = message
  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    toast.value = ''
  }, 2200)
}

function destroySpreadsheet() {
  if (spreadsheet && typeof spreadsheet.destroy === 'function') {
    try {
      spreadsheet.destroy()
    } catch {
      // ignore
    }
  }
  spreadsheet = null
  if (spreadsheetRef.value) spreadsheetRef.value.innerHTML = ''
}

function initSpreadsheet() {
  destroySpreadsheet()
  if (!hasTable.value || !spreadsheetRef.value) return
  try {
  spreadsheet = new Spreadsheet(spreadsheetRef.value, {
    mode: 'edit',
    showToolbar: true,
    showGrid: true,
    showContextmenu: true,
    view: {
      height: () => 560,
      width: () => spreadsheetRef.value?.clientWidth || 900,
    },
    row: { len: 200, height: 26 },
    col: { len: 40, width: 110, indexWidth: 60, minWidth: 60 },
  })
  spreadsheet.loadData(toSheetData(columns.value, rows.value, file.value?.sheetName || 'Sheet1'))
  spreadsheet.change(() => {
    dirty.value = true
  })
  } catch (err) {
    console.error('[FileDetail] spreadsheet init failed', err)
    showToast('在线表格加载失败：' + (err?.message || '未知错误'))
  }
}

function syncFromSpreadsheet() {
  if (!spreadsheet) return
  const data = fromSheetData(spreadsheet.getData())
  columns.value = data.columns
  rows.value = data.rows
}

async function loadDetail() {
  stopAutoSave()
  loading.value = true
  error.value = ''
  destroySpreadsheet()
  dirty.value = false
  try {
    const data = await request.get(`/files/${fileId.value}`)
    const cols = Array.isArray(data.columns) ? data.columns : []
    const rs = Array.isArray(data.rows) ? data.rows : []
    file.value = { ...data, columns: cols, rows: rs }
    fileName.value = data.originalName || ''
    columns.value = cols
    rows.value = rs
  } catch (err) {
    file.value = null
    fileName.value = ''
    columns.value = []
    rows.value = []
    error.value = err?.response?.data?.message || '文件详情加载失败'
  } finally {
    loading.value = false
  }
  await nextTick()
  initSpreadsheet()
}

function stopAutoSave() {}

async function saveFile() {
  if (!file.value || saving.value) return
  const nameChanged = fileName.value.trim() && fileName.value.trim() !== file.value.originalName
  if (!nameChanged && !dirty.value) {
    showToast('没有需要保存的修改')
    return
  }
  saving.value = true
  try {
    syncFromSpreadsheet()
    let updated = null
    if (nameChanged) {
      updated = await request.patch(`/files/${file.value.id}`, { name: fileName.value.trim() })
      fileName.value = updated.originalName || fileName.value.trim()
    }
    if (hasTable.value && dirty.value) {
      updated = await request.put(`/files/${file.value.id}`, {
        columns: columns.value,
        rows: rows.value,
      })
    }
    if (updated) file.value = { ...file.value, ...updated }
    dirty.value = false
    showToast('文件已保存更新')
  } catch (err) {
    showToast(err?.response?.data?.message || '保存失败，请稍后重试')
  } finally {
    saving.value = false
  }
}

function goHome() {
  router.push({ name: 'home' })
}

function downloadFile() {
  if (!file.value) return
  const link = document.createElement('a')
  link.href = apiUrl(`/files/${file.value.id}/download`)
  link.download = file.value.originalName || 'download'
  document.body.appendChild(link)
  link.click()
  link.remove()
}

async function exportExcel() {
  if (!file.value || exporting.value) return
  exporting.value = true
  try {
    syncFromSpreadsheet()
    const blob = await request.get(`/files/${file.value.id}/export`, {
      responseType: 'blob',
      timeout: 30000,
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${file.value.originalName || '导出数据'}.xlsx`
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    showToast('Excel 导出成功')
  } catch (err) {
    showToast('导出失败，请先保存修改')
  } finally {
    exporting.value = false
  }
}

watch(fileId, () => loadDetail(), { immediate: true })

onMounted(() => {})
onBeforeUnmount(() => {
  destroySpreadsheet()
  if (toastTimer) clearTimeout(toastTimer)
})
</script>

<style scoped>
.detail-page {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.panel {
  background: #fff;
  border-radius: 12px;
  box-shadow: 0 2px 10px rgba(15, 45, 90, 0.06);
  overflow: hidden;
}

.file-head-card {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
  padding: 18px;
}

.file-head-main {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  min-width: 0;
}

.file-name-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.file-name-input {
  width: auto;
  min-width: 140px;
  max-width: 100%;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  padding: 2px 6px;
  margin-left: -6px;
  font-size: 19px;
  font-weight: 600;
  color: #1f2937;
  outline: none;
}

.file-name-input:focus {
  border-color: var(--primary);
  background: #fff;
  box-shadow: 0 0 0 3px rgba(47, 123, 255, 0.12);
}

.save-head-btn {
  flex-shrink: 0;
}

.dirty-tag {
  font-size: 12px;
  color: #b45309;
  background: #fff7e6;
  border: 1px solid #fbd38d;
  padding: 3px 9px;
  border-radius: 999px;
  white-space: nowrap;
}

.heading-icon {
  width: 52px;
  height: 52px;
  font-size: 24px;
  border-radius: 12px;
}

.heading-text {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.meta-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}

.meta-chip {
  background: #eef4ff;
  color: var(--primary);
  border-radius: 4px;
  padding: 2px 8px;
}

.meta-time {
  color: #9ca3af;
}

.panel-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 13px 16px;
  border-bottom: 1px solid #f0f3f8;
}

.panel-title {
  font-size: 14px;
  font-weight: 600;
  color: #374151;
}

.toolbar-actions {
  display: flex;
  gap: 10px;
}

.spreadsheet-hint {
  padding: 8px 16px;
  font-size: 12px;
  color: #6b7280;
  background: #f8fafc;
}

.spreadsheet-host {
  width: 100%;
  min-height: 560px;
  overflow: hidden;
}

.btn-sm {
  padding: 6px 12px;
  font-size: 13px;
}

.state-box {
  padding: 40px 20px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  text-align: center;
  color: #6b7280;
  font-size: 14px;
  line-height: 1.6;
}

.state-box.error {
  color: #d93025;
}

.state-actions {
  display: flex;
  gap: 10px;
}

.intent-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 10px 16px;
  padding: 14px 16px 16px;
}

.intent-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.intent-item span {
  font-size: 12px;
  color: #9ca3af;
}

.intent-item strong {
  font-size: 13px;
  color: #374151;
  word-break: break-word;
}

.intent-empty {
  padding: 16px;
  font-size: 13px;
  color: #9ca3af;
}

.image-stage {
  padding: 18px;
  display: flex;
  justify-content: center;
  background: #f8fafc;
}

.image-stage img {
  max-width: 100%;
  max-height: 70vh;
  border-radius: 8px;
}

.pdf-frame {
  width: 100%;
  height: 72vh;
  border: none;
  display: block;
  background: #f8fafc;
}

.other-state {
  padding: 40px 20px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  text-align: center;
}

.other-title {
  font-size: 15px;
  font-weight: 600;
  color: #1f2937;
  word-break: break-all;
}

.other-tip {
  max-width: 520px;
  font-size: 13px;
  color: #6b7280;
  line-height: 1.7;
}

@media (max-width: 720px) {
  .file-head-card {
    padding: 14px;
    flex-wrap: wrap;
  }
  .file-name-input {
    font-size: 16px;
  }
  .save-head-btn {
    width: 100%;
  }
  .pdf-frame {
    height: 60vh;
  }
}
</style>
