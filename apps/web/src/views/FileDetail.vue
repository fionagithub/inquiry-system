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

      </div>
    </div>

    <template v-else-if="file">
      <div v-if="isImage" class="panel">
        <div class="panel-toolbar">
          <span class="panel-title">图片预览</span>
          <div class="toolbar-actions">
            <div class="download-dropdown">
              <button class="btn btn-plain" type="button" @click.stop="toggleDownloadMenu($event)">
                下载 <span class="caret">▾</span>
              </button>
            </div>
          </div>
        </div>
        <div class="image-stage">
          <img :src="rawUrl" :alt="file.originalName" />
        </div>
      </div>

      <template v-else-if="hasTable">
        <div class="panel toolbar-panel">
          <div class="segmented">
            <button
              class="seg-btn"
              type="button"
              :class="{ active: viewMode === 'table' }"
              @click="switchView('table')"
            >
              表格视图
            </button>
            <button
              class="seg-btn"
              type="button"
              :class="{ active: viewMode === 'card' }"
              @click="switchView('card')"
            >
              卡片视图
            </button>
          </div>
          <div class="toolbar-right">
            <div class="search-box">
              <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
                <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2" />
                <path
                  d="M20 20l-3.5-3.5"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                />
              </svg>
              <input v-model="keyword" type="text" placeholder="搜索关键字..." aria-label="搜索关键字" />
              <button v-if="keyword" class="clear-btn" type="button" @click="keyword = ''">×</button>
            </div>
            <button class="btn btn-success btn-sm" type="button" :disabled="exporting" @click="exportExcel">
              {{ exporting ? '导出中...' : '导出Excel' }}
            </button>
              <button class="btn btn-plain btn-sm" type="button" :disabled="saving" @click="addTotal">
                {{ saving ? '生成中...' : '合计' }}
              </button>
            <div class="download-dropdown">
              <button
                class="btn btn-plain btn-sm"
                type="button"
                @click.stop="toggleDownloadMenu($event)"
              >
                下载 <span class="caret">▾</span>
              </button>
            </div>
          </div>
          
        </div>
          <div v-if="showTotalBar" class="card-total-bar">
            <span class="card-total-label">{{ totalBarLabel }}</span>
            <span class="card-total-value">{{ cardTotal === null ? '—' : cardTotal }}</span>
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

        <div v-if="viewMode === 'table'" class="panel spreadsheet-panel">
          <div class="panel-toolbar">
            <span class="panel-title">在线 Excel 编辑</span>
          </div>
          <div class="spreadsheet-hint">
            可直接编辑单元格、插入行列、使用公式；相乘用 =PRODUCT(B2,C2) 或 =PRODUCT(B2:C2)，也可点工具栏「函数」插入 PRODUCT；修改后点击右上角「保存」。
          </div>
          <div v-if="formulaHints.length" class="formula-hint">
            <span class="formula-hint-title">公式提示</span>
            <span v-for="hint in formulaHints" :key="hint.label" class="formula-hint-item">
              {{ hint.label }}：{{ hint.formula }}
            </span>
          </div>
          <div ref="spreadsheetRef" class="spreadsheet-host"></div>
        </div>

        <template v-else>
          <div class="card-toolbar">
            <span>卡片视图 · 字段名可直接修改</span>
            <div class="card-toolbar-actions">
              <button class="btn btn-plain btn-sm" type="button" @click="addColumn"> 增加表列</button>
            </div>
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
                    @change="renameColumn(primaryColumn, $event)"
                    @keydown.enter="$event.target.blur()"
                    @keydown.esc="resetInputOnEscape($event, primaryColumn)"
                  />
                  <input
                    class="card-title-input"
                    type="text"
                    :value="rawValue(item.row, primaryColumn)"
                    placeholder="请输入名称"
                    @focus="clearKeyword"
                    @input="updateCell(item.index, primaryColumn, $event.target.value)"
                  />
                </div>
                <button class="card-del" type="button" title="删除该记录" @click="deleteRow(item.index)">
                  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                    <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
                  </svg>
                </button>
              </header>
              <dl class="field-list">
                <div v-for="col in otherColumns" :key="col" class="field-row">
                  <dt>
                    <input
                      class="field-name-input"
                      type="text"
                      :value="col"
                      title="修改字段名"
                      @change="renameColumn(col, $event)"
                      @keydown.enter="$event.target.blur()"
                      @keydown.esc="resetInputOnEscape($event, col)"
                    />
                  </dt>
                  <dd>
                    <input
                      class="field-input"
                      :class="{ 'is-price': isPriceColumn(col), 'is-total': isTotalColumn(col) }"
                      type="text"
                      :value="displayValue(item.row, col)"
                      @focus="clearKeyword"
                      @input="updateCell(item.index, col, $event.target.value)"
                    />
                  </dd>
                  <button
                    class="field-del"
                    type="button"
                    :title="`删除字段「${col}」及其数据`"
                    @click="deleteColumn(col)"
                  >
                    <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
                      <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" />
                    </svg>
                  </button>
                </div>
              </dl>
            </article>

            <div v-if="!visibleRows.length" class="empty-inline card-empty">
              {{ rows.length ? '没有匹配的数据，换个关键字试试' : '暂无数据，点击右下角「＋」开始录入' }}
            </div>
          </div>

          <button type="button" class="add-card-btn" title="新增记录" @click="addRow">
            <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">
              <path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" />
            </svg>
          </button>
        </template>
      </template>

      <div v-else-if="isPdf" class="panel">
        <div class="panel-toolbar">
          <span class="panel-title">PDF 预览</span>
          <div class="toolbar-actions">
            <div class="download-dropdown">
              <button class="btn btn-plain" type="button" @click.stop="toggleDownloadMenu($event)">
                下载 <span class="caret">▾</span>
              </button>
            </div>
          </div>
        </div>
        <iframe class="pdf-frame" :src="rawUrl" :title="file.originalName"></iframe>
      </div>

      <div v-else class="panel">
        <div class="panel-toolbar">
          <span class="panel-title">文件信息</span>
          <div class="toolbar-actions">
            <div class="download-dropdown">
              <button class="btn btn-plain" type="button" @click.stop="toggleDownloadMenu($event)">
                下载 <span class="caret">▾</span>
              </button>
            </div>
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
                ? '该表格未解析到可用数据（可能是空表或仅包含图片），可点击「下载」查看具体内容。'
                : '该类型文件暂不支持在线解析表格数据，可点击「下载」查看具体内容。'
            }}
          </p>
        </div>
      </div>
    </template>

    <Teleport to="body">
      <div
        v-if="downloadMenu"
        class="download-menu"
        :style="{ top: `${downloadMenu.top}px`, left: `${downloadMenu.left}px` }"
        @click.stop
      >
        <button type="button" @click.stop="chooseDownloadFile">文件</button>
        <button type="button" :disabled="exportingImage" @click.stop="chooseDownloadImage">
          {{ exportingImage ? '生成中...' : '图片' }}
        </button>
      </div>
    </Teleport>

    <transition name="toast">
      <div v-if="toast" class="toast">{{ toast }}</div>
    </transition>
  </section>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import Spreadsheet from 'x-data-spreadsheet'
