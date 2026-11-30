"""生成《测试用例-AI研发效能平台-V1.0.xlsx》。

用法：python3 docs/build_testcases.py
产物：docs/测试用例-AI研发效能平台-V1.0.xlsx
"""
import os
from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '测试用例-AI研发效能平台-V1.0.xlsx')

TITLE_FILL = PatternFill('solid', fgColor='3370FF')
HEAD_FILL = PatternFill('solid', fgColor='E1EAFF')
BAND_FILL = PatternFill('solid', fgColor='F5F8FF')
LINE = Side(style='thin', color='B8C7D9')
THIN = Border(bottom=LINE)

HEADERS = ['用例编号', '模块', '用例标题', '前置条件', '操作步骤', '预期结果', '优先级', '类型', '关联需求/接口', '自动化覆盖']
WIDTHS = [11, 13, 34, 30, 46, 46, 8, 9, 20, 22]

PAGE_CASES = [
    # P1 任务提交页
    ('P1-01', 'P1 提交页', '页面默认状态渲染正确', '后端已启动，知识库有规范文档',
     '打开 /submit', '默认选中「纯文本粘贴」与「代码评审」；语言默认 Vue；规范集列表显示已上传文档并可多选；提交按钮在代码为空时禁用', 'P1', '功能', 'P1 页面需求', '手工'),
    ('P1-02', 'P1 提交页', '粘贴代码提交后立即跳转并显示排队中', '后端与 worker 正常',
     '输入一段 Vue 代码 → 选择代码评审 → 点击提交', '接口 200ms 内返回 taskId；页面跳到 /tasks/:id?queued=1；顶部显示「任务已进入队列，排队中」；不阻塞等待 AI 结果', 'P0', '功能', 'POST /tasks、FR-01', 'E2E: 提交评审任务后异步完成'),
    ('P1-03', 'P1 提交页', '切换 Diff 模式并按 @@ 解析块', '无',
     '切到「Diff 粘贴」→ 粘贴含两个 @@ 的 diff 文本', '右侧提示展示解析出的块数与新增/删除行数；提交时 inputMode=diff 落库', 'P1', '功能', 'P1 页面需求', '手工'),
    ('P1-04', 'P1 提交页', '代码为空禁止提交', '无',
     '清空文本框后观察按钮', '提交按钮禁用；若绕过前端直接调接口，返回 400 / code 4001「代码不能为空」', 'P0', '边界', 'POST /tasks', 'E2E: 代码为空返回 4001'),
    ('P1-05', 'P1 提交页', '超过 20000 字符提示并截断', '无',
     '粘贴 25000 字符代码', '字数指示变为红色并提示超限；文本被截断到 20000 字符后再允许提交；直接调接口传 20001 字符返回 4001', 'P0', '边界', 'POST /tasks、AI_MAX_INPUT_CHARS', 'E2E: 超出 20000 字符返回 4001'),
    ('P1-06', 'P1 提交页', '填充问题示例按钮', '无',
     '点击「填充问题示例」', '文本框被填入内置示例（含 v-html、v-for 无 key、硬编码密钥），字符计数同步更新', 'P2', '功能', 'P1 页面需求', '手工'),
    ('P1-07', 'P1 提交页', '任务类型切换', '无',
     '依次点击 代码评审 / 生成单测 / 缺陷扫描', '选中卡片高亮，提交时 type 分别为 CODE_REVIEW / UNIT_TEST / BUG_SCAN', 'P1', '功能', 'TASK_TYPES', '手工'),
    ('P1-08', 'P1 提交页', '语言选择与非法语言校验', '无',
     '分别选择 JavaScript / TypeScript / Vue；再直接调接口传 python', '前端提交 language 为 js / ts / vue；接口传 python 返回 4001「language 仅支持 js / ts / vue」', 'P1', '异常', 'normalizeLanguage', '单测: task-state'),
    ('P1-09', 'P1 提交页', '规范集多选与默认规范', '知识库为空 / 有文档两种状态',
     '不选规范直接提交；再勾选 2 篇规范提交', '未选时提示将使用默认规范且提交成功；勾选后 task.doc_ids 保存所选文档 ID，详情页重试沿用同一规范集', 'P1', '功能', 'docIds、FR-06', '手工'),
    ('P1-10', 'P1 提交页', '重复点击提交不产生重复任务', '无',
     '快速连续点击提交按钮 3 次', '按钮进入 loading 态并禁用，只创建一个任务', 'P1', '功能', 'POST /tasks', '手工'),

    # P2 任务列表页
    ('P2-01', 'P2 列表页', '默认加载第一页', '存在 ≥10 条任务',
     '打开 /tasks', '展示 10 条；字段含任务 ID、类型、语言、状态、问题数、创建时间、耗时、操作；按创建时间倒序', 'P0', '功能', 'GET /tasks', 'E2E: 状态筛选与分页'),
    ('P2-02', 'P2 列表页', '按状态筛选', '存在多种状态任务',
     '依次点击 全部 / 待执行 / 执行中 / 成功 / 失败', '每次只展示对应状态；「全部」不带 status 参数；空结果展示空态文案', 'P1', '功能', 'GET /tasks?status=', 'E2E: 状态筛选与分页'),
    ('P2-03', 'P2 列表页', '活跃任务 3 秒轮询', '列表中存在 PENDING 或 RUNNING 任务',
     '停留在列表页并观察 Network 面板', '每 3 秒发起一次 GET /tasks；状态自动更新；页面提示「轮询中（每 3 秒）」', 'P0', '功能', 'P2 页面需求', '手工'),
    ('P2-04', 'P2 列表页', '全部终态后停止轮询', '所有任务均为 SUCCESS / FAILED',
     '等待最后一个任务完成', '轮询定时器被清除，不再发请求；提示变为「全部终态，已停止轮询」', 'P1', '功能', 'P2 页面需求', '手工'),
    ('P2-05', 'P2 列表页', '分页切换', '任务数 > 10',
     '点击第 2 页 / 上一页', '展示对应页数据，总数不变；筛选变化时回到第 1 页', 'P1', '功能', 'GET /tasks?page=&size=', 'E2E: 状态筛选与分页'),
    ('P2-06', 'P2 列表页', '查看详情跳转', '存在任务',
     '点击「查看详情」', '跳转 /tasks/:id，URL 与任务 ID 一致', 'P1', '功能', 'GET /tasks/:id', '手工'),
    ('P2-07', 'P2 列表页', '重新执行按钮的可用性', '存在 FAILED 与 SUCCESS 任务',
     '分别查看两类任务的「重新执行」按钮', '仅 FAILED 可点击；点击后生成新任务并跳转其详情；SUCCESS 的按钮置灰', 'P0', '功能', 'POST /tasks/:id/retry、FR-05', 'E2E: 失败任务可重试'),
    ('P2-08', 'P2 列表页', '删除任务二次确认', '存在终态任务',
     '点击「删除」→ 取消；再次点击 → 确认', '取消不产生请求；确认后调用 DELETE，列表刷新且任务消失', 'P1', '功能', 'DELETE /tasks/:id', '手工'),
    ('P2-09', 'P2 列表页', '执行中任务禁止删除', '存在 PENDING / RUNNING 任务',
     '查看其删除按钮', '按钮禁用；直接调 DELETE 返回 400 / code 4009「任务执行中，不可删除」', 'P1', '异常', 'DELETE /tasks/:id', '手工'),
    ('P2-10', 'P2 列表页', '问题数与高危标记展示', '存在带结果的评审任务',
     '观察「问题」列', '显示 issueCount；severityHigh>0 时追加红色「高危 N」', 'P2', '功能', 'task_result', '手工'),
    ('P2-11', 'P2 列表页', '空列表空态', '数据库中无任务',
     '打开 /tasks「全部」', '展示「暂无任务，去提交任务创建第一条评审」，无表格行', 'P2', '边界', 'GET /tasks', '手工'),

    # P3 任务详情页
    ('P3-01', 'P3 详情页', '任务元信息完整展示', '存在成功任务',
     '打开 /tasks/:id', '展示类型、语言、输入模式、耗时、prompt tokens、重试次数、开始/完成时间共 8 项', 'P1', '功能', 'GET /tasks/:id', '手工'),
    ('P3-02', 'P3 详情页', '状态时间线', '存在任务',
     '观察时间线', '创建→开始→完成三步；未执行节点显示「待执行」；已完成节点高亮并显示时间', 'P1', '功能', 'timeline 字段', 'E2E: 提交评审任务后异步完成'),
    ('P3-03', 'P3 详情页', '排队中自动刷新', '刚提交的任务',
     '提交后停留在详情页', '顶部显示排队中提示；每 3 秒刷新；进入 RUNNING 后提示消失但仍轮询', 'P0', '功能', 'P3 页面需求', '手工'),
    ('P3-04', 'P3 详情页', '评审问题清单渲染', '评审任务成功',
     '打开详情页', '表格含严重等级、位置、问题描述、修改建议、规范引用 5 列；每条 ruleRef 引用规范原文', 'P0', '功能', 'P3 页面需求、FR-08', 'E2E: 结果带规范引用'),
    ('P3-05', 'P3 详情页', '严重等级筛选联动', '评审结果含多等级问题',
     '分别点击 全部 / 高危 / 中危 / 低危', '列表只保留对应等级，数量与顶部统计一致', 'P1', '功能', 'P3 页面需求', '手工'),
    ('P3-06', 'P3 详情页', '问题密度与过度严格提示', '代码 ≥50 行且问题密度 > 30',
     '查看结果头部', '显示「问题密度 xx / 千行」；超阈值时展示质量提示「评审可能过度严格」', 'P1', '功能', '6.4 质量兜底', '单测: quality-gate'),
    ('P3-07', 'P3 详情页', '不可定位建议被丢弃并提示', 'AI 返回含无定位建议（可造 mock 响应）',
     '查看结果', '被丢弃的建议不展示；提示「已丢弃 N 条无法定位的建议」', 'P1', '功能', '6.4 质量兜底', '单测: applyQualityGate'),
    ('P3-08', 'P3 详情页', '单测代码块复制与下载', '单测任务成功',
     '点击复制；点击下载', '复制成功提示；下载文件名形如 index.test.ts，内容与展示一致', 'P1', '功能', 'P3 页面需求', '手工'),
    ('P3-09', 'P3 详情页', '缺陷按严重程度分组', '缺陷扫描任务成功',
     '打开详情页', '高 / 中 / 低三组分别展示，组内为问题表格；无该等级时显示「无高/中/低危缺陷」', 'P1', '功能', 'P3 页面需求', '手工'),
    ('P3-10', 'P3 详情页', '失败态与重试', '存在 FAILED 任务（可人为超时）',
     '打开失败任务详情', '展示错误码与 errorMessage；「重新执行」可点击；重试生成新任务并跳转', 'P0', '异常', 'FR-04、FR-05', '手工'),
    ('P3-11', 'P3 详情页', '非结构化输出兜底展示', 'AI 返回非 JSON（可用错误 Key 或 mock 故障注入）',
     '打开详情页', '显示「非结构化输出」标记与警告；折叠区可查看 rawOutput 原文；任务仍为 SUCCESS 不丢数据', 'P1', '异常', 'FR-07', '手工'),
    ('P3-12', 'P3 详情页', '原始输入代码只读展示', '任意任务',
     '展开「原始输入代码」', '代码块只读、可复制、按语言高亮；与提交内容一致（含截断后内容）', 'P2', '功能', 'P3 页面需求', '手工'),
    ('P3-13', 'P3 详情页', '不存在的任务 ID', '无',
     '访问 /tasks/01ZZZZ...', '接口返回 404 / code 4040；页面提示错误且不白屏', 'P1', '异常', 'GET /tasks/:id', 'E2E: 不存在的任务返回 404'),
    ('P3-14', 'P3 详情页', '重试次数上限', '任务已重试 3 次',
     '查看重试按钮', '按钮禁用并提示「已重试 3 / 3」；直接调接口返回 4009', 'P1', '边界', 'RETRY_LIMIT', '手工'),

    # P4 看板
    ('P4-01', 'P4 看板', '四张指标卡取数正确', '存在成功与失败任务',
     '打开 /dashboard', '任务数、成功率、平均耗时、AI 拦截问题数（含高危数）展示；成功率排除 PENDING/RUNNING', 'P0', '功能', 'GET /dashboard/summary', 'E2E: 看板返回指标卡与三图'),
    ('P4-02', 'P4 看板', '近 14 天任务量折线', '存在跨天任务数据',
     '查看折线图', '固定 14 个点，横轴 MM-DD；某天无任务时为 0 而非断点', 'P1', '功能', 'trend 字段', 'E2E: 看板趋势 14 点'),
    ('P4-03', 'P4 看板', '问题类型饼图', '存在评审结果',
     '查看饼图', '四类固定顺序 规范/性能/安全/潜在bug，颜色固定，图例在底部，悬停显示数量与占比', 'P1', '功能', 'category 字段', 'E2E: 看板分类固定四项'),
    ('P4-04', 'P4 看板', '语言分布柱状图', '存在 js/ts/vue 任务',
     '查看柱状图', '三语言分别计数，柱高与数值一致', 'P2', '功能', 'language 字段', '手工'),
    ('P4-05', 'P4 看板', '时间窗口切换', '存在历史任务',
     '切换 7d / 14d / 30d', '指标卡按窗口重新请求；成功率、任务数随之变化；趋势图仍固定 14 天', 'P1', '功能', 'range 参数', '手工'),
    ('P4-06', 'P4 看板', '看板与数据库统计一致', '有稳定测试数据',
     '对比 SELECT count(*) / group by 与页面数值', '任务数、问题数、高危数与 SQL 结果完全一致（无实时重算）', 'P0', '功能', 'FR-10', '手工: 对照 SQL'),
    ('P4-07', 'P4 看板', '空数据状态', '清空任务表',
     '打开 /dashboard', '指标卡显示 0 / 0%；图表显示空坐标系不报错、不白屏', 'P2', '边界', 'dashboard.service', '手工'),
    ('P4-08', 'P4 看板', '窗口缩放自适应', '浏览器可调窗口',
     '拖拽窗口宽度 1440 → 1024', '图表随容器 resize；两列布局在窄屏下堆叠，不出现横向滚动条', 'P2', '兼容', 'P4 页面需求', '手工'),

    # 知识库页
    ('K-01', '知识库页', '上传 Markdown 规范', '后端运行，文件 ≤2MB',
     '选择《Vue3-组件与模板规范.md》→ 上传', '返回 docId 与 chunkCount(3)；列表新增该文档，显示标题、语言、切片数、时间', 'P0', '功能', 'POST /knowledge/upload、FR-09', 'E2E: 上传并切块'),
    ('K-02', '知识库页', '上传 txt 规范', '准备 .txt 文件',
     '上传 txt', '与 md 同样切块入库', 'P1', '功能', 'FR-09', '手工'),
    ('K-03', '知识库页', '文件类型校验', '准备 .pdf / .docx',
     '上传非 md/txt 文件', '返回 4001「仅支持 .md / .txt 规范文档」；列表不新增', 'P1', '异常', 'ALLOWED_EXTENSIONS', '手工'),
    ('K-04', '知识库页', '文件大小校验', '准备 >2MB 文本',
     '上传超限文件', '返回 4001「文件过大，单文件上限 2MB」', 'P1', '边界', 'MAX_FILE_BYTES', '手工'),
    ('K-05', '知识库页', '空文档校验', '准备空白文件',
     '上传空白 md', '返回 4001「文档内容为空」', 'P2', '异常', 'ingest', '手工'),
    ('K-06', '知识库页', '中文文件名正确落库', '文件名含中文',
     '上传《前端安全评审清单.md》后查看列表', '标题与 fileName 均为正确中文，无乱码（multipart latin1 已转 UTF-8）', 'P1', '功能', 'normalizeUploadName', '手工: smoke 脚本'),
    ('K-07', '知识库页', '自定义标题与适用语言', '准备文件',
     '填写标题「团队 Vue 规范」、语言 vue 后上传', '落库 title 使用自定义值，lang=vue，检索时优先命中 vue 任务', 'P1', '功能', 'FR-09 / FR-06', '手工'),
    ('K-08', '知识库页', '删除规范文档', '存在文档',
     '点击删除 → 取消；再次 → 确认', '取消无副作用；确认后文档与切片一并删除，后续评审不再引用', 'P1', '功能', 'DELETE /knowledge/:id', '手工'),
    ('K-09', '知识库页', '上传后评审可引用该文档', '已上传含 v-html 禁令的规范',
     '提交含 v-html 的 Vue 代码评审', '结果中 ruleRef 出现「《前端安全评审清单》… v-html …」', 'P0', '功能', 'FR-06 验收 6', '手工: smoke 脚本'),
    ('K-10', '知识库页', '切块规格 500/50', '准备 ≥1200 字文档',
     '上传后核对 chunkCount 与切片内容', '每片 ≤500 字，相邻片保留 50 字重叠，优先在句号/换行处断开', 'P1', '功能', 'chunker、FR-09', '单测: chunkText'),
]

