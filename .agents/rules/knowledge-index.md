# 知识资产索引

> 本文档是 `.notes/` 知识资产的索引，支持关键词检索。
> **行动前四问 Q2** 阶段加载本索引，决定查阅哪类知识资产。

---

## 一、Foundation（基座层）

| 文件 | 关键词 | 描述 | 最后更新 |
|------|--------|------|---------|
| `foundation/project-brief.md` | 项目, 简介, 目标, 愿景 | 项目简介和目标 | 2026-06-13 |
| `foundation/system-map.md` | 系统地图, 模块, 依赖, 数据流 | 系统全景地图 | 2026-06-13 |
| `foundation/tech-context.md` | 技术栈, 硬约束, 版本, Chrome, 扩展 | 技术栈上下文（含工程硬约束） | 2026-06-13 |
| `foundation/architecture.md` | 架构, 模块, 组件, 系统 | 系统架构（V1.0 视角） | 2026-06-13 |
| `foundation/tech-stack.md` | 技术栈, 版本, 依赖 | 技术栈清单 | 2026-06-06 |
| `foundation/glossary.md` | 术语, 词汇, 定义 | 术语表 | 2026-06-06 |
| `foundation/decisions/001-manifest-v3.md` | ADR, 架构决策, Vite, crxjs | 锁版本决策 | 2026-06-13 |
| `foundation/decisions/002-card-screenshot-strategy.md` | ADR, 卡片, 截图 | 卡片截图策略 | 2026-06-13 |
| `foundation/decisions/003-selector-fallback-chain.md` | ADR, BOSS, 选择器, 降级链 | BOSS 选择器降级链决策 | 2026-06-13 |

---

## 二、Patterns（模式层）

### 2.1 Canonical（编码范本）

| 文件 | 关键词 | 描述 | 最后更新 |
|------|--------|------|---------|
| `patterns/canonical/sidepanel-ui.md` | Side Panel, 侧边栏, 400px, UI 范本 | 侧边栏 UI 范本 | 2026-06-13 |
| `patterns/canonical/boss-dom-scraping.md` | BOSS, 抓取, 降级链, 黑名单 | BOSS DOM 抓取范本 | 2026-06-13 |
| `patterns/canonical/card-screenshot.md` | 卡片, 截图, html-to-image | 卡片截图范本 | 2026-06-13 |
| `patterns/canonical/message-passing.md` | 消息传递, runtime, sendMessage | Chrome 消息传递范本 | 2026-06-13 |
| `patterns/canonical/ai-provider.md` | AI, OpenAI, Anthropic, API | AI Provider 集成范本 | 2026-06-13 |
| `patterns/canonical/chrome-storage.md` | 存储, sync, local, 配置 | Chrome Storage 范本 | 2026-06-13 |

### 2.2 Architecture（架构模式）

| 文件 | 关键词 | 描述 | 最后更新 |
|------|--------|------|---------|
| `patterns/architecture/chrome-extension-arch.md` | Chrome, 扩展, 架构, MV3 | Chrome 扩展架构模式 | 2026-06-13 |

### 2.3 Playbooks（操作手册）

| 文件 | 关键词 | 描述 | 最后更新 |
|------|--------|------|---------|
| `patterns/playbooks/dev-setup.md` | 开发, 环境, 搭建, 调试 | 开发环境搭建 | 2026-06-13 |
| `patterns/playbooks/test-e2e.md` | E2E, Playwright, 测试 | E2E 测试手册 | 2026-06-13 |
| `patterns/playbooks/release.md` | 发布, Chrome Web Store, 上架 | 发布流程手册 | 2026-06-13 |

### 2.4 Troubleshooting（排查手册）

| 文件 | 关键词 | 描述 | 最后更新 |
|------|--------|------|---------|
| `patterns/troubleshooting/card-blank-screenshot.md` | 卡片, 截图, 空白 | 卡片截图空白排查 | 2026-06-13 |
| `patterns/troubleshooting/sidebar-overflow.md` | 侧边栏, 溢出, 挤压 | 侧边栏内容溢出排查 | 2026-06-13 |
| `patterns/troubleshooting/boss-selector-fail.md` | BOSS, 选择器, 抓取失败 | BOSS 选择器失效排查 | 2026-06-13 |
| `patterns/troubleshooting/csp-violation.md` | CSP, unsafe-eval, html2canvas | CSP 违规排查 | 2026-06-13 |

### 2.5 Anti-patterns（反模式）

