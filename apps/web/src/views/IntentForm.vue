<template>
  <section class="intent-page">
    <div class="detail-topbar">
      <div class="topbar-row">
        <button class="back-btn" type="button" @click="goGuide">
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
          返回引导页
        </button>
        <div class="topbar-actions">
          <button class="btn btn-plain" type="button" @click="goSettings">系统设置</button>
          <button class="btn btn-primary" type="button" @click="saveAndContinue">保存并继续上传</button>
        </div>
      </div>

      <div class="detail-heading">
        <div class="heading-text">
          <h2>CNC 加工意向表</h2>
          <div class="meta-row">
            <span class="meta-chip">全部选填</span>
            <span class="meta-chip">可一键跳过</span>
            <span class="meta-time">信息仅保存在本机浏览器</span>
          </div>
        </div>
      </div>
    </div>

    <div class="panel intent-panel">
      <div class="panel-toolbar">
        <span class="panel-title">加工需求</span>
        <button class="link-btn" type="button" @click="skip">跳过，直接上传文件</button>
      </div>

      <div class="form-grid">
        <label class="form-field">
          <span class="field-label">是否来料加工 <small>选填</small></span>
          <select v-model="form.materialProvided">
            <option value="">请选择</option>
            <option value="是">是</option>
            <option value="否">否</option>
          </select>
        </label>

        <label class="form-field">
          <span class="field-label">加工周期 <small>选填</small></span>
          <select v-model="form.leadTime">
            <option value="">请选择</option>
            <option value="当天">当天</option>
            <option value="1-3天">1-3天</option>
            <option value="3-5天">3-5天</option>
            <option value="一周以上">一周以上</option>
          </select>
          <span class="field-tip">默认 3-5 天，可根据实际调整</span>
        </label>
      </div>

      <div class="form-field">
        <span class="field-label">上门取货 / 送货 <small>选填</small></span>
        <div class="address-row">
          <input v-model="form.pickupAddress" type="text" placeholder="点击定位或手动填写地址" />
          <button class="btn btn-outline" type="button" @click="getLocation">获取定位</button>
        </div>
        <input
          v-model="form.locationCoords"
          class="readonly-input"
          type="text"
          placeholder="经纬度显示"
          readonly
        />
      </div>

      <label class="form-field">
        <span class="field-label">位置备注 <small>选填</small></span>
        <input v-model="form.locationNote" type="text" placeholder="例如：园区东门保安室、3号楼2层" />
      </label>

      <label class="form-field">
        <span class="field-label">预计取货时间 <small>选填</small></span>
        <input v-model="form.pickupTime" type="datetime-local" />
      </label>

      <div class="form-grid">
        <label class="form-field">
          <span class="field-label">联系人 <small>选填</small></span>
          <input v-model="form.contactName" type="text" placeholder="姓名" />
        </label>
        <label class="form-field">
          <span class="field-label">电话号 <small>选填</small></span>
          <input v-model="form.contactPhone" type="tel" placeholder="手机号" />
        </label>
      </div>

      <div class="form-divider">
        <span>额外加工要求</span>
      </div>

      <label class="form-field">
        <span class="field-label">是否需要额外加工 <small>选填</small></span>
        <select v-model="form.extraProcess">
          <option value="">请选择</option>
          <option value="需要">需要</option>
          <option value="不需要">不需要</option>
          <option value="待确认">待确认</option>
        </select>
      </label>

      <div class="form-grid">
        <label class="form-field">
          <span class="field-label">公差 <small>选填</small></span>
          <input v-model="form.tolerance" type="text" placeholder="例如 ±0.05mm / ±0.1mm" />
        </label>
        <label class="form-field">
          <span class="field-label">打磨 <small>选填</small></span>
          <select v-model="form.polishing">
            <option value="">请选择</option>
            <option value="不需要">不需要</option>
            <option value="需要">需要</option>
            <option value="待确认">待确认</option>
          </select>
        </label>
      </div>

      <label class="form-field">
        <span class="field-label">备注 <small>选填</small></span>
        <textarea
          v-model="form.remark"
          rows="4"
          placeholder="补充说明，比如材质、数量、表面处理等"
        ></textarea>
      </label>
    </div>

    <div class="intent-actions">
      <button class="btn btn-plain" type="button" @click="skip">一键跳过</button>
      <button class="btn btn-primary" type="button" @click="saveAndContinue">提交并上传文件</button>
    </div>

    <transition name="toast">
      <div v-if="toast" class="toast">{{ toast }}</div>
    </transition>
  </section>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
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

