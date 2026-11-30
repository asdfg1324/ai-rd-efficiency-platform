<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import { api } from '@/api';
import type { ReviewIssue, TaskDetail } from '@/api/types';
import CodeBlock from '@/components/CodeBlock.vue';
import IssueTable from '@/components/IssueTable.vue';
import StatusTag from '@/components/StatusTag.vue';
import { formatDateTime, formatDuration, languageLabel, severityLabel, typeLabel } from '@/utils/format';

const route = useRoute();
const router = useRouter();

const id = computed(() => String(route.params.id ?? ''));
const detail = ref<TaskDetail | null>(null);
const loading = ref(true);
const severity = ref<'ALL' | 'high' | 'medium' | 'low'>('ALL');
const queued = ref(route.query.queued === '1');
let timer: number | null = null;

const isActive = computed(
  () => detail.value?.status === 'PENDING' || detail.value?.status === 'RUNNING',
);

const issues = computed<ReviewIssue[]>(() => {
  const parsed = detail.value?.result?.parsedJson;
  return parsed && parsed.kind === 'issues' ? parsed.issues : [];
});

const filteredIssues = computed(() =>
  severity.value === 'ALL' ? issues.value : issues.value.filter((issue) => issue.severity === severity.value),
);

const counts = computed(() => ({
  high: issues.value.filter((issue) => issue.severity === 'high').length,
  medium: issues.value.filter((issue) => issue.severity === 'medium').length,
  low: issues.value.filter((issue) => issue.severity === 'low').length,
}));

const grouped = computed(() =>
  (['high', 'medium', 'low'] as const).map((level) => ({
    level,
    label: severityLabel(level),
    issues: issues.value.filter((issue) => issue.severity === level),
  })),
);

const unitFiles = computed(() => {
  const parsed = detail.value?.result?.parsedJson;
  return parsed && parsed.kind === 'unit' ? parsed.files : [];
});

const density = computed(() => {
  const parsed = detail.value?.result?.parsedJson;
  return parsed && parsed.kind === 'issues' ? parsed.density ?? null : null;
});

const droppedCount = computed(() => {
  const parsed = detail.value?.result?.parsedJson;
  return parsed && parsed.kind === 'issues' ? parsed.droppedCount ?? 0 : 0;
});

const unitHasFiles = computed(() => detail.value?.type === 'UNIT_TEST' && unitFiles.value.length > 0);

async function load(silent = false) {
  if (!silent) loading.value = true;
  try {
    detail.value = await api.getTask(id.value);
    if (detail.value.status !== 'PENDING') queued.value = false;
  } catch (error) {
    ElMessage.error((error as Error).message);
  } finally {
    if (!silent) loading.value = false;
  }
  syncPolling();
}

function syncPolling() {
  if (timer) {
    window.clearInterval(timer);
    timer = null;
  }
  if (isActive.value) timer = window.setInterval(() => load(true), 3000);
}

async function retry() {
  try {
    const result = await api.retryTask(id.value);
    ElMessage.success(`已生成重试任务 ${result.taskId}`);
    router.push({ name: 'task-detail', params: { id: result.taskId }, query: { queued: '1' } });
  } catch (error) {
    ElMessage.error((error as Error).message);
  }
}

function backToList() {
  router.push({ name: 'tasks' });
}

watch(id, () => load());

onMounted(() => load());
onUnmounted(() => {
  if (timer) window.clearInterval(timer);
});
</script>

