# V3.0 UI 反馈系统

## 核心决策

### 三态按钮 (data-state)
- `idle | loading | success | error`，外层 `<button>` 持有 `data-state` 属性
- 内部分 `.btn-content`（图标+文字）和 `.btn-spinner`（spinner-mini）
- CSS 选择器 `[data-state="loading"] .btn-content { visibility: hidden }` + 显示 spinner
- 严禁 `btn.innerHTML = '...'` 直接覆盖，会破坏三态结构
- 统一定义在 `setButtonState(btn, state, text)`，sidepanel.js 和 options.js 共享

### 5 步进度管道
1. **预检**（API Key + 简历 + 页面 URL）
2. **抓取 JD**（content script → background relay）
3. **AI 分析**（Service Worker 代理绕 CORS）
4. **解析 + 渲染**（parseAiResultForCard）
5. **持久化**（upsertChatRecord）

每步必须用 `notify.progress().update(text)` 推进，错误用 `.fail(text)`。

### 错误四象限
- 用户·可重试：配置缺失 → banner 引导去设置
- 用户·不可重试：API Key 错误 → 引导测试连接
- 系统·可重试：注入失败 / 网络超时 → 自动重试 1 次
- 系统·不可重试：扩展未加载 → 引导 reload

错误对象统一结构 `{ ok, code, error, suggestion, action? }`，action 携带可点击的回调。

## 踩坑记录

### 1. notify.js 与现有 showToast 同名冲突
sidepanel.js 自己定义了 `function showToast()`，从 notify.js 引入时必须用 `import { banner as showBanner }` 改名。

### 2. vite build 报 type=module 警告
sidepanel.html 头部 `<script src="lib/html2canvas.min.js">` 没加 `type="module"`，vite 警告但不影响功能。暂未修。

### 3. content script 注入时机
扩展更新 / 页面刷新后 content script 可能未注入，background.js 实现 `relayToActiveTab()`：
- 第一次 sendMessage
- 失败 → `chrome.scripting.executeScript` 重新注入
- sleep 200ms → 第二次 sendMessage
- 仍失败 → 返回 `{ok:false, code:'NO_CONTENT_SCRIPT'}`

### 4. 按钮内联覆盖 innerHTML
`checkCurrentPage()` 之前用 `dom.btnAnalyze.innerHTML = '...'` 切换文案，破坏三态。改用 `setButtonState`。

### 5. prompt-ui.js getTemplate 返回 null
`if (tpl.isDefault)` 在 `tpl` 为 null 时会抛 TypeError。必须先判 null。

## 调试控制台
- 折叠面板，options.html 顶部
- 拦截 `chrome.runtime.sendMessage`（首发 + 回包）
- 拦截 `console.log/warn/error/info/debug`
- 拦截 `window.error` + `unhandledrejection`
- 500 行环形缓冲
- 暴露复制全部 / 自动滚动开关
- 关键：在 `init()` 里调 `wrapRuntimeSendMessage()`，pingBackground 不被记录（可接受）

## 文件清单
- [extension/src/notify.js](../../../extension/src/notify.js) — 反馈层
- [extension/src/sidepanel.js](../../../extension/src/sidepanel.js) — `setButtonState` + `normalizeJdResult` + 5 步 handleAnalyze
- [extension/src/options.js](../../../extension/src/options.js) — `initDebugConsole` + `wrapRuntimeSendMessage` + `patchConsole`
- [extension/src/options.html](../../../extension/src/options.html) — `<details class="debug-console">`
- [extension/src/styles/components.css](../../../extension/src/styles/components.css) — `.debug-console` / `.notify-progress` / `.notify-banner` / `.skeleton-line`
- [.aicoding/context/V3.0/SPEC.md](../../aicoding/context/V3.0/SPEC.md) — 产品规格
- [.aicoding/context/V3.0/CHECKLIST.md](../../aicoding/context/V3.0/CHECKLIST.md) — 验收清单
