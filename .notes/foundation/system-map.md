# 系统全景地图

> AI求职助手 Chrome 扩展的系统级"地图"——一图说清模块、依赖、数据流。
> 这是 Foundation 层的核心文档，写代码前查这里定位模块归属。
>
> **最近重写**：2026-06-15（V1.3 代码规范化）—— 与代码同步，不再脱节。

---

## 一、模块总览

### 1.1 入口层（manifest 引用，必须留 `src/` 根）

| 模块 | 职责 | 入口 | 文件 |
|------|------|------|------|
| **Side Panel** | 主用户界面（6 Tab：岗位匹配/诊断/研究/记录/批量/设置） | `sidepanel.html` + `sidepanel.js` | [src/sidepanel.html](../../src/sidepanel.html)、[src/sidepanel.js](../../src/sidepanel.js) |
| **Options** | API 配置、简历上传、提示词管理、调试控制台 | `options.html` + `options.js` | [src/options.html](../../src/options.html)、[src/options.js](../../src/options.js) |
| **Content Script** | 抓取 Boss 直聘 JD DOM、注入快捷语 | `content.js` | [src/content.js](../../src/content.js) |
| **Background SW** | 消息路由、跨域 API 代理、AI 调用 fallback | `background.js` | [src/background.js](../../src/background.js) |
| **Records Page** | 独立沟通记录 Tab | `records-page.html` | [src/records-page.html](../../src/records-page.html) |

### 1.2 领域服务层 `src/core/`

| 模块 | 职责 | 入口 | 文件 |
|------|------|------|------|
| **Prompt Store** | 提示词模板 CRUD + 版本管理 + 评分 + AI 优化数据层 | `promptStore`（window）| [src/core/prompt-store.js](../../src/core/prompt-store.js) |
| **Chat History** | 沟通记录 CRUD、统计、批量分析 | 内部使用 | [src/core/chat-history.js](../../src/core/chat-history.js) |

### 1.3 UI 组件层 `src/ui/`

| 模块 | 职责 | 入口 | 文件 |
|------|------|------|------|
| **State UI** | 7 状态机（idle/loading/streaming/error/partial/uncertain/empty/success/disabled） | `window.stateUI` | [src/ui/state-ui.js](../../src/ui/state-ui.js) |
| **Notify** | Toast + Banner 通知组件 | `window.notify` | [src/ui/notify.js](../../src/ui/notify.js) |
| **Prompt UI** | 提示词中心 UI（编辑器/版本/AI 优化/评分） | `initPromptUI` | [src/ui/prompt-ui.js](../../src/ui/prompt-ui.js) |

### 1.4 基础设施层 `src/infra/`

| 模块 | 职责 | 入口 | 文件 |
|------|------|------|------|
| **Logger** | 持久化日志（IndexedDB）+ RingBuffer 广播 | `window.logger` | [src/infra/logger.js](../../src/infra/logger.js) |

### 1.5 静态资源层

| 类型 | 目录 | 备注 |
|------|------|------|
| **样式** | `src/styles/` | `tokens.css` / `base.css` / `components.css` 三层 |
| **图标** | `src/icons/` | icon16/32/48/128.png |
| **第三方库（UMD）** | `src/lib/` | pdfjs / mammoth / html2canvas / html-to-image |

---

## 二、模块依赖关系

```
┌────────────┐    chrome.runtime.sendMessage    ┌──────────────┐
│ Side Panel │ ───────────────────────────────► │ Background SW│
│ (入口+业务)│ ◄─────────────────────────────  │  (入口+执行) │
└─────┬──────┘                                  └──────┬───────┘
      │                                                │
      │ import (ESM)                                   │ fetch (跨域)
      ▼                                                ▼
┌────────────┐                                  ┌──────────────┐
│   core/    │  Prompt Store / Chat History     │  外部 AI API │
│            │ ◄───── prompt 加载 ────────────  │ OpenAI/      │
└────────────┘                                  │ Anthropic    │
┌────────────┐                                  └──────────────┘
│    ui/     │  State UI / Notify / Prompt UI
│            │
└────────────┘
┌────────────┐
│  infra/    │  Logger（被所有层 import）
│            │
└────────────┘

┌────────────┐    chrome.tabs.sendMessage       ┌──────────────┐
│ Side Panel │ ───────────────────────────────► │Content Script│
└────────────┘                                  └──────┬───────┘
                                                         │ DOM 抓取 / 注入
                                                         ▼
                                                  ┌──────────────┐
                                                  │  Boss直聘页面 │
                                                  └──────────────┘

Options (入口+业务) ─── import ──► core/ + ui/ + infra/
```

**依赖方向约束**（项目硬约束）：
- ✅ `core/` `ui/` `infra/` 之间不互相耦合（必要时通过事件总线）
- ✅ `infra/logger` 是叶子节点，被所有层 import
- ❌ `core/` `ui/` `infra/` 不允许 import 入口层 JS

---

## 三、代码分层（V1.3 重构后）

