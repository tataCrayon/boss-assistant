# 技术架构

> 反映 **V1.1 发版后** 的技术架构与关键决策。
> 用于：代码改动前的边界确认 / 新人 onboarding / 架构评审 / 硬约束对齐。

---

## 一、整体架构

### 1.1 分层视图

```
┌──────────────────────────────────────────────────────────────┐
│  ① 展示层 (Presentation)                                      │
│  ┌────────────┐  ┌────────────┐  ┌────────────────────────┐  │
│  │ sidepanel  │  │  options   │  │  content.js (注入页面)  │  │
│  │ (核心交互)  │  │ (配置页)    │  │  (抓 JD / 插入文本)     │  │
│  └────────────┘  └────────────┘  └────────────────────────┘  │
└──────────────────────────────────────────────────────────────┘
                          ▲             ▲
                          │ chrome.runtime.sendMessage
                          ▼             ▼
┌──────────────────────────────────────────────────────────────┐
│  ② 中枢层 (Service Worker · background.js)                     │
│  · 消息路由 / 转发                                              │
│  · 跨域 fetch 代理 (绕开 CORS)                                  │
│  · 失败时自动重新注入 content script                              │
│  · 错误结构化 {ok, code, error, suggestion}                     │
└──────────────────────────────────────────────────────────────┘
                          ▲
                          │ 调用
                          ▼
┌──────────────────────────────────────────────────────────────┐
│  ③ 能力层 (Capabilities)                                        │
│  ┌────────────┐  ┌────────────┐  ┌────────────┐  ┌────────┐ │
│  │ prompt-    │  │ prompt-ui  │  │ chat-      │  │ notify │ │
│  │ store.js   │  │ .js        │  │ history.js │  │ .js    │ │
│  │ (模板/评分) │  │ (编辑器)    │  │ (聊天记录)  │  │ (反馈) │ │
│  └────────────┘  └────────────┘  └────────────┘  └────────┘ │
│  ┌────────────┐  ┌────────────┐                                │
│  │ logger.js  │  │ lib/*      │ (pdf.js / mammoth /            │
│  │ (持久日志)  │  │            │  html-to-image)               │
│  └────────────┘  └────────────┘                                │
└──────────────────────────────────────────────────────────────┘
                          ▲
                          │ 读写
                          ▼
┌──────────────────────────────────────────────────────────────┐
│  ④ 存储层 (chrome.storage)                                     │
│  ┌─────────────────────────┐  ┌─────────────────────────────┐ │
│  │ sync (跨设备, 8KB)       │  │ local (本地, 5MB)             │ │
│  │ · apiKey                 │  │ · resume (Markdown 文本)     │ │
│  │ · apiUrl / apiType       │  │ · resumeProfile (6 字段概要) │ │
│  │ · modelName              │  │ · chatHistory[]              │ │
│  │ · resumeProfile 部分字段 │  │ · promptSystemV1 (模板/版本) │ │
│  │                          │  │ · appLogs (持久化日志, 5K)   │ │
│  └─────────────────────────┘  └─────────────────────────────┘ │
└──────────────────────────────────────────────────────────────┘
                          ▲
                          │ HTTPS
                          ▼
┌──────────────────────────────────────────────────────────────┐
│  ⑤ 外部服务                                                    │
│  · OpenAI 兼容 API (Chat Completions)                          │
│  · Anthropic Claude API (Messages)                            │
│  · 用户自定义 BaseURL (含七牛云代理等)                          │
└──────────────────────────────────────────────────────────────┘
```

### 1.2 设计原则

