# V1.3 P2-MCP：小红书公司研究功能 Spec

> 状态：已验证待实现  
> 目标：在 Chrome 扩展侧栏中提供「公司研究」能力，基于用户本地运行的小红书 MCP Server 搜索目标公司的真实笔记（面试经验、加班情况、部门氛围等），由 LLM 总结为结构化卡片。

---

## 1. 背景与目标

### 1.1 业务背景

求职者在 Boss 直聘上看到一家公司时，常希望了解：
- 面试难度与流程
- 加班强度
- 部门氛围 / 团队管理风格
- 真实薪资爆料
- 业务稳定性 / 裁员风险

小红书是目前此类 UGC 最丰富的中文平台之一。V1.3 规划中的 P2-MCP 目标就是引入小红书数据，补充岗位分析结果。

### 1.2 功能目标

1. 用户在「公司研究」Tab 输入/选择公司名，一键搜索小红书相关笔记。
2. 扩展自动调用本地 MCP Server，抓取 top N 条笔记及详情/评论。
3. 将原始文本交给用户配置的 LLM，输出结构化公司研究卡片。
4. 结果可复用、可导出/复制。
5. 无小红书账号或未启动 MCP Server 时，给出清晰引导，不静默失败。

---

## 2. 方案选型

### 2.1 数据源：xpzouying/xiaohongshu-mcp

| 候选 | 评估 |
|------|------|
| `xpzouying/xiaohongshu-mcp` | ✅ 推荐：Go 二进制、HTTP Streamable、端口 18060/mcp、工具名清晰、社区活跃 |
| `adjfks/redbook-mcp` | 备选：TypeScript/npx，活跃度低，未明确强调 HTTP 模式 |
| `devinchen2014/xiaohongshu-xhs-rednote-mcp` | 云端托管，有隐私/费用顾虑，列为远期备选 |
| 环境内 `mcp_xhs` | 仅开发/测试可用，Chrome 扩展运行时无法访问 Trae IDE 的 MCP Server |

**结论**：本功能以 **xpzouying/xiaohongshu-mcp** 为默认目标，用户需本地运行服务并完成一次扫码登录。

### 2.2 集成方式

Chrome Extension 通过 `chrome.runtime.sendMessage` → background service worker → `fetch(http://localhost:18060/mcp)` 发送 JSON-RPC 2.0 请求。

为什么走 background：
- 绕开 sidepanel CSP 与 CORS 限制。
- 集中管理 MCP 连接状态与错误处理。
- 未来若支持远程 MCP，只需改 background 一处。

### 2.3 协议简化

xpzouying 的 `/mcp` 端点支持标准 JSON-RPC 2.0 POST。本功能只需实现：
1. `initialize` - 建立会话
2. `tools/list` - 发现并确认工具名（用于适配不同 fork）
3. `tools/call` - 调用 `search_feeds` / `get_feed_detail` / `check_login_status`

---

## 3. 数据流

```text
[sidepanel] 用户输入公司名 + 选择关键词 chip
        ↓ chrome.runtime.sendMessage { action: 'xhsResearch', payload }
[background] 校验配置 → fetch MCP Server
        ↓ JSON-RPC: check_login_status
        ↓ JSON-RPC: search_feeds(keyword, count)
        ↓ JSON-RPC: get_feed_detail(noteId, xsecToken) 并行 top N
        ↑ 原始笔记数组
[sidepanel] 构建 prompt → callAi (走原有 AI 通道)
        ↓ LLM 返回 Markdown
[sidepanel] 解析并渲染公司研究卡片
```

---

## 4. 新增/修改文件

| 文件 | 类型 | 说明 |
|------|------|------|
| `src/core/xhs-mcp-client.js` | 新建 | 通用 MCP over HTTP 客户端，封装 initialize/tools_list/tools_call |
| `src/core/company-research.js` | 新建 | 业务编排：搜索 → 详情 → 去重 → prompt 构建 |
| `src/sidepanel.html` | 修改 | 替换 `panel-research` 占位面板 |
| `src/sidepanel.js` | 修改 | 注册 research Tab onEnter，渲染 UI，调用 company-research |
| `src/options.html` | 修改 | 新增「小红书 MCP」配置区块 |
| `src/options.js` | 修改 | 保存/加载 MCP 配置、连接测试、登录状态检测 |
| `src/background.js` | 修改 | 新增 `xhsResearch` action 转发到 MCP Server |
| `src/core/prompt-store.js` | 修改 | 新增 `company-research` 默认 prompt 模板 |
| `src/manifest.json` | 修改 | 版本号 1.0.0 → 1.3.0；permissions 已含 `<all_urls>` 无需追加 |
| `src/styles/components.css` | 修改 | 新增公司研究卡片样式 |
| `README.md` | 修改 | 补充小红书 MCP 部署说明 |

