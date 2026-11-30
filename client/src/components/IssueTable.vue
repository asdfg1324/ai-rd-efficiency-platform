<script setup lang="ts">
import type { ReviewIssue } from '@/api/types';
import { severityLabel } from '@/utils/format';

defineProps<{ issues: ReviewIssue[] }>();
</script>

<template>
  <el-table :data="issues" size="small" stripe :row-key="(row: ReviewIssue) => `${row.location}-${row.issue}`">
    <el-table-column label="等级" width="88">
      <template #default="{ row }">
        <span class="tag" :class="`tag-${row.severity}`">{{ severityLabel(row.severity) }}</span>
      </template>
    </el-table-column>
    <el-table-column prop="location" label="位置" width="104">
      <template #default="{ row }">
        <span class="mono">{{ row.location }}</span>
      </template>
    </el-table-column>
    <el-table-column prop="category" label="类型" width="88" />
    <el-table-column label="问题描述" min-width="240">
      <template #default="{ row }">{{ row.issue }}</template>
    </el-table-column>
    <el-table-column label="修改建议" min-width="240">
      <template #default="{ row }">{{ row.suggestion }}</template>
    </el-table-column>
    <el-table-column label="规范引用" min-width="220">
      <template #default="{ row }">
        <span class="rule">{{ row.ruleRef || '—' }}</span>
      </template>
    </el-table-column>
  </el-table>
</template>

<style scoped>
.rule {
  font-size: 12px;
  color: #6b7280;
  line-height: 1.5;
}
</style>
