# AI 研发效能平台（代码评审 + 自动自测 AI 工具）V1.0

面向企业研发团队的内部 AI 提效系统：开发者把代码粘进来，平台异步排队调用大模型，自动完成**代码评审**、**Jest 单测生成**、**缺陷扫描**，把结果结构化落库，并沉淀团队规范（RAG 检索）与研发质量数据（看板）。

V1.0 的目标不是"做一个聊天框"，而是跑通一条可回溯、可度量、可重试的工程闭环：

```
提交代码 → 写库 + 入队（<200ms 返回）→ worker 消费（并发 2）→ RAG 召回规范 Top5
        → 组装 prompt → 大模型 → 严格 JSON 校验 → 质量兜底 → 结果落库
        → 前端轮询 3s → 详情页展示 / 看板聚合
```

## 技术栈

| 层 | 选型 |
| --- | --- |
| 前端 | Vue3 + Vite + Element Plus + ECharts + Pinia + Vue Router + Axios |
| 后端 | NestJS 11 + TypeScript + Prisma 6 + MySQL / SQLite + Redis |
| AI 核心 | OpenAI 兼容大模型接口 + 轻量 RAG（本地哈希向量，可替换 pgvector / Chroma）+ 异步任务队列 |
| 测试 | Jest + ts-jest（单元 60 例）、supertest（E2E 9 例）、冒烟脚本（真实 HTTP 闭环） |

## 页面清单（4 + 1）

| 页码 | 路由 | 关键能力 |
| --- | --- | --- |
| P1 | `/submit` | 纯文本 / Diff 两种粘贴模式，任务类型、语言、规范集多选；提交立即返回 taskId，不阻塞等 AI |
| P2 | `/tasks` | 状态筛选、分页；存在 PENDING / RUNNING 任务时每 3 秒轮询，全部终态自动停止 |
| P3 | `/tasks/:id` | 元信息 + 状态时间线；评审问题表（等级 / 行号 / 描述 / 建议 / 规范引用）、单测代码块（可复制可下载）、缺陷按等级分组；失败态显示 errorMessage 并可重试 |
| P4 | `/dashboard` | 4 张指标卡 + 近 14 天折线 + 问题类型饼图 + 语言柱状图，全部来自 SQL 聚合 |
| 补充 | `/knowledge` | 上传 `.md/.txt` 规范文档，自动切块（500 字 / 重叠 50）并向量化；评审时按「语言 + 任务类型」召回 Top 5 |

> `/knowledge` 是规格书 FR-09 的必要载体（上传规范是评审质量的前提），因此比原页面清单多一页。

## 界面预览

本地跑起来后的实际页面（截图取自 `docs/screenshots/`）。

**提交任务**：粘贴区 + 任务类型 + 语言 + 规范集多选，右侧实时显示知识库文档与切片数。

<img src="docs/screenshots/01-submit.png" width="880" />

**任务详情（代码评审）**：11 条问题，3 高危 / 5 中危 / 3 低危，每条带行号定位、修改建议与引用到的规范原文。

<img src="docs/screenshots/03-detail.png" width="880" />

**任务列表**：状态筛选、问题数 + 高危数、耗时；只在存在未终态任务时轮询。

<img src="docs/screenshots/02-tasks.png" width="880" />

**效能看板**：4 张指标卡 + 14 天趋势折线 + 问题类型饼图 + 语言柱状图。

<img src="docs/screenshots/04-dashboard.png" width="880" />

**规范知识库**：上传 `.md/.txt` 自动切块向量化，评审时按语言 + 任务类型召回 Top 5。

<img src="docs/screenshots/05-knowledge.png" width="880" />

## 目录结构

```
.
├── client/                    # Vue3 前端
│   ├── src/api/               # Axios 封装 + 类型定义（统一解包 {code,data,message}）
│   ├── src/components/        # StatusTag / StatCard / CodeBlock / IssueTable
│   ├── src/stores/            # Pinia：知识库
│   ├── src/views/             # Submit / Tasks / TaskDetail / Dashboard / Knowledge
│   └── vite.config.ts         # /api 代理到 3000，大依赖分包
├── server/                    # NestJS 后端
│   ├── prisma/
│   │   ├── schema.prisma          # MySQL 8 生产 schema（enum + 原生类型 + Json）
│   │   └── schema.sqlite.prisma   # 本地开发用 SQLite schema（字段与生产一一对应）
│   ├── seeds/                 # 4 份团队规范 + 内置示例组件 UserCard.vue
│   ├── scripts/smoke.sh       # 真实 HTTP 闭环冒烟（上传→提交→轮询→看板）
│   ├── src/
│   │   ├── tasks/             # 提交 / 列表 / 详情 / 重试 / 删除 + 状态机 + DTO 校验
│   │   ├── queue/             # QueueService + memory / redis 双驱动（Redis 挂了自动降级）
│   │   ├── worker/            # 消费循环 + 任务处理器（超时 90s、幂等加锁、重启恢复）
│   │   ├── ai/                # prompt 组装、结构化 schema、质量兜底、mock / openai 双供应商
│   │   ├── knowledge/         # 切块、向量化、向量检索、上传接口
│   │   ├── dashboard/         # 指标卡 + 三张图的聚合查询
│   │   └── common/            # 统一响应体、统一异常码、工具函数
│   └── test/app.e2e-spec.ts   # 端到端用例
└── docker-compose.yml         # MySQL 8.4 + Redis 7（生产形态一键起）
```