---

## 5. 模块边界与依赖

```
sidepanel.js ──→ company-research.js ──→ xhs-mcp-client.js
        │                  │
        ↓                  ↓
   prompt-store.js   background.js (fetch MCP)
        │
        ↓
   callAiApi (已有)
```

- `xhs-mcp-client.js` 只负责 JSON-RPC 协议，不依赖 UI。
- `company-research.js` 负责业务编排，可独立测试。
- `sidepanel.js` 只负责渲染和事件绑定。
- `background.js` 只负责网络转发。

---

## 6. 配置模型

存储 key：`xhsMcpConfig` in `chrome.storage.sync`

```json
{
  "enabled": true,
  "endpoint": "http://localhost:18060/mcp",
  "transport": "http",
  "searchCount": 10,
  "detailCount": 5,
  "toolNames": {
    "search": "search_feeds",
    "detail": "get_feed_detail",
    "auth": "check_login_status"
  }
}
```

---

## 7. UI 设计

### 7.1 公司研究 Tab（sidepanel）

布局（400px 宽度内）：

```
┌─────────────────────────────────────┐
│  🔍 公司研究                          │
├─────────────────────────────────────┤
│  公司名 [________] [📍当前岗位]        │
│  关键词 [面试][加班][薪资][氛围] +更多 │
│         [    开始研究    ]            │
├─────────────────────────────────────┤
│  ⚠️ 未配置 MCP 时的引导卡片（可收起）   │
├─────────────────────────────────────┤
│  ⏳ 搜索中...                         │
│  来源 1/5 小红书-xxx 面试经验          │
├─────────────────────────────────────┤
│  📊 研究结论卡片                      │
│  ├ 面试经验                           │
│  ├ 加班情况                           │
│  ├ 部门氛围                           │
│  ├ 薪资爆料                           │
│  ├ 风险提示                           │
│  └ 信息来源 [1][2][3]...             │
├─────────────────────────────────────┤
│  [复制结论] [重新生成]                 │
└─────────────────────────────────────┘
```

### 7.2 设置页（options）

新增「小红书 MCP」折叠面板：
- 启用开关
- MCP 端点输入框（默认 http://localhost:18060/mcp）
- 搜索结果数 / 详情笔记数
- 连接测试按钮
- 登录状态检测按钮
- 未登录时显示「前往登录」流程说明

---

## 8. Prompt 模板

Scope：`company-research`

变量：
- `{company}` - 公司名
- `{keyword}` - 用户选择的关键词
- `{notes}` - 拼接后的笔记原文（标题 + 摘要 + 高赞评论）

输出格式要求：
```
## 面试经验
...
## 加班情况
...
## 部门氛围
...
## 薪资爆料
...
## 风险提示
...
## 信息来源
- [1] 标题（作者）
- [2] ...
```

约束：
- 只能基于提供的笔记内容，不得编造。
- 不确定时明确标注「信息不足」。
- 区分「高频共识」与「个别观点」。

---

## 9. 错误处理与降级

| 场景 | 行为 |
|------|------|
| MCP Server 未启动 | 显示设置引导 + 一键打开 options |
| 未登录小红书 | 提示用户运行登录工具并扫码 |
| 搜索无结果 | 建议换关键词或确认公司名 |
| 详情获取失败 | 用搜索结果标题/摘要继续总结，标注部分来源缺失 |
| AI 调用失败 | 保留原始笔记列表，提示重试 |
| 网络超时 | 重试 1 次，仍失败则提示检查本地服务 |

---

## 10. 安全与隐私

1. 所有小红书请求走本地 MCP Server，扩展本身不缓存 cookie。
2. 搜索结果临时存储在 `chrome.storage.local`（7 天后清理或下次搜索覆盖）。
3. 不向任何第三方云服务发送公司名或笔记内容。
4. 不请求额外浏览器权限；`<all_urls>` 已存在，仅用于本地 localhost 调用。

---

## 11. 测试计划

### 11.1 单元测试

