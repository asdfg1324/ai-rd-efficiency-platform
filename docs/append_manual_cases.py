"""把 12 条手工实测用例追加到《测试用例-AI研发效能平台-V1.0.xlsx》。

用法：python docs/append_manual_cases.py
说明：不重建工作簿，只在末尾新增「手工用例-实测版」sheet，其余 sheet 原样保留。
"""
import os

from openpyxl import load_workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

HERE = os.path.dirname(os.path.abspath(__file__))
XLSX = os.path.join(HERE, '测试用例-AI研发效能平台-V1.0.xlsx')
SHEET = '手工用例-实测版'

TITLE_FILL = PatternFill('solid', fgColor='3370FF')
HEAD_FILL = PatternFill('solid', fgColor='E1EAFF')
LINE = Side(style='thin', color='B8C7D9')
THIN = Border(bottom=LINE)

HEADERS = ['用例编号', '场景', '涉及页面/接口', '操作步骤', '可复制输入（摘要）', '预期结果（本机实测）', '覆盖验收项']
WIDTHS = [10, 30, 26, 34, 44, 46, 16]

CASES = [
    ('TC-01', '代码评审：Vue 组件（v-html / eval / var / v-for 无 key / deep watch）',
     'P1 提交页 → P2 列表 → P3 详情 / POST /tasks',
     '1) 打开 /submit；2) 类型选「代码评审」、语言 Vue；3) 粘贴左侧代码；4) 提交后 3 秒内进入终态；5) 进详情页看问题表',
     '<template>\n  <div v-html="html"></div>\n  <li v-for="item in list">{{ item.name }}</li>\n</template>\n<script setup>\nvar total = 0\nfunction run(cmd){ return eval(cmd) }\nwatch(() => list.value, () => {}, { deep: true })\n</script>',
     'SUCCESS；issueCount=5、severityHigh=2；5 条全部带 ruleRef（如《前端安全评审清单》…）；问题分别定位 L3/L5/L13/L15/L16',
     '验收① 评审质量'),
    ('TC-02', '生成单测：TypeScript 两个导出函数',
     'P1 提交页 → P3 详情（下载 .test.ts）/ POST /tasks',
     '1) 类型选「生成单测」、语言 TypeScript；2) 粘贴两个函数；3) 详情页下载 .test.ts；4) 与被测函数一起放入 .tmp-unit-check 跑 npx jest',
     "export function calcDiscount(price: number, rate: number): number {\n  if (price < 0 || rate < 0 || rate > 1) throw new Error('invalid args');\n  return Math.round(price * rate * 100) / 100;\n}\nexport function formatMoney(amount: number): string {\n  return '¥' + amount.toFixed(2);\n}",
     'SUCCESS、files=1（index.test.ts）；2 个 describe / 6 个 it（每个函数正常+边界+异常）；落盘后 npx jest 输出 Tests: 6 passed',
     '验收② 用例可跑通'),
    ('TC-03', '缺陷扫描：一段问题 JS（硬编码密钥 / while(true) / debugger / 无 catch / ==）',
     'P1 提交页 → P3 详情 / POST /tasks',
     '1) 类型选「缺陷扫描」、语言 JavaScript；2) 粘贴左侧代码；3) 看详情页是否按高/中/低分组',
     "const apiKey = 'sk-live-1234567890'\nfunction poll(){ while (true) { if (document.querySelector('#done')) break } }\nfetch('/api/user').then(r => r.json()).then(d => { save(d) })\nif (status == 1) { console.log('ok') }\ndebugger",
     'SUCCESS；issueCount=7、severityHigh=3（密钥/死循环/debugger）；medium 2 条（document API、无 catch）；low 2 条（==、console）',
     '缺陷分组展示'),
    ('TC-04', 'Diff 模式：按 @@ 切块解析',
     'P1 提交页 Diff Tab → P3 详情 / POST /tasks',
     '1) 切到「Diff 粘贴」；2) 粘贴含两个 @@ 的文本；3) 提交；4) 详情页底部查看原始输入',
     '@@ -1,3 +1,4 @@\n-const a = 1\n+const a = eval(input)\n+var b = 2\n@@ -10,2 +11,3 @@\n-return a\n+return a == b',
     '提交成功、inputMode=diff；解析出 2 个 @@ 块；评审 4 条 / 1 高危（eval high，var/==/console low）；底部原文与贴入一致',
     'P1 Diff 需求'),
    ('TC-05', '边界：空代码',
     'P1 提交页 / POST /tasks',
     '1) 不填代码点提交；2) 再用接口传 code=""',
     '（不填内容直接提交）',
     '前端按钮禁用、不产生任务；接口返回 HTTP 400 + code 4001（代码不能为空）',
     '接口参数校验'),
    ('TC-06', '边界：超过 20000 字符',
     'P1 提交页 / POST /tasks',
     '1) node -e "console.log(\'a\'.repeat(20001))" 生成文本；2) 粘贴进输入框；3) 观察提示；4) 接口层再传 20001 字符',
     "node -e \"console.log('a'.repeat(20001))\"",
     '输入区字数提示变红并提示超限/截断；接口层返回 400 + 4001（AI_MAX_INPUT_CHARS=20000）',
     '边界校验'),
    ('TC-07', '并发上限 2 + 3 秒轮询 + 终态停止',
     'P1 提交页 → P2 列表 / GET /tasks',
     '1) 连续提交 5 个任务；2) 观察列表状态与浏览器 Network；3) 等全部成功后再看是否还有请求',
     '1..5 | ForEach-Object { 提交 BUG_SCAN 任务 }',
     '5 条记录立即出现；同时「执行中」最多 2 条（worker 日志：并发=2）；列表每 3 秒轮询；全部终态后不再发请求',
     '验收③ 并发与轮询'),
    ('TC-08', 'AI 超时 → FAILED → 重试生成新记录',
     'POST /tasks、POST /tasks/:id/retry / P3 失败态',
     '1) node docs/mock-slow-ai.js；2) 用临时环境变量在 3001 起后端（AI_PROVIDER=openai、AI_BASE_URL=127.0.0.1:3999/v1、AI_TIMEOUT_MS=1500）；3) 提交任务；4) 点重新执行',
     'node docs/mock-slow-ai.js\n$env:PORT=3001; $env:AI_PROVIDER=openai; $env:AI_TIMEOUT_MS=1500',
     'status=FAILED、durationMs≈1516、errorCode=5001、errorMessage 含「AI 调用超时」；重试返回新 taskId、retryCount=1 且旧记录保留',
     '验收④ 超时与重试'),
    ('TC-09', '知识库上传 + 规范引用生效',
     'P5 知识库 / POST /knowledge/upload → P1 提交',
     '1) /knowledge 上传一份团队规范 md（标题「测试用团队规范」、语言 vue）；2) 回提交页只勾这份文档；3) 提交含 v-html 的代码',
     '（上传 docs/手工测试用例-可复制代码版.md 里的 4 段规范文本）',
     '返回 {docId, chunkCount}，本文 chunkCount=1；评审 1 条 high，ruleRef=《测试用团队规范》所有来自接口…禁止使用 v-html…',
     '验收⑥ 规范引用'),
    ('TC-10', '看板指标与数据库统计一致',
     'P4 看板 / GET /dashboard/summary?range=7d',
     '1) 记录当前卡片值；2) 提交 2 个评审 + 1 个缺陷扫描并等成功；3) 刷新看板；4) npx prisma studio 核对 task / task_result',
     'npx prisma studio --schema prisma/schema.sqlite.prisma',
     '本周任务数=3、成功率=100%、平均耗时=三任务 durationMs 均值、拦截问题数=issueCount 之和；折线固定 14 点、饼图固定 4 类、柱状按语言分布',
     '验收⑤ 看板一致'),
    ('TC-11', '详情页：时间线 / 单测文件 / 失败态',
     'P3 详情 / GET /tasks/:id',
     '1) 打开成功任务看时间线；2) 打开单测任务点复制/下载；3) 打开失败任务看 errorMessage 与重试按钮',
     '（分别用 TC-01 / TC-02 / TC-08 产生的任务）',
     '时间线三段（创建→开始→完成/失败）且带时间戳；单测代码块可复制、可下载 .test.ts；失败态红色 + errorMessage + 重新执行',
     'P3 页面需求'),
    ('TC-12', '删除 / 404 / 分页筛选上限',
     'P2 列表 / DELETE /tasks/:id',
     '1) GET /tasks?status=SUCCESS&page=1&size=10；2) GET /tasks/01NOTEXIST；3) 删除终态任务；4) GET /tasks?size=999',
     "Invoke-RestMethod 'http://localhost:3000/tasks?size=999'",
     '筛选与分页正确；不存在任务返回 404 + 4040；终态可删返回 {ok:true}；size 实际夹紧为 50；PENDING/RUNNING 删除返回 409 + 4009',
     '接口契约'),
]


