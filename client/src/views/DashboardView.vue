<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import * as echarts from 'echarts';
import { ElMessage } from 'element-plus';
import { api } from '@/api';
import type { DashboardSummary } from '@/api/types';
import StatCard from '@/components/StatCard.vue';
import { formatDuration } from '@/utils/format';

const range = ref('7d');
const summary = ref<DashboardSummary | null>(null);
const loading = ref(true);

const trendRef = ref<HTMLDivElement>();
const pieRef = ref<HTMLDivElement>();
const barRef = ref<HTMLDivElement>();

let charts: echarts.ECharts[] = [];

async function load() {
  loading.value = true;
  try {
    summary.value = await api.getDashboard(range.value);
  } catch (error) {
    ElMessage.error((error as Error).message);
  } finally {
    loading.value = false;
  }
}

function renderTrend() {
  if (!trendRef.value || !summary.value) return;
  const chart = echarts.getInstanceByDom(trendRef.value) ?? echarts.init(trendRef.value);
  chart.setOption({
    grid: { left: 36, right: 18, top: 24, bottom: 26 },
    tooltip: { trigger: 'axis' },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: summary.value.trend.map((item) => item.date),
      axisLine: { lineStyle: { color: '#e5e7eb' } },
      axisLabel: { color: '#9aa3b2', fontSize: 11 },
    },
    yAxis: {
      type: 'value',
      minInterval: 1,
      splitLine: { lineStyle: { color: '#f0f2f7' } },
      axisLabel: { color: '#9aa3b2', fontSize: 11 },
    },
    series: [
      {
        name: '任务量',
        type: 'line',
        smooth: true,
        symbolSize: 6,
        data: summary.value.trend.map((item) => item.count),
        lineStyle: { color: '#4f46e5', width: 2 },
        itemStyle: { color: '#4f46e5' },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: 'rgba(79,70,229,0.22)' },
            { offset: 1, color: 'rgba(79,70,229,0.02)' },
          ]),
        },
      },
    ],
  } as any);
  if (!charts.includes(chart)) charts.push(chart);
}

function renderPie() {
  if (!pieRef.value || !summary.value) return;
  const chart = echarts.getInstanceByDom(pieRef.value) ?? echarts.init(pieRef.value);
  const palette = ['#4f46e5', '#0ea5e9', '#f59e0b', '#ef4444'];
  chart.setOption({
    tooltip: { trigger: 'item', formatter: '{b}：{c} 条（{d}%）' },
    legend: { bottom: 0, icon: 'circle', itemWidth: 8, itemHeight: 8, textStyle: { color: '#6b7280', fontSize: 11 } },
    color: palette,
    series: [
      {
        type: 'pie',
        radius: ['42%', '66%'],
        center: ['50%', '46%'],
        avoidLabelOverlap: true,
        itemStyle: { borderColor: '#fff', borderWidth: 2, borderRadius: 6 },
        label: { show: false },
        emphasis: { label: { show: true, fontWeight: 600, formatter: '{b}\n{c}' } },
        data: summary.value.category,
      },
    ],
  } as any);
  if (!charts.includes(chart)) charts.push(chart);
}

function renderBar() {
  if (!barRef.value || !summary.value) return;
  const chart = echarts.getInstanceByDom(barRef.value) ?? echarts.init(barRef.value);
  const names = summary.value.language.map((item) => item.name);
  chart.setOption({
    grid: { left: 44, right: 18, top: 24, bottom: 26 },
    tooltip: { trigger: 'axis' },
    xAxis: {
      type: 'category',
      data: names,
      axisLine: { lineStyle: { color: '#e5e7eb' } },
      axisLabel: { color: '#6b7280', fontSize: 11 },
    },
    yAxis: {
      type: 'value',
      minInterval: 1,
      splitLine: { lineStyle: { color: '#f0f2f7' } },
      axisLabel: { color: '#9aa3b2', fontSize: 11 },
    },
    series: [
      {
        type: 'bar',
        barWidth: 26,
        data: summary.value.language.map((item) => item.value),
        itemStyle: {
          borderRadius: [6, 6, 0, 0],
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: '#6366f1' },
            { offset: 1, color: '#a5b4fc' },
          ]),
        },
      },
    ],
  } as any);
  if (!charts.includes(chart)) charts.push(chart);
}

