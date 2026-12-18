<template>
  <section class="detail-page">
    <!-- 顶部信息 -->
    <div class="detail-topbar">
      <div class="topbar-row">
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
          返回列表
        </button>
        <div class="topbar-actions">
          <span v-if="file && hasTable && isDirty" class="dirty-tag">● 有未保存修改</span>
          <button class="btn btn-plain" type="button" @click="goSettings">系统设置</button>
          <button
            v-if="file && hasTable"
            class="btn btn-primary"
            type="button"
            :disabled="saving || loading"
            @click="saveFile"
          >
            {{ saving ? '保存中...' : '保存更新文件' }}
          </button>
        </div>
      </div>

      <div v-if="file" class="detail-heading">
        <span class="file-icon heading-icon" :class="`type-${file.category}`">
          {{ categoryIcon(file.category) }}
        </span>
        <div class="heading-text">
          <h2>{{ file.originalName }}</h2>
          <div class="meta-row">
            <span class="meta-chip">{{ categoryLabel(file.category) }}</span>
            <span class="meta-chip">{{ formatSize(file.size) }}</span>
            <span v-if="hasTable" class="meta-chip">{{ rows.length }} 条记录</span>
            <span class="meta-time">上传于 {{ formatTime(file.createdAt) }}</span>
          </div>
        </div>
      </div>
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

    <!-- 本地草稿恢复提示 -->
    <div v-if="draftPrompt" class="draft-banner">
      <span>
        检测到本地自动缓存的未保存数据（缓存时间：{{ formatTime(draftPrompt.savedAt) }}），是否恢复到当前编辑区？
      </span>
      <div class="draft-actions">
        <button class="btn btn-primary btn-sm" type="button" @click="restoreDraft">恢复草稿</button>
        <button class="btn btn-plain btn-sm" type="button" @click="discardDraft">丢弃草稿</button>
      </div>
    </div>

    <!-- 自动缓存状态 -->
    <div v-if="file && hasTable && !loading && !error" class="autosave-bar">
      <span>自动本地缓存：每 {{ autoSaveMinutes }} 分钟一次</span>
      <span class="dot">·</span>
      <span v-if="lastAutoSaveAt">上次缓存：{{ formatTime(lastAutoSaveAt) }}</span>
      <span v-else>尚未触发自动缓存</span>
      <span class="dot">·</span>
      <button class="link-btn" type="button" @click="persistDraft(true)">立即缓存到本地</button>
      <button class="link-btn" type="button" @click="goSettings">修改间隔</button>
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
      <!-- 图片详情 -->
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

      <!-- Excel / CSV 表格数据 -->
      <template v-else-if="hasTable">
        <div class="panel toolbar-panel">
          <div class="segmented">
            <button
              class="seg-btn"
              type="button"
              :class="{ active: viewMode === 'table' }"
              @click="viewMode = 'table'"
            >
              表格视图
            </button>
            <button
              class="seg-btn"
              type="button"
              :class="{ active: viewMode === 'card' }"
              @click="viewMode = 'card'"
            >
              卡片视图
            </button>
          </div>

          <div class="toolbar-right">
            <div class="search-box">
              <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
                <circle
                  cx="11"
                  cy="11"
                  r="7"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                />
                <path
                  d="M20 20l-3.5-3.5"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                />
              </svg>
              <input ref="searchRef" v-model="keyword" type="text" placeholder="搜索关键字..." />
              <button v-if="keyword" class="clear-btn" type="button" @click="keyword = ''">×</button>
            </div>
            <button class="btn btn-success" type="button" :disabled="exporting" @click="exportExcel">
              {{ exporting ? '导出中...' : '导出Excel表' }}
            </button>
            <button class="btn btn-plain" type="button" @click="downloadFile">下载原文件</button>
          </div>
        </div>

        <div class="result-bar">
          <span>
            共 <strong>{{ visibleRows.length }}</strong> 条数据
            <template v-if="keyword.trim()">
              （关键字「{{ keyword.trim() }}」，全部 {{ rows.length }} 条）
            </template>
          </span>
          <span v-if="file.sheetName" class="sheet-tag">工作表：{{ file.sheetName }}</span>
        </div>

        <!-- 表格视图：在线 Excel 风格，可动态编辑 -->
        <div v-if="viewMode === 'table'" class="panel excel-panel">
          <div class="excel-toolbar">
            <span class="excel-title">在线 Excel 编辑</span>
            <div class="excel-actions">
              <button
                class="excel-btn"
                type="button"
                title="撤销 (Ctrl+Z)"
                :disabled="!undoStack.length"
                @click="undo"
              >
                ↶ 撤销
              </button>
              <button
                class="excel-btn"
                type="button"
                title="重做 (Ctrl+Y)"
                :disabled="!redoStack.length"
                @click="redo"
              >
                ↷ 重做
              </button>
              <span class="excel-sep"></span>
              <button class="excel-btn" type="button" title="复制 (Ctrl+C)" @click="copySelection(false)">
                复制
              </button>
              <button class="excel-btn" type="button" title="剪切 (Ctrl+X)" @click="copySelection(true)">
                剪切
              </button>
              <button class="excel-btn" type="button" title="粘贴 (Ctrl+V)" @click="pasteFromClipboard">
                粘贴
              </button>
              <button
                class="excel-btn"
                type="button"
                title="清除选中单元格内容 (Delete)"
                :disabled="!activeCell"
                @click="clearSelectedCells"
              >
                清除内容
              </button>
              <span class="excel-sep"></span>
              <button class="excel-btn" type="button" title="自动求和 (Alt+=)" @click="autoSum">
                Σ 求和
              </button>
              <button class="excel-btn" type="button" title="向下填充 (Ctrl+D)" @click="fillDown">
                向下填充
              </button>
              <button class="excel-btn" type="button" title="向右填充 (Ctrl+R)" @click="fillRight">
                向右填充
              </button>
              <button class="excel-btn" type="button" title="按当前列升序" @click="sortActiveColumn(true)">
                A→Z
              </button>
              <button class="excel-btn" type="button" title="按当前列降序" @click="sortActiveColumn(false)">
                Z→A
              </button>
              <span class="excel-sep"></span>
              <button class="excel-btn" type="button" title="新增一列" @click="addColumn">＋ 新增列</button>
              <button
                class="excel-btn"
                type="button"
                title="删除当前列"
                :disabled="!activeCell"
                @click="deleteActiveColumn"
              >
                删除列
              </button>
              <button class="excel-btn" type="button" title="新增一行 (Ctrl+Enter)" @click="addRow">
                ＋ 新增行
              </button>
              <button
                class="excel-btn"
                type="button"
                title="删除当前行"
                :disabled="!activeCell"
                @click="deleteActiveRow"
              >
                删除行
              </button>
            </div>
          </div>

          <div class="formula-bar">
            <span class="cell-ref">{{ activeCellAddress || '—' }}</span>
            <span class="fx">fx</span>
            <input
              class="formula-input"
              type="text"
              :value="activeCellValue"
              :disabled="!activeCell"
              placeholder="选中单元格后在此编辑内容"
              @focus="beginEdit"
              @blur="endEdit"
              @input="updateActiveCell($event.target.value)"
            />
          </div>

          <div
            ref="gridRef"
            class="excel-scroll"
            @keydown="onGridKeydown"
            @copy="onCopy"
            @cut="onCut"
            @paste="onPaste"
          >
            <table class="excel-grid">
              <thead>
                <tr>
                  <th class="corner"></th>
                  <th
                    v-for="(col, cIdx) in columns"
                    :key="col"
                    :class="{ 'active-col-head': activeCell?.col === col }"
                    title="单击选中整列"
                    @click="selectEntireColumn(col)"
                  >
                    {{ colLetter(cIdx) }}
                  </th>
                  <th class="add-col-head" title="新增一列">
                    <button type="button" @click.stop="addColumn">＋</button>
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr class="excel-field-row">
                  <th class="row-head">1</th>
                  <td
                    v-for="col in columns"
                    :key="col"
                    class="excel-col-title"
                    :class="{ 'active-col-head': activeCell?.col === col }"
                  >
                    <input
                      class="field-name-input"
                      type="text"
                      :value="col"
                      title="修改字段名（表头文字）"
                      @focus="beginEdit"
                      @blur="endEdit"
                      @change="renameColumnFromEvent(col, $event)"
                      @keydown.enter="$event.target.blur()"
                      @keydown.esc="resetInputOnEscape($event, col)"
                    />
                  </td>
                  <td class="add-col-cell"></td>
                </tr>
                <tr
                  v-for="item in visibleRows"
                  :key="item.index"
                  :class="{ 'active-row': selectedRowIndices.includes(item.index) }"
                >
                  <th
                    class="row-head"
                    :class="{ 'active-row-head': selectedRowIndices.includes(item.index) }"
                    title="单击选中整行"
                    @click="selectEntireRow(item.index)"
                  >
                    {{ item.index + 2 }}
                  </th>
                  <td
                    v-for="(col, cIdx) in columns"
                    :key="col"
                    class="excel-cell"
                    :class="{
                      selected: isActiveCell(item.index, col),
                      'in-range': isInSelection(item.index, col),
                    }"
                    @mousedown="onCellMouseDown($event, item.index, cIdx)"
                    @mouseenter="onCellMouseEnter(item.index, cIdx)"
                  >
                    <input
                      type="text"
                      :data-row="item.index"
                      :data-col="cIdx"
                      :class="cellInputClass(col)"
                      :value="rawValue(item.row, col)"
                      @focus="onCellFocus(item.index, col)"
                      @blur="endEdit"
                      @input="updateCell(item.index, col, $event.target.value)"
                    />
                  </td>
                  <td class="add-col-cell"></td>
                </tr>
              </tbody>
            </table>
          </div>
          <div v-if="!visibleRows.length" class="empty-inline">
            {{ rows.length ? '没有匹配的数据，换个关键字试试' : '暂无数据，点击「新增行」开始录入' }}
          </div>
          <div class="excel-status">
            <span>选中 <strong>{{ selectionStats.cellCount }}</strong> 个单元格</span>
            <span v-if="selectionStats.numericCount">
              计数 {{ selectionStats.numericCount }} · 求和 {{ selectionStats.sum }} · 平均值
              {{ selectionStats.avg }}
            </span>
            <span class="excel-shortcuts">
              方向键/Tab/Enter 移动 · Shift+点击选区 · Ctrl+C/V 复制粘贴 · Ctrl+Z 撤销 · Alt+= 求和 ·
              单击表头文字可重命名
            </span>
          </div>
        </div>

        <!-- 卡片视图：字段值与字段名均可编辑 -->
        <template v-else>
          <div class="card-toolbar">
            <span>卡片视图 · 字段名可直接修改</span>
            <button class="excel-btn" type="button" @click="addColumn">＋ 新增字段</button>
          </div>
          <div class="card-grid">
            <article v-for="(item, vIdx) in visibleRows" :key="item.index" class="record-card">
              <header class="card-head">
                <span class="card-no">{{ padIndex(vIdx + 1) }}</span>
                <div class="card-head-titles">
                  <input
                    v-if="primaryColumn"
                    class="card-field-name"
                    type="text"
                    :value="primaryColumn"
                    title="修改主字段名"
                    @focus="beginEdit"
                    @blur="endEdit"
                    @change="renameColumnFromEvent(primaryColumn, $event)"
                    @keydown.enter="$event.target.blur()"
                    @keydown.esc="resetInputOnEscape($event, primaryColumn)"
                  />
                  <input
                    class="card-title-input"
                    type="text"
                    :value="rawValue(item.row, primaryColumn)"
                    placeholder="请输入名称"
                    @focus="onCardInputFocus(item.index, primaryColumn)"
                    @blur="endEdit"
                    @input="updateCell(item.index, primaryColumn, $event.target.value)"
                  />
                </div>
                <button class="card-del" type="button" @click.stop="deleteRow(item.index)">删除</button>
              </header>
              <div class="card-section">明细信息（字段名与内容均可编辑）</div>
              <dl class="field-list">
                <div v-for="col in otherColumns" :key="col" class="field-row">
                  <dt>
                    <input
                      class="field-name-input"
                      type="text"
                      :value="col"
                      title="修改字段名"
                      @focus="beginEdit"
                      @blur="endEdit"
                      @change="renameColumnFromEvent(col, $event)"
                      @keydown.enter="$event.target.blur()"
                      @keydown.esc="resetInputOnEscape($event, col)"
                    />
                  </dt>
                  <dd>
                    <input
                      class="field-input"
                      :class="{ 'is-price': isPriceColumn(col), 'is-total': isTotalColumn(col) }"
                      type="text"
                      :value="rawValue(item.row, col)"
                      @focus="onCardInputFocus(item.index, col)"
                      @blur="endEdit"
                      @input="updateCell(item.index, col, $event.target.value)"
                    />
                  </dd>
                </div>
              </dl>
            </article>

            <button type="button" class="add-card-btn" @click="addRow">＋ 新增记录</button>

            <div v-if="!visibleRows.length" class="empty-inline card-empty">
              {{ rows.length ? '没有匹配的数据，换个关键字试试' : '暂无数据，点击「新增记录」开始录入' }}
            </div>
          </div>
        </template>
      </template>

      <!-- PDF 在线预览 -->
      <div v-else-if="isPdf" class="panel">
        <div class="panel-toolbar">
          <span class="panel-title">PDF 预览</span>
          <div class="toolbar-actions">
            <button class="btn btn-plain" @click="downloadFile">下载原文件</button>
          </div>
        </div>
        <iframe class="pdf-frame" :src="rawUrl" :title="file.originalName"></iframe>
      </div>

      <!-- 其他文件 -->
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
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import request, { apiUrl } from '../api/request'
import { categoryIcon, categoryLabel, formatSize, formatTime } from '../utils/file'
import { getSettings } from '../utils/settings'
import { getDraft, removeDraft, saveDraft } from '../utils/draft'