import zhCN from 'x-data-spreadsheet/src/locale/zh-cn'
import 'x-data-spreadsheet/dist/xspreadsheet.css'
import request, { apiUrl } from '../api/request'
import { categoryIcon, categoryLabel, formatSize, formatTime } from '../utils/file'
import { evaluateModelFormula, evaluateRowData, fromSheetData, toSheetData } from '../utils/spreadsheet'
import { imageFileName, renderTableImageBlob, saveBlob } from '../utils/tableImage'

Spreadsheet.locale('zh-cn', zhCN)

const route = useRoute()

const loading = ref(true)
const error = ref('')
const file = ref(null)
const fileName = ref('')
const columns = ref([])
const rows = ref([])
const saving = ref(false)
const exporting = ref(false)
const exportingImage = ref(false)
const dirty = ref(false)
const toast = ref('')
const spreadsheetRef = ref(null)
const viewMode = ref('table')
const keyword = ref('')
const downloadMenu = ref(null)
const totalEnabled = ref(false)

let spreadsheet = null
let toastTimer = null
let sheetFormulas = {}
let syncingSheet = false

const fileId = computed(() => route.params.id)
const hasTable = computed(() => file.value?.category === 'excel' && columns.value.length > 0)
const isImage = computed(() => file.value?.category === 'image')
const isPdf = computed(() => file.value?.category === 'pdf')
const isExcel = computed(() => file.value?.category === 'excel')
const rawUrl = computed(() => (file.value ? apiUrl(`/files/${file.value.id}/raw`) : ''))
const primaryColumn = computed(() => columns.value[0] || '')
const otherColumns = computed(() =>
  columns.value.slice(1).filter((col) => columnKind(col) !== 'total')
)
const visibleRows = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return rows.value
    .map((row, index) => ({ row, index }))
    .filter(({ row }) => {
      if (!kw) return true
      return columns.value.some((col) => String(row?.[col] ?? '').toLowerCase().includes(kw))
    })
})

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

