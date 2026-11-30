<script setup lang="ts">
import { computed } from 'vue';

const props = defineProps<{ status: string }>();

const MAP: Record<string, { label: string; cls: string }> = {
  PENDING: { label: '待执行', cls: 'tag-pending' },
  RUNNING: { label: '执行中', cls: 'tag-running' },
  SUCCESS: { label: '成功', cls: 'tag-success' },
  FAILED: { label: '失败', cls: 'tag-failed' },
};

const info = computed(() => MAP[props.status] ?? { label: props.status, cls: 'tag-pending' });
</script>

<template>
  <span class="tag" :class="info.cls">
    <span class="dot" :class="{ pulsing: status === 'RUNNING' }" />
    {{ info.label }}
  </span>
</template>

<style scoped>
.dot {
  width: 6px;
  height: 6px;
  margin-right: 5px;
  border-radius: 50%;
  background: currentColor;
  display: inline-block;
  opacity: 0.85;
}

.pulsing {
  animation: pulse 1.2s ease-in-out infinite;
}

@keyframes pulse {
  0%,
  100% {
    opacity: 0.25;
  }
  50% {
    opacity: 1;
  }
}
</style>
