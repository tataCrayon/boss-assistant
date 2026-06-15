# Skill 路由规则

> 本文档定义如何根据用户意图路由到对应的 Skill。

---

## 一、Skill 注册表

| Skill 名称 | 用途 | 触发条件 | 优先级 |
|-----------|------|---------|--------|
| `TRAE-code-review` | 代码审查 | 用户要求审查代码、PR、MR | 高 |
| `TRAE-debugger` | 调试复杂问题 | 需要运行时证据、多轮调试 | 高 |
| `TRAE-security-review` | 安全扫描 | 用户要求安全检查、漏洞扫描 | 高 |
| `TRAE-generate-mini-app` | 生成小程序 | 用户意图涉及小程序、Taro、微信 | 中 |
| `task-spawner` | 任务创建与管理 | 复杂任务、跨会话任务、需要上下文压缩 | 高 |
| `boss-extension-ui` | Chrome 扩展 UI 硬约束 | UI/UX 设计、侧边栏/options 调整、卡片生成 | 高 |
| `spec-verifier` | Spec 自动验证 | 复杂任务生成 Spec 后、用户说"验证 Spec" | 高 |
| `code-business-analyzer` | 深度业务分析 | "全链路分析"、"业务规则"、"场景对比" | 中 |
| `code-concept-tracer` | 业务概念定位 | "XX 在哪"、"找到所有 XX"、"影响哪些地方" | 中 |
| `architecture-guard` | 架构合规检查 | 新建源文件、跨模块修改、扩展点变更 | 中 |
| `unit-test-master` | 单元测试全流程 | "写测试"、"测试挂了"、"测试覆盖率" | 中 |
| `code-review-checklist` | Code Review 自查 | "CR"、"Code Review"、"自查"、实现后自动审查 | 中 |
| `cr-review-pipeline` | CR 评审流水线 | "处理 CR"、"PR 意见"、"Review comments" | 中 |
| `knowledge-asset-manager` | 知识资产管理 | "沉淀经验"、"整理知识"、"盘点 .notes" | 低 |
| `workflow-retrospective` | 工作流回顾 | "周回顾"、"月复盘"、"工作流报告" | 低 |
| `skill-creator` | 创建新 Skill | "创建 Skill"、"定制 Skill" | 低 |

---

## 二、路由决策流程

```
用户输入
  │
  ├─ 复杂任务 / 跨会话 / 需要上下文压缩？
  │   ├─ 是 → 加载 task-spawner
  │   └─ 否 ↓
  │
  ├─ Chrome 扩展 UI 相关（侧边栏/options/卡片）？
  │   ├─ 是 → 加载 boss-extension-ui
  │   └─ 否 ↓
  │
  ├─ 是否明确要求审查代码/PR/MR？
  │   ├─ 是 → 加载 TRAE-code-review
  │   └─ 否 ↓
  │
  ├─ 是否需要运行时调试（需要收集日志、复现 Bug）？
  │   ├─ 是 → 加载 TRAE-debugger
  │   └─ 否 ↓
  │
  ├─ 是否涉及安全检查/漏洞扫描？
  │   ├─ 是 → 加载 TRAE-security-review
  │   └─ 否 ↓
  │
  ├─ 复杂任务生成 Spec 后？
  │   ├─ 是 → 加载 spec-verifier
  │   └─ 否 ↓
  │
  ├─ 是否要求理解业务逻辑（深度分析）？
  │   ├─ 是 → 加载 code-business-analyzer
  │   └─ 否 ↓
  │
  ├─ 是否要求定位代码 / 影响分析？
  │   ├─ 是 → 加载 code-concept-tracer
  │   └─ 否 ↓
  │
  ├─ 新建源文件 / 跨模块修改 / 扩展点变更？
  │   ├─ 是 → 加载 architecture-guard
  │   └─ 否 ↓
  │
  ├─ 涉及测试（写/修/巡检）？
  │   ├─ 是 → 加载 unit-test-master
  │   └─ 否 ↓
  │
  ├─ 涉及 PR 链接的 CR 处理？
  │   ├─ 是 → 加载 cr-review-pipeline
  │   └─ 否 ↓
  │
  ├─ 涉及沉淀/整理/盘点 .notes？
  │   ├─ 是 → 加载 knowledge-asset-manager
  │   └─ 否 ↓
  │
  ├─ 是否涉及小程序/Taro/微信？
  │   ├─ 是 → 加载 TRAE-generate-mini-app
  │   └─ 否 ↓
  │
  ├─ 是否要求工作流复盘？
  │   ├─ 是 → 加载 workflow-retrospective
  │   └─ 否 ↓
  │
  ├─ 是否要求创建/定制 Skill？
  │   ├─ 是 → 加载 skill-creator
  │   └─ 否 ↓
  │
  └─ 不加载 Skill，直接执行
```

---

## 三、触发关键词

### 3.1 task-spawner

**关键词**：复杂任务、跨会话、上下文压缩、生成任务、PAUSE、RESUME

### 3.2 boss-extension-ui ⭐（项目专属）

**关键词**：UI/UX、侧边栏、sidepanel、options、400px、CSP、Bento、Glass、卡片生成

### 3.3 spec-verifier

**关键词**：验证 Spec、检查 Spec、Spec 校验、这些函数存在吗