/* -------------------- 数量 / 单价 / 金额 / 总计 -------------------- */

const FIELD_KINDS = [
  {
    kind: 'total',
    words: ['总计', '合计', '汇总', '总额', '共计', '总和', '总数', '累计', '小计', '合共', '总金额', '总价', '全额'],
  },
  { kind: 'amount', words: ['金额', '价款', '费用', '价钱'] },
  { kind: 'quantity', words: ['数量', '件数', '个数', '数目'] },
  { kind: 'price', words: ['单价', '价格', '售价', '单位价'] },
]

function columnKind(col) {
  const name = String(col ?? '')
  for (const group of FIELD_KINDS) {
    if (group.words.some((word) => name.includes(word))) return group.kind
  }
  return ''
}

function columnsOfKind(kind) {
  return columns.value.filter((col) => columnKind(col) === kind)
}

const quantityColumns = computed(() => columnsOfKind('quantity'))
const priceColumns = computed(() => columnsOfKind('price'))
const amountColumns = computed(() => columnsOfKind('amount'))
const totalColumns = computed(() => columnsOfKind('total'))
const quantityColumn = computed(() => quantityColumns.value[0] || '')
const priceColumn = computed(() => priceColumns.value[0] || '')
const amountColumn = computed(() => amountColumns.value[0] || '')
const totalColumn = computed(() => totalColumns.value[0] || '')

function columnLetter(index) {
  let num = index + 1
  let letter = ''
  while (num > 0) {
    const rest = (num - 1) % 26
    letter = String.fromCharCode(65 + rest) + letter
    num = Math.floor((num - 1) / 26)
  }
  return letter
}

const formulaHints = computed(() => {
  const hints = []
  if (quantityColumn.value && priceColumn.value && amountColumn.value) {
    const qty = columnLetter(columns.value.indexOf(quantityColumn.value))
    const price = columnLetter(columns.value.indexOf(priceColumn.value))
    hints.push({ label: `金额（${amountColumn.value}）· PRODUCT 相乘`, formula: `=PRODUCT(${qty}2,${price}2)` })
  }
  if (amountColumn.value && totalColumn.value) {
    const amount = columnLetter(columns.value.indexOf(amountColumn.value))
    const lastRow = Math.max(2, rows.value.length + 1)
    hints.push({
      label: `总计（${totalColumn.value}）`,
      formula: `=SUM(${amount}2:${amount}${lastRow})`,
    })
  }
  return hints
})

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

function computedAmount(row) {
  if (!quantityColumn.value || !priceColumn.value) return null
  const quantity = toNumber(row?.[quantityColumn.value])
  const price = toNumber(row?.[priceColumn.value])
  if (quantity === null || price === null) return null
  return roundAmount(quantity * price)
}

function displayedAmount(row) {
  const computed = computedAmount(row)
  if (computed !== null) return computed
  if (!amountColumn.value) return null
  return toNumber(row?.[amountColumn.value])
}

function computedTotal() {
  let sum = 0
  let found = false
  rows.value.forEach((row) => {
    const amount = displayedAmount(row)
    if (amount !== null) {
      sum += amount
      found = true
    }
  })
  return found ? roundAmount(sum) : null
}

/* 合计只记在本地：平台文件数据不新增合计字段 / 合计行 */
function totalStorageKey(id) {
  return `cnc-file-total-enabled:${id}`
}

const showTotalBar = computed(() => totalEnabled.value)
const totalBarLabel = computed(() => '合计')