<template>
  <div v-loading="loading" class="detail-page">
    <div class="head-row">
      <div>
        <button class="link-btn back" type="button" @click="backToList">← 返回任务列表</button>
        <div class="detail-title">
          <span class="mono">{{ id }}</span>
          <StatusTag v-if="detail" :status="detail.status" />
        </div>
        <div class="muted detail-sub" v-if="detail">
          {{ typeLabel(detail.type) }} · {{ languageLabel(detail.language) }} · 创建于 {{ formatDateTime(detail.createdAt) }}
        </div>
      </div>
      <div class="head-actions">
        <el-button
          v-if="detail?.status === 'FAILED'"
          type="warning"
          plain
          :disabled="detail.retryCount >= 3"
          @click="retry"
        >
          重新执行（已重试 {{ detail.retryCount }} / 3）
        </el-button>
        <el-button @click="load()">刷新</el-button>
      </div>
    </div>

    <el-alert
      v-if="queued && detail?.status === 'PENDING'"
      class="banner"
      type="info"
      :closable="false"
      show-icon
      title="任务已进入队列，排队中"
      description="提交接口已返回 taskId，AI 处理在后台 worker 完成；本页每 3 秒自动刷新状态。"
    />

    <el-alert
      v-if="detail?.status === 'FAILED'"
      class="banner"
      type="error"
      :closable="false"
      show-icon
      :title="`任务执行失败（错误码 ${detail.errorCode || '—'}）`"
      :description="detail.errorMessage || '未知错误'"
    />

    <div v-if="detail" class="card meta-card">
      <div class="meta-grid">
        <div class="meta-item"><span class="meta-label">任务类型</span><span class="tag tag-type">{{ typeLabel(detail.type) }}</span></div>
        <div class="meta-item"><span class="meta-label">语言</span><span class="tag tag-lang">{{ languageLabel(detail.language) }}</span></div>
        <div class="meta-item"><span class="meta-label">输入模式</span><span>{{ detail.inputMode === 'diff' ? 'Diff 粘贴' : '纯文本粘贴' }}</span></div>
        <div class="meta-item"><span class="meta-label">耗时</span><span>{{ formatDuration(detail.durationMs) }}</span></div>
        <div class="meta-item"><span class="meta-label">Prompt Tokens</span><span>{{ detail.promptTokens ?? '—' }}</span></div>
        <div class="meta-item"><span class="meta-label">重试次数</span><span>{{ detail.retryCount }} / 3</span></div>
        <div class="meta-item"><span class="meta-label">开始时间</span><span class="muted">{{ formatDateTime(detail.startedAt) }}</span></div>
        <div class="meta-item"><span class="meta-label">完成时间</span><span class="muted">{{ formatDateTime(detail.finishedAt) }}</span></div>
      </div>

      <div class="timeline">
        <div v-for="step in detail.timeline" :key="step.key" class="timeline-step">
          <span class="timeline-dot" :class="{ done: step.done }" />
          <div class="timeline-label">{{ step.label }}</div>
          <div class="timeline-time">{{ step.at ? formatDateTime(step.at) : '待执行' }}</div>
        </div>
      </div>
    </div>

    <div v-if="detail?.result" class="card result-card">
      <div class="card-head">
        <div>
          <div class="card-title">
            {{ detail.type === 'UNIT_TEST' ? '生成的单测代码' : detail.type === 'BUG_SCAN' ? '缺陷扫描结果' : '评审问题清单' }}
          </div>
          <div class="card-hint">
            <span v-if="detail.type !== 'UNIT_TEST'">
              共 {{ issues.length }} 条问题（高危 {{ counts.high }} / 中危 {{ counts.medium }} / 低危 {{ counts.low }}）
              <template v-if="density !== null"> · 问题密度 {{ density }} / 千行</template>
            </span>
            <span v-else>按 Jest 三段式（正常 / 边界 / 异常）生成，可直接下载运行</span>
          </div>
        </div>
        <el-tag v-if="!detail.result.isStructured" type="warning" effect="plain" round size="small">非结构化输出</el-tag>
      </div>

      <el-alert
        v-if="!detail.result.isStructured"
        class="banner inner"
        type="warning"
        :closable="false"
        show-icon
        title="AI 返回内容无法解析为约定 JSON（已自动重试 1 次）"
        :description="`已完整保留模型原文，下游可用 rawOutput 人工排查。${detail.result.qualityFlag ?? ''}`"
      />

      <el-alert
        v-if="detail.result.isStructured && detail.result.qualityFlag"
        class="banner inner"
        type="info"
        :closable="false"
        show-icon
        title="质量兜底提示"
        :description="detail.result.qualityFlag"
      />

      <div class="card-pad">
        <template v-if="detail.type === 'UNIT_TEST'">
          <div v-if="unitFiles.length === 0" class="empty-box">本次未生成可用测试文件</div>
          <div v-for="file in unitFiles" :key="file.path" class="unit-file">
            <CodeBlock :code="file.content" :filename="file.path" downloadable max-height="520px" />
            <div class="unit-note muted">
              提示：把文件放到被测源码同目录（默认 import './index'），执行 <code>npm test</code> 即可运行。
            </div>
          </div>
        </template>

        <template v-else-if="detail.type === 'CODE_REVIEW'">
          <div class="issue-toolbar">
            <el-radio-group v-model="severity" size="small">
              <el-radio-button value="ALL">全部 {{ issues.length }}</el-radio-button>
              <el-radio-button value="high">高危 {{ counts.high }}</el-radio-button>
              <el-radio-button value="medium">中危 {{ counts.medium }}</el-radio-button>
              <el-radio-button value="low">低危 {{ counts.low }}</el-radio-button>
            </el-radio-group>
            <span v-if="droppedCount" class="muted drop-hint">已丢弃 {{ droppedCount }} 条无法定位的建议</span>
          </div>
          <div v-if="filteredIssues.length === 0" class="empty-box">该等级下没有发现问题</div>
          <IssueTable v-else :issues="filteredIssues" />
        </template>

        <template v-else>
          <div v-if="issues.length === 0" class="empty-box">本次未扫描到缺陷</div>
          <div v-else class="bug-groups">
            <div v-for="group in grouped" :key="group.level" class="bug-group">
              <div class="bug-group-head">
                <span class="tag" :class="`tag-${group.level}`">{{ group.label }}</span>
                <span class="muted">{{ group.issues.length }} 条</span>
              </div>
              <IssueTable v-if="group.issues.length" :issues="group.issues" />
              <div v-else class="empty-inline muted">无{{ group.label }}缺陷</div>
            </div>
          </div>
        </template>
      </div>
    </div>

    <div v-else-if="detail && !isActive" class="card card-pad">
      <div class="empty-box">该任务没有结果记录</div>
    </div>

    <el-collapse v-if="detail" class="raw-collapse">
      <el-collapse-item name="raw">
        <template #title>
          <span class="raw-title">原始输入代码（只读）</span>
        </template>
        <CodeBlock :code="detail.inputCode" :filename="`input.${detail.language}`" max-height="380px" />
      </el-collapse-item>
      <el-collapse-item v-if="detail.result && !detail.result.isStructured" name="model">
        <template #title>
          <span class="raw-title">模型原始输出（rawOutput）</span>
        </template>
        <CodeBlock :code="detail.result.rawOutput" filename="raw-output.txt" max-height="380px" />
      </el-collapse-item>
    </el-collapse>
  </div>