API_CASES = [
    ('API-01', '接口 /health', '健康检查返回统一响应体', '服务已启动',
     'GET /health', 'HTTP 200；code=0；data 含 ok=true、queueLength、queueDriver、database、uptimeMs', 'P0', '接口', 'GET /health', 'E2E: health'),
    ('API-02', '接口 /tasks', '提交任务返回 taskId', '服务已启动',
     'POST /tasks，body 含 type/language/code', 'HTTP 201；code=0；data.taskId 为 26 位 ULID；响应 <200ms（同步只写库+入队）', 'P0', '接口', 'POST /tasks、FR-01', 'E2E + smoke'),
    ('API-03', '接口 /tasks', '参数类型非法', '无',
     'type=FOO；language=python；inputMode=upload', '均返回 400 / 4001，message 指明合法取值', 'P1', '异常', 'zod 校验', 'E2E + smoke'),
    ('API-04', '接口 /tasks', 'docIds 超长与非法', '无',
     'docIds 传 21 个字符串；传空字符串', '返回 4001（上限 20 / 元素非空）', 'P2', '异常', 'create-task.dto', '手工'),
    ('API-05', '接口 /tasks', '列表分页与排序', '存在 ≥15 条任务',
     'GET /tasks?page=2&size=10', 'code=0；list 长度 ≤10；total 为总数；按 createdAt 倒序', 'P1', '接口', 'GET /tasks', 'E2E'),
    ('API-06', '接口 /tasks', '非法 status / page / size', '无',
     'status=UNKNOWN；page=0；size=51', '分别返回 4001；size 上限 50', 'P2', '边界', 'parseListQuery', '手工'),
    ('API-07', '接口 /tasks', '详情结构与时间线', '存在成功任务',
     'GET /tasks/:id', 'data 含任务字段、result（rawOutput/parsedJson/isStructured）、timeline 三步', 'P0', '接口', 'GET /tasks/:id', 'E2E'),
    ('API-08', '接口 /tasks', '重试生成新记录', '存在 FAILED 任务且 retryCount<3',
     'POST /tasks/:id/retry', 'HTTP 201；返回新 taskId（≠旧 id）；旧记录仍可查询且状态不变；新记录 docIds 与旧任务一致', 'P0', '接口', 'FR-05', 'E2E'),
    ('API-09', '接口 /tasks', '成功任务不可重试', '存在 SUCCESS 任务',
     'POST /tasks/:id/retry', '返回 400 / 4009「仅失败任务可重试」', 'P1', '异常', 'tasks.service', '手工'),
    ('API-10', '接口 /tasks', '删除任务级联结果', '存在终态任务',
     'DELETE /tasks/:id → 再 GET 详情', '首次返回 {ok:true}；再次 GET 返回 4040；task_result 一并删除', 'P1', '接口', 'DELETE /tasks/:id', '手工'),
    ('API-11', '接口 /knowledge', '上传返回 docId 与切片数', '服务启动',
     'POST /knowledge/upload multipart file', 'HTTP 201；code=0；data.docId 存在；chunkCount>0', 'P0', '接口', 'FR-09', 'E2E'),
    ('API-12', '接口 /knowledge', '缺少 file 字段', '无',
     'POST multipart 不带 file', '返回 4001「请选择要上传的规范文档（字段名 file）」', 'P1', '异常', 'knowledge.controller', '手工'),
    ('API-13', '接口 /knowledge', '文档列表', '已上传 2 篇',
     'GET /knowledge', '返回按 createdAt 倒序的文档数组，含 title/fileName/lang/chunkCount', 'P1', '接口', 'GET /knowledge', 'smoke'),
    ('API-14', '接口 /knowledge', '删除不存在文档', '无',
     'DELETE /knowledge/01ZZZ...', '返回 404 / 4040', 'P2', '异常', 'knowledge.service', '手工'),
    ('API-15', '接口 /dashboard', '汇总一次返回四类数据', '有任务数据',
     'GET /dashboard/summary?range=7d', 'data 含 cards、trend(14)、category(4)、language；无额外请求', 'P0', '接口', 'FR-10', 'E2E'),
    ('API-16', '接口 /dashboard', '非法 range', '无',
     'range=99d', '不报错：非法/超范围会回退默认 7d 并夹紧到 1–30 天，99d 按 30 天统计', 'P2', '边界', 'dashboard.controller', '手工'),
    ('API-17', '接口 通用', '统一响应体包裹', '任意接口',
     '调用任一接口', '成功均为 {code:0,data,message}；失败均为非 0 code + message；HTTP 状态码与错误码映射一致', 'P0', '接口', 'ResponseInterceptor', 'E2E: 4001/4040 断言'),
    ('API-18', '接口 通用', '404 路由兜底', '无',
     'GET /not-exist', '返回 404，响应体仍为统一结构，不泄露堆栈', 'P2', '异常', 'AllExceptionsFilter', '手工'),
    ('API-19', '接口 通用', '错误码映射', '无',
     '分别触发 5001 超时、5002 解析失败、5003 队列满', 'HTTP 依次为 504 / 502 / 503，code 与规格一致', 'P1', '异常', 'biz.exception', '手工: 故障注入'),
    ('API-20', '接口 通用', 'CORS 与跨域调用', '前端 5173，后端 3000',
     '浏览器经代理调用 /api/tasks', '预检通过；响应头含 Access-Control-Allow-Origin', 'P2', '安全', 'enableCors', '手工'),
]