const cardTotal = computed(() => {
  let sum = 0
  let found = false
  rows.value.forEach((row) => {
    const stored = amountColumn.value ? toNumber(row?.[amountColumn.value]) : null
    const amount = stored !== null ? stored : computedAmount(row)
    if (amount !== null) {
      sum += amount
      found = true
    }
  })
  if (found) return roundAmount(sum)
  for (let index = rows.value.length - 1; index >= 0; index--) {
    for (const col of totalColumns.value) {
      const value = toNumber(rows.value[index]?.[col])
      if (value !== null) return value
    }
  }
  return null
})

function displayValue(row, col) {
  const stored = row?.[col]
  const isEmpty = stored === '' || stored === null || stored === undefined
  if (!isEmpty) return rawValue(row, col)
  const kind = columnKind(col)
  if (kind === 'amount') {
    const amount = computedAmount(row)
    return amount === null ? '' : String(amount)
  }
  if (kind === 'total') {
    const total = cardTotal.value
    return total === null ? '' : String(total)
  }
  return ''
}

/* 自动把公式 / 数量×单价的结果反填到共享数据，保证表格视图与卡片视图一致 */
function recomputeFormulaValues() {
  Object.entries(sheetFormulas).forEach(([key, formula]) => {
    const [ri, ci] = key.split(':').map(Number)
    const row = rows.value[ri - 1]
    const col = columns.value[ci]
    if (!row || col == null) return
    row[col] = evaluateModelFormula(formula, columns.value, rows.value)
  })
}

function backfillComputedValues() {
  const amount = amountColumn.value
  if (amount) {
    rows.value.forEach((row) => {
      if (row?.[amount] !== '' && row?.[amount] !== null && row?.[amount] !== undefined) return
      const value = computedAmount(row)
      if (value !== null) row[amount] = value
    })
  }
  recomputeFormulaValues()
}

/* 数量 / 单价变化时重算金额，并把结果写回在线 Excel，保证两端数据一致 */
function refreshAmounts() {
  const amount = amountColumn.value
  if (!amount) return []
  const ci = columns.value.indexOf(amount)
  if (ci < 0) return []
  const changes = []
  rows.value.forEach((row, rowIndex) => {
    if (sheetFormulas[`${rowIndex + 1}:${ci}`]) return
    const value = computedAmount(row)
    if (value === null || String(row?.[amount] ?? '') === String(value)) return
    row[amount] = value
    changes.push({ ri: rowIndex + 1, ci, value })
  })
  return changes
}

function pushSheetChanges(changes) {
  if (!spreadsheet || !changes.length) return
  syncingSheet = true
  try {
    spreadsheet.loadData(
      toSheetData(columns.value, rows.value, file.value?.sheetName || 'Sheet1', sheetFormulas)
    )
  } finally {
    syncingSheet = false
  }
}

let lastFormulaWarning = { message: '', time: 0 }
function warnFormula(message) {
  const now = Date.now()
  if (message === lastFormulaWarning.message && now - lastFormulaWarning.time < 1200) return
  lastFormulaWarning = { message, time: now }
  showToast(message)
}

function checkFormulaValue(row, col, raw) {
  const kind = columnKind(col)
  if (kind !== 'amount' && kind !== 'total') return
  const text = String(raw ?? '').trim()
  if (!text) return
  const entered = toNumber(text)
  if (entered === null) {
    warnFormula(`「${col}」应为数字`)
    return
  }
  const expected = kind === 'amount' ? computedAmount(row) : computedTotal()
  if (expected === null || Math.abs(entered - expected) <= 0.005) return
  warnFormula(
    kind === 'amount'
      ? `「${col}」应等于 数量×单价，建议填 ${expected}`
      : `「${col}」应等于全部金额之和，建议填 ${expected}`
  )
}

function showToast(message) {
  toast.value = message
  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    toast.value = ''
  }, 2200)
}

/* -------------------- 卡片视图编辑 -------------------- */

function isPriceColumn(col) {
  return columnKind(col) === 'price'
}