const route = useRoute()
const router = useRouter()

const loading = ref(true)
const error = ref('')
const file = ref(null)
const columns = ref([])
const rows = ref([])
const baselineSnapshot = ref('')
const viewMode = ref('table')
const keyword = ref('')
const exporting = ref(false)
const saving = ref(false)
const toast = ref('')
const activeCell = ref(null)
const selectionAnchor = ref(null)
const gridRef = ref(null)
const searchRef = ref(null)
const undoStack = ref([])
const redoStack = ref([])
const autoSaveMinutes = ref(getSettings().autoSaveMinutes)
const lastAutoSaveAt = ref(null)
const draftPrompt = ref(null)

let toastTimer = null
let autoSaveTimer = null
let editingSnapshot = null
let internalClipboard = null
let draggingSelection = false
let keepAnchorOnFocus = false
let suppressFocusReset = false

const fileId = computed(() => route.params.id)

function showToast(message) {
  toast.value = message
  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    toast.value = ''
  }, 2200)
}

function cloneData(value) {
  return JSON.parse(JSON.stringify(value))
}

function makeSnapshot(cols, rs) {
  return JSON.stringify({ columns: cols, rows: rs })
}

const currentSnapshot = computed(() => makeSnapshot(columns.value, rows.value))
const isDirty = computed(
  () => baselineSnapshot.value !== '' && currentSnapshot.value !== baselineSnapshot.value
)