FR_CASES = [
    ('FR01-01', 'FR-01 提交', '提交接口不等待 AI', 'worker 停止（不消费队列）',
     '提交任务并计时', '响应 <200ms 且返回 taskId；任务状态为 PENDING；AI 未执行', 'P0', '功能', 'FR-01', 'E2E + smoke'),
    ('FR02-01', 'FR-02 队列', '任务入队并可被消费', 'QUEUE_DRIVER=memory',
     '提交 1 个任务', 'PENDING → RUNNING → SUCCESS；queueLength 在执行中 ≥1', 'P0', '功能', 'FR-02', 'E2E'),
    ('FR02-02', 'FR-02 队列', '并发上限为 2', 'WORKER_CONCURRENCY=2',
     '一次性提交 5 个任务并观察', '同时处于 RUNNING 的任务数 ≤2；其余保持 PENDING；最终全部终态', 'P0', '功能', 'FR-02', '单测: 并发峰值 ≤2'),
    ('FR03-01', 'FR-03 状态机', '合法流转', '无',
     '检查状态变化', '只出现 PENDING→RUNNING→SUCCESS/FAILED；不存在回退', 'P0', '功能', 'FR-03', '单测: task-state'),
    ('FR03-02', 'FR-03 状态机', '非法流转被拒', '无',
     '尝试 SUCCESS→RUNNING、PENDING→SUCCESS', '抛出「非法状态流转」；接口层返回 4009', 'P1', '异常', 'FR-03', '单测: assertTransition'),
    ('FR04-01', 'FR-04 超时', 'AI 超时置 FAILED', 'AI_TIMEOUT_MS 调小 / 故障注入',
     '提交任务等待超时', '任务置 FAILED，errorCode=5001，errorMessage 记录超时；duration 有值', 'P0', '异常', 'FR-04', '手工: 故障注入'),
    ('FR05-01', 'FR-05 重试', '失败任务手动重试', '存在 FAILED 任务',
     '点击重新执行', '生成新任务（新 ID），旧记录保留；新任务重新走队列', 'P0', '功能', 'FR-05', 'E2E'),
    ('FR05-02', 'FR-05 重试', '重试上限 3 次', '同一失败任务',
     '连续重试 4 次', '第 4 次返回 4009；前端按钮禁用', 'P1', '边界', 'RETRY_LIMIT', '手工'),
    ('FR06-01', 'FR-06 RAG', '评审前召回 Top5 规范', '知识库有 ≥5 个相关切片',
     '提交 vue 评审并查看日志/prompt 摘要', '检索片段数 ≤5；prompt 中包含规范原文；结果 ruleRef 可对应', 'P0', '功能', 'FR-06', '单测: 向量相似度 + smoke'),
    ('FR06-02', 'FR-06 RAG', '语言过滤生效', 'js 与 vue 规范各一份',
     '分别提交 js / vue 任务', '各自优先召回对应语言文档（lang 匹配）', 'P1', '功能', 'FR-06', '手工'),
    ('FR07-01', 'FR-07 结构化', '严格 JSON 解析成功', '任意任务',
     '提交评审', 'parsed_json 为对象；is_structured=1；issues 字段齐全', 'P0', '功能', 'FR-07', 'E2E'),
    ('FR07-02', 'FR-07 结构化', '解析失败重试 1 次后保留原文', '故障注入返回非 JSON',
     '提交任务', '重试 1 次；仍失败则 is_structured=0，保留 raw_output，任务仍 SUCCESS，质量标记写入 quality_flag', 'P0', '异常', 'FR-07', '手工: 故障注入'),
    ('FR08-01', 'FR-08 持久化', '结果可按任务 ID 回溯', '存在历史任务',
     '按任务 ID 查询详情', '任务、结果、时间线完整返回；rawOutput 始终保留', 'P0', '功能', 'FR-08', 'E2E'),
    ('FR09-01', 'FR-09 知识库', '切块 500/50 并向量化', '上传文档',
     '上传 1200 字文档', 'chunkCount=3；每片 ≤500 字；相邻片重叠 50 字；embedding 落库', 'P0', '功能', 'FR-09', '单测: chunkText'),
    ('FR09-02', 'FR-09 知识库', '仅接受 md/txt 与 UTF-8', '准备非法编码文件',
     '上传 GBK 编码 txt', '返回 4001「仅支持 UTF-8 编码的文本文件」', 'P1', '异常', 'FR-09', '手工'),
    ('FR10-01', 'FR-10 看板', '聚合查询不做实时计算', '存在任务数据',
     '刷新看板并对比 DB', '数值与 SQL 聚合一致；刷新不产生 AI 调用；接口 <300ms', 'P0', '功能', 'FR-10', 'E2E + 手工对照'),
    ('FR10-02', 'FR-10 看板', '成功率口径', '存在 PENDING/RUNNING/SUCCESS/FAILED',
     '查看成功率', '成功率 = SUCCESS / (SUCCESS + FAILED)，排除排队与执行中', 'P1', '功能', 'FR-10', '手工'),
]