| 文件 | 关键词 | 描述 | 最后更新 |
|------|--------|------|---------|
| `patterns/anti-patterns.md` | 反模式, 禁止, 错误做法 | 反模式清单 | 2026-06-13 |

---

## 三、Knowledge（知识层 - 项目专属）

| 文件 | 关键词 | 描述 | 最后更新 |
|------|--------|------|---------|
| `knowledge/prd-original.md` | PRD, 需求, 原始 | 原始需求文档 | 2026-06-06 |
| `knowledge/spec-document.md` | Spec, 规格 | 项目规格说明书 | 2026-06-06 |

---

## 四、Analysis（分析层）

| 文件 | 关键词 | 描述 | 最后更新 |
|------|--------|------|---------|
| `analysis/product-review.md` | 产品, 复盘 | 产品复盘 | 2026-06-06 |
| `analysis/case-validation.md` | Case, 验证 | Case 验证 | 2026-06-06 |
| `analysis/iterations-log.md` | 迭代, 记录 | 迭代记录 | 2026-06-06 |

---

## 五、关键词检索

### 5.1 按关键词查找

| 关键词 | 资产类型 | 优先文件 |
|--------|---------|---------|
| 抓取, 抓不到, BOSS | Patterns/canonical | `patterns/canonical/boss-dom-scraping.md` |
| 选择器失效, 黑名单 | Troubleshooting | `patterns/troubleshooting/boss-selector-fail.md` |
| 卡片, 截图, 复制 | Patterns/canonical | `patterns/canonical/card-screenshot.md` |
| 截图空白 | Troubleshooting | `patterns/troubleshooting/card-blank-screenshot.md` |
| 侧边栏, 挤压, 溢出 | Troubleshooting | `patterns/troubleshooting/sidebar-overflow.md` |
| Side Panel, UI, 400px | Patterns/canonical | `patterns/canonical/sidepanel-ui.md` |
| AI, OpenAI, Anthropic | Patterns/canonical | `patterns/canonical/ai-provider.md` |
| 消息传递, sendMessage | Patterns/canonical | `patterns/canonical/message-passing.md` |
| 存储, sync, local | Patterns/canonical | `patterns/canonical/chrome-storage.md` |
| CSP, unsafe-eval, html2canvas | Troubleshooting | `patterns/troubleshooting/csp-violation.md` |
| 架构, MV3, Service Worker | Patterns/architecture | `patterns/architecture/chrome-extension-arch.md` |
| 反模式, 禁止, 错误 | Patterns | `patterns/anti-patterns.md` |
| 开发, 调试, 环境 | Playbooks | `patterns/playbooks/dev-setup.md` |
| E2E, Playwright | Playbooks | `patterns/playbooks/test-e2e.md` |
| 系统地图, 模块依赖 | Foundation | `foundation/system-map.md` |
| 硬约束, 锁版本, Vite | Foundation | `foundation/tech-context.md` |
| ADR, 决策, 截图策略 | Foundation/decisions | `foundation/decisions/002-card-screenshot-strategy.md` |
| 简历, 5MB, sync 限制 | Patterns/canonical | `patterns/canonical/chrome-storage.md` |
| 评分, scoreIntro, 四维度 | Analysis | `analysis/match-scoring/scoring-model.md` |
| 自荐语, 推荐文本, Prompt 演进 | Analysis | `analysis/recommendation-text/business-flow.md` |
| 消息流, Action 白名单, 跨上下文 | Analysis | `analysis/message-flow/architecture.md` |
| 发布, Chrome Web Store, SemVer | Playbooks | `patterns/playbooks/release.md` |

---

## 六、更新日志

- **2026-06-13 (二轮)**：新增 analysis/ 业务链路深度分析（match-scoring / recommendation-text / message-flow 三个子目录）；新增 patterns/playbooks/release.md 发布流程；扩展关键词检索表
- **2026-06-13**：扩展 patterns/ 三层结构（canonical/architecture/playbooks/troubleshooting + anti-patterns）；新增 foundation/system-map.md、tech-context.md；补充 3 份 ADR；更新所有关键词检索表
- 2026-06-06: 初始版本，建立索引结构

---

## 七、维护说明

每次新增/更新知识资产后，同步更新本索引：

1. 在对应分类中添加/更新条目
2. 在关键词检索表中添加新关键词
3. 更新"最后更新"时间

---

**最后更新**：2026-06-13
**维护者**：Trae AI 助手
