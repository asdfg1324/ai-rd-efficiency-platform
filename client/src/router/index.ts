import { createRouter, createWebHistory } from 'vue-router';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', redirect: '/dashboard' },
    {
      path: '/submit',
      name: 'submit',
      component: () => import('@/views/SubmitView.vue'),
      meta: { title: '提交任务', desc: '粘贴代码或 Diff，提交后进入异步队列，不阻塞页面' },
    },
    {
      path: '/tasks',
      name: 'tasks',
      component: () => import('@/views/TasksView.vue'),
      meta: { title: '任务列表', desc: '查看任务状态与结果；存在执行中任务时每 3 秒自动轮询' },
    },
    {
      path: '/tasks/:id',
      name: 'task-detail',
      component: () => import('@/views/TaskDetailView.vue'),
      meta: { title: '任务详情', desc: '任务元信息、状态时间线、评审 / 单测 / 缺陷结果与原始输入' },
    },
    {
      path: '/dashboard',
      name: 'dashboard',
      component: () => import('@/views/DashboardView.vue'),
      meta: { title: '效能看板', desc: '任务量、成功率、耗时与 AI 拦截问题统计（SQL 聚合，非实时计算）' },
    },
    {
      path: '/knowledge',
      name: 'knowledge',
      component: () => import('@/views/KnowledgeView.vue'),
      meta: { title: '规范知识库', desc: '上传团队规范文档，自动切块（500 字 / 重叠 50）并向量化' },
    },
    { path: '/:pathMatch(.*)*', redirect: '/dashboard' },
  ],
});

export default router;