| 原则 | 实现 |
|------|------|
| **零远程代码** | 全程 `script-src 'self'`，第三方库全部本地化 (lib/*) |
| **零 `eval`** | CSP 禁止 `unsafe-eval`；html-to-image 替代 html2canvas |
| **本地优先** | 简历不上传、API Key 不外发、AI 直连用户配置 endpoint |
| **人机协同** | AI 仅生成，发送动作由用户触发，规避平台风控 |
| **渐进式配置** | 未配 API Key/简历 → 引导到设置页，不阻塞其他 Tab |
| **7 States 反馈** | 每个 AI 交互点覆盖 idle/loading/streaming/success/partial/uncertain/error |

---

## 二、模块详解

### 2.1 展示层

| 模块 | 文件 | 职责 | 关键 API |
|------|------|------|---------|
| **sidepanel** | `sidepanel.html` / `sidepanel.js` | 主交互：4 Tab (岗位匹配 / 便利贴 / 沟通统计 / 提示词) | `import { promptStore, initPromptUI, setContextVars, notify }` |
| **options** | `options.html` / `options.js` | 配置：API / 简历 / 简历概要确认 / 调试控制台 | `chrome.storage.sync.get` / `local.get` |
| **content** | `content.js` | 注入 Boss 页面：抓 JD / 标题 / 薪资 / 插入文本 | 接收 `fetchJd` / `fetchJobInfo` / `insertText` / `dumpListDom` 消息 |

**sidepanel 4 Tab 速览**：

| Tab | 职责 | 数据源 | 核心交互 |
|-----|------|--------|---------|
| 岗位匹配 | 抓 JD → AI 分析 → 卡片图 | JD + 简历 | 复制文字 / 复制卡片图 / 自荐语生成 |
| 便利贴 | Q&A 快捷语（最多 20 条） | `chrome.storage.local` | 单击复制 / 双击编辑 / 导入导出 |
| 沟通统计 | 聊天记录 + 7 日趋势 | chat-history.js | 状态更新 / AI 总结 |
| 提示词 | 4 scope 模板管理 | prompt-store.js | 增删改 / 版本 diff / A/B / AI 优化 |

### 2.2 中枢层 (background.js)

**4 个模块**：

| 模块 | 行数 | 职责 |
|------|------|------|
| A: 图标点击 | 5 | `chrome.action.onClicked` → 校验 Boss 域名 → `sidePanel.open` |
| B: 消息分发 | 30 | `chrome.runtime.onMessage` 路由 6 个 action |
| C: 转发 + 重注入 | 80 | `relayToActiveTab`：失败时 `chrome.scripting.executeScript` 重试 1 次 |
| D: 跨域 API 代理 | 200+ | `handleTestApi` / `handleCallAi`：URL 清洗 + 智能协议识别 + fetch 转发 |

**支持的 message.action**：

| Action | 转发到 | 返回 |
|--------|--------|------|
| `ping` | - | `{ok, pong, ts}` |
| `fetchJd` | content script | `{ok, jobTitle, salary, requirements, company, jobId}` |
| `fetchJobInfo` | content script | 同上 |
| `insertText` | content script | `{ok, inserted: true}` |
| `dumpListDom` | content script | DOM 调试信息 |
| `testApi` | 本地 fetch | `{ok, status, model}` |
| `callAi` | 本地 fetch | `{ok, content}` |

**关键设计：URL 智能识别**

```javascript
// 用户粘贴的 URL 形态多样，background 必须鲁棒处理
1. 去引号/反引号/空白
2. 检测 /models 端点（疑似列表端点）→ warn
3. 检测已知代理域名（*.qnaigc.com 等）→ 锁定协议族
4. 基础域名（无端点）→ 按 apiType 补 /v1/chat/completions 或 /v1/messages
```

### 2.3 能力层

| 模块 | 关键能力 | 对外 API |
|------|---------|---------|
| **prompt-store.js** | 4 scope 模板 CRUD / 版本快照 (最多 10) / 变量插值 / 评分函数 / A/B 存储 / 模板自动升级 | `promptStore.{getActiveTemplate, scoreIntro, saveABResult, ensureInit}` |
| **prompt-ui.js** | 模板编辑器 / 实时变量提取 / 插值预览 / diff / AI 优化 / 评分 1-5 星 | `initPromptUI` / `setContextVars` |
| **chat-history.js** | 5 状态记录 (pending/chatting/interviewed/offered/rejected) / AI 总结 / 关键点提取 / 下一步建议 | 内部模块，sidepanel 直接 import |
| **notify.js** | toast / banner / progress / console 4 类反馈，emoji 前缀 + ARIA live region | `notify.toast` / `notify.banner` / `notify.progress` |
| **logger.js** | 跨页面持久化日志（`appLogs`，5K 条环形），SESSION_ID 关联 | `logger.info/warn/error` |
| **lib/pdfjs/** | 浏览器端 PDF 文本提取 | `pdfjsLib.getDocument` |
| **lib/mammoth.min.js** | 浏览器端 .docx → Markdown | `mammoth.extractRawText` |
| **lib/html-to-image.min.js** | DOM → PNG Blob（替代 html2canvas，避 CSP unsafe-eval） | `htmlToImage.toBlob` |

### 2.4 存储层

**Schema 速览**：

```javascript
// chrome.storage.sync (8KB 限制 → 仅小配置)
{
    apiKey: 'sk-xxx',
    apiUrl: 'https://api.openai.com/v1/chat/completions',
    apiType: 'openai' | 'anthropic',
    modelName: 'gpt-4o-mini',
    // 简历概要 6 字段（FEATURE-002）
    resumeProfile: {
        workYears, currentTitle, industries,
        techStack, expectedSalary, expectedCities,
        extractedAt, savedAt
    }
}

// chrome.storage.local (5MB 限制 → 大数据)
{
    resume: '<Markdown 文本>',                  // 完整简历
    chatHistory: [/* 见 chat-history.js */],     // 沟通记录
    promptSystemV1: {                            // 提示词工程化
        templates: [/* Template */],
        versions: { [templateId]: Version[] },
        ratings: { [templateId]: Rating[] },
        active: { [scope]: templateId }
    },
    abCompareHistory: [/* A/B 测试历史 */],
    appLogs: [/* {ts, level, source, msg, ctx} */]
}
```

**存储策略**：

| 数据 | 选择 | 理由 |
|------|------|------|
| API Key | sync | 跨设备同步，且体积小 |
| 简历 | local | 几十 KB，留 5MB 余量给未来 |
| 简历概要 | sync | 6 字段，< 1KB，跨设备 |
| 提示词 | local | 模板 + 版本 + 评分，可能 > 100KB |
| 日志 | local | 5K 条可能 1MB+ |
| 聊天记录 | local | 隐私敏感，不外发 |

---

## 三、关键数据流

### 3.1 岗位匹配度分析（最核心）

```
┌────────────────────────────────────────────────────────────────┐
│ ① 用户在 sidepanel 点「抓取 JD 并分析」                          │
└────────────────────────────────────────────────────────────────┘
   ↓ sidepanel.js
   ↓ chrome.runtime.sendMessage({ action: 'fetchJd' })
   ↓
