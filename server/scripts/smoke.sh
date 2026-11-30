#!/usr/bin/env bash
# 后端闭环冒烟脚本：启动 → 上传规范 → 提交评审 / 单测 → 轮询终态 → 看板 → 退出
set -u
cd "$(dirname "$0")/.." || exit 1
PORT=${PORT:-3300}
BASE="http://127.0.0.1:${PORT}"

PORT=$PORT node dist/main.js > /tmp/smoke-server.log 2>&1 &
SERVER_PID=$!
trap 'kill $SERVER_PID 2>/dev/null' EXIT

for i in $(seq 1 40); do
  if curl -sf -m 1 "$BASE/health" > /dev/null; then break; fi
  sleep 0.5
done

json() { python3 -c "import sys,json;d=json.load(sys.stdin);print(json.dumps(d,ensure_ascii=False))"; }

echo "== health =="
curl -s "$BASE/health" | json

echo "== upload docs =="
curl -s -X POST "$BASE/knowledge/upload" -F "file=@seeds/Vue3-组件与模板规范.md" -F "lang=vue" | json
curl -s -X POST "$BASE/knowledge/upload" -F "file=@seeds/前端安全评审清单.md" -F "lang=vue" | json

echo "== knowledge list =="
curl -s "$BASE/knowledge" | python3 -c "import sys,json;[print(x['title'], x['chunkCount'], x['lang']) for x in json.load(sys.stdin)['data']]"

echo "== submit review =="
python3 - "$BASE" <<'PY'
import json, sys, urllib.request
base = sys.argv[1]
code = open('seeds/samples/UserCard.vue', encoding='utf-8').read()
body = json.dumps({"type": "CODE_REVIEW", "language": "vue", "code": code, "inputMode": "paste", "docIds": []}).encode()
req = urllib.request.Request(base + '/tasks', data=body, headers={'Content-Type': 'application/json'})
resp = json.loads(urllib.request.urlopen(req).read())
task_id = resp['data']['taskId']
print('taskId=', task_id)

import time
for _ in range(40):
    detail = json.loads(urllib.request.urlopen(base + '/tasks/' + task_id).read())['data']
    if detail['status'] in ('SUCCESS', 'FAILED'):
        break
    time.sleep(0.5)
print('status=', detail['status'], 'durationMs=', detail['durationMs'], 'isStructured=', detail['result'] and detail['result']['isStructured'])
issues = (detail['result'] or {}).get('parsedJson') or {}
items = issues.get('issues', [])
print('issues=', len(items), 'high=', sum(1 for i in items if i['severity'] == 'high'))
print('dropped=', issues.get('droppedCount'), 'density=', issues.get('density'), 'flag=', (detail['result'] or {}).get('qualityFlag'))
for i in items[:4]:
    print(' -', i['severity'], '|', i['location'], '|', i['category'], '|', i['issue'][:40], '| ref=', i['ruleRef'][:30])
PY

echo "== submit unit test =="
python3 - "$BASE" <<'PY'
import json, sys, urllib.request, time
base = sys.argv[1]
code = "export function sum(a: number, b: number): number { return a + b; }\nexport function divide(a: number, b: number): number { if (b === 0) throw new Error('div by zero'); return a / b; }\n"
body = json.dumps({"type": "UNIT_TEST", "language": "ts", "code": code, "inputMode": "paste"}).encode()
req = urllib.request.Request(base + '/tasks', data=body, headers={'Content-Type': 'application/json'})
task_id = json.loads(urllib.request.urlopen(req).read())['data']['taskId']
for _ in range(40):
    detail = json.loads(urllib.request.urlopen(base + '/tasks/' + task_id).read())['data']
    if detail['status'] in ('SUCCESS', 'FAILED'):
        break
    time.sleep(0.5)
print('status=', detail['status'], 'files=', len(((detail['result'] or {}).get('parsedJson') or {}).get('files', [])))
print(((detail['result'] or {}).get('parsedJson') or {}).get('files', [{}])[0].get('content', '')[:400])
PY

echo "== dashboard =="
curl -s "$BASE/dashboard/summary?range=7d" | python3 -c "import sys,json;d=json.load(sys.stdin)['data'];print(d['cards']);print('trend pts=',len(d['trend']),'category=',d['category'],'language=',d['language'])"

echo "== validation / queue =="
curl -s -o /dev/null -w 'empty code -> %{http_code}\n' -X POST "$BASE/tasks" -H 'Content-Type: application/json' -d '{"type":"CODE_REVIEW","language":"vue","code":""}'
curl -s -o /dev/null -w 'bad type -> %{http_code}\n' -X POST "$BASE/tasks" -H 'Content-Type: application/json' -d '{"type":"FOO","language":"vue","code":"x"}'
curl -s -o /dev/null -w 'missing task -> %{http_code}\n' "$BASE/tasks/01ZZZZZZZZZZZZZZZZZZZZZZZZ"