- `xhs-mcp-client.js`: 解析 JSON-RPC 响应、错误码映射、超时重试。
- `company-research.js`: prompt 构建、笔记去重、结果裁剪。

### 11.2 集成测试

- 启动 xpzouying/xiaohongshu-mcp 后，扩展能完成「搜索 → 详情 → AI 总结」端到端流程。
- 未启动服务时，引导信息正确显示。

### 11.3 手动测试清单

- [ ] 公司研究 Tab 入口正常
- [ ] 关键词 chips 可切换
- [ ] 搜索加载态可中断
- [ ] 结果卡片各区块正确渲染
- [ ] 复制结论到剪贴板
- [ ] options 连接测试成功/失败反馈
- [ ] 无账号时引导文案清晰
- [ ] build 通过，manifest 版本正确

---

## 12. 验收标准

1. `panel-research` 占位被替换为可交互的公司研究面板。
2. 用户完成 MCP 配置后，能在侧栏完成一次完整的公司研究查询。
3. 无配置/无服务时，用户能在 2 步内知道如何安装和启动 MCP Server。
4. `manifest.json` 版本更新为 `1.3.0`。
5. 代码通过 `code-review-checklist` 自查。
6. 不破坏现有岗位分析、批量、记录等其他 Tab 功能。

---

## 13. 风险与备选

| 风险 | 影响 | 备选方案 |
|------|------|---------|
| 用户不愿本地部署 MCP Server | 功能使用率低 | 二期接入 DevinChen2014 云端 API（需用户手动填写 key） |
| 小红书反爬升级 | 抓取失败 | 降级为只展示搜索标题 + 提示用户手动打开 |
| MCP 协议细节差异 | 与其他 fork 不兼容 | 提供工具名自定义配置 + 模糊匹配 |

---

## 🔍 Spec 验证报告

> 验证时间：2026-07-01
> 验证结果：✅ 全部通过（已修正子代理误报）

### 📦 存在性校验

| # | 实体 | 类型 | 来源位置 | 结果 | 备注 |
|---|------|------|---------|------|------|
| 1 | `src/core/xhs-mcp-client.js` | 文件 | 新增/修改文件表 | ✅ EXISTS | 已创建 |
| 2 | `src/core/company-research.js` | 文件 | 新增/修改文件表 | ✅ EXISTS | 已创建 |
| 3 | `src/sidepanel.html` | 文件 | 新增/修改文件表 | ✅ EXISTS | 已修改 |
| 4 | `src/sidepanel.js` | 文件 | 新增/修改文件表 | ✅ EXISTS | 已修改 |
| 5 | `src/options.html` | 文件 | 新增/修改文件表 | ✅ EXISTS | 已修改 |
| 6 | `src/options.js` | 文件 | 新增/修改文件表 | ✅ EXISTS | 已修改 |
| 7 | `src/background.js` | 文件 | 新增/修改文件表 | ✅ EXISTS | 已修改 |
| 8 | `src/core/prompt-store.js` | 文件 | 新增/修改文件表 | ✅ EXISTS | 已修改 |
| 9 | `src/manifest.json` | 文件 | 新增/修改文件表 | ✅ EXISTS | 版本已更新 1.3.0 |
| 10 | `src/styles/components.css` | 文件 | 新增/修改文件表 | ✅ EXISTS | 已修改 |
| 11 | `README.md` | 文件 | 新增/修改文件表 | ✅ EXISTS | 已补充 MCP 说明 |
| 12 | `XhsMcpClient` | 类 | 数据流/集成点 | ✅ EXISTS | `src/core/xhs-mcp-client.js:156` |
| 13 | `MCP_ERROR_CODES` | 常量 | 数据流/集成点 | ✅ EXISTS | `src/core/xhs-mcp-client.js:22` |
| 14 | `getXhsMcpConfig` | 函数 | 数据流/集成点 | ✅ EXISTS | `src/core/company-research.js:31` |
| 15 | `checkXhsAuth` | 函数 | 数据流/集成点 | ✅ EXISTS | `src/core/company-research.js:119` |
| 16 | `searchXhsFeeds` | 函数 | 数据流/集成点 | ✅ EXISTS | `src/core/company-research.js:126` |
| 17 | `getXhsFeedDetail` | 函数 | 数据流/集成点 | ✅ EXISTS | `src/core/company-research.js:133` |
| 18 | `buildCompanyResearchPrompt` | 函数 | 数据流/集成点 | ✅ EXISTS | `src/core/company-research.js:219` |
| 19 | `runCompanyResearch` | 函数 | 数据流/集成点 | ✅ EXISTS | `src/core/company-research.js:276` |
| 20 | `handleXhsResearch` | 函数 | 数据流/集成点 | ✅ EXISTS | `src/background.js:382` |
| 21 | `renderCompanyResearch` | 函数 | 数据流/集成点 | ✅ EXISTS | `src/sidepanel.js:5226` |
| 22 | `startCompanyResearch` | 函数 | 数据流/集成点 | ✅ EXISTS | `src/sidepanel.js:5312` |