┌────────────────────────────────────────────────────────────────┐
│ ② background.js: relayToActiveTab                             │
│    · getActiveTab → tabs.query({active, currentWindow})         │
│    · isZhipinUrl(tab.url) → 域名校验                            │
│    · chrome.tabs.sendMessage(tabId, message) → 转发给 content   │
│    · 失败 → chrome.scripting.executeScript 重注入 + 重试 1 次    │
└────────────────────────────────────────────────────────────────┘
   ↓
┌────────────────────────────────────────────────────────────────┐
│ ③ content.js: 抓取                                            │
│    · 详情页 (/job_detail/)：直接抓 .job-detail-box              │
│    · 列表页 (/web/geek/jobs)：模拟点击第 1 个 list card          │
│      ├─ 启发式查找：扫所有 li/div，匹配 "数字+K" + 4-30 字岗位名 │
│      └─ 容器白名单过滤：[class*="similar|recommend|related"]    │
│    · 返回 {ok, jobTitle, salary, requirements, company, jobId}  │
└────────────────────────────────────────────────────────────────┘
   ↓
┌────────────────────────────────────────────────────────────────┐
│ ④ sidepanel.js: 组装 prompt                                    │
│    · promptStore.getActiveTemplate('match-analysis')            │
│    · 插值：{jobTitle, company, salary, requirements,            │
│            resume, resumeProfileSection}                        │
│    · chrome.runtime.sendMessage({action: 'callAi', ...})        │
└────────────────────────────────────────────────────────────────┘
   ↓