function isTotalColumn(col) {
  return columnKind(col) === 'total'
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
  const text = String(raw ?? '')
  const colIndex = columns.value.indexOf(col)
  const key = `${rowIndex + 1}:${colIndex}`

  const driverChanged = col === quantityColumn.value || col === priceColumn.value
  if (text.startsWith('=')) {
    sheetFormulas[key] = text
    row[col] = evaluateModelFormula(text, columns.value, rows.value)
  } else {
    delete sheetFormulas[key]
    row[col] = parseCellValue(raw)
    checkFormulaValue(row, col, raw)
  }
  recomputeFormulaValues()
  if (driverChanged) pushSheetChanges(refreshAmounts())
  dirty.value = true
}

function rowsWithFormulas() {
  return rows.value.map((row, rowIndex) => {
    const copy = { ...row }
    columns.value.forEach((col, colIndex) => {
      const formula = sheetFormulas[`${rowIndex + 1}:${colIndex}`]
      if (formula) copy[col] = formula
    })
    return copy
  })
}

function remapFormulasAfterRowDelete(rowIndex) {
  const deletedSheetRow = rowIndex + 1
  const next = {}
  Object.entries(sheetFormulas).forEach(([key, formula]) => {
    const [ri, ci] = key.split(':').map(Number)
    if (ri === deletedSheetRow) return
    next[`${ri > deletedSheetRow ? ri - 1 : ri}:${ci}`] = formula
  })
  sheetFormulas = next
}

function columnIndexFromLetters(letters) {
  let index = 0
  for (const ch of letters) index = index * 26 + (ch.charCodeAt(0) - 64)
  return index - 1
}

/* 删除列后修正公式：引用被删列的公式固化为已有计算值，其余引用的列地址左移 */
function remapFormulasAfterColumnDelete(colIndex) {
  const pattern = /\$?([A-Z]{1,3})\$?(\d+)/g
  const next = {}
  Object.entries(sheetFormulas).forEach(([key, formula]) => {
    const [ri, ci] = key.split(':').map(Number)
    if (ci === colIndex) return
    const usesDeleted = [...formula.matchAll(pattern)]
      .some((match) => columnIndexFromLetters(match[1]) === colIndex)
    if (usesDeleted) return
    const shifted = formula.replace(pattern, (match, letters, row) => {
      const index = columnIndexFromLetters(letters)
      return index > colIndex ? `${columnLetter(index - 1)}${row}` : `${letters}${row}`
    })
    next[`${ri}:${ci > colIndex ? ci - 1 : ci}`] = shifted
  })
  sheetFormulas = next
}

async function deleteColumn(col) {
  const index = columns.value.indexOf(col)
  if (index <= 0) return
  recomputeFormulaValues()
  columns.value.splice(index, 1)
  rows.value.forEach((row, rowIndex) => {
    const updated = {}
    columns.value.forEach((name) => {
      updated[name] = row?.[name] ?? ''
    })
    rows.value[rowIndex] = updated
  })
  remapFormulasAfterColumnDelete(index)
  recomputeFormulaValues()
  dirty.value = true
  await saveFile()
  if (!dirty.value) showToast(`已删除字段「${col}」及其数据，下载文件与图片已同步`)
}

function padIndex(num) {
  return String(num).padStart(2, '0')
}

function clearKeyword() {
  if (keyword.value.trim()) keyword.value = ''
}

function resetInputOnEscape(event, value) {
  event.target.value = value
  event.target.blur()
}

function makeUniqueColumnName(base) {
  const existing = new Set(columns.value)
  let name = base
  let suffix = 2
  while (existing.has(name)) name = `${base}(${suffix++})`
  return name
}

function appendColumn(name) {
  columns.value.push(name)
  rows.value.forEach((row) => {
    row[name] = ''
  })
  dirty.value = true
}

function addColumn() {
  if (columns.value.length >= 200) {
    showToast('最多支持 200 列')
    return
  }
  appendColumn(makeUniqueColumnName('新列'))
  showToast('已新增一列，字段名可直接修改')
}

function addTotal() {
  if (totalEnabled.value) {
    showToast('合计已显示，下载文件 / 图片时自动生成合计行')
    return
  }
  if (cardTotal.value === null) {
    showToast('暂无可汇总的金额数据')
    return
  }
  totalEnabled.value = true
  try {
    localStorage.setItem(totalStorageKey(fileId.value), '1')
  } catch {
    // 本地存储不可用时仅当前页面显示
  }
  showToast('合计已显示，下载文件 / 图片时自动生成合计行')
}