const hasTable = computed(() => columns.value.length > 0)
const primaryColumn = computed(() => columns.value[0] || '')
const otherColumns = computed(() => columns.value.slice(1))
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

const visibleRows = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return rows.value
    .map((row, index) => ({ row, index }))
    .filter(({ row }) => {
      if (!kw) return true
      return columns.value.some((col) => String(row?.[col] ?? '').toLowerCase().includes(kw))
    })
})

const exportName = computed(() => {
  const name = file.value?.originalName || '导出数据'
  const dot = name.lastIndexOf('.')
  const base = dot > 0 ? name.slice(0, dot) : name
  return `${base || '导出数据'}.xlsx`
})

const activeCellAddress = computed(() => {
  const cell = activeCell.value
  if (!cell) return ''
  const colIdx = columns.value.indexOf(cell.col)
  if (colIdx === -1) return ''
  return `${colLetter(colIdx)}${cell.row + 2}`
})

const activeCellValue = computed(() => {
  const cell = activeCell.value
  if (!cell) return ''
  return rawValue(rows.value[cell.row], cell.col)
})

const selectionBounds = computed(() => {
  const anchor = selectionAnchor.value
  const focus = activeCell.value
  if (!anchor || !focus) return null
  const startCol = columns.value.indexOf(anchor.col)
  const endCol = columns.value.indexOf(focus.col)
  if (startCol === -1 || endCol === -1) return null
  return {
    rowStart: Math.min(anchor.row, focus.row),
    rowEnd: Math.max(anchor.row, focus.row),
    colStart: Math.min(startCol, endCol),
    colEnd: Math.max(startCol, endCol),
  }
})

const selectedCells = computed(() => {
  const bounds = selectionBounds.value
  if (!bounds) return activeCell.value ? [activeCell.value] : []
  const cells = []
  for (let r = bounds.rowStart; r <= bounds.rowEnd; r++) {
    for (let c = bounds.colStart; c <= bounds.colEnd; c++) {
      const col = columns.value[c]
      if (col && rows.value[r]) cells.push({ row: r, col })
    }
  }
  return cells
})

const selectedRowIndices = computed(() => {
  const bounds = selectionBounds.value
  if (!bounds) return activeCell.value ? [activeCell.value.row] : []
  const indices = []
  for (let r = bounds.rowStart; r <= bounds.rowEnd; r++) indices.push(r)
  return indices
})

const selectionStats = computed(() => {
  const numbers = selectedCells.value
    .map(({ row, col }) => parseCellValue(rows.value[row]?.[col]))
    .filter((value) => typeof value === 'number' && Number.isFinite(value))
  const sum = numbers.reduce((total, value) => total + value, 0)
  return {
    cellCount: selectedCells.value.length,
    numericCount: numbers.length,
    sum: formatStatNumber(sum),
    avg: numbers.length ? formatStatNumber(sum / numbers.length) : '—',
  }
})

function formatStatNumber(value) {
  if (!Number.isFinite(value)) return '—'
  return String(Math.round(value * 1e6) / 1e6)
}

function isPriceColumn(col) {
  return /单价|价格/.test(String(col))
}

function isTotalColumn(col) {
  return /总额|合计|小计/.test(String(col))
}

function cellInputClass(col) {
  return {
    num: isPriceColumn(col) || isTotalColumn(col),
    price: isPriceColumn(col),
    total: isTotalColumn(col),
  }
}

function rawValue(row, col) {
  const value = row?.[col]
  if (value === null || value === undefined) return ''
  return String(value)
}

function parseCellValue(raw) {
  const text = String(raw ?? '')
  if (text === '') return ''
  const trimmed = text.trim()
  if (trimmed === '' || trimmed !== text) return text
  if (/^-?(0|[1-9]\d*)(\.\d+)?$/.test(trimmed)) {
    const num = Number(trimmed)
    if (Number.isFinite(num) && String(num) === trimmed) return num
  }
  return text
}

function updateCell(rowIndex, col, raw) {
  const row = rows.value[rowIndex]
  if (!row) return
  row[col] = parseCellValue(raw)
}

function colLetter(index) {
  let n = index
  let label = ''
  while (n >= 0) {
    label = String.fromCharCode(65 + (n % 26)) + label
    n = Math.floor(n / 26) - 1
  }
  return label
}

function padIndex(num) {
  return String(num).padStart(2, '0')
}

function isActiveCell(rowIndex, col) {
  return activeCell.value?.row === rowIndex && activeCell.value?.col === col
}

function isInSelection(rowIndex, col) {
  const bounds = selectionBounds.value
  if (!bounds) return false
  const colIdx = columns.value.indexOf(col)
  if (colIdx === -1) return false
  return (
    rowIndex >= bounds.rowStart &&
    rowIndex <= bounds.rowEnd &&
    colIdx >= bounds.colStart &&
    colIdx <= bounds.colEnd
  )
}

function setActiveCell(rowIndex, col) {
  if (!columns.value.includes(col)) return
  if (rowIndex < 0 || rowIndex >= rows.value.length) return
  activeCell.value = { row: rowIndex, col }
  selectionAnchor.value = { row: rowIndex, col }
}

function extendSelection(rowIndex, col) {
  const colIdx = columns.value.indexOf(col)
  if (colIdx === -1 || rowIndex < 0 || rowIndex >= rows.value.length) return
  if (!selectionAnchor.value) {
    selectionAnchor.value = activeCell.value ? { ...activeCell.value } : { row: rowIndex, col }
  }
  activeCell.value = { row: rowIndex, col }
}

function updateActiveCell(raw) {
  const cell = activeCell.value
  if (!cell) return
  updateCell(cell.row, cell.col, raw)
}

function beginEdit() {
  if (editingSnapshot === null) editingSnapshot = currentSnapshot.value
}

function endEdit() {
  if (editingSnapshot === null) return
  if (currentSnapshot.value !== editingSnapshot) {
    undoStack.value.push(editingSnapshot)
    if (undoStack.value.length > 100) undoStack.value.shift()
    redoStack.value.length = 0
  }
  editingSnapshot = null
}

function withHistory(mutator) {
  const before = currentSnapshot.value
  mutator()
  if (currentSnapshot.value !== before) {
    undoStack.value.push(before)
    if (undoStack.value.length > 100) undoStack.value.shift()
    redoStack.value.length = 0
  }
}

function applySnapshot(snapshot) {
  const parsed = JSON.parse(snapshot)
  columns.value = Array.isArray(parsed.columns) ? parsed.columns : []
  rows.value = Array.isArray(parsed.rows) ? parsed.rows : []
  if (activeCell.value && !columns.value.includes(activeCell.value.col)) activeCell.value = null
  if (selectionAnchor.value && !columns.value.includes(selectionAnchor.value.col)) {
    selectionAnchor.value = null
  }
  editingSnapshot = null
}

function undo() {
  endEdit()
  if (!undoStack.value.length) return
  const previous = undoStack.value.pop()
  redoStack.value.push(currentSnapshot.value)
  applySnapshot(previous)
}

function redo() {
  endEdit()
  if (!redoStack.value.length) return
  const next = redoStack.value.pop()
  undoStack.value.push(currentSnapshot.value)
  applySnapshot(next)
}

function resetEditorState() {
  activeCell.value = null
  selectionAnchor.value = null
  undoStack.value = []
  redoStack.value = []
  editingSnapshot = null
  internalClipboard = null
  draggingSelection = false
  keepAnchorOnFocus = false
  suppressFocusReset = false
}