### ✍️ 签名一致性

| # | 方法调用 | Spec 描述 | 实际签名 | 结果 |
|---|---------|----------|---------|------|
| 1 | `XhsMcpClient.constructor(config)` | `constructor(config)` | `constructor(config)` | ✅ MATCH |
| 2 | `XhsMcpClient.initialize()` | `initialize()` | `initialize()` | ✅ MATCH |
| 3 | `XhsMcpClient.checkAuth()` | `checkAuth()` | `checkAuth()` | ✅ MATCH |
| 4 | `XhsMcpClient.searchFeeds(keyword, count)` | `searchFeeds(keyword, count)` | `searchFeeds(keyword, count = 10)` | ✅ MATCH |
| 5 | `XhsMcpClient.getFeedDetail(noteId, xsecToken)` | `getFeedDetail(noteId, xsecToken)` | `getFeedDetail(noteId, xsecToken)` | ✅ MATCH |
| 6 | `handleXhsResearch(payload)` | `handleXhsResearch(payload)` | `handleXhsResearch(payload)` | ✅ MATCH |
| 7 | `runCompanyResearch(company, keywordItem)` | `runCompanyResearch(company, keywordItem)` | `runCompanyResearch(company, keywordItem)` | ✅ MATCH |

### 📐 模式合规性

| # | 功能 | 推荐模式 | Spec 方案 | 结果 |
|---|------|---------|----------|------|
| 1 | MCP 网络请求 | background service worker 转发 | `chrome.runtime.sendMessage` → background → fetch localhost | ✅ COMPLIANT |
| 2 | 跨模块通信 | `chrome.runtime.sendMessage` | sidepanel / options 均使用 `chrome.runtime.sendMessage` | ✅ COMPLIANT |
| 3 | 配置持久化 | `chrome.storage.sync` | `xhsMcpConfig` 存于 sync | ✅ COMPLIANT |
| 4 | 侧边栏 UI | 400px 宽度约束 | 公司研究面板未超出 400px | ✅ COMPLIANT |
| 5 | CSP 合规 | 无外部 CDN / 无 eval | 未引入外部资源 | ✅ COMPLIANT |

### 📋 需求覆盖度

| # | 需求要点 | Spec 覆盖 | 结果 |
|---|---------|----------|------|
| 1 | 公司研究 Tab UI | 第 7 章 UI 设计 + sidepanel.html/js | ✅ COVERED |
| 2 | MCP 配置页 | 第 7.2 章 + options.html/js | ✅ COVERED |
| 3 | 搜索小红书笔记 | `searchXhsFeeds` + background 转发 | ✅ COVERED |
| 4 | 获取笔记详情 | `getXhsFeedDetail` + 并行获取 | ✅ COVERED |
| 5 | LLM 总结生成报告 | `buildCompanyResearchPrompt` + `callAiApi` | ✅ COVERED |
| 6 | 复制/重新生成 | `btnResearchCopy` / `btnResearchRegenerate` | ✅ COVERED |
| 7 | 未登录/未启动服务引导 | `showResearchSetupBanner` + options 连接测试/登录检测 | ✅ COVERED |
| 8 | manifest 版本 1.3.0 | 第 11 章验收标准 | ✅ COVERED |
| 9 | README 补充 MCP 部署说明 | 第 11 章验收标准 | ✅ COVERED |

### 🛠️ 修正记录
- 修复 `sidepanel.js` 中 `escapeHtml` 函数重复声明导致的构建失败。
- 补充 `tests/unit/xhs-mcp-client.test.js` 与 `tests/unit/company-research.test.js` 单元测试。
- 验证 `manifest.json` 版本已更新为 `1.3.0`。
- 验证 `README.md` 已补充小红书 MCP 部署与配置说明。
