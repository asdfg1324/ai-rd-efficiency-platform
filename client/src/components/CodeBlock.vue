<script setup lang="ts">
import { computed, ref } from 'vue';
import { ElMessage } from 'element-plus';

const props = withDefaults(
  defineProps<{
    code: string;
    filename?: string;
    downloadable?: boolean;
    showLineNumbers?: boolean;
    maxHeight?: string;
  }>(),
  { filename: '', downloadable: false, showLineNumbers: true, maxHeight: '420px' },
);

const lines = computed(() => String(props.code ?? '').split('\n'));

async function copy() {
  try {
    await navigator.clipboard.writeText(props.code);
    ElMessage.success('已复制到剪贴板');
  } catch {
    ElMessage.warning('浏览器不支持自动复制，请手动选中复制');
  }
}

function download() {
  const blob = new Blob([props.code], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = props.filename || 'code.ts';
  anchor.click();
  URL.revokeObjectURL(url);
}
</script>

<template>
  <div class="code-block">
    <div class="code-bar">
      <span class="code-file">{{ filename || '代码' }}</span>
      <div class="code-actions">
        <el-button size="small" @click="copy">复制</el-button>
        <el-button v-if="downloadable" size="small" @click="download">下载</el-button>
      </div>
    </div>
    <pre class="code-pre" :style="{ maxHeight }"><template v-for="(line, index) in lines" :key="index"><span v-if="showLineNumbers" class="ln">{{ index + 1 }}</span>{{ line }}{{ '\n' }}</template></pre>
  </div>
</template>
