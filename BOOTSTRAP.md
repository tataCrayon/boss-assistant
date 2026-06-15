# BOOTSTRAP - AI求职助手 AI Coding 工作流启动引导

> 把整个 prompt 喂给 AI，即可让 AI 自动完成 AI求职助手项目的工作流部署与适配。
> 适配对象：**AI求职助手**（Chrome 扩展，Manifest V3，JavaScript/HTML/CSS）。

---

## 用法

1. 打开 AI IDE（Trae / Cursor / Claude Code 等）
2. 把下方"提示词"完整复制到新对话
3. AI 会读取本工作流（AGENTS.md、.agents/rules/、.agents/skills/）并完成部署

---

## 提示词

```
你现在是 AI求职助手项目的 AI 工程师助手。请按以下步骤自动完成 AI Coding 工作流部署：

## 1. 阅读项目入口
请先阅读本项目的入口文档：
- AGENTS.md（项目身份、核心原则、工作流索引）
- WORKFLOW.md（项目工作流概览）
- README.md（项目功能与使用说明）

## 2. 阅读工作流四层架构
按以下顺序了解工作流结构：
- .agents/rules/（10 个规则文件：基础规则层）
- .agents/skills/（12 个技能文件：领域技能层）
- .aicoding/（闭环与持久化层）
- AGENTS.md 中的"知识资产路由"和"工作流闭环"章节（路由与决策层）

## 3. 完成占位符适配
在 AGENTS.md、.agents/rules/coding-standards.md、.notes/foundation/ 等文件中找到 {占位符}，按本项目实际值填充：

| 占位符 | 实际值 |
|--------|--------|
| {项目简述} | AI求职助手 - Boss直聘AI求职Chrome扩展，集成岗位匹配度分析、AI 推荐文本生成、推荐文本质量评分、卡片截图分享 |
| {交互语言} | 中文 |
| {领域特定类型约束} | CSP 合规（无 CDN/eval/inline script）、侧边栏固定 400px、消息传递走 chrome.runtime |
| {项目特定铁律} | 卡片截图必须用"临时 fixed 定位"（禁止离屏 -9999px）；DOM 选择器配 15+ 回退 + 启发式兜底 |

## 4. 初始化 .notes 知识资产目录
按 templates/.notes-scaffold.md 创建 .notes/ 结构：
- .notes/foundation/project-brief.md — 项目简报
- .notes/foundation/system-map.md — 系统全景地图（模块：sidepanel/options/popup/content/background/lib）
- .notes/foundation/tech-context.md — 技术栈上下文（Manifest V3 / Vitest / Playwright）
- .notes/foundation/glossary.md — 业务术语表
- .notes/patterns/canonical/ — 编码范本（侧边栏 UI、AI Provider、消息传递、卡片截图、Boss DOM 抓取）
- .notes/patterns/troubleshooting/ — 排查手册（卡片截图空白、侧边栏溢出、Boss 选择器失效等）
- .notes/patterns/anti-patterns.md — 反模式（innerHTML 拼接、离屏 -9999px 截图、chrome.extension.* 等）
- .notes/analysis/match-scoring/ — 匹配度评分规则
- .notes/analysis/recommendation-text/ — 推荐文本评分规则

## 5. 创建工作目录
- .aicoding/context/（任务持久化目录）
- .aicoding/eval/logs/（观测日志目录）
- .aicoding/eval/logs/archived/（归档子目录）

## 6. 填充知识索引
- .agents/rules/knowledge-router.md（场景路由表）
- .agents/rules/knowledge-index.md（关键词索引表）

## 7. 冒烟测试
执行以下任一简单任务做冒烟测试，验证工作流正常运行：
- "帮我在 .notes/patterns/canonical/ 下添加一个 Boss DOM 抓取的范本"
- "帮我在 .aicoding/eval/logs/ 下添加一个空的日志占位文件"
- "用 workflow-retrospective skill 生成一份空的工作流回顾报告"

## 8. 输出部署报告
输出以下内容作为部署完成的报告：
- 已适配的占位符
- 已创建的目录和文件
- 已填充的 .notes 必填文件
- 冒烟测试结果
- 下一步建议（如：填充更多 patterns/、试运行 spec-verifier 等）

## 禁止行为
- 不要修改任何业务代码（src/、manifest.json、tests/）
- 不要修改已部署的 .agents/rules/ 和 .agents/skills/（除非必要）
- 不要删除任何已有文件
- 不要跳过 .notes 必填文件

## 完成后
请生成一份详细的部署报告，列出所有变更，并给出后续 1-2 周的优化建议。
```

---

## 后续使用

部署完成后，日常使用方式：

| 场景 | 触发词 | 工作流协议 |
|------|--------|----------|
| 实现新功能 | "实现 XX 功能" | 协议 6（Chrome 扩展功能开发） |
| 写测试 | "实现后写测试" | 协议 1（实现需求并写测试） |
| 处理 CR | "处理 PR #N 的 CR 意见" | 协议 2（CR 并修复） |
| 分析影响 | "这个改动会影响哪些地方" | 协议 3（影响范围分析） |
| 找代码 | "找到所有匹配度相关的代码" | 协议 4（定位代码） |
| 视觉问题 | "按钮和文字重叠" | 协议 7（CSS/UI 修复） |
| 工作流回顾 | "周回顾"/"月复盘" | `workflow-retrospective` |
| 创建 Skill | "创建 XX Skill" | `skill-creator` |
| 沉淀知识 | "把 XX 经验沉淀到 .notes" | `knowledge-asset-manager` |
| 验证 Spec | "验证这个 Spec" | `spec-verifier` |

详细工作流见 [ai-coding-workflow-architecture.md](ai-coding-workflow-architecture.md)。

---

**最后更新**：2026-06-13
**适配项目**：AI求职助手（Chrome 扩展，Manifest V3，JavaScript/HTML/CSS）