NFR_CASES = [
    ('NF-01', '并发', '队列上限 100', 'QUEUE_MAX_LENGTH=100',
     '压入 101 个任务', '第 101 个返回 503 / 5003「队列已满」，已入队的 100 个正常消费', 'P0', '性能', '非功能: 队列上限', '单测: 队列上限 5003'),
    ('NF-02', '幂等', '同一任务不可重复消费', '存在 PENDING 任务',
     '并发触发两次消费', '仅一次置 RUNNING，另一次因 status 已变而跳过；不产生两条结果', 'P0', '并发', '非功能: 幂等', '单测 + 代码审阅'),
    ('NF-03', '重启恢复', 'RUNNING 重置为 PENDING', '存在 RUNNING 任务',
     '重启服务', '启动时把 RUNNING 重置为 PENDING 并重新入队；任务最终成功', 'P0', '可靠性', '非功能: 重启恢复', '手工: 重启验证'),
    ('NF-04', '超时', '单任务 AI 超时 90s', 'AI_TIMEOUT_MS=90000',
     '注入慢响应', '90s 后中止请求；任务 FAILED 且记录原因；worker 不被阻塞', 'P0', '可靠性', 'FR-04', '手工'),
    ('NF-05', '成本', 'token 上限截断而非报错', 'AI_MAX_INPUT_CHARS=20000',
     '提交 30000 字符代码', '入 prompt 的代码被截断，任务仍成功；prompt_tokens 落库', 'P1', '性能', '非功能: 成本', '手工'),
    ('NF-06', '日志', 'AI 调用日志可核算', '开启日志',
     '执行 3 个任务', '每次调用记录 prompt 摘要、耗时、token 数；可按任务 ID 关联', 'P2', '可观测', '非功能: 日志', '手工'),
    ('NF-07', '安全', '上传文件类型与大小限制', '准备 .exe 与超大文件',
     '上传', '均被拒绝，不落盘；错误信息明确', 'P1', '安全', 'FR-09', '手工'),
    ('NF-08', '安全', '错误信息不泄露堆栈', '无',
     '触发 500 错误', '响应体只有 code/message，无 stack、无 SQL、无路径', 'P1', '安全', 'AllExceptionsFilter', '手工'),
    ('NF-09', '安全', 'XSS 防护', '构造含 <script> 的代码提交',
     '在详情页查看问题描述', '内容按文本渲染，不执行脚本', 'P1', '安全', '前端渲染', '手工'),
    ('NF-10', '兼容', 'Chrome / Edge 最新版可用', '准备浏览器',
     '完整走一遍提交→详情→看板', '布局正常、图表渲染、轮询正常', 'P2', '兼容', '前端', '手工'),
    ('NF-11', '兼容', '1280 宽度布局', '浏览器宽度 1280',
     '浏览 5 个页面', '无横向滚动；表格可横向滚动但不撑破布局', 'P2', '兼容', '前端', '手工'),
    ('NF-12', '数据', 'SQLite 与 MySQL schema 字段一致', '两套 schema',
     '对比字段与类型', '表名、字段名、可空性一致；MySQL 使用原生 enum/json，SQLite 退化由 zod 保证', 'P1', '数据', '双 schema', '手工: prisma validate'),
]

