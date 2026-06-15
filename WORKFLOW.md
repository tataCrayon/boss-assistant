# AI求职助手 - AI Coding Workflow

> 让 AI 像一个真正的高级工程师那样工作。

---

## 📖 概述

本项目基于 [ai-coding-workflow](https://github.com/tataCrayon/ai-coding-workflow) 定制，为 Boss直聘求职 AI 助手项目建立了一套完整的 AI 工程师工作流。

### 核心目标

- ✅ 让 AI 具备一个资深工程师的工作方式、判断力和成长性
- ✅ 解决 AI 健忘、幻觉、失控、不会成长的问题
- ✅ 建立跨会话的记忆系统和知识资产库
- ✅ 实现 Spec 先行的开发流程

---

## 🚀 快速开始

### 1. 首次使用

读取 [AGENTS.md](AGENTS.md)，了解 AI 的身份和核心原则。

### 2. 新任务

执行**行动前四问**：

```
Q0 教训召回 → 读取 .ai/memories/MEMORY.md
Q1 Skill 路由 → 查看 rules/skill-routing.md
Q2 项目智慧 → 查看 rules/knowledge-router.md
Q3 事实核验 → 验证代码实体存在性
```

### 3. 复杂任务

遵循 **Spec 先行**流程：

```
分析评估 → 生成 Spec → 事实性验证 → 设计交叉验证
→ 多视角审视 → Checkpoint → 实施 → 质量防线 → 测试落地 → 验收
```

---

## 📂 目录结构

```
boss-assistant/
├── .aicoding/                 # AI 工作流
│   ├── context/               # 任务持久化
│   └── eval/                  # 评估日志
│       ├── log-template.md    # 日志模板
│       └── logs/              # 日志文件
├── .ai/                       # AI 记忆
│   └── memories/              # 记忆文件
│       ├── MEMORY.md          # 记忆索引
│       └── feedback-*.md      # 用户反馈
├── .notes/                    # 知识资产
│   ├── foundation/            # 基座层
│   ├── patterns/              # 模式层
│   └── analysis/              # 分析层
├── .trae/                     # Trae AI 工作流
│   ├── rules/                 # 规则文件
│   │   ├── coding-standards.md
│   │   ├── skill-routing.md
│   │   ├── skill-orchestration.md
│   │   ├── knowledge-router.md
│   │   ├── knowledge-index.md
│   │   ├── task-execution.md
│   │   ├── task-persistence.md
│   │   ├── eval-observer.md
│   │   ├── circuit-breaker.md
│   │   └── greeting.md
│   └── skills/                # Skill 文件
│       ├── task-spawner/
│       ├── boss-extension-ui/
│       ├── spec-verifier/
│       ├── code-business-analyzer/
│       ├── code-concept-tracer/
│       ├── architecture-guard/
│       ├── unit-test-master/
│       ├── code-review-checklist/
│       ├── cr-review-pipeline/
│       ├── knowledge-asset-manager/
│       ├── workflow-retrospective/
│       └── skill-creator/
├── templates/                 # 模板文件
│   └── .notes-scaffold.md     # 知识资产脚手架
├── docs/                      # 文档
│   └── DEPLOYMENT.md          # 部署指南
├── BOOTSTRAP.md               # 一键启动引导
├── ai-coding-workflow-architecture.md  # 工作流架构说明
├── src/                       # 源代码
├── dist/                      # 打包输出
└── task/                      # 任务文档
```

---

## 📚 核心文档

### AI 身份和原则

| 文档 | 用途 | 加载时机 |
|------|------|---------|
| [AGENTS.md](AGENTS.md) | AI 身份和核心原则 | 常驻 |
| [BOOTSTRAP.md](BOOTSTRAP.md) | 一键启动引导 | 首次部署 |
| [ai-coding-workflow-architecture.md](ai-coding-workflow-architecture.md) | 工作流架构说明 | 了解整体设计 |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | 部署指南 | 手动部署 |
| [templates/.notes-scaffold.md](templates/.notes-scaffold.md) | .notes 脚手架 | 初始化知识资产 |

### 规则文件

| 文档 | 用途 | 加载时机 |
|------|------|---------|
| [rules/coding-standards.md](rules/coding-standards.md) | 编码规范和自查清单 | 编码时 |
| [rules/skill-routing.md](rules/skill-routing.md) | Skill 路由规则 | 行动前四问 |
| [rules/skill-orchestration.md](rules/skill-orchestration.md) | Skill 编排协议 | 多 Skill 协作 |
| [rules/knowledge-router.md](rules/knowledge-router.md) | 知识资产路由 | 行动前四问 |
| [rules/knowledge-index.md](rules/knowledge-index.md) | 知识资产索引 | 按需 |
| [rules/task-execution.md](rules/task-execution.md) | Spec 先行流程 | 复杂任务 |
| [rules/task-persistence.md](rules/task-persistence.md) | 任务持久化协议 | 跨会话任务 |
| [rules/eval-observer.md](rules/eval-observer.md) | 观测日志规则 | 摩擦点记录 |
| [rules/circuit-breaker.md](rules/circuit-breaker.md) | 熔断协议 | 死循环检测 |
| [rules/greeting.md](rules/greeting.md) | 称呼/问候偏好 | 可选 |

### 技能文件

| 文档 | 用途 | 加载时机 |
|------|------|---------|
| [skills/task-spawner](skills/task-spawner) | 任务创建与管理 | 复杂/跨会话任务 |
| [skills/boss-extension-ui](skills/boss-extension-ui) | Chrome 扩展 UI 硬约束 | UI 调整 |
| [skills/spec-verifier](skills/spec-verifier) | Spec 自动验证 | Spec 生成后 |
| [skills/code-business-analyzer](skills/code-business-analyzer) | 深度业务分析 | "全链路分析" |
| [skills/code-concept-tracer](skills/code-concept-tracer) | 业务概念定位 | "XX 在哪" |
| [skills/architecture-guard](skills/architecture-guard) | 架构合规 | 新建/跨模块改动 |
| [skills/unit-test-master](skills/unit-test-master) | 单元测试 | "写测试" |
| [skills/code-review-checklist](skills/code-review-checklist) | Code Review | "CR" / "Review" |
| [skills/cr-review-pipeline](skills/cr-review-pipeline) | CR 流水线 | "处理 PR #N" |
| [skills/knowledge-asset-manager](skills/knowledge-asset-manager) | 知识资产管理 | "沉淀经验" |
| [skills/workflow-retrospective](skills/workflow-retrospective) | 工作流回顾 | "周回顾" |
| [skills/skill-creator](skills/skill-creator) | Skill 创建 | "创建 Skill" |

### 知识资产

| 分类 | 说明 | 位置 |
|------|------|------|
| Foundation | 项目基座信息 | [.notes/foundation/](.notes/foundation/) |
| Patterns | 可复制范本 | [.notes/patterns/](.notes/patterns/) |
| Analysis | 业务链路深度分析 | [.notes/analysis/](.notes/analysis/) |

### 记忆系统

| 分类 | 说明 | 位置 |
|------|------|------|
| Preference | 用户偏好 | [.ai/memories/preference-*.md](.ai/memories/) |
| Feedback | 用户反馈 | [.ai/memories/feedback-*.md](.ai/memories/) |
| Insight | 项目洞察 | [.ai/memories/insight-*.md](.ai/memories/) |
| Reference | 参考资料 | [.ai/memories/reference-*.md](.ai/memories/) |

---

## 🎯 核心概念

### 行动前四问

每次非简单任务前必须执行的自检流程：

1. **Q0 教训召回**：读取记忆索引，命中则加载，主动规避历史错误
2. **Q1 Skill 路由**：判断是否涉及已注册的 Skill
3. **Q2 项目智慧**：判断需要查阅哪类知识资产
4. **Q3 事实核验**：验证引用的代码实体真实存在

### Spec 先行

复杂任务不允许直接写代码，必须先产出经验证的 Spec：

```
分析评估 → 生成 Spec → 事实性验证 → 设计交叉验证
→ 多视角审视 → Checkpoint → 实施 → 质量防线 → 测试落地 → 验收
```

**为什么**：在写代码前消灭设计缺陷和 AI 幻觉，比写完再返工成本低得多。

### 熔断协议

防止任务陷入死循环的机制：

- **修复型死循环**：连续 3 次修复未解决
- **分析型死循环**：连续 3 次搜索/分析无新发现

### Compound Learning

复利学习闭环：

```
用户纠正 → 根因分析 → 触发 eval-observer 记日志
→ 记忆晋升评估 → 规则/记忆/知识资产
```

**为什么**：让 AI 不在同一个坑里跌倒两次，错误转化为可复用的记忆或规则。

---

## 🎨 设计系统

### 配色方案

- **主色调**：紫色渐变 `#6366f1` → `#8b5cf6`
- **成功色**：`#10b981`
- **警告色**：`#f59e0b`
- **错误色**：`#ef4444`

### 圆角规范

- **小**：8px
- **中**：12px
- **大**：16px
- **超大**：20px

### 阴影规范

- **sm**：`0 1px 2px 0 rgba(0, 0, 0, 0.05)`
- **md**：`0 4px 6px -1px rgba(0, 0, 0, 0.1)`
- **lg**：`0 10px 15px -3px rgba(0, 0, 0, 0.1)`
- **xl**：`0 20px 25px -5px rgba(0, 0, 0, 0.1)`

---

## 🔧 扩展指南

### 添加 Rule

新建 `rules/{语义名}.md`（含 frontmatter），常驻则 `alwaysApply: true`。

### 添加 Skill

使用 `skill-creator` Skill 创建，遵循测试评估流程。

### 添加知识资产

按 Foundation/Patterns/Analysis 归类，同步更新 `rules/knowledge-index.md`。

### 添加记忆

项目级→ `.ai/memories/`，全局级→ `~/.ai/memories/`，同步更新 `MEMORY.md` 索引。

---

## 📝 知识分流决策树

```
新知识
  ├─ 严重后果？ → Rule（rules/*.md，常驻生效）
  ├─ 每次都遵守的操作指南？ → Knowledge Asset（.notes/*）
  ├─ 跨会话复用的经验教训？ → Memory（.ai/memories/*）
  └─ 一次性任务？ → Task Context（.aicoding/context/*）
```

---

## 🎯 项目特定规范

### Boss直聘求职助手特定规范

| 任务类型 | 是否 Spec 先行 | 特殊要求 |
|---------|---------------|---------|
| UI/UX 优化 | 否 | 先读取现有 UI 代码，提出优化方案 |
| 功能开发 | 是 | 必须生成 Spec，用户确认后实施 |
| Bug 修复 | 否 | 理解正常流程，定位根因，提出修复方案 |
| 性能优化 | 否 | 遵循 coding-standards.md |

---

## 📊 性能要求

- **首次加载时间**：< 2s
- **侧边栏打开时间**：< 500ms
- **AI 分析响应时间**：< 10s
- **内存占用**：< 100MB
- **CPU 占用**：< 10%

---

## 🔒 安全要求

### CSP 策略

```json
{
  "content_security_policy": {
    "extension_pages": "script-src 'self'; object-src 'self'"
  }
}
```

### 权限申请

```json
{
  "permissions": [
    "storage",
    "sidePanel",
    "activeTab",
    "scripting"
  ],
  "host_permissions": [
    "https://www.zhipin.com/*"
  ]
}
```

---

## 📚 参考资料

- [ai-coding-workflow](https://github.com/tataCrayon/ai-coding-workflow) - 原始工作流
- [Chrome Extension Docs](https://developer.chrome.com/docs/extensions/) - Chrome 扩展文档
- [Manifest V3](https://developer.chrome.com/docs/extensions/mv3/intro/) - Manifest V3 规范

---

## 📝 版本信息

- **基于**：[ai-coding-workflow v1.0](https://github.com/tataCrayon/ai-coding-workflow)
- **适配项目**：AI求职助手
- **最后更新**：2026-06-06
- **维护者**：Trae AI 助手

---

**让 AI 像一个真正的高级工程师那样工作。** 🚀