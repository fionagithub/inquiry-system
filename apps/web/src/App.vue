<template>
  <div class="app-shell">
    <header class="app-header">
      <div class="header-inner">
        <button
          v-if="backTarget"
          class="header-back"
          type="button"
          :aria-label="backLabel"
          :title="backLabel"
          @click="goBack"
        >
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
            <path d="M15 18l-6-6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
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
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'

const route = useRoute()
const router = useRouter()

const BACK_ROUTES = {
  'file-detail': { name: 'home', label: '返回上传文件' },
  intent: { name: 'guide', label: '返回引导页' },
  settings: { name: 'home', label: '返回上传文件' },
}

const backTarget = computed(() => BACK_ROUTES[route.name] || null)
const backLabel = computed(() => backTarget.value?.label || '返回')

function goBack() {
  if (backTarget.value) router.push({ name: backTarget.value.name })
}
</script>
