<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import { api } from '@/api';
import type { Language, TaskType } from '@/api/types';
import { useKnowledgeStore } from '@/stores/knowledge';
import { parseDiffHunks } from '@/utils/diff';
import { SAMPLE_VUE_CODE } from '@/samples/bad-vue';

const router = useRouter();
const knowledge = useKnowledgeStore();

const MAX_CHARS = 20000;

const mode = ref<'paste' | 'diff'>('paste');
const code = ref('');
const type = ref<TaskType>('CODE_REVIEW');
const language = ref<Language>('vue');
const docIds = ref<string[]>([]);
const submitting = ref(false);
const truncated = ref(false);

const TYPE_OPTIONS = [
  { value: 'CODE_REVIEW' as TaskType, label: '代码评审', desc: '按团队规范检查安全 / 性能 / 规范问题' },
  { value: 'UNIT_TEST' as TaskType, label: '生成单测', desc: '输出可直接运行的 Jest 用例' },
  { value: 'BUG_SCAN' as TaskType, label: '缺陷扫描', desc: '按严重程度分组定位潜在 bug' },
];

const charCount = computed(() => code.value.length);
const hunks = computed(() => (mode.value === 'diff' ? parseDiffHunks(code.value) : []));
const canSubmit = computed(() => code.value.trim().length > 0 && !submitting.value);

function onInput(value: string) {
  if (value.length > MAX_CHARS) {
    code.value = value.slice(0, MAX_CHARS);
    truncated.value = true;
    ElMessage.warning('代码超过 20000 字符，已自动截断');
  }
}

function fillSample() {
  mode.value = 'paste';
  type.value = 'CODE_REVIEW';
  language.value = 'vue';
  code.value = SAMPLE_VUE_CODE;
}

async function submit() {
  if (!code.value.trim()) {
    ElMessage.warning('代码不能为空');
    return;
  }
  submitting.value = true;
  try {
    const result = await api.createTask({
      type: type.value,
      language: language.value,
      code: code.value,
      inputMode: mode.value,
      docIds: docIds.value,
    });
    ElMessage.success('任务已提交，正在排队');
    router.push({ name: 'task-detail', params: { id: result.taskId }, query: { queued: '1' } });
  } catch (error) {
    ElMessage.error((error as Error).message);
  } finally {
    submitting.value = false;
  }
}

onMounted(() => knowledge.load());
</script>

<template>
  <div class="submit-page">
    <div class="grid grid-2">
      <div class="card">
        <div class="card-head">
          <div>
            <div class="card-title">新建任务</div>
            <div class="card-hint">提交后立即返回 taskId，AI 处理在后台队列完成，不阻塞页面</div>
          </div>
          <el-tag effect="plain" round size="small">异步队列</el-tag>
        </div>

        <div class="card-pad">
          <el-form label-position="top">
            <el-form-item label="代码输入">
              <div class="mode-switch">
                <el-radio-group v-model="mode" size="small">
                  <el-radio-button value="paste">纯文本粘贴</el-radio-button>
                  <el-radio-button value="diff">Diff 粘贴</el-radio-button>
                </el-radio-group>
                <button class="link-btn" type="button" @click="fillSample">载入示例代码</button>
              </div>

              <el-input
                v-model="code"
                class="code-input"
                type="textarea"
                :rows="14"
                resize="vertical"
                :placeholder="
                  mode === 'paste'
                    ? '粘贴待评审的代码，例如 Vue3 单文件组件 / TypeScript 函数'
                    : '粘贴 git diff 内容，前端将按 @@ 切块预览（完整文本仍提交后端）'
                "
                @input="onInput"
              />

              <div class="input-meta">
                <span :class="{ 'over-limit': charCount > 18000 }">{{ charCount }} / 20000 字符</span>
                <span v-if="mode === 'diff'" class="muted">已解析 {{ hunks.length }} 个 @@ 块</span>
                <span v-if="truncated" class="warn">已触发截断</span>
              </div>

              <div v-if="mode === 'diff' && hunks.length === 0 && code.trim()" class="diff-warn">
                <el-icon><WarningFilled /></el-icon>
                <span>未检测到 @@ 块，请确认粘贴的是标准 diff（仍可提交，后端按纯文本处理）</span>
              </div>

              <div v-if="mode === 'diff' && hunks.length > 0" class="diff-list">
                <div v-for="(hunk, index) in hunks.slice(0, 8)" :key="index" class="diff-item">
                  <span class="mono">{{ hunk.header }}</span>
                  <span class="diff-stat"><i class="add">+{{ hunk.added }}</i><i class="del">-{{ hunk.removed }}</i></span>
                </div>
              </div>
            </el-form-item>

            <el-form-item label="任务类型">
              <div class="type-grid">
                <div
                  v-for="item in TYPE_OPTIONS"
                  :key="item.value"
                  class="type-card"
                  :class="{ active: type === item.value }"
                  @click="type = item.value"
                >
                  <div class="type-name">{{ item.label }}</div>
                  <div class="type-desc">{{ item.desc }}</div>
                </div>
              </div>
            </el-form-item>

            <div class="form-row">
              <el-form-item label="语言">
                <el-select v-model="language" style="width: 100%">
                  <el-option label="Vue" value="vue" />
                  <el-option label="TypeScript" value="ts" />
                  <el-option label="JavaScript" value="js" />
                </el-select>
              </el-form-item>
              <el-form-item label="关联规范集（不选则使用全部规范）">
                <el-select
                  v-model="docIds"
                  multiple
                  collapse-tags
                  collapse-tags-tooltip
                  placeholder="选择参与 RAG 检索的规范文档"
                  :loading="knowledge.loading"
                  style="width: 100%"
                >
                  <el-option v-for="option in knowledge.options" :key="option.value" :label="option.label" :value="option.value" />
                </el-select>
              </el-form-item>
            </div>

            <el-button type="primary" size="large" :disabled="!canSubmit" :loading="submitting" class="submit-btn" @click="submit">
              提交任务
            </el-button>
            <div class="submit-hint">提交后自动跳转任务详情页，状态先显示「排队中」</div>
          </el-form>
        </div>
      </div>

      <div class="side-col">
        <div class="card card-pad">
          <div class="section-title">规范知识库 <span>RAG 检索源</span></div>
          <div class="kb-stat">
            <div><div class="kb-value">{{ knowledge.docs.length }}</div><div class="muted">文档</div></div>
            <div><div class="kb-value">{{ knowledge.totalChunks }}</div><div class="muted">规范切片</div></div>
          </div>
          <div class="kb-list">
            <div v-for="doc in knowledge.docs.slice(0, 4)" :key="doc.id" class="kb-item">
              <span class="kb-dot" />
              <span class="kb-title">{{ doc.title }}</span>
              <span class="muted mono">{{ doc.chunkCount }} 块</span>
            </div>
            <div v-if="knowledge.docs.length === 0" class="empty-box">暂无规范文档，上传后评审结果会带规范引用</div>
          </div>
          <router-link to="/knowledge" class="kb-link">管理知识库 →</router-link>
        </div>

        <div class="card card-pad">
          <div class="section-title">提交须知</div>
          <ul class="tips">
            <li>任务写入队列后由 worker 消费，默认并发 2，队列上限 100。</li>
            <li>单任务 AI 调用超时 90s，超时置为失败并记录原因。</li>
            <li>失败任务最多可重试 3 次，每次生成新记录并保留旧记录。</li>
            <li>评审结果会丢弃「定位不到代码位置」的建议，并计算问题密度。</li>
            <li>单次输入上限 20000 字符，超出前端自动截断。</li>
          </ul>
        </div>

        <div class="card card-pad">
          <div class="section-title">快速上手</div>
          <ol class="tips">
            <li>点「载入示例代码」自动填入一段含典型规范问题的组件，直接提交即可。</li>
            <li>评审完成后在详情页查看问题等级、行号定位与规范引用。</li>
            <li>切到「生成单测」再提交一次，下载 .test.ts 后可直接跑 Jest。</li>
            <li>看板聚合近 14 天任务量、问题类型占比与语言分布。</li>
          </ol>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.mode-switch {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  margin-bottom: 10px;
}

