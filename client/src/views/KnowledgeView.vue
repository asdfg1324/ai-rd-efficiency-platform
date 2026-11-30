<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import type { UploadFile } from 'element-plus';
import { api } from '@/api';
import type { KnowledgeDoc } from '@/api/types';
import { formatDateTime } from '@/utils/format';
import { useKnowledgeStore } from '@/stores/knowledge';

const store = useKnowledgeStore();
const selectedFile = ref<File | null>(null);
const title = ref('');
const lang = ref('');
const uploading = ref(false);

function handleChange(uploadFile: UploadFile) {
  selectedFile.value = (uploadFile.raw as File) ?? null;
  if (!title.value && uploadFile.name) {
    title.value = uploadFile.name.replace(/\.(md|txt)$/i, '');
  }
}

async function submitUpload() {
  if (!selectedFile.value) {
    ElMessage.warning('请选择 .md / .txt 规范文档');
    return;
  }
  uploading.value = true;
  try {
    const result = await api.uploadKnowledge(selectedFile.value, { title: title.value, lang: lang.value });
    ElMessage.success(`上传成功，切分为 ${result.chunkCount} 个片段并完成向量化`);
    selectedFile.value = null;
    title.value = '';
    await store.load(true);
  } catch (error) {
    ElMessage.error((error as Error).message);
  } finally {
    uploading.value = false;
  }
}

async function remove(doc: KnowledgeDoc) {
  try {
    await ElMessageBox.confirm(`确认删除规范《${doc.title}》？其切片将不再参与 RAG 检索。`, '删除规范', {
      type: 'warning',
      confirmButtonText: '删除',
      cancelButtonText: '取消',
    });
  } catch {
    return;
  }
  try {
    await store.remove(doc.id);
    ElMessage.success('已删除');
  } catch (error) {
    ElMessage.error((error as Error).message);
  }
}

onMounted(() => store.load());
</script>

<template>
  <div class="knowledge-page">
    <div class="grid grid-2">
      <div class="card">
        <div class="card-head">
          <div>
            <div class="card-title">规范文档</div>
            <div class="card-hint">共 {{ store.docs.length }} 篇 · {{ store.totalChunks }} 个切片（500 字 / 重叠 50）</div>
          </div>
          <el-button size="small" @click="store.load(true)">刷新</el-button>
        </div>
        <div class="card-pad">
          <el-table v-loading="store.loading" :data="store.docs">
            <el-table-column label="标题" min-width="180">
              <template #default="{ row }">
                <div class="doc-title">{{ row.title }}</div>
                <div class="muted mono doc-file">{{ row.fileName }}</div>
              </template>
            </el-table-column>
            <el-table-column label="语言" width="88">
              <template #default="{ row }">
                <span class="tag tag-lang">{{ row.lang || '通用' }}</span>
              </template>
            </el-table-column>
            <el-table-column label="切片" width="76">
              <template #default="{ row }">{{ row.chunkCount }}</template>
            </el-table-column>
            <el-table-column label="上传时间" width="160">
              <template #default="{ row }">
                <span class="muted">{{ formatDateTime(row.createdAt) }}</span>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="76">
              <template #default="{ row }">
                <el-button link type="danger" size="small" @click="remove(row)">删除</el-button>
              </template>
            </el-table-column>
            <template #empty>
              <div class="empty-box">还没有规范文档，上传后评审结果才会带规范引用</div>
            </template>
          </el-table>
        </div>
      </div>

      <div class="side-col">
        <div class="card card-pad">
          <div class="section-title">上传规范</div>
          <el-upload
            drag
            :auto-upload="false"
            :limit="1"
            accept=".md,.txt"
            :on-change="handleChange"
            :on-exceed="() => ElMessage.warning('一次只上传一篇，请先移除已选文件')"
          >
            <el-icon class="upload-icon"><UploadFilled /></el-icon>
            <div class="upload-text">拖拽 .md / .txt 到此处，或点击选择</div>
            <div class="upload-hint">单文件 ≤ 2MB，UTF-8 编码</div>
          </el-upload>

          <el-form label-position="top" class="upload-form">
            <el-form-item label="文档标题（可选）">
              <el-input v-model="title" placeholder="默认使用文件名" maxlength="60" />
            </el-form-item>
            <el-form-item label="适用语言（可选）">
              <el-select v-model="lang" placeholder="通用（不限语言）" clearable style="width: 100%">
                <el-option label="Vue" value="vue" />
                <el-option label="TypeScript" value="ts" />
                <el-option label="JavaScript" value="js" />
              </el-select>
            </el-form-item>
          </el-form>

          <el-button type="primary" :loading="uploading" :disabled="!selectedFile" class="upload-btn" @click="submitUpload">
            上传并向量化
          </el-button>
        </div>

        <div class="card card-pad">
          <div class="section-title">处理流程</div>
          <ol class="steps">
            <li>解析文本并按 500 字切块，块间保留 50 字重叠，避免规范被截断。</li>
            <li>本地哈希向量化（256 维，L2 归一化），vector_id 指向切片记录。</li>
            <li>评审时按「语言 + 任务类型 + 代码特征」召回 Top 5 片段拼进 prompt。</li>
            <li>模型输出的 ruleRef 必须引用片段原文，定位不到的建议会被质量兜底丢弃。</li>
          </ol>
          <div class="notice">
            <el-icon><InfoFilled /></el-icon>
            <span>V1.0 使用库内轻量向量，接口已抽象为 VectorStore，可平滑替换 pgvector / Chroma。</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.doc-title {
  font-size: 13px;
  font-weight: 500;
}

.doc-file {
  margin-top: 2px;
  font-size: 11px;
  color: var(--text-muted);
}

.side-col {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.upload-icon {
  font-size: 30px;
  color: #a5b4fc;
}

.upload-text {
  margin-top: 4px;
  font-size: 13px;
  color: var(--text-sub);
}

.upload-hint {
  margin-top: 2px;
  font-size: 11.5px;
  color: var(--text-muted);
}

.upload-form {
  margin-top: 16px;
}

.upload-btn {
  width: 100%;
}

.steps {
  margin: 0 0 14px;
  padding-left: 18px;
  font-size: 12.5px;
  line-height: 1.9;
  color: var(--text-sub);
}
</style>
