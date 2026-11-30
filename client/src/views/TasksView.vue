<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import { api } from '@/api';
import type { TaskListItem, TaskStatus } from '@/api/types';
import StatusTag from '@/components/StatusTag.vue';
import { formatDateTime, formatDuration, languageLabel, typeLabel } from '@/utils/format';

const router = useRouter();

const status = ref<'ALL' | TaskStatus>('ALL');
const page = ref(1);
const size = ref(10);
const rows = ref<TaskListItem[]>([]);
const total = ref(0);
const loading = ref(false);
let timer: number | null = null;

const hasActive = computed(() => rows.value.some((row) => row.status === 'PENDING' || row.status === 'RUNNING'));

async function load(silent = false) {
  if (!silent) loading.value = true;
  try {
    const result = await api.listTasks({
      status: status.value === 'ALL' ? undefined : status.value,
      page: page.value,
      size: size.value,
    });
    rows.value = result.list;
    total.value = result.total;
  } catch (error) {
    ElMessage.error((error as Error).message);
  } finally {
    if (!silent) loading.value = false;
  }
  syncPolling();
}

/** 只有存在待执行 / 执行中任务时才轮询，全部终态后自动停止（P2 要求） */
function syncPolling() {
  if (timer) {
    window.clearInterval(timer);
    timer = null;
  }
  if (hasActive.value) {
    timer = window.setInterval(() => load(true), 3000);
  }
}

function goDetail(id: string) {
  router.push({ name: 'task-detail', params: { id } });
}

async function retry(row: TaskListItem) {
  try {
    const result = await api.retryTask(row.id);
    ElMessage.success(`已生成新任务 ${result.taskId}`);
    router.push({ name: 'task-detail', params: { id: result.taskId }, query: { queued: '1' } });
  } catch (error) {
    ElMessage.error((error as Error).message);
  }
}

async function remove(row: TaskListItem) {
  try {
    await ElMessageBox.confirm(`确认删除任务 ${row.id}？结果将一并删除且不可恢复。`, '删除任务', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消',
    });
  } catch {
    return;
  }
  try {
    await api.deleteTask(row.id);
    ElMessage.success('已删除');
    await load();
  } catch (error) {
    ElMessage.error((error as Error).message);
  }
}

watch(status, () => {
  if (page.value !== 1) page.value = 1;
  else load();
});
watch(page, () => load());

onMounted(() => load());
onUnmounted(() => {
  if (timer) window.clearInterval(timer);
});
</script>

<template>
  <div class="tasks-page">
    <div class="card">
      <div class="card-head">
        <div>
          <div class="card-title">任务列表</div>
          <div class="card-hint">
            共 {{ total }} 条 ·
            <span v-if="hasActive" class="polling">轮询中（每 3 秒）</span>
            <span v-else class="muted">全部终态，已停止轮询</span>
          </div>
        </div>
        <div class="filters">
          <el-radio-group v-model="status" size="small">
            <el-radio-button value="ALL">全部</el-radio-button>
            <el-radio-button value="PENDING">待执行</el-radio-button>
            <el-radio-button value="RUNNING">执行中</el-radio-button>
            <el-radio-button value="SUCCESS">成功</el-radio-button>
            <el-radio-button value="FAILED">失败</el-radio-button>
          </el-radio-group>
          <el-button size="small" @click="load()">刷新</el-button>
        </div>
      </div>

      <div class="card-pad">
        <el-table v-loading="loading" :data="rows" stripe>
          <el-table-column label="任务 ID" width="228">
            <template #default="{ row }">
              <span class="mono id-cell">{{ row.id }}</span>
            </template>
          </el-table-column>
          <el-table-column label="类型" width="112">
            <template #default="{ row }">
              <span class="tag tag-type">{{ typeLabel(row.type) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="语言" width="104">
            <template #default="{ row }">
              <span class="tag tag-lang">{{ languageLabel(row.language) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="状态" width="108">
            <template #default="{ row }">
              <StatusTag :status="row.status" />
            </template>
          </el-table-column>
          <el-table-column label="问题" width="104">
            <template #default="{ row }">
              <span>{{ row.issueCount }}</span>
              <span v-if="row.severityHigh" class="high-count">高危 {{ row.severityHigh }}</span>
            </template>
          </el-table-column>
          <el-table-column label="创建时间" width="172">
            <template #default="{ row }">
              <span class="muted">{{ formatDateTime(row.createdAt) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="耗时" width="94">
            <template #default="{ row }">
              <span class="muted">{{ formatDuration(row.durationMs) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="操作" min-width="196">
            <template #default="{ row }">
              <el-button link type="primary" size="small" @click="goDetail(row.id)">查看详情</el-button>
              <el-button
                link
                type="warning"
                size="small"
                :disabled="row.status !== 'FAILED'"
                @click="retry(row)"
              >
                重新执行
              </el-button>
              <el-button
                link
                type="danger"
                size="small"
                :disabled="row.status === 'PENDING' || row.status === 'RUNNING'"
                @click="remove(row)"
              >
                删除
              </el-button>
            </template>
          </el-table-column>
          <template #empty>
            <div class="empty-box">暂无任务，去「提交任务」创建第一条评审</div>
          </template>
        </el-table>

        <div class="pager">
          <span class="muted">共 {{ total }} 条</span>
          <el-pagination
            layout="prev, pager, next"
            :total="total"
            :page-size="size"
            :current-page="page"
            @current-change="(value: number) => (page = value)"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.filters {
  display: flex;
  align-items: center;
  gap: 10px;
}

.polling {
  color: var(--brand);
}

.id-cell {
  color: #374151;
}

.high-count {
  margin-left: 6px;
  font-size: 11.5px;
  color: var(--danger);
}

.pager {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 14px;
  font-size: 12px;
}

@media (max-width: 1180px) {
  .card-head {
    flex-direction: column;
    align-items: flex-start;
  }
  .filters {
    flex-wrap: wrap;
  }
}
</style>
