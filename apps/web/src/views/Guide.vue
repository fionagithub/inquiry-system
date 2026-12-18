<template>
  <section class="guide-page">
    <div class="guide-head">
      <span class="eyebrow">CNC 加工询价</span>
      <h1>请选择开始方式</h1>
      <p>可以先填写加工意向，也可以直接上传文件。两种方式都可以随时切换。</p>
    </div>

    <div class="guide-cards">
      <article class="guide-card">
        <span class="card-badge">A</span>
        <div class="illustration">
          <svg viewBox="0 0 220 150" role="img" aria-label="填写意向表示意图">
            <ellipse cx="110" cy="132" rx="74" ry="9" fill="#e6f0ff" />
            <rect x="46" y="28" width="112" height="82" rx="8" fill="#fff" stroke="#cfe0ff" stroke-width="2" />
            <rect x="58" y="42" width="50" height="8" rx="4" fill="#d8e8ff" />
            <rect x="58" y="60" width="84" height="7" rx="3.5" fill="#e8f0fc" />
            <rect x="58" y="76" width="70" height="7" rx="3.5" fill="#e8f0fc" />
            <rect x="58" y="92" width="38" height="7" rx="3.5" fill="#9fc0ff" />
            <circle cx="160" cy="50" r="13" fill="#dff4e8" />
            <path d="M154 50l4 4 8-9" fill="none" stroke="#2f9e5f" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
            <rect x="150" y="76" width="34" height="18" rx="4" fill="#2f7bff" opacity="0.85" />
            <rect x="156" y="82" width="22" height="5" rx="2.5" fill="#fff" opacity="0.9" />
            <circle cx="72" cy="124" r="4" fill="#8fb8ff" />
            <circle cx="86" cy="128" r="3" fill="#b9d2ff" />
            <circle cx="148" cy="126" r="3.5" fill="#b9d2ff" />
          </svg>
        </div>
        <h2>录入加工意向</h2>
        <span class="title-line"></span>
        <p>
          填写来料方式、取送货地址、交期、工艺要求等信息，方便我们更快理解加工需求。
        </p>
        <p class="hint">所有字段都可以不填，也可以一键跳过。</p>
        <button type="button" class="guide-btn primary" @click="goIntent">录入意向表</button>
      </article>

      <article class="guide-card">
        <span class="card-badge green">B</span>
        <div class="illustration">
          <svg viewBox="0 0 220 150" role="img" aria-label="上传文件示意图">
            <ellipse cx="110" cy="132" rx="74" ry="9" fill="#e6f0ff" />
            <rect x="42" y="30" width="82" height="72" rx="8" fill="#fff" stroke="#cfe0ff" stroke-width="2" />
            <rect x="54" y="44" width="58" height="7" rx="3.5" fill="#d8e8ff" />
            <rect x="54" y="60" width="44" height="7" rx="3.5" fill="#e8f0fc" />
            <rect x="54" y="76" width="52" height="7" rx="3.5" fill="#e8f0fc" />
            <rect x="142" y="38" width="38" height="46" rx="7" fill="#2f7bff" opacity="0.9" />
            <path d="M161 48v18m0 0l-7-7m7 7l7-7" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
            <path d="M146 96c0-7 6-12 13-12h10c7 0 13 5 13 12v3h-36z" fill="#dff4e8" />
            <circle cx="158" cy="82" r="5" fill="#2f9e5f" />
            <rect x="76" y="110" width="68" height="9" rx="4.5" fill="#9fc0ff" />
          </svg>
        </div>
        <h2>直接上传文件</h2>
        <span class="title-line"></span>
        <p>
          已有图纸、报价单或清单？直接进入上传页面，支持 Excel、CSV、Word、PDF 和常见图片。
        </p>
        <p class="hint">上传后仍可返回补充加工意向。</p>
        <button type="button" class="guide-btn" @click="goUpload">直接上传</button>
      </article>
    </div>

    <p class="guide-foot">单个文件不超过 20MB · 文件默认显示 7 天 · 可在系统设置中修改</p>
  </section>
</template>

<script setup>
import { useRouter } from 'vue-router'

const router = useRouter()

function goIntent() {
  router.push({ name: 'intent' })
}

function goUpload() {
  router.push({ name: 'home' })
}
</script>

<style scoped>
.guide-page {
  min-height: calc(100vh - 140px);
  padding: 28px 16px 40px;
  border-radius: 16px;
  background: linear-gradient(135deg, #1e6fff 0%, #2f7bff 55%, #4f9bff 100%);
  color: #fff;
  box-shadow: 0 8px 24px rgba(30, 111, 255, 0.18);
}

.guide-head {
  text-align: center;
  margin-bottom: 24px;
}

.eyebrow {
  display: inline-block;
  padding: 4px 12px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.18);
  font-size: 12px;
  letter-spacing: 1px;
}

.guide-head h1 {
  margin: 12px 0 8px;
  font-size: 26px;
  font-weight: 700;
}

.guide-head p {
  margin: 0 auto;
  max-width: 620px;
  font-size: 14px;
  line-height: 1.7;
  color: rgba(255, 255, 255, 0.82);
}

.guide-cards {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 22px;
  max-width: 860px;
  margin: 0 auto;
}

.guide-card {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  min-height: 460px;
  padding: 34px 26px 28px;
  border-radius: 22px;
  background: #fff;
  color: #1f2937;
  box-shadow: 0 14px 36px rgba(12, 60, 140, 0.22);
  text-align: center;
}

.card-badge {
  position: absolute;
  top: -12px;
  left: 50%;
  transform: translateX(-50%);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 9px;
  background: #18b96a;
  color: #fff;
  font-size: 15px;
  font-weight: 700;
  box-shadow: 0 4px 10px rgba(24, 185, 106, 0.3);
}

.card-badge.green {
  background: #16a85f;
}

.illustration {
  width: 100%;
  max-width: 240px;
  height: 150px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.illustration svg {
  width: 100%;
  height: 100%;
}

.guide-card h2 {
  margin-top: 14px;
  font-size: 20px;
  font-weight: 700;
  color: #173a6d;
}

.title-line {
  width: 28px;
  height: 3px;
  margin: 10px 0 14px;
  border-radius: 2px;
  background: #2f7bff;
}

.guide-card p {
  margin: 0;
  font-size: 13px;
  line-height: 1.8;
  color: #6b7280;
}

.guide-card .hint {
  margin-top: 8px;
  font-size: 12px;
  color: #9ca3af;
}

.guide-btn {
  margin-top: auto;
  width: 100%;
  height: 42px;
  border: 1px solid #2f7bff;
  border-radius: 10px;
  background: #fff;
  color: #2f7bff;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s;
}

.guide-btn:hover {
  background: #eef4ff;
}

.guide-btn.primary {
  border-color: #2f7bff;
  background: #2f7bff;
  color: #fff;
}

.guide-btn.primary:hover {
  background: #2569e5;
}

.guide-foot {
  margin: 22px 0 0;
  text-align: center;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.72);
}

@media (max-width: 720px) {
  .guide-page {
    padding: 22px 12px 32px;
  }

  .guide-cards {
    grid-template-columns: 1fr;
    max-width: 420px;
  }

  .guide-card {
    min-height: 420px;
  }
}
</style>
