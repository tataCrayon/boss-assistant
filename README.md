# AI求职助手

<div align="center">

**3 秒看清一个岗位值不值得投**

一个 Chrome 扩展，让你在 [Boss直聘](https://www.zhipin.com) 刷岗时，
不再凭感觉判断"这个匹不匹配，能不能聊"。

[![Manifest V3](https://img.shields.io/badge/Manifest-V3-6366f1?logo=googlechrome&logoColor=white)](https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3)
[![Vite](https://img.shields.io/badge/Vite-5.4-646cff?logo=vite&logoColor=white)](https://vitejs.dev/)
[![License](https://img.shields.io/badge/License-MIT-22c55e)](./LICENSE)
[![Privacy](https://img.shields.io/badge/Privacy-100%25%20Local-f59e0b)](#六-隐私与安全)

</div>

![产品截图](docs/images/screenshot.png)

---

## 一、它能解决什么

在 Boss直聘上找工作，大多数人不是找不到岗位，而是**不知道哪些值得投**：

| 痛点         | 你在经历的                                                 |
| ------------ | ---------------------------------------------------------- |
| **信息过载** | 每天刷 100+ 岗位，JD 看完眼睛累，投完石沉大海              |
| **匹配盲区** | 岗位要求 5 年经验你 3 年，JD 里没写但你投了——HR 已读不回   |
| **话术焦虑** | "为什么离职""介绍你自己"每次都要现编，语气要么太硬要么太舔 |
| **进度混乱** | 投了 50 家，忘了谁聊过、谁面过、谁在等 Offer               |

**这个插件的作用**：把"判断值不值 + 准备好话术 + 跟踪进度"这三件事，**全部集成在岗位页面右侧**，不用切标签、不用开 Excel、不用脑记。

---

## 二、核心功能（与界面一一对应）

### 📊 岗位分析 —— 看见 JD 的瞬间，就知道匹配度

打开任意岗位页，右侧侧边栏自动抓取职位信息，AI 分析后给出：

- **岗位信息卡片**：公司、薪资、地点、经验要求一目了然
- **技能匹配图谱**：已具备 / 部分匹配 / 缺失技能三色拆解
- **匹配度评分**：量化你和这个岗位的适配程度
- **AI 智能诊断**：一键深度分析岗位职责与你的简历契合点
- **自荐语一键生成**：基于你的简历和当前岗位，生成 150 字以内、像真人给 HR 发消息口吻的自我介绍——**不是套话，是能直接点发送的那种**

```
您好！我有 3 年 Java + AI 开发经验，主导过某银行智能客服 Agent 系统
从 0 到 1 落地，熟悉 LangChain、CrewAI 等框架及 RAG/记忆机制，
在阿里背景金融公司积累了 AIOps 工程经验。看到贵司 Agent 方向高度契合，
期待与您进一步沟通，合适可以发您一份详细履历。
```

- 自然对话风格，带"我/过/期待进一步沟通"——像真人，不像机器人
- 一键复制，直接粘贴到 Boss 直聘聊天框
- **生成图片卡片**：把分析结果做成带水印的分享卡片，发给朋友或求职教练参谋

### 📝 便利贴 —— 高频问题，提前备好答案

面试和沟通中反复被问的问题，提前写好标准答案：

- 最多 20 条，分页管理
- 单击一键复制，双击就地编辑
- 支持 JSON 导入导出，换电脑不丢数据

> "为什么离职""你的优缺点""期望薪资"——以后再被问，不用现想。

### 🔍 诊断中心 —— 简历和市场的差距，看得一清二楚

- **技能雷达图**：你的技术栈 vs 市场热门需求，一眼看出该补什么
- **投递反馈分析**：已读不回？诊断是简历问题还是匹配度问题
- **优化建议**：具体告诉你哪句话该改、哪个项目该展开

### 📜 分析记录 —— 投过的岗位，都有迹可循

- 每次 AI 分析自动存档，随时回看当时为什么投 / 为什么不投
- 支持批量导出 Excel，方便整体复盘求职策略
- 避免"这个公司我投过吗"的尴尬

### 📋 列表批量 —— 刷列表页时，批量预判

不用一个个点进岗位详情，在职位列表页就能：

- 批量抓取多个 JD
- 快速筛选高匹配度岗位
- 批量生成自荐语，高效投递

### ⚙️ 更多 —— 简历管理与设置

- **简历管理**：支持 PDF / Word / 纯文本导入，本地解析不上传
- **多简历切换**：投技术岗用技术简历，投管理岗用管理简历
- **API 配置**：OpenAI / Claude / DeepSeek / 任意兼容接口，你自己说了算
- **Prompt 自定义**：默认提示词不够满意？自己调，系统会自动版本管理

---

## 三、5 分钟上手

### 3.1 开发者安装（源码）

```bash
# 1. 克隆项目
git clone https://github.com/yourname/boss-assistant.git
cd boss-assistant

# 2. 安装依赖
npm install

# 3. 构建扩展
npm run build
# → 产物在 dist/ 目录
```

然后在 Chrome 中：

1. 打开 `chrome://extensions`
2. 打开右上角「开发者模式」
3. 点击「加载已解压的扩展程序」→ 选择 `dist/` 目录

### 3.2 开发模式（HMR 热重载）

```bash
npm run dev
```

改 `sidepanel.html` / `sidepanel.js` → 侧边栏**无感热更新**，
无需切窗口、无需手动 reload。详见 [Vite 工作流](#五-开发指南)。

### 3.3 首次使用

1. 打开插件设置页（点击工具栏图标 → 设置）
2. 填入 API Key（支持 OpenAI / Claude / DeepSeek / 任意 OpenAI 兼容服务）
3. 上传简历 PDF / Word，或直接粘贴文本
4. 完成 ✅ → 打开 [Boss直聘](https://www.zhipin.com) 任意岗位页 → 侧边栏自动展开

---

## 四、技术栈

| 层       | 选型                                            | 理由                                |
| -------- | ----------------------------------------------- | ----------------------------------- |
| 扩展规范 | **Manifest V3**                                 | Google 主推，未来方向               |
| 构建工具 | **Vite 5** + **@crxjs/vite-plugin**             | HMR 热重载，开发体验完爆手动 reload |
| 业务代码 | **原生 JS**（无框架）                           | 包体小、首屏快、CSP 友好            |
| 样式     | **内联 CSS** + **CSS 变量**                     | 侧边栏 400px 宽定制，避免外部依赖   |
| 第三方库 | **pdf.js** / **mammoth.js** / **html-to-image** | 本地化，**零 CDN**                  |
| AI API   | **OpenAI / Claude / 兼容协议**                  | 用户自配，**零运营成本**            |
| 持久化   | **chrome.storage**（local + sync）              | API Key 用 sync，简历用 local       |
| E2E 测试 | **Playwright**                                  | 真实浏览器环境                      |

### 4.1 关键技术决策

- **CSP 友好**：全程零 `eval` / 零 `new Function` / 零远程代码
- **html-to-image 替代 html2canvas**：避免 CSP `unsafe-eval` 问题
- **API 请求走 background service worker**：绕过网页 CORS 限制
- **简历存 local（5MB）而非 sync（8KB）**：简历一般几十 KB，但留足余量

---

## 五、开发指南

### 5.1 目录结构

```
boss-assistant/
├── src/                          # 扩展源码
│   ├── sidepanel.html/js         # 主侧边栏（6 Tab + EventBus + 9 状态机）
│   ├── state-ui.js               # AI 触点 9 状态机（V1.3）
│   ├── options.html/js           # 设置页（API Key / 简历 / Prompt）
│   ├── content.js                # BOSS 直聘页面脚本（抓取 JD）
│   ├── background.js             # Service Worker（消息转发 / CORS 代理）
│   ├── prompt-store.js           # Prompt 模板 + 自动升级机制
│   ├── prompt-ui.js              # Prompt 编辑器 UI
│   ├── chat-history.js           # 沟通记录管理
│   ├── notify.js                 # 统一反馈层（toast / banner / 进度）
│   ├── logger.js                 # 日志
│   ├── manifest.json             # 扩展清单
│   ├── styles/                   # CSS（tokens / base / components）
│   ├── lib/                      # 第三方库（本地化）
│   └── icons/                    # 扩展图标
├── tests/
│   ├── unit/                     # Vitest 单元测试（V1.3）
│   └── e2e/                      # Playwright 端到端测试
├── .agents/
│   ├── rules/                    # AI 工程师工作流规则
│   └── skills/                   # 项目级 Skills
├── .aicoding/
│   ├── context/                  # 各版本 Spec / 任务索引
│   └── skills-research/          # Skill 调研资料
├── .notes/                       # 项目基础资产（brief / 架构 / 术语）
├── vite.config.js
├── vitest.config.js
├── playwright.config.cjs
├── package.json
└── README.md                     # 本文件
```

### 5.2 常用命令

```bash
npm run dev          # 启动 Vite 开发服务器（HMR）
npm run build        # 构建生产版本 → dist/
npm run preview      # 本地预览构建产物

npm run test:unit          # 跑 Vitest 单元测试
npm run test:unit:watch    # Vitest watch 模式
npm run test:e2e           # 跑 Playwright E2E 测试
npm run test:e2e:ui        # Playwright UI 模式（带时间线）
npm run test:install       # 安装 Playwright 浏览器
```

### 5.3 修改清单

| 你想改... | 文件                    | 注意事项                                |
| --------- | ----------------------- | --------------------------------------- |
| UI 样式   | `src/styles/tokens.css` | 优先改设计令牌，不直接改组件            |
| 抓取逻辑  | `src/content.js`        | 注意 BOSS 直聘 DOM 变动，需带容器白名单 |
| AI Prompt | `src/prompt-store.js`   | 带 `version` 字段，新版自动覆盖         |
| 反馈层    | `src/notify.js`         | 所有 toast / banner 统一入口            |
| 扩展配置  | `src/manifest.json`     | ⚠️ 高风险，权限变动需重新审核           |

### 5.4 AI 工程师工作流（可复用）

本项目配套了一套「让 AI 像资深工程师那样工作」的工作流：

- **`.agents/rules/`** — 编码规范、任务执行、知识路由、熔断协议
- **`.agents/skills/`** — 项目级 Skill（如 `boss-extension-ui`）
- **`.aicoding/context/V3.0/SPEC.md`** — 当前版本 Spec 模板
- **`AGENTS.md`** — AI Agent 行为宪法

> 这套工作流**不依赖任何特定项目**，可以整体 `cp -r .agents/ .aicoding/` 复用到你的下一个项目。

---

## 六、隐私与安全

- ❌ **不上传任何数据** 到我们的服务器（因为我们没服务器）
- ❌ **不收集任何统计**（连"安装量"都不跟踪）
- ❌ **不内嵌远程代码**（CSP `script-src 'self'`，禁止 CDN）
- ✅ API Key 和简历**仅存浏览器本地**（`chrome.storage.local`）
- ✅ AI 调用**直连用户配置的 endpoint**，不经过任何中间层
- ✅ 代码完全开源，欢迎审计

### 6.1 权限清单

```json
{
    "permissions": [
        "activeTab", // 获取当前标签页 URL
        "scripting", // 注入 content script
        "storage", // 本地存储（API Key / 简历 / 历史）
        "clipboardWrite", // 一键复制话术
        "sidePanel" // Chrome 侧边栏
    ],
    "host_permissions": [
        "*://*.zhipin.com/*", // 仅作用于 BOSS 直聘
        "<all_urls>" // 通用抓取（其他招聘站预留）
    ]
}
```

---

## 七、路线图

- **V1.0** ✅ 核心三件套：JD 分析 + 便利贴 + 沟通统计
- **V1.2** ✅ UI 优化 + 简历提取 + Prompt 优化
- **V1.3** 🚧 **5+1 Tab 重构**：岗位分析 / 便利贴 / 诊断中心 / 分析记录 / 列表批量 + 更多，EventBus + 9 状态机 + Liquid Glass UI + 动效统一 + 单元测试
- **V1.4** 📋 批量生成 + 分析记录持久化 + Excel 导出 + 在线编辑
- **V2.0** 💭 Dark Mode / 跨站支持（拉勾 / 猎聘）/ AI 智能回复 HR

---

## 八、贡献

欢迎 Issue 和 PR！

### 8.1 提交 Issue 前

1. 搜索是否已有相同问题
2. 提供：Chrome 版本 / 扩展版本 / 复现步骤 / 期望 vs 实际
3. 打开设置页 → 「调试控制台」→ 复制日志

### 8.2 提交 PR 前

1. 读 `AGENTS.md` 了解 AI 协作工作流
2. 复杂功能**先写 Spec**（参考 `.aicoding/context/V3.0/SPEC.md`）
3. 跑 `npm run test:e2e` 确保测试通过
4. 遵循 `.agents/rules/coding-standards.md` 编码规范

### 8.3 开发理念

- **反馈先行**：每步操作都要有反馈，每类失败都要告诉用户下一步
- **本地优先**：能不联网就不联网，能本地算就本地算
- **零 AI 痕迹**：UI 不要"AI 味儿"（默认紫色 + Inter 字体 + 白底），选有观点的设计

---

## 九、致谢

- [Anthropic Skills](https://github.com/anthropics/skills) — Skill 系统设计灵感
- [@crxjs/vite-plugin](https://crxjs.dev/vite-plugin) — 让 Chrome 扩展开发拥有现代工程体验
- [pdf.js](https://mozilla.github.io/pdf.js/) / [mammoth.js](https://github.com/mwilliamson/mammoth.js) — 本地文档解析
- [html-to-image](https://github.com/bubkoo/html-to-image) — 零 CSP 风险的卡片导出

---

## 十、License

[MIT](./LICENSE) — 自由使用、修改、商用，保留版权声明即可。