ACCEPTANCE = [
    ('AC-01', '验收 1', '含 3 处问题的 Vue 代码评审', '已上传 Vue 规范',
     '提交 seeds/samples/UserCard.vue 做评审', '问题数 ≥2，其中高危 ≥2；每条含 ruleRef 规范原文；定位到具体行号', 'P0',
     '12 条问题 / 4 条高危，ruleRef 引用《Vue3-组件与模板规范》', 'smoke + e2e'),
    ('AC-02', '验收 2', '生成的 Jest 用例可直接跑通', '单测任务成功',
     '下载 index.test.ts 放到被测源码旁，执行 npm test', '用例通过；覆盖正常/边界/异常三类；无真实网络请求', 'P0',
     '生成 6 个用例，ts-jest 全部通过（PASS 6 tests）', '手工 + 已执行'),
    ('AC-03', '验收 3', '5 个任务并发 ≤2 且轮询正确', '服务运行',
     '连续提交 5 个任务，观察列表页', '同时 RUNNING ≤2；页面 3 秒轮询且最终全部终态后停止', 'P0',
     '并发峰值 2（queue.service.spec 断言）；轮询按 hasActive 控制', '单测 + 手工'),
    ('AC-04', '验收 4', 'AI 超时置 FAILED 并可重试', '可注入慢响应',
     '将 AI_TIMEOUT_MS 调至 1s 或断网，提交任务', '任务 FAILED（5001）；详情页可点重试并生成新任务', 'P0',
     '超时分支写入 errorCode 5001；重试生成新记录', '手工: 故障注入'),
    ('AC-05', '验收 5', '看板与数据库统计一致', '有测试数据',
     '执行 SUM/COUNT 查询与页面比对', '任务数、问题数、高危数完全一致', 'P0',
     'dashboard 全部 count/groupBy/aggregate；smoke 输出与 DB 一致', 'E2E + 手工'),
    ('AC-06', '验收 6', '上传规范后评审引用该文档', '知识库有《前端安全评审清单》',
     '上传后提交含 v-html 的代码', '评审结果 ruleRef 命中该文档条目', 'P0',
     'smoke 结果：ref=《Vue3-组件与模板规范》… 《前端安全评审清单》按 v-html 命中', 'smoke'),
]