## 快速开始（本地零依赖运行）

前置：Node.js ≥ 20（推荐 22）、npm ≥ 10。**不需要 MySQL、Redis、API Key**，默认走 SQLite + 内存队列 + 内置规则引擎。

```bash
# 后端
cd server
cp .env.example .env          # 默认已是 sqlite + memory + mock
npm install
npm run db:local              # 建库 + 生成 Prisma Client
npm run seed                  # 导入 4 份团队规范（可选，也可页面手动上传）
npm run dev                   # http://localhost:3000

# 前端（另开终端）
cd client
npm install
npm run dev                   # http://localhost:5173
```

打开 `http://localhost:5173`，在「提交任务」页点「载入示例代码」，提交后进入详情页即可看到带规范引用的高危问题。

### 切到生产形态（MySQL + Redis + 真实大模型）

```bash
docker compose up -d          # mysql:8.4 + redis:7
cd server
# 编辑 .env：
#   DATABASE_URL="mysql://root:root@localhost:3306/ai_rd"
#   QUEUE_DRIVER=redis
#   AI_PROVIDER=openai
#   AI_BASE_URL=https://api.openai.com/v1
#   AI_API_KEY=sk-xxx
#   AI_MODEL=gpt-4o-mini
npm run db:mysql              # 用 MySQL schema 建表并生成 Client
npm run build && npm start
```

> Redis 连接失败时 QueueService 会告警并自动降级为内存队列，本地开发环境不会因为没装 Redis 起不来。

## 环境变量

| 变量 | 默认 | 说明 |
| --- | --- | --- |
| `PORT` | 3000 | 后端端口 |
| `DATABASE_URL` | `file:./dev.db` | 本地开发默认 SQLite；生产换 MySQL 连接串 |
| `QUEUE_DRIVER` | 依据 `REDIS_URL` | `memory` / `redis` |
| `REDIS_URL` | `redis://127.0.0.1:6379` | 队列地址 |
| `WORKER_CONCURRENCY` | 2 | worker 并发上限 |
| `QUEUE_MAX_LENGTH` | 100 | 队列上限，超限返回 5003 |
| `AI_PROVIDER` | 依据 `AI_API_KEY` | `mock`（内置规则引擎）/ `openai`（OpenAI 兼容） |
| `AI_BASE_URL` / `AI_API_KEY` / `AI_MODEL` | — | 大模型接入参数 |
| `AI_TIMEOUT_MS` | 90000 | 单任务 AI 超时（超时置 FAILED，错误码 5001） |
| `AI_MAX_INPUT_CHARS` | 20000 | 代码字符上限，超限截断进 prompt 而非报错 |
| `RETRY_LIMIT` | 3 | 失败重试上限 |
| `ISSUE_DENSITY_THRESHOLD` | 30 | 问题密度阈值（条 / 千行），超阈值提示"评审可能过度严格" |

## 接口清单

统一响应体 `{ code, data, message }`；错误码：`4001` 参数校验、`4040` 资源不存在、`4009` 状态冲突、`5001` AI 超时、`5002` AI 解析失败、`5003` 队列已满。

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | `/tasks` | `{type, language, code, inputMode, docIds[]}` → `{taskId}`，立即返回不等待 AI |
| GET | `/tasks` | `?status=&page=&size=` → `{list, total, page, size}` |
| GET | `/tasks/:id` | 任务 + 结果 + 时间线 |
| POST | `/tasks/:id/retry` | 仅 FAILED 可重试，生成新记录（旧记录保留），上限 3 次 |
| DELETE | `/tasks/:id` | 删除任务与结果（执行中不可删） |
| GET | `/dashboard/summary` | `?range=7d` → 指标卡 + 趋势 + 分类占比 + 语言分布，一次返回 |
| POST | `/knowledge/upload` | multipart `file`（可带 `title` / `lang`）→ `{docId, chunkCount}` |
| GET | `/knowledge` | 文档列表 |
| DELETE | `/knowledge/:id` | 删除文档及其切片（补充接口） |
| GET | `/health` | `{ok, queueLength, queueDriver, database, uptimeMs}` |

## AI 处理链路（评审质量的关键）