function focusCell(rowIndex, colIdx, keepAnchor = false) {
  if (!columns.value[colIdx]) return
  if (keepAnchor) extendSelection(rowIndex, columns.value[colIdx])
  else setActiveCell(rowIndex, columns.value[colIdx])
  nextTick(() => {
    const input = gridRef.value?.querySelector(
      `input[data-row="${rowIndex}"][data-col="${colIdx}"]`
    )
    if (input) {
      if (keepAnchor && document.activeElement !== input) suppressFocusReset = true
      input.focus()
      input.select?.()
    }
  })
}

function onCellFocus(rowIndex, col) {
  if (keepAnchorOnFocus || suppressFocusReset) {
    keepAnchorOnFocus = false
    suppressFocusReset = false
    extendSelection(rowIndex, col)
  } else {
    setActiveCell(rowIndex, col)
  }
  beginEdit()
}

function onCardInputFocus(rowIndex, col) {
  setActiveCell(rowIndex, col)
  beginEdit()
}

function onCellMouseDown(event, rowIndex, colIdx) {
  const col = columns.value[colIdx]
  if (!col) return
  suppressFocusReset = false
  if (event.shiftKey) {
    extendSelection(rowIndex, col)
    keepAnchorOnFocus = true
  } else {
    setActiveCell(rowIndex, col)
    keepAnchorOnFocus = false
  }
  draggingSelection = true
}

function onCellMouseEnter(rowIndex, colIdx) {
  if (!draggingSelection) return
  const col = columns.value[colIdx]
  if (col) extendSelection(rowIndex, col)
}

function onGlobalMouseUp() {
  draggingSelection = false
  keepAnchorOnFocus = false
}

function selectEntireRow(rowIndex) {
  if (!columns.value.length || rowIndex < 0 || rowIndex >= rows.value.length) return
  selectionAnchor.value = { row: rowIndex, col: columns.value[0] }
  activeCell.value = { row: rowIndex, col: columns.value[columns.value.length - 1] }
}

function selectEntireColumn(col) {
  if (!rows.value.length || !columns.value.includes(col)) return
  selectionAnchor.value = { row: 0, col }
  activeCell.value = { row: rows.value.length - 1, col }
}

function focusCurrentCell() {
  if (!activeCell.value) return
  const colIdx = columns.value.indexOf(activeCell.value.col)
  if (colIdx >= 0) focusCell(activeCell.value.row, colIdx)
}

function focusSearch() {
  searchRef.value?.focus()
  searchRef.value?.select?.()
}

function moveSelection(dCol, dRow, extend = false, jump = false) {
  if (!activeCell.value || !columns.value.length) return
  const visible = visibleRows.value
  if (!visible.length) return
  let rowPos = visible.findIndex((item) => item.index === activeCell.value.row)
  if (rowPos === -1) rowPos = 0
  let colIdx = columns.value.indexOf(activeCell.value.col)
  if (colIdx === -1) colIdx = 0

  if (jump) {
    colIdx = dCol < 0 ? 0 : columns.value.length - 1
    rowPos = dRow < 0 ? 0 : visible.length - 1
  } else {
    if (dCol === -Infinity) colIdx = 0
    else if (dCol === Infinity) colIdx = columns.value.length - 1
    else colIdx = Math.min(Math.max(colIdx + dCol, 0), columns.value.length - 1)
    if (dRow === -Infinity) rowPos = 0
    else if (dRow === Infinity) rowPos = visible.length - 1
    else rowPos = Math.min(Math.max(rowPos + dRow, 0), visible.length - 1)
  }
  focusCell(visible[rowPos].index, colIdx, extend)
}

function onGridKeydown(event) {
  if (event.target?.classList?.contains('field-name-input')) return
  if (event.target?.tagName === 'BUTTON') return
  const meta = event.ctrlKey || event.metaKey
  const key = event.key
  const lower = key.toLowerCase()
  const inInput = event.target?.tagName === 'INPUT'

  if (meta && lower === 'z') {
    event.preventDefault()
    if (event.shiftKey) redo()
    else undo()
    return
  }
  if (meta && lower === 'y') {
    event.preventDefault()
    redo()
    return
  }
  if (meta && lower === 'd') {
    event.preventDefault()
    fillDown()
    return
  }
  if (meta && lower === 'r') {
    event.preventDefault()
    fillRight()
    return
  }
  if (meta && lower === 'f') {
    event.preventDefault()
    focusSearch()
    return
  }
  if (meta && key === 'Enter') {
    event.preventDefault()
    addRow()
    return
  }
  if (event.altKey && key === '=') {
    event.preventDefault()
    autoSum()
    return
  }
  if (key === 'Escape') {
    event.target?.blur?.()
    return
  }
  // 复制/剪切/粘贴交给浏览器原生事件，以便同时支持系统剪贴板
  if ((meta && ['c', 'x', 'v'].includes(lower)) || (!meta && event.altKey && lower === 'v')) return

  if (key === 'Tab' || key === 'Enter') {
    event.preventDefault()
    if (key === 'Tab') moveSelection(event.shiftKey ? -1 : 1, 0)
    else moveSelection(0, event.shiftKey ? -1 : 1)
    return
  }
  if (inInput) return
  if (key === 'Delete' || key === 'Backspace') {
    event.preventDefault()
    clearSelectedCells()
    return
  }
  if (key === 'F2') {
    event.preventDefault()
    focusCurrentCell()
    return
  }
  const steps = {
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    Home: [-Infinity, 0],
    End: [Infinity, 0],
    PageUp: [0, -10],
    PageDown: [0, 10],
  }[key]
  if (steps) {
    event.preventDefault()
    moveSelection(steps[0], steps[1], event.shiftKey, meta)
  }
}

function onGlobalKeydown(event) {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
    event.preventDefault()
    saveFile()
  }
}

function addRow() {
  if (!columns.value.length) return
  if (rows.value.length >= 5000) {
    showToast('最多支持 5000 行')
    return
  }
  withHistory(() => {
    const newRow = {}
    columns.value.forEach((col) => {
      newRow[col] = ''
    })
    rows.value.push(newRow)
  })
  const newIndex = rows.value.length - 1
  if (keyword.value.trim()) keyword.value = ''
  showToast('已新增一行，请填写数据')
  if (viewMode.value === 'table') {
    focusCell(newIndex, 0)
  }
}

function deleteRow(rowIndex) {
  if (rowIndex < 0 || rowIndex >= rows.value.length) return
  withHistory(() => {
    rows.value.splice(rowIndex, 1)
  })
  if (activeCell.value) {
    if (activeCell.value.row === rowIndex) {
      activeCell.value = null
      selectionAnchor.value = null
    } else if (activeCell.value.row > rowIndex) {
      activeCell.value = { ...activeCell.value, row: activeCell.value.row - 1 }
      if (selectionAnchor.value && selectionAnchor.value.row > rowIndex) {
        selectionAnchor.value = { ...selectionAnchor.value, row: selectionAnchor.value.row - 1 }
      }
    }
  }
  showToast('已删除一行，保存更新文件后生效')
}

function deleteActiveRow() {
  if (!activeCell.value) {
    showToast('请先单击选中要删除的行')
    return
  }
  deleteRow(activeCell.value.row)
}

/* -------------------- 列操作 -------------------- */

function makeUniqueColumnName(base) {
  const existing = new Set(columns.value)
  let name = base
  let suffix = 2
  while (existing.has(name)) name = `${base}(${suffix++})`
  return name
}

function ensureColumns(count) {
  while (columns.value.length < count && columns.value.length < 200) {
    const name = makeUniqueColumnName('新列')
    columns.value.push(name)
    rows.value.forEach((row) => {
      row[name] = ''
    })
  }
}

