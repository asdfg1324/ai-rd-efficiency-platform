# Vue3 组件与模板规范

## 1. 模板渲染安全
严禁使用 v-html 渲染用户输入。v-html 会把字符串当作 HTML 执行，攻击者可注入 script 或事件属性造成 XSS。必须渲染富文本时，先经过 DOMPurify 等库做 sanitize，并配置白名单标签。同理，禁止直接给 innerHTML / outerHTML 赋值，展示纯文本请使用 {{ }} 插值或 textContent。

## 2. 列表渲染
v-for 必须绑定唯一且稳定的 :key，优先使用业务 id。禁止使用 index 作为 key，因为插入和删除会导致整段节点重建，既影响性能也会造成输入框、动画状态错乱。

## 3. 响应式与侦听
watch 慎用 deep: true。深度侦听会递归遍历整个对象，大对象或大列表场景下开销明显，且容易触发多次回调。应监听具体字段，或使用 watchEffect 精准追踪依赖。侦听器必须处理组件卸载后的清理逻辑。

## 4. DOM 操作
组件内禁止直接使用 document.querySelector、document.getElementById 操作视图。这类写法绕过框架渲染机制，会造成状态与视图不一致，也难以在单元测试中 mock。需要操作 DOM 时使用模板 ref 或 useTemplateRef。

## 5. 组合式 API
setup 中只声明响应式状态、计算属性与方法，禁止在 setup 内做阻塞式同步请求。异步数据统一放在 onMounted 或封装的 useRequest 中，并处理 loading、error、empty 三种状态。

## 6. 组件通信
父子组件优先使用 props 与 emit，跨层级使用 provide/inject 或状态管理，禁止通过修改 props 对象内部字段回写父组件状态。事件命名使用 kebab-case，语义化表达动作，例如 submit、change、delete。

## 7. 性能
大组件必须拆分，单文件不超过 300 行。v-if 与 v-show 按切换频率选择：频繁切换用 v-show，条件渲染成本高用 v-if。列表项组件必须避免不必要的响应式解构。