function renderAll() {
  renderTrend();
  renderPie();
  renderBar();
}

function resize() {
  charts.forEach((chart) => chart.resize());
}

watch(range, async () => {
  await load();
  await nextTick();
  renderAll();
});

onMounted(async () => {
  await load();
  await nextTick();
  renderAll();
  window.addEventListener('resize', resize);
});

onUnmounted(() => {
  window.removeEventListener('resize', resize);
  charts.forEach((chart) => chart.dispose());
  charts = [];
});
</script>

<template>
  <div v-loading="loading" class="dashboard-page">
    <div class="board-head">
      <div class="section-title">核心指标 <span>数据来自 SQL 聚合，页面刷新不触发 AI</span></div>
      <el-radio-group v-model="range" size="small">
        <el-radio-button value="7d">近 7 天</el-radio-button>
        <el-radio-button value="14d">近 14 天</el-radio-button>
        <el-radio-button value="30d">近 30 天</el-radio-button>
      </el-radio-group>
    </div>

    <div class="grid grid-4 stats">
      <StatCard
        label="任务数"
        :value="summary?.cards.taskCount ?? 0"
        hint="统计窗口内提交的任务总量"
        accent="#4f46e5"
      />
      <StatCard
        label="成功率"
        :value="`${summary?.cards.successRate ?? 0}%`"
        hint="成功 /（成功 + 失败），不含排队中"
        accent="#16a34a"
      />
      <StatCard
        label="平均耗时"
        :value="formatDuration(summary?.cards.avgDurationMs ?? 0)"
        hint="仅统计成功任务的 duration_ms"
        accent="#0ea5e9"
      />
      <StatCard
        label="AI 拦截问题数"
        :value="summary?.cards.blockedIssueCount ?? 0"
        :hint="`其中高危 ${summary?.cards.highSeverityCount ?? 0} 条`"
        accent="#f59e0b"
      />
    </div>

    <div class="grid charts">
      <div class="card chart-card wide">
        <div class="card-head">
          <div>
            <div class="card-title">近 14 天任务量趋势</div>
            <div class="card-hint">按 created_at 每日聚合</div>
          </div>
        </div>
        <div ref="trendRef" class="chart-body" />
      </div>

      <div class="card chart-card">
        <div class="card-head">
          <div>
            <div class="card-title">问题类型占比</div>
            <div class="card-hint">规范 / 性能 / 安全 / 潜在 bug</div>
          </div>
        </div>
        <div ref="pieRef" class="chart-body" />
      </div>

      <div class="card chart-card">
        <div class="card-head">
          <div>
            <div class="card-title">按语言的任务分布</div>
            <div class="card-hint">js / ts / vue</div>
          </div>
        </div>
        <div ref="barRef" class="chart-body" />
      </div>

      <div class="card card-pad note-card">
        <div class="section-title">看板口径</div>
        <ul class="notes">
          <li>任务数：统计窗口内新建任务，含排队中与失败。</li>
          <li>成功率：只计算已终态任务，排除 PENDING / RUNNING。</li>
          <li>平均耗时：仅取 SUCCESS 任务的 duration_ms。</li>
          <li>拦截问题数：task_result.issue_count 求和，高危数来自 severity_high。</li>
          <li>趋势固定展示近 14 天，与上方时间窗口相互独立。</li>
        </ul>
      </div>
    </div>
  </div>
</template>

<style scoped>
.board-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}

.stats {
  margin-bottom: 18px;
}

.charts {
  grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
}

.chart-card {
  display: flex;
  flex-direction: column;
}

.chart-card.wide {
  grid-column: 1 / -1;
}

.chart-body {
  width: 100%;
  height: 280px;
  padding: 6px 6px 10px;
}

.note-card {
  grid-column: 1 / -1;
}

.notes {
  margin: 0;
  padding-left: 18px;
  font-size: 12.5px;
  line-height: 1.9;
  color: var(--text-sub);
}

@media (max-width: 1180px) {
  .charts {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
