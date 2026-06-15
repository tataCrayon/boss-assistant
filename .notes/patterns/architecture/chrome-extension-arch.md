# Chrome 扩展架构模式

> AI求职助手采用的 Chrome 扩展 Manifest V3 架构模式。

---

## 一、整体架构

```
┌────────────────────────────────────────────────────────┐
│ Chrome Browser                                          │
│                                                         │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐ │
│  │ Side Panel   │  │ Options Page │  │ Content      │ │
│  │ (UI/交互)    │  │ (配置)        │  │ Script       │ │
│  │              │  │              │  │ (DOM 抓取)    │ │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘ │
│         │                 │                 │          │
│         └─────────────────┼─────────────────┘          │
│                           │                            │
│                  ┌────────▼────────┐                   │
│                  │ Background SW   │                   │
│                  │ (消息路由/代理)  │                   │
│                  └────────┬────────┘                   │
└──────────────────────────┼─────────────────────────────┘
                           │ fetch
                  ┌────────▼────────┐
                  │ 外部 AI API     │
                  └─────────────────┘
```

---

## 二、各组件职责

| 组件 | 职责 | 关键 API |
|------|------|---------|
| **Side Panel** | 主 UI、用户交互、状态管理 | `chrome.runtime.sendMessage` |
| **Options Page** | 配置管理、简历上传 | `chrome.storage.sync` / `local` |
| **Content Script** | BOSS DOM 抓取、文本注入 | `chrome.runtime.onMessage` |
| **Background SW** | 消息路由、跨域 fetch、白名单 | `chrome.runtime.onMessage` |
| **Popup**（暂未使用） | 快速操作 | `chrome.action.onClicked` |

---

## 三、消息流（三种模式）

### 3.1 同步响应（Content Script 抓 DOM）

```
Side Panel → Background (forward) → Content Script
                                          ↓
                                   DOM 操作
                                          ↓
Content Script → Background (forward) → Side Panel
```

### 3.2 异步响应（AI API 调用）

```
Side Panel → Background (forward)
                    ↓
              fetch AI API (async)
                    ↓
Background → Side Panel (response)
```

### 3.3 长连接（暂未使用）

```
Side Panel ⇄ Background (port)
```

---

## 四、权限申请策略

```json
{
  "permissions": [
    "storage",        // 必需：本地/同步存储
    "sidePanel",      // 必需：侧边栏
    "activeTab",      // 必需：当前标签页
    "scripting",      // 可选：脚本注入
    "declarativeContent"  // 可选：声明式内容
  ],
  "host_permissions": [
    "https://www.zhipin.com/*"  // ⭐ 只申请 BOSS 直聘
  ]
}
```

**原则**：
- 只申请**必要的**权限
- `host_permissions` **最小化**——不要 `https://*/*`
- 不需要 `<all_urls>`

---

## 五、CSP 策略

```json
{
  "content_security_policy": {
    "extension_pages": "script-src 'self'; object-src 'self'"
  }
}
```

**禁止**：
- ❌ 远程脚本（CDN）
- ❌ `eval()` / `new Function()`
- ❌ `unsafe-inline` script（CSS 可豁免）

---

## 六、Service Worker 注意事项

1. **不持有状态**——SW 会被浏览器休眠
2. **不持有 DOM 引用**——SW 无 window/document
3. **异步响应必须 `return true`**
4. **避免长任务**——拆分为多个小消息

---

## 七、Side Panel 硬约束

- 宽度固定 **400px**
- 高度自适应视口
- 内容可滚动（`max-height: calc(100vh - header)`）
- 关键按钮 `whitespace-nowrap shrink-0`（防挤压）

---

## 八、Content Script 注入策略

### 8.1 manifest.json 静态声明

```json
{
  "content_scripts": [
    {
      "matches": ["https://www.zhipin.com/*"],
      "js": ["content.js"],
      "run_at": "document_idle"
    }
  ]
}
```

### 8.2 编程式注入（按需）

```javascript
// Side Panel 触发
chrome.scripting.executeScript({
    target: { tabId: currentTab.id },
    files: ['content.js'],
});
```

---

## 九、与传统架构的差异（V2 → V3）

| 维度 | Manifest V2 | Manifest V3 |
|------|------------|------------|
| 后台 | Background Page | Service Worker |
| 注入 | `chrome.tabs.executeScript` | `chrome.scripting.executeScript` |
| CSP | 较宽松 | **严格禁止** unsafe-eval |
| 网络请求 | background page 内 fetch | **必须** SW 内 fetch |
| 持久化 | 任意 | 仍可用 storage API |

---

**最后更新**：2026-06-13
**维护者**：Trae AI 助手