function ensureRows(count) {
  while (rows.value.length < count && rows.value.length < 5000) {
    const row = {}
    columns.value.forEach((col) => {
      row[col] = ''
    })
    rows.value.push(row)
  }
}

function addColumn() {
  if (columns.value.length >= 200) {
    showToast('最多支持 200 列')
    return
  }
  withHistory(() => ensureColumns(columns.value.length + 1))
  showToast('已新增一列，单击表头文字可修改字段名')
}

function deleteColumn(col) {
  const index = columns.value.indexOf(col)
  if (index === -1) return
  if (!window.confirm(`确定删除字段「${col}」及其全部数据吗？`)) return
  withHistory(() => {
    columns.value.splice(index, 1)
    rows.value.forEach((row, rowIndex) => {
      const updated = {}
      columns.value.forEach((name) => {
        updated[name] = row?.[name] ?? ''
      })
      rows.value[rowIndex] = updated
    })
  })
  if (activeCell.value?.col === col) {
    activeCell.value = null
    selectionAnchor.value = null
  }
  showToast('已删除一列')
}

function deleteActiveColumn() {
  if (!activeCell.value) {
    showToast('请先单击选中要删除的列')
    return
  }
  deleteColumn(activeCell.value.col)
}

function renameColumnFromEvent(oldCol, event) {
  const input = event.target
  const next = String(input.value ?? '').trim()
  if (!next || next === oldCol) {
    input.value = oldCol
    return
  }
  if (columns.value.includes(next)) {
    showToast('字段名已存在，请使用其他名称')
    input.value = oldCol
    return
  }
  const index = columns.value.indexOf(oldCol)
  if (index === -1) return
  withHistory(() => {
    columns.value.splice(index, 1, next)
    rows.value.forEach((row, rowIndex) => {
      const updated = {}
      columns.value.forEach((name) => {
        updated[name] = name === next ? row?.[oldCol] ?? '' : row?.[name] ?? ''
      })
      rows.value[rowIndex] = updated
    })
  })
  if (activeCell.value?.col === oldCol) activeCell.value = { ...activeCell.value, col: next }
  if (selectionAnchor.value?.col === oldCol) {
    selectionAnchor.value = { ...selectionAnchor.value, col: next }
  }
  showToast(`已将字段重命名为「${next}」`)
}

function resetInputOnEscape(event, value) {
  event.target.value = value
  event.target.blur()
}

/* -------------------- 复制 / 剪切 / 粘贴 -------------------- */

function selectionToMatrix() {
  const bounds = selectionBounds.value
  if (!bounds) return []
  const matrix = []
  for (let r = bounds.rowStart; r <= bounds.rowEnd; r++) {
    const line = []
    for (let c = bounds.colStart; c <= bounds.colEnd; c++) {
      line.push(rawValue(rows.value[r], columns.value[c]))
    }
    matrix.push(line)
  }
  return matrix
}