### 3.4 code-business-analyzer

**关键词**：全链路分析、业务规则、业务逻辑、场景对比、扩展点、复杂度

### 3.5 code-concept-tracer

**关键词**：XX 在哪、找到所有 XX、涉及哪些地方、影响范围

### 3.6 architecture-guard

**关键词**：模块归属、依赖方向、设计模式、范本

### 3.7 unit-test-master

**关键词**：写测试、测试用例、覆盖率、补测试、测试挂了、测试失败

### 3.8 code-review-checklist

**关键词**：CR、Code Review、自查、审查代码、Review 一下

### 3.9 cr-review-pipeline

**关键词**：处理 CR、CR 意见、Review comments、处理评审意见

### 3.10 knowledge-asset-manager

**关键词**：沉淀经验、整理知识、盘点知识资产、.notes 维护

### 3.11 workflow-retrospective

**关键词**：工作流回顾、复盘、生成改进报告、观察报告

### 3.12 skill-creator

**关键词**：创建 Skill、修改 Skill、改进 Skill、新建技能、SKILL.md

### 3.13 TRAE-code-review

**关键词**：审查、review、PR、MR、合并请求、代码质量

### 3.14 TRAE-debugger

**关键词**：调试、debug、bug、错误、运行时、追踪、性能问题

### 3.15 TRAE-security-review

**关键词**：安全、漏洞、扫描、XSS、CSRF、权限

### 3.16 TRAE-generate-mini-app

**关键词**：小程序、Taro、微信、跨端、uniapp

---

## 四、硬约束规则

以下情况**必须**加载对应 Skill：

1. **复杂任务 / 跨会话任务**：必须使用 `task-spawner` 进行任务持久化
2. **Chrome 扩展 UI 调整**：必须使用 `boss-extension-ui`（项目硬约束）
3. **代码审查**：任何涉及 PR/MR/代码质量检查的任务
4. **安全扫描**：任何涉及安全检查/漏洞扫描的任务
5. **运行时调试**：需要收集运行时证据的复杂 Bug
6. **Spec 生成后**：复杂任务生成 Spec 后必须用 `spec-verifier` 验证
7. **新建源文件 / 跨模块修改**：必须询问是否使用 `architecture-guard`

---

## 五、Skill 编排协议

当需要多个 Skill 协作时，遵循 `rules/skill-orchestration.md` 中的协议。

常见编排场景：

| 场景 | Skill 序列 | 数据流 |
|------|-----------|--------|
| 实现 + 测试 | code-concept-tracer → spec-verifier → unit-test-master | 概念 → Spec → 测试 |
| CR + 修复 | cr-review-pipeline / code-review-checklist → coder | 问题 → 修复 |
| 影响分析 | code-concept-tracer → task-spawner | 命中矩阵 → 任务 |
| 业务深度分析 | code-concept-tracer → code-business-analyzer | 命中 → 深度 |
| 实现 + CR | coder → code-review-checklist → coder（修复） | 实现 → 审查 → 修复 |
| Chrome 扩展功能开发 ⭐ | code-concept-tracer → boss-extension-ui → spec-verifier → coder → code-review-checklist | 概念 → UI 约束 → Spec → 实现 → 审查 |
| 视觉问题修复 ⭐ | boss-extension-ui → code-business-analyzer 聚焦 → coder | UI 约束 → 渲染链路 → 修复 |

⭐ = 项目专属协议

---

## 六、项目特定路由

### Boss直聘求职助手特定路由

| 场景 | 路由决策 |
|------|---------|
| UI/UX 调整（侧边栏/options/卡片） | 必加载 boss-extension-ui（项目硬约束） |
| 新功能开发 | 必加载 boss-extension-ui + 询问 architecture-guard |
| Bug 修复 | 首次尝试静态分析，失败则加载 TRAE-debugger |
| 性能优化 | 不加载 Skill，直接执行（遵循 coding-standards.md） |
| 卡片生成/截图 | 必加载 boss-extension-ui（防离屏 -9999px 坑） |
| Boss DOM 抓取 | 不加载 Skill，直接执行（遵循 selectors.js 范本） |
| 视觉问题修复 | 加载 boss-extension-ui（堆叠上下文、backdrop-filter 陷阱） |
| Spec 验证 | 加载 spec-verifier（消除 AI 幻觉） |
| 业务规则分析 | 加载 code-business-analyzer |
| 影响范围扫描 | 加载 code-concept-tracer |

---

## 七、路由日志

每次路由决策后，记录到 `.aicoding/eval/logs/skill-routing.log`：

```markdown
## [时间戳] Skill 路由决策

**用户输入**：{用户原始输入}

**触发关键词**：{命中的关键词}

**路由结果**：
- Skill：{Skill 名称}
- 优先级：{高/中/低}
- 原因：{路由原因}

**执行状态**：{成功/失败}
```

---

## 八、扩展新 Skill

### 8.1 注册流程

1. 创建 Skill 文件：`skills/{skill-name}/SKILL.md`
2. 在本文件中添加注册表项
3. 添加触发关键词
4. 更新路由决策流程

### 8.2 Skill 模板

使用 `skill-creator` Skill 创建新 Skill，或参考现有 Skill 结构。

---

**最后更新**：2026-06-13
**维护者**：Trae AI 助手
