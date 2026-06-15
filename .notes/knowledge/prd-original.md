# AI求职助手 - 原始需求文档 (PRD)

> **文档类型**：需求文档
> **创建时间**：2026-06-06
> **来源**：原始需求
> **版本**：v1.0

---

## 一、项目定位与核心设计理念

这是一个 **Chrome 浏览器插件（Manifest V3）**，旨在作为用户在"Boss直聘"上的求职副驾驶（Copilot）。

- **设计原则**：**人机协同，安全第一**。拒绝全自动挂机聊天（防止平台风控封号），采用"AI 生成/辅助 -> 人工确认并发送"的交互模式。
- **核心功能**：一键抓取岗位描述（JD）与本地简历进行匹配并生成对比图、预设快捷常用语一键填入输入框。

---

## 二、技术栈建议

- **Chrome Extension规范**：Manifest V3 (MV3)。
- **核心 API**：`chrome.sidePanel`（使用侧边栏承载交互界面，体验更佳）、`chrome.tabs`、`chrome.scripting`。
- **UI 框架**：Tailwind CSS（内联样式替代CDN，确保CSP合规）。
- **图片生成工具**：`html2canvas`（本地版本，用于在插件内部将 HTML 渲染的表格转换为图片）。
- **文档解析**：`pdf.js`（PDF解析）、`mammoth.js`（Word文档解析）。
- **AI 接入**：通过 API 直接调用主流大模型（如 DeepSeek、GPT、Claude 等），支持 OpenAI 和 Anthropic 两种格式。

---

## 三、核心功能模块详细需求

### 功能模块 A：岗位匹配度分析与对比卡片生成

#### 步骤 1：信息获取与输入

1. **简历存储**：用户可在插件配置页（Options）录入自己的个人简历信息，支持三种方式：
   - 直接在文本框输入简历内容（Markdown 或纯文本）
   - 上传 **PDF** 文件自动解析
   - 上传 **Word (.docx)** 文件自动解析

2. **JD 自动抓取**：当用户在 Boss直聘打开某个岗位页面时，插件的 `content_script` 自动识别并抓取岗位详情。

#### 步骤 2：AI 分析与对齐 (Matching Engine)

1. **构建 Prompt 发送给 LLM**：将用户的简历、抓取到的 JD 拼装发送给 AI。
2. **大模型提示词设计要求**：
   - 生成结构化的对比表格（Markdown 格式），列包括：【岗位要求要点】、【候选人匹配背景】、【匹配度 (⭐⭐⭐⭐⭐)】。
   - **话术润色**：在保证不捏造事实的前提下，尽可能挖掘用户简历中的可迁移能力，使之契合招聘方的 JD，往高匹配度（如 90% 以上）方向描述。
   - 提供一段 50 字左右的专业自荐语总结。

#### 步骤 3：输出展现与优雅发送（重点技术实现）

1. **Markdown 渲染**：在 `sidePanel` 渲染该表格。
2. **"复制文字"按钮**：点击将表格的 Markdown 或纯文本形式写入系统剪贴板。
3. **"复制卡片图"按钮**：
   - 在 `sidePanel` 后台，将该表格套用一个高颜值的 HTML 样式模板（包含渐变色背景、匹配度百分比条等元素）。
   - 使用 `html2canvas` 将该 HTML 转换为 **PNG 格式的 Blob 对象**。
   - 使用浏览器的 Clipboard API 将该图片数据直接写入系统剪贴板（`navigator.clipboard.write`）。
   - _用户体验_：用户只需在侧边栏点击"复制卡片图"，然后在 Boss直聘的聊天输入框按 `Ctrl + V` (或 `Cmd + V`)，即可将精美的匹配度对比图发给 HR。此方案完美规避了自动调用上传接口带来的封号风险。

---

### 功能模块 B：常见回答快捷输入面板 (Quick Paste)

#### 1. 数据配置

- 用户可在插件侧边栏或配置页中，预设一系列高频问题的常用回复（如"到岗时间"、"离职原因"、"全日制学历说明"、"期望薪资"等）。

#### 2. 交互与填入

- 侧边栏列表中，每个常用语旁提供一个 `⚡ 插入` 按钮。
- **快捷填入机制**：用户在聊天界面点击该按钮后，`content_script` 自动定位当前聊天窗口的输入框（Boss直聘通常是 `contenteditable="true"` 的 `div` 或 `textarea`），将预设文本插入当前光标位置，不触发自动发送，留给用户二次微调。

