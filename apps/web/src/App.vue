<template>
  <div class="app-shell">
    <header class="app-header">
      <div class="header-inner">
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

<script setup></script>