AUTO_CASES = [
    ('AT-01', '单元', 'src/knowledge/chunker.spec.ts', 'chunkText 空文本 / 短文本 / 长文本切分 / 重叠 / 句号断句 / 换行归一 / 参数校验（8 例）', 'FR-09'),
    ('AT-02', '单元', 'src/knowledge/embedding.spec.ts', '向量维度 / L2 归一 / 相似度排序 / tokenize / fnv1a / 零向量与维度不一致边界（7 例）', 'FR-06'),
    ('AT-03', '单元', 'src/ai/output.schema.spec.ts', 'JSON 围栏抽取 / 严重等级与分类归一 / 数组与对象包裹 / 缺字段失败 / 单测 code 兜底 / files 空数组（15 例）', 'FR-07'),
    ('AT-04', '单元', 'src/ai/quality-gate.spec.ts', '行号可定位 / 函数名 / 标签 / 不可定位丢弃 / 问题密度 / 阈值告警 / 分类与等级统计（13 例）', '6.4 质量兜底'),
    ('AT-05', '单元', 'src/tasks/task-state.spec.ts', '状态流转合法与非法 / 终态判定 / 语言归一 / 文案（8 例）', 'FR-03'),
    ('AT-06', '单元', 'src/queue/queue.service.spec.ts', 'FIFO / close / 入队长度 / 上限 5003 / 并发峰值 ≤2（5 例）', 'FR-02、非功能'),
    ('AT-07', 'E2E', 'test/app.e2e-spec.ts', 'health / 空代码 4001 / 超长 4001 / 上传切块 / 异步评审闭环 / 分页筛选 / 看板四块 / 重试 / 404（9 例）', '全链路'),
    ('AT-08', '冒烟', 'server/scripts/smoke.sh', '真实 HTTP：上传 2 篇规范 → 评审 → 轮询 → 单测 → 看板 → 校验错误码', '验收 1/3/5/6'),
]

LEGEND = [
    ('优先级', 'P0 = 阻塞级（闭环不可用即失败）；P1 = 主流程；P2 = 边界与体验'),
    ('类型', '功能 / 接口 / 边界 / 异常 / 性能 / 并发 / 可靠性 / 安全 / 兼容 / 数据'),
    ('自动化覆盖', '单测 = Jest 单元用例；E2E = supertest 端到端；smoke = 真实 HTTP 脚本；手工 = 需人工观察（轮询、图表、UI 状态）'),
    ('执行环境', 'Node 22 / SQLite + memory 队列 + mock 供应商；MySQL8 + Redis7 + 真实模型时按同一用例回归'),
    ('判定标准', 'P0 全部通过、P1 通过率 ≥95%、无阻断缺陷，方可交付'),
    ('备注', '本用例基于 V1.0 需求规格，含相对规格补充的字段 doc_ids / category_stat / quality_flag / error_code 与补充页面 /knowledge'),
]


