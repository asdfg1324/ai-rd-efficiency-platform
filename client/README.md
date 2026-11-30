# AI 研发效能平台 · 前端（Vue3）

Vue3 + Vite + Element Plus + ECharts + Pinia。

## 启动

```bash
npm install
npm run dev        # http://localhost:5173，/api 代理到 http://localhost:3000
npm run build      # 产物在 dist/
npm run type-check # vue-tsc 类型检查
```

接口地址可通过 `VITE_API_BASE` 覆盖，默认走 Vite 代理。

完整说明（含后端启动、环境变量、接口、AI 链路、测试、验收）见项目根目录 `README.md`。

> 说明：`src-react-legacy/` 是重构前的 React 版本源码，仅作回滚参考，不参与编译；确认无需保留后可删除。
