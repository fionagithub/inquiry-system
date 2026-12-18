<template>
  <section class="intent-page">
    <div class="detail-topbar">
      <button class="back-btn" type="button" @click="goGuide">
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
          <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
        返回引导页
      </button>
    </div>

    <div class="intent-heading">
      <h2> CNC 加工要点</h2>
    </div>

    <div class="card-grid">
      <article
        :ref="(el) => setCardRef(el, 0)"
        class="intent-card"
        :class="{ collapsed: isMobile && !expandedCards.has(0) }"
      >
        <header class="card-head" @click="toggleCard(0)">
          <span class="card-no">01</span>
          <div class="card-head-titles">
            <strong>来料与取送货</strong>
          </div>
          <span class="fold-hint">{{ isMobile && !expandedCards.has(0) ? '展开' : '' }}</span>
        </header>
        <div v-show="!isMobile || expandedCards.has(0)" class="card-body">
          <div class="field-row">
            <label>是否来料加工</label>
            <div class="field-control">
              <select v-model="form.materialProvided">
                <option value="">请选择</option>
                <option value="是">是</option>
                <option value="否">否</option>
              </select>
            </div>
          </div>

          <div class="field-row">
            <label>上门取货 / 送货</label>
            <div class="field-control inline-control">
              <input v-model="form.pickupAddress" type="text" placeholder="点击定位或手动填写地址" />
              <button class="btn btn-outline btn-sm" type="button" @click="getLocation">获取定位</button>
            </div>
          </div>

          <div class="field-row">
            <label>定位地址</label>
            <div class="field-control inline-control">
              <input
                v-model="form.locationAddress"
                type="text"
                placeholder="定位后自动显示地址文字"
                readonly
              />
              <button
                v-if="form.locationCoords"
                class="btn btn-plain btn-sm"
                type="button"
                @click="openMap"
              >
                打开地图
              </button>
            </div>
          </div>

          <div class="field-row">
            <label>位置备注</label>
            <div class="field-control">
              <input v-model="form.locationNote" type="text" placeholder="例如：园区东门保安室、3号楼2层" />
            </div>
          </div>

          <div class="field-row">
            <label>预计取货时间</label>
            <div class="field-control">
              <input v-model="form.pickupTime" type="datetime-local" />
            </div>
          </div>
        </div>
      </article>

      <article
        :ref="(el) => setCardRef(el, 1)"
        class="intent-card"
        :class="{ collapsed: isMobile && !expandedCards.has(1) }"
      >
        <header class="card-head" @click="toggleCard(1)">
          <span class="card-no">02</span>
          <div class="card-head-titles">
            <strong>交期与联系人</strong>
          </div>
          <span class="fold-hint">{{ isMobile && !expandedCards.has(1) ? '展开' : '' }}</span>
        </header>
        <div v-show="!isMobile || expandedCards.has(1)" class="card-body">
          <div class="field-row">
            <label>加工周期</label>
            <div class="field-control">
              <select v-model="form.leadTime">
                <option value="">请选择</option>
                <option value="当天">当天</option>
                <option value="1-3天">1-3天</option>
                <option value="3-5天">3-5天</option>
                <option value="一周以上">一周以上</option>
              </select>
              <span class="field-tip">默认 3-5 天，可根据实际调整</span>
            </div>
          </div>

          <div class="field-row">
            <label>联系人</label>
            <div class="field-control">
              <input v-model="form.contactName" type="text" placeholder="姓名" />
            </div>
          </div>

          <div class="field-row">
            <label>电话号</label>
            <div class="field-control">
              <input v-model="form.contactPhone" type="tel" placeholder="手机号" />
            </div>
          </div>
        </div>
      </article>

      <article
        :ref="(el) => setCardRef(el, 2)"
        class="intent-card"
        :class="{ collapsed: isMobile && !expandedCards.has(2) }"
      >
        <header class="card-head" @click="toggleCard(2)">
          <span class="card-no">03</span>
          <div class="card-head-titles">
            <strong>额外加工要求</strong>
          </div>
          <span class="fold-hint">{{ isMobile && !expandedCards.has(2) ? '展开' : '' }}</span>
        </header>
        <div v-show="!isMobile || expandedCards.has(2)" class="card-body">
          <div class="field-row">
            <label>是否需要额外加工</label>
            <div class="field-control">
              <select v-model="form.extraProcess">
                <option value="">请选择</option>
                <option value="需要">需要</option>
                <option value="不需要">不需要</option>
                <option value="待确认">待确认</option>
              </select>
            </div>
          </div>

          <div class="field-row">
            <label>公差</label>
            <div class="field-control">
              <input v-model="form.tolerance" type="text" placeholder="例如 ±0.05mm / ±0.1mm" />
            </div>
          </div>

          <div class="field-row">
            <label>打磨</label>
            <div class="field-control">
              <select v-model="form.polishing">
                <option value="">请选择</option>
                <option value="不需要">不需要</option>
                <option value="需要">需要</option>
                <option value="待确认">待确认</option>
              </select>
            </div>
          </div>
        </div>
      </article>

      <article
        :ref="(el) => setCardRef(el, 3)"
        class="intent-card"
        :class="{ collapsed: isMobile && !expandedCards.has(3) }"
      >
        <header class="card-head" @click="toggleCard(3)">
          <span class="card-no">04</span>
          <div class="card-head-titles">
            <strong>备注</strong>
            <span>材质、数量、表面处理等补充说明</span>
          </div>
          <span class="fold-hint">{{ isMobile && !expandedCards.has(3) ? '展开' : '' }}</span>
        </header>
        <div v-show="!isMobile || expandedCards.has(3)" class="card-body">
          <div class="field-row">
            <label>补充说明</label>
            <div class="field-control">
              <textarea
                v-model="form.remark"
                rows="4"
                placeholder="补充说明，比如材质、数量、表面处理等"
              ></textarea>
            </div>
          </div>
        </div>
      </article>
    </div>

    <div class="intent-actions">
      <button class="btn btn-plain" type="button" @click="skip">跳过，直接上传文件</button>
      <button class="btn btn-success" type="button" @click="save">保存</button>
       
    </div>

    <transition name="toast">
      <div v-if="toast" class="toast">{{ toast }}</div>
    </transition>
  </section>
