<script setup lang="ts">
withDefaults(
  defineProps<{
    label: string;
    value: string | number;
    hint?: string;
    accent?: string;
  }>(),
  { hint: '', accent: '#4f46e5' },
);
</script>

<template>
  <div class="stat">
    <div class="stat-label">{{ label }}</div>
    <div class="stat-value">{{ value }}</div>
    <div class="stat-hint">{{ hint }}</div>
    <span class="stat-accent" :style="{ background: accent }" />
  </div>
</template>