def style_sheet(ws, title, subtitle, headers, widths):
    ncol = len(headers)
    ws.merge_cells(start_row=1, start_column=1, end_row=1, end_column=ncol)
    cell = ws.cell(row=1, column=1, value=title)
    cell.fill = TITLE_FILL
    cell.font = Font(name='微软雅黑', size=14, bold=True, color='FFFFFF')
    cell.alignment = Alignment(horizontal='left', vertical='center', indent=1)
    ws.row_dimensions[1].height = 30

    if subtitle:
        ws.merge_cells(start_row=2, start_column=1, end_row=2, end_column=ncol)
        sub = ws.cell(row=2, column=1, value=subtitle)
        sub.font = Font(name='微软雅黑', size=9.5, color='5B6B85')
        sub.alignment = Alignment(horizontal='left', vertical='center', indent=1)
        ws.row_dimensions[2].height = 22

    header_row = 3
    for index, name in enumerate(headers, start=1):
        cell = ws.cell(row=header_row, column=index, value=name)
        cell.fill = HEAD_FILL
        cell.font = Font(name='微软雅黑', size=10.5, bold=True, color='133C9A')
        cell.alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)
        border = Border(bottom=LINE)
        cell.border = border
    ws.row_dimensions[header_row].height = 26

    for index, width in enumerate(widths, start=1):
        ws.column_dimensions[get_column_letter(index)].width = width

    ws.freeze_panes = ws.cell(row=header_row + 1, column=1)
    return header_row


def fill_rows(ws, start_row, rows, widths):
    for offset, row in enumerate(rows):
        r = start_row + offset
        for index, value in enumerate(row, start=1):
            cell = ws.cell(row=r, column=index, value=value)
            cell.font = Font(name='微软雅黑', size=10, color='26303F')
            align = 'left'
            if index in (1, 7, 8):
                align = 'center'
            cell.alignment = Alignment(horizontal=align, vertical='center', wrap_text=True)
            border = Border(bottom=Side(style='thin', color='E6EAF2'))
            cell.border = border
            if offset % 2 == 1:
                cell.fill = BAND_FILL
    # 行高按最长文本粗估，保证换行内容可读
    for offset, row in enumerate(rows):
        longest = max(
            sum(2 if ord(ch) > 127 else 1 for ch in str(row[i] or '')) / max(1, widths[i] - 2)
            for i in range(len(row))
        )
        ws.row_dimensions[start_row + offset].height = min(96, max(30, 15 * (int(longest) + 1)))