function renameColumn(oldCol, event) {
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
  columns.value.splice(index, 1, next)
  rows.value.forEach((row, rowIndex) => {
    const updated = {}
    columns.value.forEach((name) => {
      updated[name] = name === next ? row?.[oldCol] ?? '' : row?.[name] ?? ''
    })
    rows.value[rowIndex] = updated
  })
  dirty.value = true
  showToast(`已将字段重命名为「${next}」`)
}

function addRow() {
  if (!columns.value.length) return
  if (rows.value.length >= 5000) {
    showToast('最多支持 5000 行')
    return
  }
  const newRow = {}
  columns.value.forEach((col) => {
    newRow[col] = ''
  })
  rows.value.push(newRow)
  clearKeyword()
  dirty.value = true
  showToast('已新增一行，请填写数据')
}

function deleteRow(rowIndex) {
  if (rowIndex < 0 || rowIndex >= rows.value.length) return
  rows.value.splice(rowIndex, 1)
  remapFormulasAfterRowDelete(rowIndex)
  dirty.value = true
  showToast('已删除一行，保存更新文件后生效')
}

function destroySpreadsheet() {
  const instance = spreadsheet
  spreadsheet = null
  if (instance && typeof instance.destroy === 'function') {
    try {
      instance.destroy()
    } catch {
      // ignore
    }
  }
  if (spreadsheetRef.value) spreadsheetRef.value.innerHTML = ''
}

function initSpreadsheet() {
  destroySpreadsheet()
  if (!hasTable.value || viewMode.value !== 'table' || !spreadsheetRef.value) return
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
  syncingSheet = true
  spreadsheet.loadData(
    toSheetData(columns.value, rows.value, file.value?.sheetName || 'Sheet1', sheetFormulas)
  )
  syncingSheet = false
  spreadsheet.change(() => {
    if (syncingSheet) return
    dirty.value = true
    syncFromSpreadsheet()
  })
  } catch (err) {
    console.error('[FileDetail] spreadsheet init failed', err)
    showToast('在线表格加载失败：' + (err?.message || '未知错误'))
  }
}

function syncFromSpreadsheet(force = false) {
  if (!spreadsheet) return
  const qtyCol = quantityColumn.value
  const priceCol = priceColumn.value
  const before = rows.value.map((row) => [
    String(row?.[qtyCol] ?? ''),
    String(row?.[priceCol] ?? ''),
  ])
  const data = fromSheetData(spreadsheet.getData())
  /* 编辑过程中的 change 事件偶尔是中间态，避免把共享数据压缩掉 */
  if (!force && data.rows.length < rows.value.length) return
  columns.value = data.columns
  rows.value = data.rows
  sheetFormulas = data.formulas
  backfillComputedValues()
  const driverChanged = data.rows.some((row, index) =>
    String(row?.[qtyCol] ?? '') !== (before[index]?.[0] ?? '') ||
    String(row?.[priceCol] ?? '') !== (before[index]?.[1] ?? '')
  )
  if (driverChanged) pushSheetChanges(refreshAmounts())
}

function switchView(mode) {
  if (mode === viewMode.value) return
  if (mode === 'card') {
    syncFromSpreadsheet(true)
    destroySpreadsheet()
    viewMode.value = 'card'
  } else {
    viewMode.value = 'table'
    nextTick(initSpreadsheet)
  }
}