function escapeTsv(value) {
  const text = String(value ?? '')
  return /[\t\n\r"]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

function matrixToText(matrix) {
  return matrix.map((line) => line.map(escapeTsv).join('\t')).join('\n')
}

function parseTsvLine(line) {
  const cells = []
  let current = ''
  let quoted = false
  for (let i = 0; i < line.length; i++) {
    const char = line[i]
    if (quoted) {
      if (char === '"') {
        if (line[i + 1] === '"') {
          current += '"'
          i++
        } else {
          quoted = false
        }
      } else {
        current += char
      }
    } else if (char === '"') {
      quoted = true
    } else if (char === '\t') {
      cells.push(current)
      current = ''
    } else {
      current += char
    }
  }
  cells.push(current)
  return cells
}

function parseTsv(text) {
  const lines = String(text ?? '')
    .replace(/\r\n?/g, '\n')
    .split('\n')
  if (lines.length > 1 && lines[lines.length - 1] === '') lines.pop()
  return lines.map(parseTsvLine)
}

async function writeClipboard(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // 浏览器拒绝时回退到 execCommand
  }
  try {
    const area = document.createElement('textarea')
    area.value = text
    area.style.cssText = 'position:fixed;left:-9999px;top:0;'
    document.body.appendChild(area)
    area.focus()
    area.select()
    const ok = document.execCommand('copy')
    area.remove()
    return ok
  } catch {
    return false
  }
}

function clearSelectedCells() {
  const cells = selectedCells.value
  if (!cells.length) return
  withHistory(() => {
    cells.forEach(({ row, col }) => {
      if (rows.value[row]) rows.value[row][col] = ''
    })
  })
}

function pasteMatrix(matrix) {
  if (!activeCell.value || !matrix.length) return
  const startRow = activeCell.value.row
  const startCol = columns.value.indexOf(activeCell.value.col)
  if (startCol === -1) return
  const maxCols = matrix.reduce((max, line) => Math.max(max, line.length), 0)
  if (!maxCols) return
  withHistory(() => {
    ensureColumns(startCol + maxCols)
    ensureRows(startRow + matrix.length)
    matrix.forEach((line, rowOffset) => {
      line.forEach((value, colOffset) => {
        const row = rows.value[startRow + rowOffset]
        const col = columns.value[startCol + colOffset]
        if (row && col) row[col] = parseCellValue(value)
      })
    })
  })
  const endRow = Math.min(startRow + matrix.length - 1, rows.value.length - 1)
  const endCol = Math.min(startCol + maxCols - 1, columns.value.length - 1)
  if (endRow >= startRow && endCol >= startCol) {
    selectionAnchor.value = { row: startRow, col: columns.value[startCol] }
    activeCell.value = { row: endRow, col: columns.value[endCol] }
  }
  showToast(`已粘贴 ${matrix.length} 行数据`)
}

async function pasteFromClipboard() {
  if (internalClipboard) {
    pasteMatrix(internalClipboard)
    return
  }
  try {
    const text = await navigator.clipboard.readText()
    if (text) pasteMatrix(parseTsv(text))
    else showToast('剪贴板为空')
  } catch {
    showToast('浏览器未授权读取剪贴板，请选中单元格后按 Ctrl+V')
  }
}

async function copySelection(cut = false) {
  const matrix = selectionToMatrix()
  if (!matrix.length) {
    showToast('请先选中单元格')
    return
  }
  internalClipboard = matrix.map((line) => line.slice())
  const ok = await writeClipboard(matrixToText(matrix))
  if (cut) clearSelectedCells()
  showToast(ok ? (cut ? '已剪切到剪贴板' : '已复制到剪贴板') : '已选中区域（外部剪贴板不可用）')
}

function onCopy(event) {
  const matrix = selectionToMatrix()
  if (!matrix.length) return
  event.preventDefault()
  internalClipboard = matrix.map((line) => line.slice())
  event.clipboardData?.setData('text/plain', matrixToText(matrix))
  showToast('已复制选中区域')
}

function onCut(event) {
  onCopy(event)
  clearSelectedCells()
}

function onPaste(event) {
  const text = event.clipboardData?.getData('text/plain')
  if (text === undefined || text === null) return
  event.preventDefault()
  pasteMatrix(parseTsv(text))
}

/* -------------------- 填充 / 求和 / 排序 -------------------- */

function fillDown() {
  const bounds = selectionBounds.value
  if (!bounds || bounds.rowEnd <= bounds.rowStart) {
    showToast('请先选中多行区域')
    return
  }
  withHistory(() => {
    for (let c = bounds.colStart; c <= bounds.colEnd; c++) {
      const source = rows.value[bounds.rowStart]?.[columns.value[c]]
      for (let r = bounds.rowStart + 1; r <= bounds.rowEnd; r++) {
        if (rows.value[r]) rows.value[r][columns.value[c]] = source
      }
    }
  })
  showToast('已向下填充')
}

function fillRight() {
  const bounds = selectionBounds.value
  if (!bounds || bounds.colEnd <= bounds.colStart) {
    showToast('请先选中多列区域')
    return
  }
  withHistory(() => {
    for (let r = bounds.rowStart; r <= bounds.rowEnd; r++) {
      const source = rows.value[r]?.[columns.value[bounds.colStart]]
      for (let c = bounds.colStart + 1; c <= bounds.colEnd; c++) {
        const col = columns.value[c]
        if (rows.value[r] && col) rows.value[r][col] = source
      }
    }
  })
  showToast('已向右填充')
}

function autoSum() {
  if (!activeCell.value) {
    showToast('请先选中一个单元格')
    return
  }
  const rowIndex = activeCell.value.row
  const colIndex = columns.value.indexOf(activeCell.value.col)
  if (colIndex === -1) return
  const col = columns.value[colIndex]
  const bounds = selectionBounds.value

  if (bounds && bounds.rowEnd > bounds.rowStart && bounds.colStart === colIndex && bounds.colEnd === colIndex) {
    let sum = 0
    for (let r = bounds.rowStart; r <= bounds.rowEnd; r++) {
      const value = parseCellValue(rows.value[r]?.[col])
      if (typeof value === 'number' && Number.isFinite(value)) sum += value
    }
    const targetRow = bounds.rowEnd + 1
    withHistory(() => {
      ensureRows(targetRow + 1)
      rows.value[targetRow][col] = Math.round(sum * 1e6) / 1e6
    })
    selectionAnchor.value = { row: bounds.rowStart, col }
    activeCell.value = { row: targetRow, col }
  } else {
    let sum = 0
    let found = false
    for (let r = rowIndex - 1; r >= 0; r--) {
      const value = parseCellValue(rows.value[r]?.[col])
      if (typeof value === 'number' && Number.isFinite(value)) {
        sum += value
        found = true
      } else {
        break
      }
    }
    if (!found) {
      for (let r = rowIndex + 1; r < rows.value.length; r++) {
        const value = parseCellValue(rows.value[r]?.[col])
        if (typeof value === 'number' && Number.isFinite(value)) {
          sum += value
          found = true
        } else {
          break
        }
      }
    }
    if (!found) {
      showToast('附近没有可求和的数字')
      return
    }
    withHistory(() => {
      rows.value[rowIndex][col] = Math.round(sum * 1e6) / 1e6
    })
  }
  showToast('已自动求和')
}

function sortActiveColumn(ascending = true) {
  if (!activeCell.value) {
    showToast('请先选中要排序的列')
    return
  }
  const col = activeCell.value.col
  if (!columns.value.includes(col)) return
  const collator = new Intl.Collator('zh-CN', { numeric: true, sensitivity: 'base' })
  withHistory(() => {
    rows.value.sort((a, b) => {
      const left = parseCellValue(a?.[col])
      const right = parseCellValue(b?.[col])
      let result = 0
      if (typeof left === 'number' && typeof right === 'number') result = left - right
      else result = collator.compare(String(left), String(right))
      return ascending ? result : -result
    })
  })
  activeCell.value = null
  selectionAnchor.value = null
  showToast(ascending ? '已按当前列升序排列' : '已按当前列降序排列')
}

/* -------------------- 自动本地缓存 -------------------- */

function stopAutoSave() {
  if (autoSaveTimer) {
    clearInterval(autoSaveTimer)
    autoSaveTimer = null
  }
}

function startAutoSave() {
  stopAutoSave()
  autoSaveMinutes.value = getSettings().autoSaveMinutes
  const intervalMs = Math.max(autoSaveMinutes.value, 0.1) * 60 * 1000
  autoSaveTimer = setInterval(() => {
    if (loading.value || error.value || !file.value || !hasTable.value) return
    // 存在待处理的本地草稿时，不覆盖旧草稿
    if (draftPrompt.value) return
    persistDraft(false)
  }, intervalMs)
}

function persistDraft(showMessage = false) {
  if (!file.value || !hasTable.value) {
    if (showMessage) showToast('当前文件没有可缓存的表格数据')
    return
  }
  if (draftPrompt.value) {
    if (showMessage) showToast('请先选择恢复或丢弃本地草稿')
    return
  }
  const savedAt = saveDraft(file.value.id, {
    columns: cloneData(columns.value),
    rows: cloneData(rows.value),
    intervalMinutes: autoSaveMinutes.value,
  })
  if (savedAt) {
    lastAutoSaveAt.value = savedAt
    if (showMessage) {
      showToast('已同步缓存到本地')
    } else if (isDirty.value) {
      showToast('已自动缓存到本地，防止数据丢失')
    }
  } else if (showMessage) {
    showToast('本地缓存失败，请检查浏览器存储空间')
  }
}

function restoreDraft() {
  const draft = getDraft(fileId.value)
  if (!draft || !Array.isArray(draft.columns) || !draft.columns.length) {
    draftPrompt.value = null
    showToast('本地草稿已失效')
    return
  }
  columns.value = cloneData(draft.columns)
  rows.value = cloneData(draft.rows)
  resetEditorState()
  draftPrompt.value = null
  showToast('已恢复本地草稿，别忘了保存更新文件')
}

function discardDraft() {
  removeDraft(fileId.value)
  draftPrompt.value = null
  lastAutoSaveAt.value = null
  showToast('已丢弃本地草稿')
}

/* -------------------- 加载 / 保存 / 导航 -------------------- */

async function loadDetail() {
  stopAutoSave()
  loading.value = true
  error.value = ''
  draftPrompt.value = null
  resetEditorState()
  try {
    const data = await request.get(`/files/${fileId.value}`)
    const cols = Array.isArray(data.columns) ? data.columns : []
    const rs = Array.isArray(data.rows) ? data.rows : []
    file.value = { ...data, columns: cols, rows: rs }
    columns.value = cloneData(cols)
    rows.value = cloneData(rs)
    baselineSnapshot.value = makeSnapshot(columns.value, rows.value)
    lastAutoSaveAt.value = null
    if (!columns.value.length) viewMode.value = 'table'

    const draft = getDraft(fileId.value)
    if (draft && Array.isArray(draft.columns) && draft.columns.length) {
      const draftSnapshot = makeSnapshot(draft.columns, draft.rows)
      if (draftSnapshot === baselineSnapshot.value) {
        removeDraft(fileId.value)
      } else {
        draftPrompt.value = { savedAt: draft.savedAt }
      }
      if (draft.savedAt) lastAutoSaveAt.value = draft.savedAt
    }

    if (hasTable.value) startAutoSave()
  } catch (err) {
    file.value = null
    columns.value = []
    rows.value = []
    baselineSnapshot.value = ''
    error.value = err?.response?.data?.message || '文件详情加载失败'
  } finally {
    loading.value = false
  }
}

async function saveFile() {
  if (!file.value || saving.value) return
  if (!hasTable.value) {
    showToast('当前文件没有可保存的表格数据')
    return
  }
  saving.value = true
  try {
    const updated = await request.put(`/files/${file.value.id}`, {
      columns: columns.value,
      rows: rows.value,
    })
    const cols = Array.isArray(updated.columns) ? updated.columns : columns.value
    const rs = Array.isArray(updated.rows) ? updated.rows : rows.value
    file.value = { ...file.value, ...updated, columns: cols, rows: rs }
    columns.value = cloneData(cols)
    rows.value = cloneData(rs)
    baselineSnapshot.value = makeSnapshot(columns.value, rows.value)
    resetEditorState()
    draftPrompt.value = null
    removeDraft(file.value.id)
    lastAutoSaveAt.value = null
    showToast('文件已保存更新')
  } catch (err) {
    showToast(err?.response?.data?.message || '保存失败，请稍后重试')
  } finally {
    saving.value = false
  }
}

function persistBeforeLeave() {
  if (file.value && hasTable.value && isDirty.value) persistDraft(false)
}

function goHome() {
  persistBeforeLeave()
  router.push({ name: 'home' })
}

function goSettings() {
  persistBeforeLeave()
  router.push({ name: 'settings' })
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
    const blob = await request.get(`/files/${file.value.id}/export`, {
      responseType: 'blob',
      timeout: 30000,
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = exportName.value
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    showToast('Excel 导出成功')
  } catch (err) {
    showToast('导出失败，请稍后重试')
  } finally {
    exporting.value = false
  }
}

watch(
  fileId,
  () => {
    keyword.value = ''
    viewMode.value = 'table'
    loadDetail()
  },
  { immediate: true }
)

watch(keyword, () => {
  if (
    activeCell.value &&
    !visibleRows.value.some((item) => item.index === activeCell.value.row)
  ) {
    activeCell.value = null
    selectionAnchor.value = null
  }
})

onMounted(() => {
  window.addEventListener('mouseup', onGlobalMouseUp)
  window.addEventListener('keydown', onGlobalKeydown)
})

onUnmounted(() => {
  window.removeEventListener('mouseup', onGlobalMouseUp)
  window.removeEventListener('keydown', onGlobalKeydown)
  stopAutoSave()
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

.detail-topbar {
  background: #fff;
  border-radius: 12px;
  padding: 14px 18px;
  box-shadow: 0 2px 10px rgba(15, 45, 90, 0.06);
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.topbar-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.topbar-actions {
  margin-left: auto;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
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

.btn-sm {
  padding: 6px 12px;
  font-size: 13px;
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

.detail-heading {
  display: flex;
  align-items: center;
  gap: 14px;
}

.heading-icon {
  width: 48px;
  height: 48px;
  font-size: 22px;
  border-radius: 10px;
}

.heading-text {
  min-width: 0;
}

.heading-text h2 {
  font-size: 19px;
  font-weight: 600;
  color: #1f2937;
  word-break: break-all;
}

.meta-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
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

.draft-banner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 14px;
  background: #fff8e6;
  border: 1px solid #f7d794;
  border-radius: 10px;
  color: #8a5a00;
  font-size: 13px;
  line-height: 1.6;
}

.draft-actions {
  display: flex;
  gap: 8px;
}

.autosave-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 12px;
  padding: 9px 14px;
  background: #f5f9ff;
  border: 1px solid #e0ecff;
  border-radius: 8px;
  font-size: 12.5px;
  color: #4b6a9b;
}

.autosave-bar .dot {
  color: #b6c7e2;
}

.link-btn {
  border: none;
  background: none;
  padding: 0;
  color: var(--primary);
  font-size: 12.5px;
  cursor: pointer;
  text-decoration: underline;
}

.link-btn:hover {
  color: var(--primary-dark);
}

.state-actions {
  display: flex;
  gap: 10px;
}

/* 工具栏 */
.toolbar-panel {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 16px;
}

.segmented {
  display: inline-flex;
  gap: 4px;
  padding: 4px;
  background: #f1f5fa;
  border-radius: 8px;
}

.seg-btn {
  border: none;
  background: transparent;
  color: #5b667a;
  font-size: 14px;
  padding: 7px 18px;
  border-radius: 6px;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.15s, color 0.15s;
}

.seg-btn.active {
  background: var(--primary);
  color: #fff;
  font-weight: 600;
  box-shadow: 0 2px 8px rgba(47, 123, 255, 0.3);
}

.toolbar-right {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.search-box {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 36px;
  padding: 0 10px;
  background: #f5f7fa;
  border: 1px solid #e3e9f2;
  border-radius: 8px;
  color: #9ca3af;
  transition: border-color 0.15s, background 0.15s;
}

.search-box:focus-within {
  border-color: var(--primary);
  background: #fff;
}

.search-box input {
  width: 170px;
  border: none;
  outline: none;
  background: transparent;
  font-size: 13px;
  color: #1f2937;
}

.clear-btn {
  border: none;
  background: transparent;
  color: #9ca3af;
  font-size: 16px;
  line-height: 1;
  padding: 0 2px;
  cursor: pointer;
}

.result-bar {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8px;
  padding: 0 4px;
  font-size: 13px;
  color: #6b7280;
}

.result-bar strong {
  color: var(--primary);
}

.sheet-tag {
  color: #9ca3af;
}

/* 在线 Excel 风格表格视图 */
.excel-panel {
  overflow: hidden;
}

.excel-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 14px;
  background: #fafbfd;
  border-bottom: 1px solid #e8edf4;
}

.excel-title {
  font-size: 13.5px;
  font-weight: 600;
  color: #374151;
}

.excel-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.excel-btn {
  border: 1px solid #cfd8e3;
  background: #fff;
  color: #374151;
  border-radius: 5px;
  padding: 5px 10px;
  font-size: 12.5px;
  cursor: pointer;
  transition: all 0.15s;
}

.excel-btn:hover:not(:disabled) {
  background: #f2f7ff;
  border-color: #9fc0ff;
  color: #1f6fe0;
}

.excel-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.excel-sep {
  width: 1px;
  height: 18px;
  background: #dbe3ee;
  margin: 0 2px;
}

.excel-status {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 16px;
  padding: 7px 14px;
  border-top: 1px solid #e8edf4;
  background: #fafbfd;
  color: #6b7280;
  font-size: 12px;
}

.excel-status strong {
  color: var(--primary);
}

.excel-shortcuts {
  margin-left: auto;
  color: #9ca3af;
}

.formula-bar {
  display: flex;
  align-items: center;
  border-bottom: 1px solid #d9e0e8;
  background: #fff;
}

.cell-ref {
  width: 64px;
  flex-shrink: 0;
  padding: 7px 6px;
  text-align: center;
  font-size: 12.5px;
  font-weight: 600;
  color: #374151;
  background: #f5f7fa;
  border-right: 1px solid #d9e0e8;
}

.fx {
  width: 34px;
  flex-shrink: 0;
  padding: 7px 0;
  text-align: center;
  font-size: 12.5px;
  font-style: italic;
  color: #6b7280;
  background: #fafbfc;
  border-right: 1px solid #d9e0e8;
}

.formula-input {
  flex: 1;
  min-width: 0;
  border: none;
  outline: none;
  padding: 7px 10px;
  font-size: 13px;
  color: #1f2937;
  background: #fff;
}

.formula-input:disabled {
  background: #fafbfc;
  color: #9ca3af;
}

.excel-scroll {
  overflow: auto;
  max-height: 64vh;
}

.excel-grid {
  width: 100%;
  min-width: 720px;
  border-collapse: separate;
  border-spacing: 0;
  background: #fff;
  font-size: 13.5px;
}

.excel-grid th,
.excel-grid td {
  border-right: 1px solid #d9e0e8;
  border-bottom: 1px solid #d9e0e8;
}

.excel-grid thead th {
  position: sticky;
  top: 0;
  z-index: 2;
  height: 30px;
  padding: 5px 8px;
  background: #f0f2f5;
  color: #4b5563;
  font-size: 12.5px;
  font-weight: 500;
  text-align: center;
}

.excel-grid thead th.corner {
  left: 0;
  z-index: 3;
  width: 44px;
  min-width: 44px;
  background: #e8ebef;
}

.excel-grid thead th.active-col-head {
  background: #dcfce7;
  color: #15803d;
  font-weight: 600;
}

.excel-grid .row-head {
  position: sticky;
  left: 0;
  z-index: 1;
  width: 44px;
  min-width: 44px;
  padding: 5px 0;
  background: #f0f2f5;
  color: #6b7280;
  font-size: 12.5px;
  font-weight: 400;
  text-align: center;
}

.excel-grid .row-head.active-row-head {
  background: #dcfce7;
  color: #15803d;
  font-weight: 600;
}

.excel-grid .excel-field-row td {
  padding: 8px 10px;
  background: #f8fafc;
  color: #374151;
  font-weight: 600;
  text-align: center;
  white-space: nowrap;
}

.excel-grid .excel-field-row .row-head {
  background: #f0f2f5;
}

.excel-grid .excel-field-row td.active-col-head {
  background: #e9f9ef;
}

.excel-grid thead th.add-col-head {
  width: 38px;
  min-width: 38px;
  padding: 0;
}

.add-col-head button {
  width: 100%;
  height: 100%;
  min-height: 30px;
  border: none;
  background: transparent;
  color: #2f7bff;
  font-size: 17px;
  line-height: 1;
  cursor: pointer;
}

.add-col-head button:hover {
  background: #e4efff;
}

.add-col-cell {
  min-width: 38px;
  background: #f8fafc;
}

.excel-grid tbody tr.active-row td:not(.selected) {
  background: #f4fbf6;
}

.excel-cell.in-range:not(.selected) {
  background: #e8f5ee;
}

.field-name-input {
  width: 100%;
  min-width: 80px;
  max-width: 180px;
  border: 1px solid transparent;
  border-radius: 4px;
  background: transparent;
  padding: 3px 5px;
  color: inherit;
  font: inherit;
  text-align: center;
  outline: none;
}

.field-name-input:hover {
  border-color: #cbd5e1;
  background: #fff;
}

.field-name-input:focus {
  border-color: var(--primary);
  background: #fff;
  box-shadow: 0 0 0 2px rgba(47, 123, 255, 0.12);
}

.excel-cell {
  position: relative;
  min-width: 130px;
  padding: 0;
  vertical-align: middle;
}

.excel-cell input {
  display: block;
  width: 100%;
  height: 100%;
  min-width: 120px;
  border: none;
  outline: none;
  background: transparent;
  padding: 8px 10px;
  font-size: 13.5px;
  font-family: inherit;
  color: #1f2937;
}

.excel-cell input.num {
  text-align: right;
}

.excel-cell input.price {
  color: #e5484d;
  font-weight: 600;
}

.excel-cell input.total {
  color: #1f2937;
  font-weight: 600;
}

.excel-cell.selected {
  box-shadow: inset 0 0 0 2px #1f8b4c;
}

.excel-cell.selected input {
  background: #f6fcf8;
}

/* 卡片视图（字段名与内容均可编辑） */
.card-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 14px;
  background: #fafbfd;
  border: 1px solid #e8edf4;
  border-radius: 10px;
  color: #6b7280;
  font-size: 12.5px;
}

.card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(350px, 1fr));
  gap: 14px;
}

.record-card {
  background: #fff;
  border: 1px solid #edf1f7;
  border-radius: 12px;
  box-shadow: 0 2px 10px rgba(15, 45, 90, 0.08);
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.card-head {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 11px 14px;
  background: linear-gradient(135deg, #2f7bff, #4f9bff);
  color: #fff;
}

.card-no {
  flex-shrink: 0;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.22);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 700;
}

.card-head-titles {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.card-field-name {
  width: 100%;
  min-width: 0;
  border: 1px solid transparent;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.14);
  padding: 1px 5px;
  color: rgba(255, 255, 255, 0.88);
  font-size: 11.5px;
  font-family: inherit;
  outline: none;
}

.card-field-name:hover,
.card-field-name:focus {
  background: rgba(255, 255, 255, 0.28);
  border-color: rgba(255, 255, 255, 0.6);
  color: #fff;
}

.card-title-input {
  flex: 1;
  min-width: 0;
  border: none;
  border-bottom: 1px dashed rgba(255, 255, 255, 0.5);
  outline: none;
  background: transparent;
  padding: 2px 0;
  color: #fff;
  font-size: 15px;
  font-weight: 600;
  font-family: inherit;
}

.card-title-input:focus {
  border-bottom-color: #fff;
  background: rgba(255, 255, 255, 0.12);
  border-radius: 4px 4px 0 0;
  padding: 2px 4px;
}

.card-title-input::placeholder {
  color: rgba(255, 255, 255, 0.65);
}

.card-del {
  flex-shrink: 0;
  border: 1px solid rgba(255, 255, 255, 0.5);
  background: rgba(255, 255, 255, 0.14);
  color: #fff;
  border-radius: 5px;
  padding: 4px 8px;
  font-size: 12px;
  cursor: pointer;
  transition: background 0.15s;
}

.card-del:hover {
  background: rgba(255, 255, 255, 0.28);
}

.card-section {
  margin: 12px 14px 0;
  padding: 7px 10px;
  background: #eaf3ff;
  border-left: 3px solid var(--primary);
  border-radius: 4px;
  color: #1f5ed6;
  font-size: 13px;
  font-weight: 600;
}

.field-list {
  margin: 0;
  padding: 8px 14px 14px;
  display: flex;
  flex-direction: column;
}

.field-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 7px 0;
  border-bottom: 1px dashed #eef1f6;
  font-size: 13.5px;
}

.field-row:last-child {
  border-bottom: none;
}

.field-row dt {
  flex-shrink: 0;
  min-width: 72px;
  color: #8a94a6;
}

.field-row dd {
  margin: 0;
  flex: 1;
  display: flex;
  justify-content: flex-end;
}

.field-input {
  width: 100%;
  max-width: 220px;
  border: 1px solid transparent;
  border-radius: 6px;
  background: #f7f9fc;
  padding: 5px 8px;
  font-size: 13.5px;
  font-family: inherit;
  font-weight: 500;
  color: #2b3445;
  text-align: right;
  outline: none;
  transition: border-color 0.15s, background 0.15s, box-shadow 0.15s;
}

.field-input:hover {
  border-color: #d5e2f5;
  background: #fff;
}

.field-input:focus {
  border-color: var(--primary);
  background: #fff;
  box-shadow: 0 0 0 2px rgba(47, 123, 255, 0.12);
}

.field-input.is-price {
  color: #e5484d;
  font-weight: 600;
}

.field-input.is-total {
  color: #1f2937;
  font-weight: 700;
}

.add-card-btn {
  grid-column: 1 / -1;
  border: 1.5px dashed #b9cae4;
  border-radius: 12px;
  background: #f7faff;
  color: #2f7bff;
  padding: 13px 16px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s;
}

.add-card-btn:hover {
  border-color: var(--primary);
  background: #edf4ff;
}

.empty-inline {
  padding: 28px 16px;
  text-align: center;
  color: #9ca3af;
  font-size: 14px;
}

.card-empty {
  grid-column: 1 / -1;
  background: #fff;
  border-radius: 12px;
}

/* 文件关联意向 */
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

/* 图片 / PDF / 其他文件 */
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
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.08);
  display: block;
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
  .detail-topbar {
    padding: 12px 14px;
  }
  .heading-text h2 {
    font-size: 16px;
  }
  .topbar-actions {
    width: 100%;
  }
  .toolbar-panel {
    padding: 12px;
  }
  .toolbar-right {
    width: 100%;
  }
  .search-box {
    flex: 1;
  }
  .search-box input {
    width: 100%;
  }
  .segmented {
    width: 100%;
  }
  .seg-btn {
    flex: 1;
  }
  .card-grid {
    grid-template-columns: 1fr;
  }
  .pdf-frame {
    height: 60vh;
  }
}
</style>