.code-input :deep(textarea) {
  font-family: 'JetBrains Mono', Consolas, monospace;
  font-size: 12.5px;
  line-height: 1.6;
  background: #fbfcfe;
}

.input-meta {
  display: flex;
  gap: 14px;
  align-items: center;
  width: 100%;
  margin-top: 6px;
  font-size: 12px;
  color: var(--text-sub);
}

.over-limit {
  color: var(--warning);
}

.warn {
  color: var(--warning);
}

.diff-warn {
  display: flex;
  gap: 6px;
  align-items: center;
  width: 100%;
  margin-top: 8px;
  padding: 8px 10px;
  border-radius: 8px;
  font-size: 12px;
  color: #b45309;
  background: #fffbeb;
  border: 1px solid #fde68a;
}

.diff-list {
  width: 100%;
  margin-top: 10px;
  border: 1px solid var(--line);
  border-radius: 10px;
  overflow: hidden;
}

.diff-item {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  padding: 7px 12px;
  font-size: 12px;
  background: #fbfcfe;
  border-bottom: 1px solid var(--line);
}

.diff-item:last-child {
  border-bottom: none;
}

.diff-stat i {
  font-style: normal;
  margin-left: 8px;
}

.add {
  color: var(--success);
}

.del {
  color: var(--danger);
}

.type-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
  width: 100%;
}

.type-card {
  padding: 12px 12px 11px;
  border: 1px solid var(--line);
  border-radius: 10px;
  cursor: pointer;
  transition: all 0.16s ease;
  background: #fff;
}

.type-card:hover {
  border-color: #c7d2fe;
}

.type-card.active {
  border-color: var(--brand);
  background: var(--brand-soft);
  box-shadow: 0 0 0 2px rgba(79, 70, 229, 0.12);
}

.type-name {
  font-size: 13px;
  font-weight: 600;
}

.type-desc {
  margin-top: 4px;
  font-size: 11.5px;
  line-height: 1.5;
  color: var(--text-muted);
}

.form-row {
  display: grid;
  grid-template-columns: 160px minmax(0, 1fr);
  gap: 16px;
}

.submit-btn {
  width: 100%;
  margin-top: 4px;
}

.submit-hint {
  margin-top: 8px;
  text-align: center;
  font-size: 12px;
  color: var(--text-muted);
}

.side-col {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.kb-stat {
  display: flex;
  gap: 36px;
  padding: 6px 0 14px;
  border-bottom: 1px dashed var(--line);
}

.kb-value {
  font-size: 24px;
  font-weight: 650;
}

.kb-list {
  margin: 12px 0;
}

.kb-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 0;
  font-size: 12.5px;
  border-bottom: 1px dashed #f0f2f7;
}

.kb-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #a5b4fc;
}

.kb-title {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.kb-link {
  font-size: 12.5px;
  color: var(--brand);
  text-decoration: none;
}

.tips {
  margin: 0;
  padding-left: 18px;
  font-size: 12.5px;
  line-height: 1.9;
  color: var(--text-sub);
}

@media (max-width: 900px) {
  .form-row {
    grid-template-columns: minmax(0, 1fr);
  }
  .type-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