┌────────────────────────────────────────────────────────────────┐
│ ⑤ background.js: handleCallAi                                 │
│    · URL 清洗（去引号/反引号/空白）                              │
│    · 智能协议识别（qnaigc 域 → Anthropic；其他按 apiType）       │
│    · URL 补全（基础域名 → 补 /v1/chat/completions 等）           │
│    · fetch → 解析 content → 返回                                │
└────────────────────────────────────────────────────────────────┘
   ↓
┌────────────────────────────────────────────────────────────────┐
│ ⑥ sidepanel.js: 渲染 + 卡片生成                                │
│    · 解析 AI 输出 (3 段：自荐语 / 匹配度 / 待补足)                │
│    · 渲染 Markdown → DOM                                        │
│    · htmlToImage.toBlob → navigator.clipboard.write             │
│    · 用户 Ctrl+V 到 Boss 聊天框                                 │
└────────────────────────────────────────────────────────────────┘
```

### 3.2 自荐语生成（FEATURE-003 后）

```
① 用户在 sidepanel 点「生成自荐语」
② sidepanel.js: getActiveTemplate('self-introduction') → V2 模板
   模板内容: 10 正向规则 + 3 Few-shot + 黄金结构约束
③ 插值: {jobTitle, company, requirements, resumeProfile}
④ callAi → 解析
⑤ 评分: promptStore.scoreIntro(text, ctx)
   └─ 4 维度: 自然度/针对性/量化度/钩子感
   └─ 输出: {total, grade: A|B|C|D, issues[]}
   └─ ⚠ V1.1 未集成 UI，函数已就绪 (V1.2 集成)
```

### 3.3 简历信息提取（FEATURE-002 后）

```
① 用户在 options 上传简历 (粘贴 / PDF / Word)
   → 保存到 chrome.storage.local.resume
② 用户点「AI 智能提取」
   → extractResumeInfo()
   → getActiveTemplate('resume-extraction') → tpl_extract_default
   → 6 字段 JSON 输出: workYears / currentTitle / industries /
                       techStack / expectedSalary / expectedCities
   → regex 宽松匹配 + JSON.parse + 字段映射回表单
③ 用户核对 → 点「确认保存」
   → chrome.storage.local.set({resumeProfile: ...})
④ 后续分析可注入 {resumeProfileSection} (V1.2 集成)
```

### 3.4 消息传递总表

| 方向 | Action | 发送方 | 接收方 | 用途 |
|------|--------|--------|--------|------|
| → | `fetchJd` | sidepanel | content | 抓取当前岗位 JD |
| → | `fetchJobInfo` | sidepanel | content | 抓取标题/薪资/公司 |
| → | `insertText` | sidepanel | content | 把自荐语插入聊天框 |
| → | `dumpListDom` | sidepanel/debug | content | DOM 调试 |
| → | `callAi` | sidepanel | background | 调用 AI（带 URL 清洗） |
| → | `testApi` | options | background | 测试 API 连通性 |
| ← | `onMessage` | background | all | 统一回复 |

**所有响应统一格式**：

```javascript
// 成功
{ ok: true, ...data }

