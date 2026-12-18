import { createRouter, createWebHistory } from 'vue-router'
import Home from '../views/Home.vue'
import Guide from '../views/Guide.vue'

const routes = [
  {
    path: '/',
    name: 'guide',
    component: Guide,
    meta: { title: '开始使用' },
  },
  {
    path: '/upload',
    name: 'home',
    component: Home,
    meta: { title: '上传文件' },
  },
  {
    path: '/intent',
    name: 'intent',
    component: () => import('../views/IntentForm.vue'),
    meta: { title: '加工意向' },
  },
  {
    path: '/files/:id',
    name: 'file-detail',
    component: () => import('../views/FileDetail.vue'),
    meta: { title: '文件详情' },
  },
  {
    path: '/settings',
    name: 'settings',
    component: () => import('../views/Settings.vue'),
    meta: { title: '系统设置' },
  },
  {
    path: '/home',
    redirect: '/upload',
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/',
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

router.afterEach((to) => {
  document.title = to.meta.title ? `${to.meta.title} - 客户询价系统` : '客户询价系统'
})

export default router
