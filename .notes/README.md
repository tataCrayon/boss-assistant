# AI求职助手 · 项目知识资产

> `.notes/` 是项目级知识资产总览，按"变化频率"三层组织，AI 工作流可读取本目录所有内容。
> **不跟随版本迭代而被替换**；每次大版本发布后做增量更新。

---

## 一、目录结构（三层模型）

```
.notes/
├── README.md                       ← 本文件（知识库总览）
│
├── foundation/                     ← 🏗️ 基座层：项目"身份证"，极少变化
│   ├── project-brief.md            ← 项目简介
│   ├── system-map.md               ← 系统全景地图（模块/依赖/数据流）
│   ├── tech-context.md             ← 技术栈上下文（含硬约束）
│   ├── architecture.md             ← 系统架构（V1.0 视角）
│   ├── tech-stack.md               ← 技术栈与版本（向后兼容别名）
│   ├── glossary.md                 ← 术语表
│   ├── FEATURES.md                 ← 功能说明
│   ├── PRODUCT-OVERVIEW.md         ← 产品说明
│   ├── ROADMAP.md                  ← 迭代路线
│   ├── TECHNICAL-ARCHITECTURE.md   ← 技术架构（V1.1 视角）
│   └── decisions/                  ← 架构决策记录 ADR
│       ├── 001-manifest-v3.md
│       ├── 002-card-screenshot-strategy.md
│       └── 003-selector-fallback-chain.md
│
├── patterns/                       ← 🔧 模式层：可复制的编码范本
│   ├── canonical/                  ← 编码范本（新增某类代码时的范例）
│   │   ├── sidepanel-ui.md
│   │   ├── boss-dom-scraping.md
│   │   ├── card-screenshot.md
│   │   ├── message-passing.md
│   │   ├── ai-provider.md
│   │   └── chrome-storage.md
│   ├── architecture/               ← 架构模式
│   │   └── chrome-extension-arch.md
│   ├── playbooks/                  ← SOP 操作手册
│   │   ├── dev-setup.md
│   │   └── test-e2e.md
│   ├── troubleshooting/            ← 排查手册
│   │   ├── card-blank-screenshot.md
│   │   ├── sidebar-overflow.md
│   │   ├── boss-selector-fail.md
│   │   └── csp-violation.md
│   └── anti-patterns.md            ← 反模式清单
│
├── knowledge/                      ← 需求与设计（项目专属）
│   ├── prd-original.md
│   └── spec-document.md
│
└── analysis/                       ← 📊 分析层：业务链路深度分析
    ├── product-review.md
    ├── case-validation.md
    └── iterations-log.md
```

---

## 二、三层定位

| 层级 | 定位 | 更新频率 | 典型内容 |
|------|------|---------|----------|
| **Foundation** | 项目"身份证" | 极少变化 | 项目简报、系统地图、术语表、ADR |
| **Patterns** | 高频编码动作的可复制范本 | 跟随技术栈演进 | 编码范本、SOP、排查手册 |
| **Analysis** | 特定业务链路的深度分析 | 跟随需求生命周期 | 链路分析报告、规则解读 |

---

## 三、与其他目录的关系

```
.notes/                            ← 本目录：项目知识资产
├── foundation/                     ← 基座层
├── patterns/                       ← 模式层
├── knowledge/                      ← 需求与设计
└── analysis/                       ← 分析层

.aicoding/
├── context/                        ← 任务台账（按版本组织）
└── eval/                           ← 评估日志（Sub Agent 写入）

.ai/
└── memories/                       ← AI 记忆（含 MEMORY.md 索引）

.trae/
├── rules/                          ← AI 工程师工作流规则
└── skills/                         ← Skill 文件
```

---

## 四、命名规范

- **文件名**：kebab-case（如 `card-screenshot.md`）
- **目录**：单数名词（`canonical/`, `troubleshooting/`）
- **更新日期**：每个文件末尾标注「最后更新 YYYY-MM-DD」

---

## 五、维护原则

### 5.1 新增文件

1. **确定归属层**（Foundation / Patterns / Analysis）
2. **参考同层范本**（保持风格一致）
3. **更新 `knowledge-index.md`**（关键词检索）
4. **ADR 单独放到 `decisions/`**（架构决策记录）

### 5.2 更新文件

1. 同步更新「最后更新」时间
2. 重大变更追加「更新日志」章节

### 5.3 反模式

- ❌ 把"一次性任务"沉淀到 `.notes/`（应放 `.aicoding/context/`）
- ❌ 把"跨会话复用经验"沉淀到 `.notes/`（应放 `.ai/memories/`）
- ❌ 把"硬约束规则"沉淀到 `.notes/`（应放 `.trae/rules/`）

---

**最后更新**：2026-06-13
**维护者**：Trae AI 助手