async function loadDetail() {
  stopAutoSave()
  loading.value = true
  error.value = ''
  destroySpreadsheet()
  dirty.value = false
  viewMode.value = 'table'
  keyword.value = ''
  try {
    totalEnabled.value = localStorage.getItem(totalStorageKey(fileId.value)) === '1'
  } catch {
    totalEnabled.value = false
  }
  try {
    const data = await request.get(`/files/${fileId.value}`)
    const cols = Array.isArray(data.columns) ? data.columns : []
    const rs = Array.isArray(data.rows) ? data.rows : []
    const evaluated = evaluateRowData(cols, rs)
    file.value = { ...data, columns: cols, rows: evaluated.rows }
    fileName.value = data.originalName || ''
    columns.value = cols
    rows.value = evaluated.rows
    sheetFormulas = evaluated.formulas
  } catch (err) {
    file.value = null
    fileName.value = ''
    columns.value = []
    rows.value = []
    sheetFormulas = {}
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
    syncFromSpreadsheet(true)
    let updated = null
    if (nameChanged) {
      updated = await request.patch(`/files/${file.value.id}`, { name: fileName.value.trim() })
      fileName.value = updated.originalName || fileName.value.trim()
    }
    if (hasTable.value && dirty.value) {
      updated = await request.put(`/files/${file.value.id}`, {
        columns: columns.value,
        rows: rowsWithFormulas(),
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

/* 下载 / 导出前把编辑内容落到平台，保证文件与图片用的是同一份最新数据 */
async function syncBeforeDownload() {
  syncFromSpreadsheet(true)
  if (dirty.value && !saving.value) await saveFile()
  await nextTick()
}

async function downloadFile() {
  if (!file.value) return
  try {
    await syncBeforeDownload()
  } catch {
    // 平台暂时不可用时仍使用当前页面数据
  }
  const link = document.createElement('a')
  link.href = apiUrl(`/files/${file.value.id}/download`)
  link.download = file.value.originalName || 'download'
  document.body.appendChild(link)
  link.click()
  link.remove()
}

async function downloadImage() {
  if (!file.value || exportingImage.value) return
  exportingImage.value = true
  try {
    await syncBeforeDownload()
    if (!columns.value.length) {
      showToast('该文件没有可生成图片的表格数据')
      return
    }
    const blob = await renderTableImageBlob(columns.value, rows.value)
    saveBlob(blob, imageFileName(fileName.value || file.value.originalName))
    showToast('图片已生成')
  } catch (err) {
    showToast(err?.message || '图片生成失败')
  } finally {
    exportingImage.value = false
  }
}

function closeDownloadMenu() {
  downloadMenu.value = null
}

function toggleDownloadMenu(event) {
  if (downloadMenu.value) {
    closeDownloadMenu()
    return
  }
  const rect = event.currentTarget.getBoundingClientRect()
  downloadMenu.value = {
    top: rect.bottom + 6,
    left: Math.max(8, Math.min(rect.left, window.innerWidth - 148)),
  }
}

function chooseDownloadFile() {
  closeDownloadMenu()
  downloadFile()
}

function chooseDownloadImage() {
  closeDownloadMenu()
  downloadImage()
}

async function exportExcel() {
  if (!file.value || exporting.value) return
  exporting.value = true
  try {
    await syncBeforeDownload()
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

onMounted(() => {
  document.addEventListener('click', closeDownloadMenu)
  window.addEventListener('resize', closeDownloadMenu)
  window.addEventListener('scroll', closeDownloadMenu, true)
})
onBeforeUnmount(() => {
  document.removeEventListener('click', closeDownloadMenu)
  window.removeEventListener('resize', closeDownloadMenu)
  window.removeEventListener('scroll', closeDownloadMenu, true)
  closeDownloadMenu()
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

.download-dropdown {
  display: inline-flex;
}

.caret {
  margin-left: 2px;
  font-size: 10px;
}

.download-menu {
  position: fixed;
  z-index: 1000;
  width: 140px;
  padding: 6px;
  background: #fff;
  border: 1px solid #e3e9f2;
  border-radius: 8px;
  box-shadow: 0 6px 18px rgba(15, 45, 90, 0.16);
}

.download-menu button {
  display: block;
  width: 100%;
  border: none;
  background: transparent;
  padding: 8px 10px;
  border-radius: 5px;
  font-size: 13px;
  color: #374151;
  text-align: left;
  cursor: pointer;
}

.download-menu button:hover:not(:disabled) {
  background: #eef4ff;
  color: var(--primary);
}

.download-menu button:disabled {
  color: #9ca3af;
  cursor: not-allowed;
}

.spreadsheet-hint {
  padding: 8px 16px;
  font-size: 12px;
  color: #6b7280;
  background: #f8fafc;
}

.formula-hint {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  padding: 8px 16px;
  border-bottom: 1px solid #eef2f8;
  background: #fffaf0;
  font-size: 12px;
  color: #8a6218;
}

.formula-hint-title {
  font-weight: 600;
  color: #b26a00;
}

.formula-hint-item {
  font-family: Consolas, 'Courier New', monospace;
  word-break: break-all;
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

/* 视图切换与搜索工具栏 */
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

.card-toolbar-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(350px, 1fr));
  gap: 14px;
}

.record-card {
  position: relative;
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
  padding: 11px 38px 11px 14px;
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
  flex-direction: row;
  align-items: center;
  flex-wrap: nowrap;
  gap: 6px;
}

.card-field-name {
  flex: 0 0 auto;
  width: auto;
  min-width: 64px;
  max-width: 160px;
  border: none;
  border-radius: 4px;
  background: transparent;
  padding: 2px 24px;
  color: rgba(255, 255, 255, 0.88);
  font-size: 13px;
  font-family: inherit;
  white-space: nowrap;
  outline: none;
}

.card-field-name:hover,
.card-field-name:focus {
  background: rgba(255, 255, 255, 0.18);
  color: #fff;
}

.card-field-name:focus {
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.6);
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
  font-size: 13px;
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
  position: absolute;
  top: 4px;
  right: 4px;
  z-index: 2;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 17px;
  border: none;
  background: transparent;
  color: #fff;
  border-radius: 50%;
  padding: 0;
  cursor: pointer;
  opacity: 0.9;
  transition: background 0.15s, opacity 0.15s;
}

.card-del:hover {
  opacity: 1;
  background: rgba(255, 255, 255, 0.25);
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
  padding: 6px 14px 12px;
  display: flex;
  flex-direction: column;
}

.field-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: nowrap;
  gap: 8px;
  padding: 5px 0;
  border-bottom: 1px dashed #eef1f6;
  font-size: 12px;
}

.field-row:last-child {
  border-bottom: none;
}

.field-row dt {
  flex-shrink: 0;
  min-width: 64px;
  color: #8a94a6;
}

.field-row dd {
  margin: 0;
  flex: 1;
  display: flex;
  justify-content: flex-end;
}

.field-name-input {
  width: 100%;
  min-width: 64px;
  max-width: 160px;
  border: none;
  border-radius: 4px;
  background: transparent;
  padding: 2px 4px;
  color: inherit;
  font: inherit;
  text-align: center;
  white-space: nowrap;
  outline: none;
}

.field-name-input:focus {
  background: #f7f9fc;
  box-shadow: 0 0 0 1px var(--primary);
}

.field-input {
  width: 100%;
  max-width: 220px;
  border: none;
  border-radius: 6px;
  background: #f7f9fc;
  padding: 4px 8px;
  font-size: 12.5px;
  font-family: inherit;
  font-weight: 500;
  color: #2b3445;
  text-align: right;
  outline: none;
  transition: background 0.15s, box-shadow 0.15s;
}

.field-input:focus {
  background: #fff;
  box-shadow: 0 0 0 1px var(--primary);
}

.field-input.is-price {
  color: #e5484d;
  font-weight: 600;
}

.field-input.is-total {
  color: #1f2937;
  font-weight: 700;
}

.field-del {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border: none;
  opacity: 0.5;
  background: transparent;
  color: #b7c0cf;
  border-radius: 50%;
  padding: 0;
  cursor: pointer;
  transition: color 0.15s, background 0.15s;
}

.field-del:hover {
  color: #e11d48;
  background: #fff1f2;
}

.add-card-btn {
  position: fixed;
  right: 28px;
  bottom: 30px;
  z-index: 900;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 58px;
  height: 58px;
  border: none;
  border-radius: 18px;
  background: #16a34a;
  color: #fff;
  box-shadow: 0 8px 22px rgba(22, 163, 74, 0.38);
  cursor: pointer;
  transition: transform 0.15s, box-shadow 0.15s, background 0.15s;
}

.add-card-btn:hover {
  background: #128c3f;
  transform: translateY(-2px);
  box-shadow: 0 12px 26px rgba(22, 163, 74, 0.48);
}

.card-total-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 18px;
  border: 1px solid #dbe7f7;
  border-radius: 10px;
  background: #eef5ff;
}

.card-total-label {
  color: #4b5563;
  font-size: 13px;
  font-weight: 600;
}

.card-total-value {
  color: var(--primary-dark);
  font-size: 18px;
  font-weight: 700;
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
  .add-card-btn {
    right: 18px;
    bottom: 18px;
    width: 52px;
    height: 52px;
    border-radius: 16px;
  }
  .pdf-frame {
    height: 60vh;
  }
}
</style>
