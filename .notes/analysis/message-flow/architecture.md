# Chrome 扩展消息流深度分析

> **文档类型**：架构分析
> **创建时间**：2026-06-13
> **版本**：v1.0
> **核心代码**：`src/background.js`、`src/content.js`、`src/sidepanel.js`

---

## 一、参与者与角色

| 角色 | 文件 | 运行环境 | 权限 |
|------|------|---------|------|
| **Background SW** | `src/background.js` | Service Worker（事件驱动） | 可访问 `host_permissions`、长期持有 cookie |
| **Content Script** | `src/content.js` | 注入到 boss 直聘页面 | 可读写 DOM、无法跨域 |
| **Side Panel** | `src/sidepanel.html` + `src/sidepanel.js` | 用户主动打开的侧边栏 | 可访问 `chrome.storage`、UI 渲染 |
| **Options Page** | `src/options.html` + `src/options.js` | 全标签页 | 配置管理（API Key、简历、快捷语） |

---

## 二、Action 总览（白名单）

**`src/background.js` 的转发白名单**：

| Action | 来源 | 目标 | 用途 |
|--------|------|------|------|
| `ping` | 任意 | background | 健康检查 / 扩展是否已加载 |
| `fetchJd` | sidepanel | background → content | 抓取当前页面的 JD |
| `fetchJobInfo` | sidepanel | background → content | 抓取岗位详情（同 fetchJd 的别名） |
| `insertText` | sidepanel | background → content | 把生成的文本插入到聊天输入框 |
| `dumpListDom` | sidepanel | background → content | 调试用，导出列表页 DOM |
| `testApi` | options | background → AI Provider | 测试用户配置的 API Key |
| `callAi` | sidepanel | background → AI Provider | 调用 AI 生成内容（绕过 CORS） |

> **设计原则**：所有跨上下文通信**必须**经过 background，**禁止** sidepanel 直接 fetch 外网（CORS 限制）。

---

## 三、典型消息流

### 3.1 抓取 JD

```
┌─────────────┐   sendMessage    ┌──────────────┐   sendMessage   ┌─────────────┐
│  sidepanel  │ ───────────────→ │  background  │ ──────────────→ │   content   │
│             │   action=fetchJd │   (路由)     │  tabId=current  │  (抓取 DOM) │
└─────────────┘                  └──────────────┘                  └─────────────┘
       ↑                                ↑                                 │
       │          sendResponse          │           sendResponse           │
       └────────────────────────────────┴─────────────────────────────────┘
```

### 3.2 调用 AI（绕过 CORS）

```
┌─────────────┐   sendMessage    ┌──────────────┐   fetch (无 CORS 限制)   ┌────────┐
│  sidepanel  │ ───────────────→ │  background  │ ───────────────────────→ │  AI API │
│             │  action=callAi  │   (代理)     │                          │ OpenAI  │
└─────────────┘                  └──────────────┘                          └────────┘
       ↑                                ↑
       │          sendResponse          │
       └────────────────────────────────┘
```

**为什么 background 中转？**
- Service Worker 环境下 `fetch` 不受 CORS 限制（**待验证**：实际取决于 host_permissions）
- 即使受 CORS 限制，background 中转也能统一注入认证头

### 3.3 插入文本到聊天框

```
┌─────────────┐   sendMessage    ┌──────────────┐   sendMessage   ┌─────────────┐
│  sidepanel  │ ───────────────→ │  background  │ ──────────────→ │   content   │
│             │ action=insertText│   (路由)     │  tabId=current  │  (DOM 操作) │
└─────────────┘                  └──────────────┘                  └─────────────┘
```

**安全约束**：content.js 在操作聊天输入框时**只粘贴、不点击发送**（人机协同原则）。

---

## 四、关键实现细节

### 4.1 异步响应模式

```javascript
// background.js
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === 'fetchJd') {
        fetchJdFromContent(sender.tab.id)
            .then(result => sendResponse({ ok: true, data: result }))
            .catch(err => sendResponse({ ok: false, error: err.message }));
        return true;  // 关键：返回 true 表示异步响应
    }
});
```

> ⚠️ **陷阱**：忘记 `return true` 会导致 `sendResponse` 失效，调用方收到 `undefined`。

### 4.2 Tab 选择策略

- **sidepanel → content**：默认操作**当前活动 tab**（`chrome.tabs.query({ active: true })`）
- **content → background**：通过 `sender.tab.id` 自动识别来源 tab

### 4.3 错误处理一致性

```javascript
// 统一返回格式
{ ok: true, data: ... }      // 成功
{ ok: false, error: 'msg' }  // 失败
```

调用方必须先检查 `ok` 字段再访问 `data`：

```javascript
const resp = await chrome.runtime.sendMessage({ action: 'fetchJd' });
if (!resp.ok) {
    showToast(resp.error, 'error');
    return;
}
// resp.data 是有效数据
```

---

## 五、消息流测试方法

### 5.1 单元测试

- Mock `chrome.runtime.sendMessage` / `chrome.runtime.onMessage`
- 验证 background 路由逻辑、白名单拦截

### 5.2 E2E 测试

- Playwright 加载扩展、模拟用户操作
- 验证整链路：点击「分析」→ AI 返回 → 卡片渲染

### 5.3 调试技巧

- **sidepanel 中断点**：`chrome://extensions/` → 「检查视图：side panel」
- **background 日志**：`chrome://extensions/` → 「检查视图：service worker」
- **content 日志**：BOSS 直聘页面 DevTools（注意 BOSS 会检测 F12，**可能触发跳转**）

---

## 六、性能与可靠性

### 6.1 性能瓶颈

| 环节 | 延迟来源 | 优化方向 |
|------|---------|---------|
| content → background | IPC 序列化 | 减少 payload 体积 |
| background → AI API | 网络 + 推理 | 流式响应 / 取消未完成请求 |
| AI API → background → sidepanel | 完整响应一次性返回 | Server-Sent Events |

### 6.2 可靠性保障

- **超时控制**：AI 调用设 30s 超时，避免永久挂起
- **重试机制**：网络错误时最多重试 3 次（指数退避）
- **错误透传**：所有错误包含 `traceId` 便于排查

---

## 七、未来演进方向

1. **长连接替代轮询**：用 `chrome.runtime.connect` 建立长连接，支持流式 AI 输出
2. **消息总线抽象**：抽离 `MessageBus` 类，封装发送/接收/重试
3. **TypeScript 类型定义**：用 `.d.ts` 定义 Action payload 类型，避免拼写错误
4. **统一错误码**：定义 `ErrorCode` 枚举，前端按码路由错误提示

---

**最后更新**：2026-06-13
**维护者**：Trae AI 助手