1. **检索**：用 `language + 任务类型 + 代码特征` 在知识库召回 Top 5 规范片段（本地 256 维哈希向量 + 余弦相似度；`VectorStore` 已抽象，可换 pgvector / Chroma）。
2. **组装 prompt**：系统角色（资深前端评审专家，只依据给定规范，不得臆造条目）+ 规范片段 + 代码 + 输出 schema。
3. **校验**：`extractJsonBlock` 兼容 ```json 围栏与解释文字 → zod 校验 → 字段归一化（`高危`→`high`、`security`→`安全`）。
4. **兜底**：
   - JSON 解析失败重试 1 次，再失败保留 `rawOutput` 并标记 `isStructured=false`（错误码 5002）。
   - 定位不到代码位置的建议直接丢弃（`quality-gate`），并记录 `droppedCount`。
   - 问题密度 = 问题数 / 千行，高于阈值提示"评审可能过度严格"，用于反查 prompt（<50 行不告警，避免小样本误判）。
5. **单测约束**：必须 Jest、describe/it 嵌套、外部依赖 mock、每个导出函数覆盖正常 / 边界 / 异常三类。

## 数据库设计

| 表 | 关键字段 |
| --- | --- |
| `task` | `id`(ULID 26)、`type`、`language`、`input_code`、`input_mode`、`status`、`doc_ids`、`retry_count`、`prompt_tokens`、`duration_ms`、`error_message`、`error_code`、`created_at / started_at / finished_at` |
| `task_result` | `task_id`(unique)、`raw_output`、`parsed_json`、`is_structured`、`issue_count`、`severity_high`、`category_stat`、`quality_flag` |
| `knowledge_doc` | `title`、`file_name`、`lang`、`chunk_count` |
| `knowledge_chunk` | `doc_id`、`chunk_index`、`content`、`lang`、`vector_id`、`embedding`（JSON 字符串） |

> 相对规格书补充了 `task.doc_ids`（重试时复现同一规范集）、`task_result.category_stat`（看板饼图直接取数）、`task_result.quality_flag`、`task.error_code`，均已在测试用例文档中标注。

## 测试

```bash
cd server
npm test          # 单元测试：60 例（切块 / 向量 / 结构化校验 / 质量兜底 / 状态机 / 队列）
npm run test:e2e  # 端到端：9 例（health / 参数校验 / 上传 / 异步闭环 / 分页 / 看板 / 重试 / 404）
bash scripts/smoke.sh   # 真实 HTTP 冒烟：上传规范 → 提交评审 → 轮询终态 → 单测可跑 → 看板
cd ../client && npm run build && npx vue-tsc --noEmit   # 前端构建 + 类型检查
```

人工用例与自动化用例的完整对应关系见 `docs/测试用例-AI研发效能平台-V1.0.xlsx`。

### 验收清单（对应规格书第九节）

| # | 验收项 | 结果 | 证据 |
| --- | --- | --- | --- |
| 1 | 含 3 处问题的 Vue 代码 → ≥2 条高危且每条带规范引用 | ✅ 12 条问题 / 4 条高危，`ruleRef` 引用《Vue3-组件与模板规范》原文 | `seeds/samples/UserCard.vue` + smoke 输出 |
| 2 | 生成 Jest 用例可直接 `npm test` 跑通 | ✅ 生成 6 个用例，ts-jest 全部通过 | e2e + 手工运行 `index.test.ts` |
| 3 | 5 个任务并发 ≤ 2，页面正确轮询 | ✅ worker 并发 2，前端 3s 轮询、终态停止 | `queue.service.spec.ts` 并发峰值断言 |
| 4 | 人为让 AI 超时 → FAILED 且可重试 | ✅ 90s 超时置 FAILED（errorCode 5001），重试生成新记录 | `task-processor` 超时分支 + 重试用例 |
| 5 | 看板与数据库统计一致 | ✅ 全部为 count / groupBy / aggregate 聚合查询 | `dashboard.service` + e2e |
| 6 | 上传规范后评审出现该文档条目引用 | ✅ 上传《前端安全评审清单》后 `ruleRef` 命中该文档 | `scripts/smoke.sh` |

## V1.0 明确不做

不做登录注册与用户体系；不接 Git / GitLab webhook（改为页面粘贴，V2 再自动化）；不做模型微调 / LoRA；不做多轮对话式评审；不做前端组件库沉淀；不做多租户与权限体系。

## 设计说明（30 秒速览）

- **为什么异步队列**：提交接口只写库 + 入队，200ms 内返回；AI 处理放 worker，避免 HTTP 长阻塞和模型抖动打挂页面。
- **幂等怎么保证**：消费前用 `updateMany({where:{id, status:'PENDING'}})` 原子抢占，只有抢到的 worker 才能置 RUNNING，重启时把 RUNNING 重置回 PENDING 重新入队。
- **结果可信度**：严格 JSON + zod 校验 + 定位不到的建议直接丢弃 + 问题密度告警，避免"模型编问题"。
- **RAG 的价值**：把团队规范（v-html 禁令、v-for key 规范）检索进 prompt，评审结论能引用条款，而不是通用建议。
- **可度量**：看板全部 SQL 聚合，能算成功率、平均耗时、拦截问题数，直接回答"这套工具到底省了多少时间"。

## 已知限制

- 本地开发默认 SQLite，枚举退化为字符串校验（由 zod 与应用层保证），生产 MySQL schema 保留原生 enum。
- mock 供应商是规则引擎，用于离线开发与自动化测试；真实评审质量取决于模型与规范文档质量。
- 哈希向量适合中小知识库；文档规模上来后建议切 pgvector 并做向量索引。
