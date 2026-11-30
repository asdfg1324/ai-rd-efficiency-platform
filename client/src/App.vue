<template>
  <div class="app-shell">
    <aside class="sidebar">
      <div class="brand">
        <div class="brand-mark">AI</div>
        <div>
          <div class="brand-name">研发效能平台</div>
          <div class="brand-sub">CODE REVIEW · UNIT TEST</div>
        </div>
      </div>

      <nav class="nav">
        <router-link class="nav-item" to="/dashboard">
          <el-icon><DataLine /></el-icon><span>效能看板</span>
        </router-link>
        <router-link class="nav-item" to="/submit">
          <el-icon><EditPen /></el-icon><span>提交任务</span>
        </router-link>
        <router-link class="nav-item" to="/tasks">
          <el-icon><List /></el-icon><span>任务列表</span>
        </router-link>
        <router-link class="nav-item" to="/knowledge">
          <el-icon><Collection /></el-icon><span>规范知识库</span>
        </router-link>
      </nav>

      <div class="sidebar-footer">
        <strong>V1.0 · 单团队版</strong>
        Vue3 + NestJS + Prisma<br />
        Redis 队列 · RAG · 结构化输出
      </div>
    </aside>

    <main class="main">
      <header class="topbar">
        <div>
          <div class="page-title">{{ pageTitle }}</div>
          <div class="page-desc">{{ pageDesc }}</div>
        </div>
        <div class="topbar-right">
          <el-tag effect="plain" round size="small">异步队列 · 并发 2</el-tag>
          <span class="muted">V1.0</span>
        </div>
      </header>

      <section class="content">
        <router-view />
      </section>
    </main>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';

const route = useRoute();
const pageTitle = computed(() => (route.meta.title as string) ?? 'AI 研发效能平台');
const pageDesc = computed(() => (route.meta.desc as string) ?? '');
</script>