function getLocation() {
  if (!navigator.geolocation) {
    showToast('当前浏览器不支持定位，请手动填写地址')
    return
  }
  navigator.geolocation.getCurrentPosition(
    (position) => {
      const { latitude, longitude } = position.coords
      form.locationCoords = `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`
      if (!form.pickupAddress) form.pickupAddress = form.locationCoords
      showToast('定位已获取')
    },
    () => showToast('定位失败，请手动填写地址'),
    { enableHighAccuracy: true, timeout: 8000 }
  )
}

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...form, savedAt: new Date().toISOString() }))
  } catch {
    showToast('本地存储不可用，意向信息未保存')
  }
}

function goGuide() {
  router.push({ name: 'guide' })
}

function goUpload() {
  router.push({ name: 'home' })
}

function skip() {
  goUpload()
}

function saveAndContinue() {
  persist()
  showToast('意向信息已保存，开始上传文件')
  setTimeout(goUpload, 400)
}

function goSettings() {
  router.push({ name: 'settings' })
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
</script>

<style scoped>
.intent-page {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.detail-topbar {
  background: #fff;
  border-radius: 12px;
  padding: 14px 18px;
  box-shadow: 0 2px 10px rgba(15, 45, 90, 0.06);
}

.topbar-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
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
}

.topbar-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.detail-heading h2 {
  font-size: 19px;
  color: #1f2937;
}

.panel {
  background: #fff;
  border-radius: 12px;
  padding: 18px 20px;
  box-shadow: 0 2px 10px rgba(15, 45, 90, 0.06);
}

.panel-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid #eef2f7;
  margin-bottom: 16px;
}

.panel-title {
  font-size: 15px;
  font-weight: 600;
  color: #1f2937;
}

.link-btn {
  border: none;
  background: none;
  color: var(--primary);
  font-size: 13px;
  cursor: pointer;
  padding: 0;
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px 18px;
}

.form-field {
  display: flex;
  flex-direction: column;
  gap: 7px;
  margin-bottom: 16px;
}

.field-label {
  font-size: 13px;
  font-weight: 600;
  color: #374151;
}

.field-label small {
  margin-left: 4px;
  font-size: 11px;
  font-weight: 400;
  color: #9ca3af;
}

.field-tip {
  font-size: 12px;
  color: #9ca3af;
}

input,
select,
textarea {
  width: 100%;
  border: 1px solid #d7e0ec;
  border-radius: 8px;
  padding: 9px 11px;
  font-size: 14px;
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

textarea {
  resize: vertical;
  line-height: 1.6;
}

.readonly-input {
  margin-top: 8px;
  background: #f7f9fc;
  color: #6b7280;
}

.address-row {
  display: flex;
  gap: 10px;
}

.address-row input {
  flex: 1;
}

.btn-outline {
  flex: 0 0 auto;
  border-color: var(--primary);
  color: var(--primary);
  background: #fff;
}

.form-divider {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 6px 0 16px;
  color: #6b7280;
  font-size: 13px;
}

.form-divider::after {
  content: '';
  flex: 1;
  height: 1px;
  background: #eef2f7;
}

.intent-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  flex-wrap: wrap;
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
  .form-grid {
    grid-template-columns: 1fr;
  }
  .address-row {
    flex-direction: column;
  }
  .intent-actions {
    justify-content: stretch;
  }
  .intent-actions .btn {
    flex: 1;
  }
}
</style>
