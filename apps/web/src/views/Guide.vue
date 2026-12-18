<template>
  <section class="guide-page">
    <button type="button" class="skip-link" @click="goUpload">跳过</button>

    <div class="guide-art">
      <div class="art-glow"></div>
      <svg class="art-decor art-decor-left" viewBox="0 0 80 90" aria-hidden="true">
        <path d="M40 4 L58 24 L52 24 L52 78 L28 78 L28 24 L22 24 Z" fill="rgba(255,255,255,.28)" />
        <path d="M12 60 L22 52 L22 78 L12 78 Z" fill="rgba(255,255,255,.22)" />
        <path d="M68 58 L58 52 L58 78 L68 78 Z" fill="rgba(255,255,255,.22)" />
      </svg>
      <svg class="art-decor art-decor-right" viewBox="0 0 70 60" aria-hidden="true">
        <path d="M6 30 Q26 6 46 22 Q58 32 66 18" fill="none" stroke="rgba(255,255,255,.3)" stroke-width="5" stroke-linecap="round" />
        <path d="M8 46 Q30 26 52 42" fill="none" stroke="rgba(255,255,255,.22)" stroke-width="4" stroke-linecap="round" />
      </svg>
      <img src="/five-axis-milling.svg" alt="CNC 加工动画" class="milling-art" />
    </div>

    <div class="guide-copy">
      <h1>CNC 加工要点</h1>
      <p>快速录入加工意向</p>
    </div>

    <div class="guide-actions">
      <button type="button" class="guide-btn" @click="goIntent">开始填写</button>
    </div>

    <p class="guide-foot">单个文件不超过 20MB · 文件默认显示 3 个月 · 可在系统设置中修改</p>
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
  position: relative;
  min-height: calc(100vh - 140px);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0;
  padding: 24px 20px 40px;
  border-radius: 18px;
  overflow: hidden;
  background: linear-gradient(160deg, #ffd15c 0%, #f9bb32 52%, #f0a91f 100%);
  color: #fff;
  box-shadow: 0 8px 24px rgba(220, 150, 20, 0.24);
}

.skip-link {
  position: absolute;
  top: 16px;
  right: 20px;
  z-index: 2;
  border: none;
  background: rgba(255, 255, 255, 0.18);
  color: #eaf5ff;
  border-radius: 999px;
  padding: 6px 16px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}

.skip-link:hover {
  background: rgba(255, 255, 255, 0.3);
  color: #fff;
}

.guide-art {
  position: relative;
  width: 100%;
  max-width: 360px;
  aspect-ratio: 1 / 1;
  display: flex;
  align-items: center;
  justify-content: center;
}

.art-glow {
  position: absolute;
  width: 82%;
  height: 82%;
  border-radius: 50%;
  background: radial-gradient(circle at 50% 45%, rgba(255, 255, 255, 0.32), rgba(226, 145, 20, 0.28) 62%, transparent 72%);
}

.art-decor {
  position: absolute;
  opacity: 0.9;
}

.art-decor-left {
  left: 2%;
  bottom: 12%;
  width: 74px;
  height: 84px;
}

.art-decor-right {
  right: 4%;
  top: 20%;
  width: 66px;
  height: 56px;
}

.milling-art {
  position: relative;
  z-index: 1;
  width: 96%;
  height: 96%;
  object-fit: contain;
  filter: drop-shadow(0 18px 22px rgba(150, 90, 5, 0.28));
  animation: art-float 4.5s ease-in-out infinite;
}

.guide-copy {
  margin-top: 6px;
  text-align: center;
}

.guide-copy h1 {
  margin: 0;
  font-size: 24px;
  font-weight: 700;
  letter-spacing: 1px;
  text-shadow: 0 2px 8px rgba(150, 90, 5, 0.25);
}

.guide-copy p {
  margin: 10px 0 0;
  font-size: 14px;
  color: rgba(255, 255, 255, 0.92);
}

.guide-actions {
  width: 100%;
  max-width: 320px;
  margin-top: 28px;
}

.guide-btn {
  width: 100%;
  height: 48px;
  border: none;
  border-radius: 999px;
  background: #fff;
  color: #e69512;
  font-size: 16px;
  font-weight: 700;
  cursor: pointer;
  box-shadow: 0 10px 22px rgba(150, 90, 5, 0.22);
  transition: transform 0.15s, box-shadow 0.15s;
}

.guide-btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 14px 28px rgba(150, 90, 5, 0.3);
}

.guide-btn:active {
  transform: translateY(0);
}

.guide-foot {
  margin: 24px 0 0;
  text-align: center;
  font-size: 12px;
  line-height: 1.6;
  color: rgba(255, 255, 255, 0.85);
}

@keyframes art-float {
  0%,
  100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(-10px);
  }
}

@media (max-width: 520px) {
  .guide-page {
    min-height: calc(100vh - 92px);
    padding: 20px 16px 32px;
  }

  .guide-art {
    max-width: 300px;
  }

  .milling-art {
    width: 100%;
    height: 100%;
  }

  .guide-copy h1 {
    font-size: 22px;
  }

  .guide-actions {
    max-width: 300px;
  }
}
</style>
