# 反模式清单

> **禁止**这样写代码。本清单来自项目实战踩坑总结。

---

## 一、Chrome 扩展相关

### ❌ 反模式 1：Side Panel 直连外部 API

```javascript
// ❌ 错误：CORS 必失败
const res = await fetch('https://api.openai.com/v1/chat/completions', { ... });
```

**正确**：走 background service worker 跨域。

### ❌ 反模式 2：异步响应忘 `return true`

```javascript
// ❌ 错误：sendResponse 失效
chrome.runtime.onMessage.addListener(async (request, sender, sendResponse) => {
    const data = await fetch();
    sendResponse({ success: true, data });
});
```

**正确**：
```javascript
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    (async () => {
        const data = await fetch();
        sendResponse({ success: true, data });
    })();
    return true;  // ⭐ 必须
});
```

### ❌ 反模式 3：未白名单 action

```javascript
// ❌ 任何 action 都会被处理（含恶意注入）
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action) {
        // 直接执行...危险！
    }
});
```

**正确**：维护 `ACTION_WHITELIST` 数组，仅处理白名单内 action。

### ❌ 反模式 4：简历存 chrome.storage.sync

```javascript
// ❌ 错误：sync 限额 8KB，简历轻松超限
await chrome.storage.sync.set({ resume: longText });
```

**正确**：简历存 `chrome.storage.local`（5MB）。

---

## 二、UI 相关

### ❌ 反模式 5：用 fixed 隐藏预览元素

```css
/* ❌ 错误：backdrop-filter 父元素会让 fixed 失效 */
#card-template {
    position: fixed;
    left: -9999px;
    visibility: hidden;  /* 截图也是空白 */
}
```

**正确**：用 ADR-002 的"正常块级预览 + 截图时临时移出"方案。

### ❌ 反模式 6：硬编码颜色/间距

```css
/* ❌ 错误：改主题要改 N 处 */
.btn-primary { background: #6366f1; padding: 8px 16px; }
```

**正确**：
```css
:root {
    --primary: #6366f1;
    --space-2: 8px;
    --space-4: 16px;
}
.btn-primary { background: var(--primary); padding: var(--space-2) var(--space-4); }
```

### ❌ 反模式 7：关键按钮缺 `whitespace-nowrap shrink-0`

```html
<!-- ❌ 错误：400px 侧边栏内按钮被挤压 -->
<button class="btn-primary">开始分析匹配度</button>
```

**正确**：
```html
<button class="btn-primary whitespace-nowrap shrink-0">开始分析匹配度</button>
```

### ❌ 反模式 8：重复定义同选择器

```css
/* ❌ 错误：后面的覆盖前面，且子规则会"复活" */
#card-template { ... }
#card-template { ... }  /* 重复定义 */
```

**正确**：删除旧规则，一次性定义。

---

## 三、JS 相关

### ❌ 反模式 9：try-catch 吞错

```javascript
// ❌ 错误：失败静默
try {
    const data = await fetchSomething();
    return data;
} catch (e) {
    return null;  // 用户不知道为什么失败
}
```

**正确**：
```javascript
try {
    return await fetchSomething();
} catch (e) {
    console.error('[fetchSomething] 失败:', e);
    showToast(`操作失败：${e.message}`, 'error');
    throw e;  // 继续抛
}
```

### ❌ 反模式 10：DOM 事件死引用

```javascript
// ❌ 错误：btnAnalyze 改名后这行静默失效
dom.btnAnalyze.addEventListener('click', handleClick);
```

**正确**：用 `?.` 防御 + 启动时验证：
```javascript
if (!dom.btnAnalyze) {
    console.error('[init] btnAnalyze 不存在，UI 可能异常');
    return;
}
dom.btnAnalyze.addEventListener('click', handleClick);
```

### ❌ 反模式 11：硬编码 API Key

```javascript
// ❌ 错误：API Key 进 Git
const API_KEY = 'sk-prod-xxxxxx';
```

**正确**：用 `chrome.storage.sync` 存储，用户在 Options 页面配置。

---

## 四、BOSS 抓取相关

### ❌ 反模式 12：单一 class 选择器

```javascript
// ❌ BOSS 改 class 名就挂
const el = document.getElementsByClassName('job-card-wrapper')[0];
```

**正确**：用三层降级链 + 黑名单过滤。

### ❌ 反模式 13：抓取后不验证

```javascript
// ❌ 抓到相似职位也不知道
const jd = document.querySelector('.job-sec-text')?.textContent || '';
```

**正确**：用 `__bossDebug()` 验证、检查黑名单。

### ❌ 反模式 14：解析 AI 结果用模糊匹配

```javascript
// ❌ 抓第一段当作匹配度描述
const result = aiOutput.split('\n')[0];
```

**正确**：用显式模式匹配（如 `亮点：xxx`, `一句话介绍：xxx`），最低 5 字符。

---

## 五、流程相关

### ❌ 反模式 15：复杂任务不写 Spec

- 直接写代码 → 中途返工
- AI 引用不存在的函数 → 幻觉
- 改完不知道是否影响其他模块

**正确**：复杂任务走 `task-execution.md` 的 Spec 先行流程。

### ❌ 反模式 16：跨会话任务不存档

- 对话被压缩 → 任务上下文丢失
- 重新解释 → 浪费用户时间

**正确**：用 `task-spawner` 持久化到 `.aicoding/context/`。

### ❌ 反模式 17：踩坑不记录

- 同样的错误踩两遍
- 团队成员重复踩坑

**正确**：触发 `eval-observer` 记录摩擦点 → 评估晋升为 Rule/Memory/知识资产。

---

**最后更新**：2026-06-13
**维护者**：Trae AI 助手