| 层级 | 职责 | 目录/文件 |
|------|------|----------|
| **入口层** | HTML 入口、HTML 顶部引用的 JS（manifest 固定引用） | `src/{content,background,sidepanel,options,records-page}.{html,js}` + `manifest.json` |
| **业务逻辑层** | UI 交互编排、状态管理（留根因是入口） | `src/sidepanel.js` `src/options.js` |
| **领域服务层** | 业务规则、提示词工程、聊天记录 | `src/core/` |
| **UI 组件层** | 状态机、通知、提示词 UI | `src/ui/` |
| **基础设施层** | 跨层工具（日志） | `src/infra/` |
| **页面注入层** | DOM 抓取、内容注入 | `src/content.js` |
| **样式层** | Design Tokens + 组件样式 | `src/styles/` |
| **静态资源** | 第三方库、图标 | `src/lib/` `src/icons/` |

---

## 四、数据流

### 4.1 岗位分析主流程

```
用户在侧边栏点击"抓取 JD 并分析匹配度"
  ↓
sidepanel.js 调用 chrome.runtime.sendMessage({action: 'fetchJd'})
  ↓
background.js 接收 → 转发到当前 Tab 的 content script
  ↓
content.js 抓取 JD DOM（多 selector 降级链） → 返回岗位文本
  ↓
sidepanel.js 收到 JD
  ├─► core/prompt-store.js 读取活跃模板（含 jd-format）
  ├─► background.js 调 AI（含 OpenAI/Anthropic 自动 fallback）
  └─► sidepanel.js 解析 AI 返回 JSON
  ↓
渲染匹配度报告 + 卡片
  ├─► ui/state-ui.js 控制 7 状态机展示
  └─► ui/notify.js 显示 toast/banner
  ↓
core/chat-history.js 持久化沟通记录（含评分）
```

### 4.2 提示词优化流程

```
用户在「提示词中心」点 AI 优化
  ↓
ui/prompt-ui.js 收集上下文（当前 prompt + 评分 + 反馈）
  ↓
sidepanel.js 转发到 background.js
  ↓
background.js 调 AI（与岗位分析同链路）
  ↓
ui/prompt-ui.js 接收优化后的 prompt → 写入 core/prompt-store.js
```

### 4.3 求职进度管理流程

```
用户在「记录」Tab 操作
  ↓
sidepanel.js 调用 core/chat-history.js CRUD
  ↓
core/chat-history.js 写入 chrome.storage.local
  ↓
下次打开侧边栏时，sidepanel.js 读取并展示
```

### 4.4 快捷语注入流程

```
用户在侧边栏点击"快捷输入"按钮
  ↓
sidepanel.js 调用 chrome.tabs.sendMessage({action: 'injectText', text})
  ↓
content.js 接收 → 找到 Boss 直聘聊天输入框 → 注入文本 + 触发 input 事件
```

### 4.5 跨域代理流程

```
sidepanel.js 调 AI
  ↓
chrome.runtime.sendMessage({action: 'callAi', payload})
  ↓
background.js 接收
  ├─► infra/logger 记录请求
  ├─► URL 清洗 + Provider 嗅探（OpenAI/Anthropic/Gemini）
  ├─► fetch 跨域（绕过浏览器 CORS）
  ├─► 智能 fallback（同 URL 试两套协议）
  └─► infra/logger 记录响应 + 耗时
  ↓
返回结果给 sidepanel.js
```

---

## 五、关键扩展点

| 扩展点 | 当前实现 | 扩展方式 |
|--------|---------|---------|
| **AI Provider** | `background.js` 内联嗅探 + fallback（OpenAI / Anthropic / Gemini） | 改 `background.js` 的 `detectProviderFromUrl` 和 `tryCallWithFallback` |
| **Prompt 模板** | `src/core/prompt-store.js` 集中管理 | 升级模板（自带版本号机制） |
| **卡片样式** | `src/styles/components.css` `.card-tech` `.card-business` `.card-minimal` | 新增 class + 在 `card-style-pill` 注册 |
| **状态机** | `src/ui/state-ui.js` 7 状态 | 加 case + 更新 `STATE_CONFIG` |
| **通知** | `src/ui/notify.js` toast + banner | 调用 `notify.toast()` / `notify.banner()` |
| **快捷语** | 存储在 `chrome.storage.sync` | 在 Options 页管理 |

---

## 六、外部依赖

| 依赖 | 用途 | 风险 |
|------|------|------|
| **OpenAI API** | AI 分析（默认） | 需 API Key、网络可达 |
| **Anthropic API** | AI 分析（备选） | 同上 |
| **Gemini API** | AI 分析（备选） | 同上 |
| **Boss 直聘页面** | 抓取 JD | **频繁改 class 名**，需要降级链（`decisions/003`） |
| **Chrome 扩展 API** | 全部能力 | Manifest V3 限制 |
| **pdfjs / mammoth** | PDF/Word 简历解析（UMD，本地 lib） | 体积大（~640KB），已通过 web_accessible_resources 暴露 |
| **html2canvas / html-to-image** | 卡片截图 | 同上 |

---

## 七、迁移历史

| 日期 | 版本 | 变更 |
|------|------|------|
| 2026-06-15 | V1.3 | 代码规范化：6 个 JS 从 `src/` 根迁入 `core/` `ui/` `infra/`；加 ESLint v9 + Prettier v3 |
| 2026-06-13 | V1.3 | P0-1 模块化重构（背景见 `.aicoding/context/V1.3-P0-1-modular-restructure/`） |
| 2026-06-11 | V1.2 | 残任务收尾 |
| 2026-06-11 | V1.1 | 提示词优化 / 简历抽取 / UI 优化三大特性 |

---

**最后更新**：2026-06-15
**维护者**：Trae AI 助手