def style_header(ws):
    ws['A1'].font = Font(name='微软雅黑', size=14, bold=True, color='FFFFFF')
    ws['A2'].font = Font(name='微软雅黑', size=10, color='595959')
    for col, width in enumerate(WIDTHS, start=1):
        ws.column_dimensions[get_column_letter(col)].width = width
    for col in range(1, len(HEADERS) + 1):
        cell = ws.cell(3, col, HEADERS[col - 1])
        cell.font = Font(name='微软雅黑', size=10, bold=True, color='1F2D3D')
        cell.fill = HEAD_FILL
        cell.alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)
        cell.border = THIN


def main():
    wb = load_workbook(XLSX)
    if SHEET in wb.sheetnames:
        del wb[SHEET]
    ws = wb.create_sheet(SHEET)
    ws['A1'] = '手工实测用例（12 条，预期结果按本机实跑校准）'
    ws['A2'] = '代码全文与详细步骤见 docs/手工测试用例-可复制代码版.md；默认 AI_PROVIDER=mock（内置规则引擎），换真实模型后条数会变化'
    ws.merge_cells('A1:G1')
    ws.merge_cells('A2:G2')
    ws['A1'].fill = TITLE_FILL
    ws['A1'].alignment = Alignment(horizontal='left', vertical='center')
    ws.row_dimensions[1].height = 28
    ws.row_dimensions[2].height = 20
    style_header(ws)

    for r, case in enumerate(CASES, start=4):
        for c, value in enumerate(case, start=1):
            cell = ws.cell(r, c, value)
            cell.font = Font(name='微软雅黑', size=10)
            cell.alignment = Alignment(vertical='top', wrap_text=True)
            cell.border = THIN
        ws.row_dimensions[r].height = 92

    ws.freeze_panes = 'A4'
    wb.save(XLSX)
    print(f'已写入 {SHEET}：{len(CASES)} 条，当前 sheet 数 {len(wb.sheetnames)}')


if __name__ == '__main__':
    main()
