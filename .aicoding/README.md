# Boss直聘求职助手 - AI Coding Workflow

> 基于 [ai-coding-workflow](https://github.com/tataCrayon/ai-coding-workflow) 定制的 AI 工程师工作流。

---

## 📚 文档导航

### 核心文档

| 文档 | 用途 | 加载时机 |
|------|------|---------|
| [AGENTS.md](../AGENTS.md) | AI 身份和核心原则 | 常驻 |
| [rules/task-execution.md](rules/task-execution.md) | Spec 先行流程 | 复杂任务 |
| [rules/coding-standards.md](rules/coding-standards.md) | 编码规范和自查清单 | 编码时 |
| [rules/skill-routing.md](rules/skill-routing.md) | Skill 路由规则 | 行动前四问 |
| [rules/knowledge-router.md](rules/knowledge-router.md) | 知识资产路由 | 行动前四问 |
| [rules/task-persistence.md](rules/task-persistence.md) | 任务持久化协议 | 跨会话任务 |
| [rules/circuit-breaker.md](rules/circuit-breaker.md) | 熔断协议 | 死循环检测 |

### 知识资产

| 分类 | 说明 | 位置 |
|------|------|------|
| Foundation | 项目基座信息 | [.notes/foundation/](../.notes/foundation/) |
| Patterns | 可复制范本 | [.notes/patterns/](../.notes/patterns/) |
| Knowledge | 项目知识(PRD/Spec) | [.notes/knowledge/](../.notes/knowledge/) |
| Analysis | 业务链路深度分析 | [.notes/analysis/](../.notes/analysis/) |

### 记忆系统

| 分类 | 说明 | 位置 |
|------|------|------|
| Preference | 用户偏好 | [.ai/memories/preference-*.md](../.ai/memories/) |
| Feedback | 用户反馈 | [.ai/memories/feedback-*.md](../.ai/memories/) |
| Insight | 项目洞察 | [.ai/memories/insight-*.md](../.ai/memories/) |
| Reference | 参考资料 | [.ai/memories/reference-*.md](../.ai/memories/) |

### 任务管理

| 分类 | 说明 | 位置 |
|------|------|------|
| Task 索引 | 任务状态总览 | [.aicoding/context/TASK_INDEX.md](./context/TASK_INDEX.md) |
| Task Spawner | 任务创建 Skill | [.skills/task-spawner/SKILL.md](../skills/task-spawner/SKILL.md) |

---

## 🚀 快速开始

### 1. 首次使用

读取 [AGENTS.md](../AGENTS.md)，了解 AI 的身份和核心原则。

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

### 4. 代码审查

使用 `skills/TRAE-code-review` Skill。

### 5. 调试问题

使用 `skills/TRAE-debugger` Skill。

---

## 📖 核心概念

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

## 📂 目录结构

```
boss-assistant/
├── .aicoding/              # AI 工作流
│   ├── context/            # 任务持久化
│   │   ├── TASK_INDEX.md   # 任务索引
│   │   └── archive/        # 归档任务
│   └── eval/               # 评估日志
├── .ai/                    # AI 记忆
│   └── memories/           # 记忆文件
├── .notes/                 # 知识资产
│   ├── foundation/         # 基座层
│   ├── patterns/           # 模式层
│   ├── knowledge/          # 知识层 (PRD/Spec)
│   └── analysis/           # 分析层
├── rules/                  # 规则文件
│   ├── coding-standards.md
│   ├── skill-routing.md
│   ├── knowledge-router.md
│   ├── task-execution.md
│   ├── task-persistence.md
│   └── circuit-breaker.md
├── skills/                 # Skill 文件
│   ├── task-spawner/       # 任务创建 Skill
│   └── ...
└── templates/              # 模板文件
```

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
- **适配项目**：Boss直聘求职 AI 助手
- **最后更新**：2026-06-06
- **维护者**：Trae AI 助手

---

**让 AI 像一个真正的高级工程师那样工作。** 🚀