// 失败
{
    ok: false,
    code: 'RELAY_FAILED' | 'WRONG_PAGE' | 'NO_ACTIVE_TAB' |
          'INJECT_FAILED' | 'NO_CONTENT_SCRIPT' | 'NO_LIST_CARDS' | ...,
    error: '人类可读的错误描述',
    suggestion: '下一步该做什么'
}
```

---

## 四、样式系统

### 4.1 3 文件切分（无 PostCSS）

```
src/styles/
├── tokens.css        ← 157 行：所有 CSS 变量（双命名）
├── base.css          ← 209 行：reset + 排版 + a11y
└── components.css    ← 1555 行：组件 + 7 States + Bento
```

### 4.2 Design Tokens（双命名策略）

| 类别 | V2.0 旧命名 | Skill 标准命名（FEATURE-001 新增） |
|------|-------------|----------------------------------|
| 主色 | `--primary-color` | `--color-primary` / `--color-primary-hover` / `--color-primary-light` |
| 强调 | `--accent-color` | `--color-accent` |
| 语义 | - | `--color-success(-subtle)` / `--color-warning(-subtle)` / `--color-error(-subtle)` / `--color-info(-subtle)` |
| 文本 | - | `--color-text-primary` / `-secondary` / `-muted` / `-inverse` |
| 背景 | - | `--color-bg-base` / `-elevated` / `-subtle` |
| 边框 | - | `--color-border` / `--color-border-strong` |
| 焦点 | - | `--color-focus-ring: #6366f1` |
| 间距 | - | `--space-1` ~ `--space-8`（4px 基数） |
| 字号 | - | `--text-xs` ~ `--text-2xl` |
| 层级 | - | `--z-base/sticky/tab/header/modal/toast/banner` |

**双命名策略理由**：V2.0 命名已被数百个声明使用，全量替换风险高。V3.0 时再做统一重命名。

### 4.3 7 States 设计模式

| State | CSS 类 | 视觉特征 | 适用 |
|-------|--------|---------|------|
| idle | `data-state="idle"` | 默认 | 按钮初始态 |
| loading | `data-state="loading"` | spinner 动画 | 等待 AI |
| streaming | `data-state="streaming"` | shimmer + cursor | 流式输出 |
| success | `data-state="success"` | 绿色确认 | 完成态 |
| partial | `data-state="partial"` | 黄色虚线边框 | 内容截断 |
| uncertain | `data-state="uncertain"` | 琥珀色渐变 | 低置信度 |
| error | `data-state="error"` | 红色提示 | 失败态 |

**6 个 AI touchpoint** × 7 states = 42 状态点（CSS 已就绪，JS 接入待 V1.2）。

### 4.4 Accessibility (WCAG 2.2 AA)

- Touch targets ≥ 44×44px
- 文本对比度 ≥ 4.5:1（实测 `#475569` on white = 7.5:1）
- `:focus-visible` 全局样式（用 `--color-focus-ring`）
- `@media (prefers-reduced-motion: reduce)` 媒体查询
- Toast 用 `role="status" aria-live="polite"`

---

## 五、安全架构

### 5.1 CSP（Content Security Policy）

```json
{
    "content_security_policy": {
        "extension_pages": "script-src 'self'; object-src 'self'"
    }
}
```

**禁止**：外部脚本 / `eval()` / `new Function()` / 远程 CDN / 内联 `<script>`

### 5.2 权限最小化

```json
{
    "permissions": [
        "activeTab",         // 当前标签页 URL
        "scripting",         // 注入 content script
        "storage",           // 本地存储
        "clipboardWrite",    // 复制卡片图
        "sidePanel"          // 侧边栏
    ],
    "host_permissions": [
        "*://*.zhipin.com/*",
        "<all_urls>"          // 通用抓取（其他招聘站预留）
    ]
}
```

### 5.3 隐私保护

- ❌ 不上传任何数据到我们（我们没服务器）
- ❌ 不收集任何统计
- ✅ API Key / 简历仅存浏览器本地
- ✅ AI 调用直连用户配置的 endpoint，不经过任何中间层

### 5.4 XSS 防护

所有用户输入渲染前必须 escape HTML（`textContent` → `innerHTML`），
AI 输出解析后禁止直接 `innerHTML` 插入。

---

## 六、构建与开发

### 6.1 技术栈

| 层 | 选型 | 版本 | 理由 |
|---|------|------|------|
| 扩展规范 | Manifest V3 | - | Google 主推，未来方向 |
| 构建工具 | Vite | 5.4 | HMR 热重载 |
| 插件插件 | @crxjs/vite-plugin | ^2.0.0-beta.28 | **锁定版本**，避免兼容性 |
| 业务代码 | 原生 JS | ES6+ | 包体小、CSP 友好 |
| 样式 | 内联 CSS + 变量 | - | 400px 宽定制 |
| E2E 测试 | Playwright | ^1.48.0 | 真实浏览器环境 |
| 第三方库 | pdf.js / mammoth / html-to-image | 本地 | 零 CDN |

