<template>
  <div class="app-shell">
    <header class="app-header">
      <div class="header-inner">
        <button
          v-if="route.name === 'file-detail'"
          class="header-back"
          type="button"
          @click="goBack"
        >
          <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
            <path d="M15 18l-6-6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
          返回列表
        </button>
        <router-link to="/" class="header-title">客户询价系统</router-link>
        <nav class="header-nav">
          <router-link to="/" class="nav-link">引导页</router-link>
          <router-link to="/intent" class="nav-link">加工意向</router-link>
          <router-link to="/upload" class="nav-link">上传文件</router-link>
          <router-link to="/settings" class="nav-link">系统设置</router-link>
        </nav>
      </div>
    </header>
    <main class="app-main">
      <router-view />
    </main>
  </div>
</template>

<script setup>
import { useRoute, useRouter } from 'vue-router'

const route = useRoute()
const router = useRouter()

function goBack() {
  router.push({ name: 'home' })
}
</script>