</template>

<style scoped>
.head-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 16px;
}

.back {
  font-size: 12.5px;
  color: var(--text-sub);
}

.detail-title {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 8px;
  font-size: 18px;
  font-weight: 600;
}

.detail-sub {
  margin-top: 4px;
  font-size: 12px;
}

.head-actions {
  display: flex;
  gap: 8px;
}

.banner {
  margin-bottom: 14px;
  border-radius: 10px;
}

.banner.inner {
  margin: 14px 22px 0;
}

.meta-card {
  margin-bottom: 16px;
  padding: 20px 22px;
}

.meta-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px 18px;
  padding-bottom: 18px;
  border-bottom: 1px dashed var(--line);
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
}

.meta-label {
  width: 96px;
  color: var(--text-muted);
  flex-shrink: 0;
}

.result-card {
  margin-bottom: 16px;
}

.issue-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}

.drop-hint {
  font-size: 12px;
}

.bug-groups {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.bug-group-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  font-size: 12px;
}

.empty-inline {
  padding: 10px 0;
  font-size: 12px;
}

.unit-file + .unit-file {
  margin-top: 16px;
}

.unit-note {
  margin-top: 8px;
  font-size: 12px;
}

.unit-note code {
  padding: 1px 5px;
  border-radius: 4px;
  background: #f1f5f9;
}

.raw-collapse {
  border: none;
  background: transparent;
}

.raw-collapse :deep(.el-collapse-item__header) {
  padding: 0 4px;
  background: transparent;
  border: none;
  font-size: 13px;
  color: var(--text-sub);
}

.raw-collapse :deep(.el-collapse-item__wrap) {
  background: transparent;
  border: none;
  padding: 10px 0 0;
}

.raw-title {
  font-size: 12.5px;
  color: var(--text-sub);
}

@media (max-width: 900px) {
  .meta-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .head-row {
    flex-direction: column;
  }
}
</style>
