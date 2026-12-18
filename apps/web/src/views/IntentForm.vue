<template>
  <section class="intent-page">
    <div class="detail-topbar">
      <button class="back-btn" type="button" @click="goGuide">
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
          <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
        返回引导页
      </button>
      <span class="autosave-tip">填写内容会自动保存到本机</span>
    </div>

    <div class="intent-heading">
      <h2>客户 CNC 加工意向表</h2>
      <p>所有字段均可不填，填写后可随时修改；跳过不影响上传文件。</p>
    </div>

    <div class="card-grid">
      <article class="intent-card">
        <header class="card-head">
          <span class="card-no">01</span>
          <div class="card-head-titles">
            <strong>来料与取送货</strong>
            <span>加工方式、地址与取货时间</span>
          </div>
        </header>
        <div class="card-body">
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
            <label>经纬度显示</label>
            <div class="field-control inline-control">
              <input v-model="form.locationCoords" type="text" placeholder="经纬度显示" readonly />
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

      <article class="intent-card">
        <header class="card-head">
          <span class="card-no">02</span>
          <div class="card-head-titles">
            <strong>交期与联系人</strong>
            <span>加工周期和联系方式</span>
          </div>
        </header>
        <div class="card-body">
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

      <article class="intent-card">
        <header class="card-head">
          <span class="card-no">03</span>
          <div class="card-head-titles">
            <strong>额外加工要求</strong>
            <span>是否需要额外加工及工艺要求</span>
          </div>
        </header>
        <div class="card-body">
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

      <article class="intent-card">
        <header class="card-head">
          <span class="card-no">04</span>
          <div class="card-head-titles">
            <strong>备注</strong>
            <span>材质、数量、表面处理等补充说明</span>
          </div>
        </header>
        <div class="card-body">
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
      <button class="btn btn-primary" type="button" @click="skip">跳过，直接上传文件</button>
    </div>

    <transition name="toast">
      <div v-if="toast" class="toast">{{ toast }}</div>
    </transition>
  </section>
</template>

<script setup>
import { onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'

const STORAGE_KEY = 'cnc-intent-form'

const router = useRouter()
const toast = ref('')
let toastTimer = null

const form = reactive({
  materialProvided: '',
  pickupAddress: '',
  locationCoords: '',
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
  } catch {
    // 本地存储不可用时静默忽略
  }
}

function applyCoords(latitude, longitude, source = '定位') {
  const lat = Number(latitude)
  const lng = Number(longitude)
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    showToast('定位数据无效，请手动填写地址')
    return
  }
  form.locationCoords = `${lat.toFixed(6)}, ${lng.toFixed(6)}`
  if (!form.pickupAddress) form.pickupAddress = form.locationCoords
  showToast(`${source}已获取`)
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

onMounted(() => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return
    const saved = JSON.parse(raw)
    Object.keys(form).forEach((key) => {
      if (saved[key] != null) form[key] = saved[key]
    })
  } catch {
    // 忽略损坏的本地草稿
  }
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