</template>

<script setup>
import { nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'

const STORAGE_KEY = 'cnc-intent-form'

const router = useRouter()
const toast = ref('')
const isMobile = ref(false)
const visibleCardCount = ref(2)
const expandedCards = ref(new Set())
const cardEls = []
let toastTimer = null
let cardObserver = null

const form = reactive({
  materialProvided: '',
  pickupAddress: '',
  locationCoords: '',
  locationAddress: '',
  locationNote: '',
  pickupTime: '',
  contactName: '',
  contactPhone: '',
  leadTime: '',
  extraProcess: '',
  tolerance: '',
  polishing: '',
  remark: '',
})

function showToast(message) {
  toast.value = message
  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    toast.value = ''
  }, 2200)
}

function persist() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ ...form, savedAt: new Date().toISOString() })
    )
    return true
  } catch {
    return false
  }
}

function save() {
  showToast(persist() ? '已保存到本机' : '保存失败，请检查浏览器本地存储权限')
}

async function applyCoords(latitude, longitude, source = '定位') {
  const lat = Number(latitude)
  const lng = Number(longitude)
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    showToast('定位数据无效，请手动填写地址')
    return
  }

  form.locationCoords = `${lat.toFixed(6)}, ${lng.toFixed(6)}`
  form.locationAddress = '正在解析地址...'
  showToast(`${source}成功，正在获取地址`)

  try {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&accept-language=zh-CN`
    )
    const data = await response.json()
    const address = data?.display_name || ''
    form.locationAddress = address || '地址解析失败，请手动填写地址'
    if (!form.pickupAddress && address) form.pickupAddress = address
    showToast('地址已获取')
  } catch {
    form.locationAddress = '地址解析失败，请手动填写地址'
    showToast('地址解析失败，请手动填写地址')
  }
}

function fallbackGeolocation() {
  if (!navigator.geolocation) {
    showToast('当前浏览器不支持定位，请手动填写地址')
    return
  }
  navigator.geolocation.getCurrentPosition(
    (position) => applyCoords(position.coords.latitude, position.coords.longitude),
    () => showToast('定位失败，请手动填写地址'),
    { enableHighAccuracy: true, timeout: 8000 }
  )
}

function getLocation() {
  if (window.wx?.getLocation) {
    window.wx.getLocation({
      type: 'gcj02',
      success: (res) => applyCoords(res.latitude, res.longitude, '微信地图定位'),
      fail: fallbackGeolocation,
    })
    return
  }
  fallbackGeolocation()
}

function openMap() {
  if (!form.locationCoords) return
  const [latitude, longitude] = form.locationCoords.split(',')
  window.open(
    `https://uri.amap.com/marker?position=${Number(longitude)},${Number(latitude)}&name=取货位置`,
    '_blank',
    'noopener'
  )
}

function goGuide() {
  router.push({ name: 'guide' })
}

function skip() {
  router.push({ name: 'home' })
}

function setCardRef(el, index) {
  if (el) cardEls[index] = el
}

function expandCard(index) {
  if (expandedCards.value.has(index)) return
  const next = new Set(expandedCards.value)
  next.add(index)
  expandedCards.value = next
}

