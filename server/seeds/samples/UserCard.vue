<template>
  <div class="user-card">
    <h3>{{ user.name }}</h3>
    <!-- 问题 1：v-html 直接渲染接口返回的 bio，存在 XSS 风险 -->
    <div class="bio" v-html="user.bio"></div>

    <!-- 问题 2：v-for 未绑定 :key -->
    <span v-for="tag in tags" class="tag">{{ tag }}</span>

    <button @click="loadProfile">刷新</button>
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'

const props = defineProps<{ userId: string }>()
const user = ref<any>({ name: '', bio: '' })
const tags = ref<string[]>([])
var count = 0

// 问题 3：deep 侦听大对象，开销明显
watch(
  () => props.userId,
  () => {
    loadProfile()
  },
  { deep: true }
)

export function loadProfile(): void {
  var token = localStorage.getItem('accessToken')
  fetch('/api/profile?userId=' + props.userId + '&token=' + token)
    .then((res) => res.json())
    .then((data) => {
      // 问题 4：直接操作 DOM 并写 innerHTML
      document.getElementById('bio')!.innerHTML = data.bio
      console.log('profile loaded', data)
    })
}

// 问题 5：eval 执行 URL 片段，等价于远程代码执行入口
export function runHashCommand(): void {
  eval(location.hash.slice(1))
}
</script>
