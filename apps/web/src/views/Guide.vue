<template>
  <section class="guide-page">
    <div class="guide-head">
      <h1>CNC 加工</h1>
    </div>

    <div class="guide-cards">
      <article class="guide-card">
        <button type="button" class="skip-link" @click="goUpload">跳过</button>

        <div class="illustration">
          <div class="icon-ring">
            <img src="/icon-192.png" alt="应用图标" class="app-icon" />
          </div>
        </div>

        <h2>CNC 加工要点</h2>
        <button type="button" class="guide-btn primary" @click="goIntent">开始填写</button>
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

.guide-head h1 {
  margin: 12px 0 8px;
  font-size: 26px;
  font-weight: 700;
}

.guide-cards {
  display: flex;
  justify-content: center;
  max-width: 460px;
  margin: 0 auto;
}

.guide-card {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 100%;
  min-height: 460px;
  padding: 34px 26px 28px;
  border-radius: 22px;
  background: #fff;
  color: #1f2937;
  box-shadow: 0 14px 36px rgba(12, 60, 140, 0.22);
  text-align: center;
}

.skip-link {
  position: absolute;
  top: 16px;
  right: 18px;
  border: none;
  background: none;
  color: #8ec5ff;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  padding: 4px;
}

.skip-link:hover {
  color: #5aa9ff;
}

.illustration {
  width: 100%;
  max-width: 240px;
  height: 180px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-top: 18px;
}

.icon-ring {
  position: relative;
  width: 132px;
  height: 132px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: radial-gradient(circle, #ffffff 0%, #eef5ff 65%, rgba(238, 245, 255, 0) 72%);
  animation: float 3.2s ease-in-out infinite;
}

.icon-ring::before,
.icon-ring::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: 50%;
  border: 2px solid rgba(47, 123, 255, 0.22);
  animation: ripple 2.6s ease-out infinite;
}

.icon-ring::after {
  animation-delay: 1.3s;
}

.app-icon {
  position: relative;
  width: 96px;
  height: 96px;
  border-radius: 22px;
  object-fit: cover;
  box-shadow: 0 10px 24px rgba(30, 111, 255, 0.28);
  animation: breathe 2.6s ease-in-out infinite;
}

.guide-card h2 {
  margin-top: 18px;
  font-size: 21px;
  font-weight: 700;
  color: #173a6d;
}

.guide-btn {
  margin-top: auto;
  width: 100%;
  height: 42px;
  border: 1px solid #2f7bff;
  border-radius: 10px;
  background: #2f7bff;
  color: #fff;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s;
}

.guide-btn:hover {
  background: #2569e5;
}

.guide-foot {
  margin: 22px 0 0;
  text-align: center;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.72);
}

@keyframes float {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-8px); }
}

@keyframes breathe {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.04); }
}

@keyframes ripple {
  0% { transform: scale(0.88); opacity: 0.8; }
  100% { transform: scale(1.25); opacity: 0; }
}

@media (max-width: 520px) {
  .guide-page {
    padding: 22px 12px 32px;
  }

  .guide-card {
    min-height: 430px;
    padding: 30px 20px 24px;
  }

  .skip-link {
    top: 14px;
    right: 14px;
  }

  .app-icon {
    width: 84px;
    height: 84px;
  }
}
</style>