### 6.2 锁定版本（项目硬约束）

> ⚠️ **不要升级** Vite 5.4 + @crxjs/vite-plugin beta28，beta28 之后的版本存在
> 兼容性问题。后续如需升级，需评估完整回归。

### 6.3 目录结构

```
boss-assistant/
├── src/                          # 扩展源码（构建入口）
│   ├── sidepanel.html/js         # 主侧边栏
│   ├── options.html/js           # 设置页
│   ├── content.js                # Boss 页面脚本
│   ├── background.js             # Service Worker
│   ├── prompt-store.js           # 提示词模板
│   ├── prompt-ui.js              # 模板编辑器
│   ├── chat-history.js           # 沟通记录
│   ├── notify.js                 # 反馈层
│   ├── logger.js                 # 持久化日志
│   ├── manifest.json             # 扩展清单
│   ├── styles/                   # CSS（tokens / base / components）
│   ├── lib/                      # 第三方库（本地）
│   └── icons/                    # 扩展图标
├── tests/e2e/                    # Playwright 端到端
├── .trae/
│   ├── rules/                    # AI 工作流规则
│   └── skills/                   # 项目级 Skills
├── .aicoding/
│   ├── context/                  # 任务台账 + 项目资产
│   └── skills-research/          # Skill 调研资料
├── .notes/                       # 项目基础资产
├── vite.config.js
├── playwright.config.cjs
└── package.json
```

### 6.4 常用命令

```bash
npm run dev          # Vite HMR 开发
npm run build        # 生产构建 → dist/
npm run preview      # 本地预览

npm run test:e2e          # Playwright E2E
npm run test:e2e:ui       # Playwright UI 模式
npm run test:install      # 安装 Playwright 浏览器
```

---

## 七、项目硬约束（务必遵守）

来源：[.trae/rules/coding-standards.md](../../trae/rules/coding-standards.md) + project_memory

| # | 约束 | 原因 |
|---|------|------|
| 1 | API Key/简历必填才能用核心功能 | 防止空跑 |
| 2 | 便利贴单页最多 20 条 | UI 性能 |
| 3 | 锁定 Vite 5.4 + @crxjs/vite-plugin beta28 | 兼容性 |
| 4 | 不用前端框架 | 包体小、CSP 友好 |
| 5 | CSS 分 3 文件（tokens / base / components） | 无 PostCSS |
| 6 | Old src 不动，新 Vite 并行 | 不破坏 V2.0 |
| 7 | API 请求走 background | 绕 CORS |
| 8 | 简历存 local（5MB）非 sync（8KB） | 体积 + 余量 |
| 9 | `manifest.json` 声明 `web_accessible_resources: lib/*` | 库加载 |
| 10 | Card template 用 `position: fixed + z-index: -9999` | html-to-image 渲染 |
| 11 | Job 详情选择器必须排除 similar/recommend/related 容器 | 防误抓 |
| 12 | 自荐语 150 字硬上限（prompt / UI / 截断一致） | 防溢出 |
| 13 | background 消息白名单包含 `dumpListDom` | 调试 |
| 14 | parseAiResultForCard 不 fallback 首段 | 防误解析 |
| 15 | 旧 src 不破坏 | V2.0 仍 IN PROGRESS |

---

## 八、相关资产

- [PRODUCT-OVERVIEW.md](./PRODUCT-OVERVIEW.md) — 产品定位与用户
- [FEATURES.md](./FEATURES.md) — 功能清单与依赖
- [ROADMAP.md](./ROADMAP.md) — 迭代计划与未处理项
- [./architecture.md](./architecture.md) — V1.0 视角的旧架构（保留追溯）
- [.trae/skills/boss-extension-ui](../../trae/skills/boss-extension-ui/SKILL.md) — 侧边栏 UI 规范 Skill

---

**最后更新**：2026-06-12
**维护者**：Trae AI 助手