function toggleCard(index) {
  if (!isMobile.value) return
  const next = new Set(expandedCards.value)
  if (next.has(index)) next.delete(index)
  else next.add(index)
  expandedCards.value = next
}

function updateViewport() {
  const mobile = window.innerWidth <= 640
  isMobile.value = mobile
  visibleCardCount.value = Math.max(1, Math.min(4, Math.floor(window.innerHeight / 240)))

  if (!mobile) {
    expandedCards.value = new Set([0, 1, 2, 3])
    return
  }

  const next = new Set()
  for (let i = 0; i < visibleCardCount.value; i++) next.add(i)
  expandedCards.value = next
}

function setupCardObserver() {
  if (cardObserver) cardObserver.disconnect()
  if (!isMobile.value) return

  cardObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return
        const index = cardEls.indexOf(entry.target)
        if (index >= 0) expandCard(index)
      })
    },
    { threshold: 0.12 }
  )

  cardEls.forEach((el) => {
    if (el) cardObserver.observe(el)
  })
}

onMounted(async () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const saved = JSON.parse(raw)
      Object.keys(form).forEach((key) => {
        if (saved[key] != null) form[key] = saved[key]
      })
    }
  } catch {
    // 忽略损坏的本地草稿
  }

  await nextTick()
  updateViewport()
  setupCardObserver()
  window.addEventListener('resize', updateViewport)
})

onBeforeUnmount(() => {
  if (cardObserver) cardObserver.disconnect()
  window.removeEventListener('resize', updateViewport)
})

watch(form, persist, { deep: true })
</script>

<style scoped>
.intent-page {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.detail-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  background: #fff;
  border-radius: 12px;
  padding: 12px 18px;
  box-shadow: 0 2px 10px rgba(15, 45, 90, 0.06);
}

.back-btn {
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
}

.autosave-tip {
  font-size: 12px;
  color: #9ca3af;
}

.intent-heading h2 {
  font-size: 19px;
  color: #1f2937;
}

.intent-heading p {
  margin: 6px 0 0;
  font-size: 13px;
  color: #6b7280;
}

.card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(350px, 1fr));
  gap: 14px;
}

.intent-card {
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

.fold-hint {
  margin-left: auto;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.85);
}

@media (max-width: 640px) {
  .card-head {
    cursor: pointer;
  }

  .intent-card.collapsed {
    box-shadow: none;
  }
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
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.card-head-titles strong {
  font-size: 14px;
}

.card-head-titles span {
  font-size: 11px;
  color: rgba(255, 255, 255, 0.78);
}

.card-body {
  padding: 14px;
  display: flex;
  flex-direction: column;
}

.field-row {
  display: grid;
  grid-template-columns: 110px minmax(0, 1fr);
  align-items: start;
  gap: 10px;
  padding: 10px 0;
  border-bottom: 1px solid #f1f4f8;
}

.field-row:last-child {
  border-bottom: none;
  padding-bottom: 0;
}

.field-row label {
  padding-top: 9px;
  font-size: 12.5px;
  color: #6b7280;
}

.field-control {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}

.inline-control {
  flex-direction: row;
  align-items: center;
}

.inline-control input {
  flex: 1;
  min-width: 0;
}

input,
select,
textarea {
  width: 100%;
  border: 1px solid #d7e0ec;
  border-radius: 8px;
  padding: 8px 10px;
  font-size: 13px;
  color: #1f2937;
  background: #fff;
  outline: none;
  transition: border-color 0.15s, box-shadow 0.15s;
}

input:focus,
select:focus,
textarea:focus {
  border-color: var(--primary);
  box-shadow: 0 0 0 3px rgba(47, 123, 255, 0.12);
}

input[readonly] {
  background: #f7f9fc;
  color: #6b7280;
}

textarea {
  resize: vertical;
  line-height: 1.6;
}

.field-tip {
  font-size: 11px;
  color: #9ca3af;
}

.btn-outline {
  border-color: var(--primary);
  color: var(--primary);
  background: #fff;
}

.intent-actions {
  display: flex;
  justify-content: flex-end;
}

.toast {
  position: fixed;
  left: 50%;
  bottom: 32px;
  transform: translateX(-50%);
  background: rgba(17, 24, 39, 0.92);
  color: #fff;
  padding: 10px 18px;
  border-radius: 999px;
  font-size: 13px;
  z-index: 999;
}

@media (max-width: 640px) {
  .card-grid {
    grid-template-columns: 1fr;
  }

  .field-row {
    grid-template-columns: 1fr;
    gap: 6px;
  }

  .field-row label {
    padding-top: 0;
  }

  .inline-control {
    flex-direction: column;
    align-items: stretch;
  }

  .intent-actions .btn {
    width: 100%;
  }
}
</style>