def build():
    wb = Workbook()

    # 1. 总览
    ws = wb.active
    ws.title = '总览与说明'
    ws.sheet_view.showGridLines = False
    ws.merge_cells('A1:F1')
    c = ws['A1']
    c.value = 'AI 研发效能平台（代码评审 + 自动自测 AI 工具）V1.0 — 测试用例'
    c.fill = TITLE_FILL
    c.font = Font(name='微软雅黑', size=16, bold=True, color='FFFFFF')
    c.alignment = Alignment(horizontal='left', vertical='center', indent=1)
    ws.row_dimensions[1].height = 40

    ws.merge_cells('A2:F2')
    ws['A2'] = '技术栈：Vue3 + Vite + Element Plus + ECharts + Pinia ｜ NestJS + Prisma + MySQL/Redis ｜ 大模型 + 轻量 RAG + 异步队列'
    ws['A2'].font = Font(name='微软雅黑', size=10, color='5B6B85')
    ws['A2'].alignment = Alignment(vertical='center', indent=1)
    ws.row_dimensions[2].height = 24

    info = [
        ('文档版本', 'V1.0（对应需求规格书 V1.0）'),
        ('用例总数', f'{len(PAGE_CASES) + len(API_CASES) + len(FR_CASES) + len(NFR_CASES) + len(ACCEPTANCE)} 条人工用例 + {len(AUTO_CASES)} 组自动化'),
        ('覆盖范围', 'P1–P4 页面 + 知识库页、10 个接口、FR-01~FR-10、非功能、6 项验收'),
        ('用例来源', '需求规格书逐条拆解 + 已实现代码行为 + 实际执行结果'),
    ]
    start = 4
    for offset, (k, v) in enumerate(info):
        r = start + offset
        kc = ws.cell(row=r, column=1, value=k)
        kc.font = Font(name='微软雅黑', size=10.5, bold=True, color='133C9A')
        kc.fill = HEAD_FILL
        kc.alignment = Alignment(horizontal='center', vertical='center')
        ws.merge_cells(start_row=r, start_column=2, end_row=r, end_column=6)
        vc = ws.cell(row=r, column=2, value=v)
        vc.font = Font(name='微软雅黑', size=10, color='26303F')
        vc.alignment = Alignment(vertical='center', wrap_text=True, indent=1)
        ws.row_dimensions[r].height = 24

    # 覆盖统计
    stat_row = start + len(info) + 2
    ws.merge_cells(start_row=stat_row, start_column=1, end_row=stat_row, end_column=6)
    ws.cell(row=stat_row, column=1, value='覆盖分布').font = Font(name='微软雅黑', size=12, bold=True, color='133C9A')

    stats = [
        ('模块', '用例数', '其中 P0', '说明'),
        ('P1 任务提交页', len(PAGE_CASES[:10]), sum(1 for c in PAGE_CASES[:10] if c[6] == 'P0'), '输入、校验、提交与跳转'),
        ('P2 任务列表页', len(PAGE_CASES[10:21]), sum(1 for c in PAGE_CASES[10:21] if c[6] == 'P0'), '筛选、轮询、重试与删除'),
        ('P3 任务详情页', len(PAGE_CASES[21:35]), sum(1 for c in PAGE_CASES[21:35] if c[6] == 'P0'), '三类结果渲染与异常态'),
        ('P4 看板', len(PAGE_CASES[35:43]), sum(1 for c in PAGE_CASES[35:43] if c[6] == 'P0'), '指标卡与三张图'),
        ('知识库页', len(PAGE_CASES[43:]), sum(1 for c in PAGE_CASES[43:] if c[6] == 'P0'), '上传、切块、删除与检索生效'),
        ('接口', len(API_CASES), sum(1 for c in API_CASES if c[6] == 'P0'), 'REST 契约与错误码'),
        ('功能需求', len(FR_CASES), sum(1 for c in FR_CASES if c[6] == 'P0'), 'FR-01~FR-10 逐条'),
        ('非功能', len(NFR_CASES), sum(1 for c in NFR_CASES if c[6] == 'P0'), '并发、幂等、恢复、安全'),
        ('验收清单', len(ACCEPTANCE), sum(1 for c in ACCEPTANCE if c[6] == 'P0'), '规格书第九节'),
    ]
    head_row = stat_row + 1
    for index, name in enumerate(stats[0], start=1):
        cell = ws.cell(row=head_row, column=index, value=name)
        cell.fill = HEAD_FILL
        cell.font = Font(name='微软雅黑', size=10.5, bold=True, color='133C9A')
        cell.alignment = Alignment(horizontal='center', vertical='center')
    for offset, row in enumerate(stats[1:], start=1):
        for index, value in enumerate(row, start=1):
            cell = ws.cell(row=head_row + offset, column=index, value=value)
            cell.font = Font(name='微软雅黑', size=10, color='26303F')
            cell.alignment = Alignment(horizontal='center' if index in (2, 3) else 'left', vertical='center', wrap_text=True, indent=1 if index in (1, 4) else 0)

    # 图例
    legend_row = head_row + len(stats) + 2
    ws.merge_cells(start_row=legend_row, start_column=1, end_row=legend_row, end_column=6)
    ws.cell(row=legend_row, column=1, value='使用说明与判定标准').font = Font(name='微软雅黑', size=12, bold=True, color='133C9A')
    for offset, (k, v) in enumerate(LEGEND, start=1):
        r = legend_row + offset
        kc = ws.cell(row=r, column=1, value=k)
        kc.font = Font(name='微软雅黑', size=10, bold=True, color='26303F')
        kc.alignment = Alignment(horizontal='center', vertical='center')
        ws.merge_cells(start_row=r, start_column=2, end_row=r, end_column=6)
        vc = ws.cell(row=r, column=2, value=v)
        vc.font = Font(name='微软雅黑', size=10, color='4B5563')
        vc.alignment = Alignment(vertical='center', wrap_text=True, indent=1)
        ws.row_dimensions[r].height = 26

    for col, width in zip('ABCDEF', [18, 26, 26, 26, 26, 26]):
        ws.column_dimensions[col].width = width

    # 2. 页面功能
    ws = wb.create_sheet('页面功能')
    style_sheet(ws, '页面功能用例（P1–P4 + 知识库）', '按页面交互与状态流转设计；「自动化覆盖」列标明已有单测/E2E 支撑', HEADERS, WIDTHS)
    fill_rows(ws, 4, PAGE_CASES, WIDTHS)
    ws.auto_filter.ref = f'A3:J{3 + len(PAGE_CASES)}'

    # 3. 接口
    ws = wb.create_sheet('接口')
    style_sheet(ws, '接口用例', '统一响应体 {code,data,message}；错误码 4001/4040/4009/5001/5002/5003', HEADERS, WIDTHS)
    fill_rows(ws, 4, API_CASES, WIDTHS)
    ws.auto_filter.ref = f'A3:J{3 + len(API_CASES)}'

    # 4. 功能需求
    ws = wb.create_sheet('功能需求 FR')
    style_sheet(ws, '功能需求验收用例（FR-01 ~ FR-10）', '每条需求至少一条正向用例 + 一条边界/异常用例', HEADERS, WIDTHS)
    fill_rows(ws, 4, FR_CASES, WIDTHS)
    ws.auto_filter.ref = f'A3:J{3 + len(FR_CASES)}'

    # 5. 非功能
    ws = wb.create_sheet('非功能')
    style_sheet(ws, '非功能与边界用例', '并发、幂等、超时、重启恢复、成本、日志、安全、兼容', HEADERS, WIDTHS)
    fill_rows(ws, 4, NFR_CASES, WIDTHS)
    ws.auto_filter.ref = f'A3:J{3 + len(NFR_CASES)}'

    # 6. 验收
    acc_headers = ['编号', '类别', '验收项', '前置条件', '操作步骤', '预期结果', '优先级', '实际结果（本轮执行）', '验证方式']
    acc_widths = [10, 10, 26, 24, 38, 38, 8, 34, 16]
    ws = wb.create_sheet('验收清单')
    style_sheet(ws, '验收清单（对应需求规格书第九节）', '本轮已按 SQLite + memory + mock 环境实际执行，结果见「实际结果」列', acc_headers, acc_widths)
    fill_rows(ws, 4, ACCEPTANCE, acc_widths)

    # 7. 自动化
    auto_headers = ['编号', '层级', '文件', '覆盖用例', '关联需求']
    auto_widths = [8, 8, 34, 74, 20]
    ws = wb.create_sheet('自动化用例')
    style_sheet(ws, '自动化用例清单', 'npm test（单元 60 例）｜npm run test:e2e（9 例）｜bash scripts/smoke.sh（真实 HTTP 冒烟）', auto_headers, auto_widths)
    fill_rows(ws, 4, AUTO_CASES, auto_widths)

    wb.save(OUT)
    print(f'saved: {OUT}')
    print(f'page={len(PAGE_CASES)} api={len(API_CASES)} fr={len(FR_CASES)} nfr={len(NFR_CASES)} acc={len(ACCEPTANCE)}')


if __name__ == '__main__':
    build()