---

### 功能模块 C：聊天记录管理与 AI 规整（新增）

#### 1. 聊天记录数据结构

每条聊天记录包含以下字段：
```javascript
{
  id: string,           // 唯一标识 (jobId)
  companyId: string,    // 公司ID
  companyName: string,  // 公司名称
  jobId: string,        // 岗位ID
  jobTitle: string,     // 岗位名称
  salary: string,       // 薪资
  url: string,          // 页面URL
  status: string,       // 状态: pending / chatting / interviewed / offered / rejected
  matchScore: number,   // 匹配度 (0-100)
  aiSummary: string,    // AI 自动总结
  aiNotes: string,      // AI 辅助生成的面试笔记
  keyPoints: string[],  // 关键点（AI 提取）
  nextAction: string,   // 下一步行动建议（AI 生成）
  notes: string,        // 用户备注
  createdAt: timestamp, // 创建时间
  updatedAt: timestamp, // 更新时间
  lastChatAt: timestamp,// 最后聊天时间
}
```

#### 2. 状态管理

- 待沟通（pending）
- 沟通中（chatting）
- 已面试（interviewed）
- 已获Offer（offered）
- 已结束（rejected）

#### 3. AI 规整功能

**AI 自动总结岗位信息**
- 分析岗位描述，生成一句话概括
- 提取 3 个关键技能或要求点
- 提供下一步具体可执行的行动建议

**AI 生成面试笔记**
- 预测可能被问到的 3 个问题及回答要点
- 生成应该反问面试官的 2 个问题
- 提供 30 字以内的亮点陈述

**AI 智能状态建议**
- 根据当前状态和沟通进展，智能建议状态更新

**AI 生成求职进度报告**
- 整体求职状态评估
- 成功率分析（基于已结束岗位）
- 具体可执行的行动建议

#### 4. 界面功能

- 统计概览：总计/沟通中/已获Offer
- 筛选功能：按状态筛选
- 时间格式化：刚刚/X分钟前/X小时前/X天前
- 每条记录可修改状态
- 删除记录、清空记录
- 一键打开原页面

---

## 四、插件文件结构参考 (File Structure)

开发工具创建项目时，请以此结构进行：

```text
boss-job-copilot/
├── manifest.json         # 配置文件，声明 mv3、side_panel、permissions等
├── background.js         # 后台 Service Worker，处理 sidePanel 的打开事件
├── content.js           # 内容脚本，负责抓取 Boss 页面 JD、操作聊天框插入文本
├── sidepanel.html       # 侧边栏界面 HTML
├── sidepanel.js         # 侧边栏逻辑：调用大模型 API、图片转换、剪贴板写入
├── options.html         # 配置页（录入简历、API Key、快捷语）
├── options.js           # 配置页逻辑（包含 PDF/Word 解析）
├── chat-history.js       # 聊天记录管理模块（包含 AI 规整功能）
├── icons/                # 图标资源
│   ├── icon16.png
│   ├── icon32.png
│   ├── icon48.png
│   ├── icon128.png
│   └── icon.png
└── lib/                  # 第三方库
    ├── html2canvas.min.js
    ├── pdfjs/
    │   ├── pdf.min.js
    │   └── pdf.worker.min.js
    └── mammoth.min.js
```

---

## 五、给 AI 开发工具的起始指令 (Prompt)

> "请基于以上 PRD 需求文档，先帮我编写一个最基础的 Chrome Extension (Manifest V3) 项目结构。
>
> 1. 生成符合规范的 `manifest.json`，确保包含 `sidePanel` 权限，并声明必要的 `permissions`（如 `activeTab`, `scripting`, `storage`, `clipboardWrite`）。
> 2. 编写 `background.js` 以便在用户点击插件图标时能正确唤起 `sidepanel.html`。
> 3. 编写一个基础的 `content.js`，写一个测试函数：当检测到当前域名为 `zhipin.com` 时，尝试抓取职位详情文本，并打印在控制台。
> 4. 生成一个结构简洁的 `sidepanel.html` 骨架。"

---

## 六、相关文档

- [spec-document.md](./spec-document.md) - 项目规格说明书
- [.aicoding/context/TASK_INDEX.md](../../.aicoding/context/TASK_INDEX.md) - 任务索引

---

**最后更新**：2026-06-06
**维护者**：Trae AI 助手