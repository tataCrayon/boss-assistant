# AI Coding 工作流架构说明

> **本项目的 AI 协作框架**——四层架构 + 七个核心机制 + 数据流。
> **项目**：AI求职助手（Chrome 扩展，Manifest V3，JavaScript/HTML/CSS）。
> **设计目标**：让 AI 在少打断的前提下，保持上下文和状态完整，让协作可持续、可复利。

---

## 一、为什么需要这套工作流

### 1.1 痛点

| 痛点 | 表现 | 后果 |
|------|------|------|
| **上下文丢失** | 任务中途对话压缩，AI 失忆 | 重复解释业务背景 |
| **幻觉** | AI 引用不存在的函数/类 | 返工 |
| **重复犯错** | 同样的坑踩两遍 | 技术债积累 |
| **不透明度** | 不知道 AI 在干啥、想啥 | 信任问题 |
| **复杂度失控** | 一次提多个需求 | AI 走偏、不能验收 |

### 1.2 设计目标

| 目标 | 实现方式 |
|------|---------|
| **上下文可持续** | 任务持久化（`.aicoding/context/`）+ 知识资产（`.notes/`） |
| **零幻觉** | Spec 验证（`spec-verifier`）+ 知识索引前置 |
| **不复利** | Compound Learning 闭环（摩擦点 → Memory/Rule） |
| **可观测** | 观测日志（`.aicoding/eval/logs/`）+ 工作流回顾（`workflow-retrospective`） |
| **复杂任务可控** | 任务分阶段（复杂任务框架）+ 多 Skill 协作编排 |

---

## 二、四层架构

```
┌─────────────────────────────────────────────────────────────┐
│ 第一层：基础规则层 (.agents/rules/ + AGENTS.md)              │
│   - 10 个规则文件：身份/编码/任务/熔断/路由/索引/观测等     │
│   - 行为边界、铁律、知识分流决策树                          │
├─────────────────────────────────────────────────────────────┤
│ 第二层：路由与决策层 (.agents/rules/skill-routing.md + .notes/ 路由) │
│   - 技能路由表：场景 → Skill                                │
│   - 知识路由表：场景 → 知识资产                             │
│   - 决策矩阵：可逆性分级 → 自主权                           │
├─────────────────────────────────────────────────────────────┤
│ 第三层：领域技能层 (.agents/skills/)                           │
│   - 12 个 Skill：分析 / 生成 / 测试 / CR / 沉淀 / 回顾    │
│   - 每个 Skill 是独立的能力单元，可单独触发或编排串联       │
├─────────────────────────────────────────────────────────────┤
│ 第四层：闭环与持久化层                                       │
│   - 任务持久化：.aicoding/context/                          │
│   - 观测日志：.aicoding/eval/logs/                          │
│   - 知识资产：.notes/（foundation/patterns/analysis）       │
│   - 记忆系统：.ai/memories/ + ~/.ai/memories/               │
└─────────────────────────────────────────────────────────────┘
```

### 2.1 各层职责

| 层 | 职责 | 解决的问题 |
|----|------|----------|
| **基础规则** | 定义"AI 是什么、应该遵守什么" | 行为边界、跨场景一致性 |
| **路由与决策** | 把"用户意图"映射到"具体 Skill/知识" | 避免 AI 走弯路 |
| **领域技能** | 提供"具体的可执行能力" | 复杂任务的执行 |
| **闭环与持久化** | 记录"过去做了什么、积累了哪些资产" | 上下文可持续、复利学习 |

---

## 三、七个核心机制

### 3.1 行动前四问（基础规则层）

每次 AI 接到任务，先回答 4 个问题：

```
Q1: 这个问题之前遇到过吗？——查 .ai/memories/ + .aicoding/context/
Q2: 有匹配的 Skill 吗？——查 .agents/rules/skill-routing.md
Q3: 有相关的知识资产吗？——查 .agents/rules/knowledge-router.md → .notes/
Q4: 涉及的方法/类/配置在代码里真的存在吗？——直接 read_file / file_grep 核验
```

**为什么**：先回忆、再路由、再查知识、最后核验——避免无脑执行。

### 3.2 Spec 先行（任务执行协议）

复杂任务不直接写代码，先产出 Spec（技术方案）：

```
需求 → AI 理解业务（code-business-analyzer）→ 生成 Spec
  → spec-verifier 验证事实性
  → 人类确认（Checkpoint）
  → 编码
```

**为什么**：让 AI 在编码前"承诺"——验证环节过滤 80% 的幻觉，剩 20% 在编码前再问。

### 3.3 可逆性分级自主权

AI 的自主权按"能否撤回"划分：

| 自主权 | 范围 |
|-------|------|
| **直接做（低风险）** | 只读、加日志/判空/重构、新增文件、测试文件——可通过版本控制撤回 |
| **先说方案等确认（高风险）** | 删文件、改 manifest、改对外接口签名 |

**为什么**：让 AI 在安全区保持心流（少打断），在危险区强制刹车。

### 3.4 Compound Learning（复利学习闭环）

```
用户纠正 → 根因分析 → 触发 eval-observer 记日志 → 记忆晋升评估
  ├─ 跨会话复用？现有规则已覆盖？
  ├─ 归属：工程陷阱→项目记忆 / 工具教训→全局记忆 / 用户偏好→全局记忆
  └─ 严重后果？→ 建议升级为 Rule
```

**为什么**：让 AI 不在同一个坑里跌倒两次，错误转化为可复用的记忆或规则。

### 3.5 熔断协议

| 等级 | 行动 | 触发条件 |
|------|------|---------|
| Level 1 | 正常执行 | 首次尝试 |
| Level 2 | 深入分析 | 第 2 次尝试 |
| Level 3 | 寻求帮助 | 第 3 次尝试 |
| Level 4 | 熔断 | 连续 3 次未解决 |
| Level 5 | 降级方案 | 熔断后无法解决 |

**UI/UX 优化任务例外**：不强制熔断，除非连续 3 次用户不满意。

### 3.6 任务持久化

长任务会被写入 `.aicoding/context/` 下的 JSON 文件，包含：
- 任务描述
- 涉及模块
- 触发的 Skill
- 查阅的知识资产
- 当前进度

新对话中加载这个文件，AI 可"续上"中断的任务。

### 3.7 观测日志（守护线程模式）

主对话零开销，观测工作全部委派给 Sub Agent：
- 对话结束 / 用户反馈 / 存档 / 熔断 / 问题修复后 → 自动生成观测日志
- 日志格式见 `.aicoding/eval/log-template.md`
- 摩擦点标签化 → 后续 `workflow-retrospective` 聚合分析

---

## 四、知识资产三层架构（.notes/）

```
.notes/
├── foundation/   🏗️ 基座层 — 项目"身份证"，极少变化（简报/系统图/技术栈/术语/ADR）
├── patterns/     🔧 模式层 — 可复制范本（编码范本/架构模式/SOP/排查手册/反模式）
└── analysis/     📊 分析层 — 业务链路深度分析（按业务域组织）
```

按**变化频率**组织：Foundation 极少变、Patterns 跟随技术栈、Analysis 跟随需求生命周期。两级索引检索：`knowledge-router.md`（场景路由，常驻）→ `knowledge-index.md`（关键词索引，按需）。

### 4.1 AI求职助手项目 .notes 规划

```
.notes/
├── foundation/
│   ├── project-brief.md             # 项目简报
│   ├── system-map.md                # 系统全景地图
│   ├── tech-context.md              # 技术栈上下文
│   ├── glossary.md                  # 业务术语表（matchScore/recommendation/job/jd/selector 等）
│   └── decisions/                   # 架构决策（ADR）
│       ├── 001-manifest-v3.md
│       ├── 002-card-screenshot-strategy.md  # 临时 fixed 定位截图
│       └── 003-selector-fallback-chain.md
├── patterns/
│   ├── canonical/                   # 编码范本
│   │   ├── sidepanel-ui.md          # 400px 侧边栏 UI 范本
│   │   ├── ai-provider.md           # AI Provider 抽象范本
│   │   ├── message-passing.md       # chrome.runtime.sendMessage 范本
│   │   ├── card-screenshot.md       # 临时 fixed 定位截图范本
│   │   ├── boss-dom-scraping.md     # Boss DOM 抓取范本
│   │   └── chrome-storage.md        # chrome.storage 封装范本
│   ├── architecture/                # 架构模式
│   │   └── chrome-extension-arch.md
│   ├── playbooks/                   # SOP
│   │   ├── dev-setup.md             # 本地开发
│   │   ├── release.md               # 发布新版本
│   │   └── test-e2e.md              # E2E 测试
│   ├── troubleshooting/             # 排查手册
│   │   ├── card-blank-screenshot.md # 卡片截图空白
│   │   ├── sidebar-overflow.md      # 侧边栏溢出 400px
│   │   ├── boss-selector-fail.md    # Boss DOM 选择器失效
│   │   └── csp-violation.md         # CSP 违规
│   └── anti-patterns.md             # 反模式（innerHTML 拼接/离屏 -9999px 截图 等）
└── analysis/
    ├── match-scoring/               # 匹配度评分
    │   ├── overview.md
    │   ├── dimensions.md            # 评分维度
    │   └── formulas.md
    ├── recommendation-text/         # 推荐文本评分
    │   ├── overview.md
    │   ├── dimensions.md            # 自然度/相关性/量化性/钩子
    │   └── formulas.md
    └── message-flow/                # 消息流分析
        ├── content-to-sidepanel.md
        └── sidepanel-to-background.md
```

---

## 五、Skill 编排协议

详细协议见 `.agents/rules/skill-orchestration.md`，本项目 7 个协议：

| 协议 | 触发意图 | 编排流程 |
|------|---------|---------|
| **协议 1** | "实现 XX 并写测试" | analyze → spec → spec-verifier → coder → test |
| **协议 2** | "处理 CR 意见" | cr-review-pipeline（拉取）/ checklist（自主）→ 修复 |
| **协议 3** | "分析改动影响范围" | code-concept-tracer（命中矩阵）→ task-spawner（任务） |
| **协议 4** | "找到 XX 代码并分析" | code-concept-tracer → code-business-analyzer |
| **协议 5** | "实现并 CR" | coder → checklist → 修复回路 |
| **协议 6** ⭐ | "给扩展加功能" | code-concept-tracer → boss-extension-ui → spec → verifier → coder → checklist |
| **协议 7** ⭐ | "视觉问题修复" | boss-extension-ui → business-analyzer 聚焦 → coder → 视觉对比 |

⭐ = 项目专属协议

---

## 六、数据流：一个复杂任务的完整生命周期

```
用户提需求
  │
  ├─[第一层] 行动前四问：召回记忆 → 路由 Skill → 查 .notes → 核验事实
  │
  ├─[第二层] 判定为复杂任务 → 进入 Spec 先行流程
  │
  ├─[第三层] code-business-analyzer 分析 → 生成 Spec → spec-verifier 验证
  │           → （委派 Coder Agent）实施 → （委派 Reviewer Agent）CR
  │           → unit-test-master 落地测试
  │
  ├─[第四层] 全程 task-persistence 持久化进度；遇死循环触发 circuit-breaker
  │           → 任务结束 eval-observer 记录行为简报
  │           → 若用户纠正过 → Compound Learning 晋升记忆
  │
  └─ 验收交付
```

---

## 七、扩展方式

- **加 Rule**：新建 `.agents/rules/{语义名}.md`（含 frontmatter），常驻则 `alwaysApply: true`
- **加 Skill**：用 `skill-creator` 创建，遵循测试评估流程
- **加知识资产**：按 Foundation/Patterns/Analysis 归类，同步更新 `knowledge-index.md`
- **加记忆**：项目级→`.ai/memories/`，全局级→`~/.ai/memories/`，同步更新 `MEMORY.md` 索引

> 扩展时遵循知识分流决策树（见 AGENTS.md）：严重后果→Rule；每次都遵守的操作指南→Knowledge Asset；跨会话复用的经验→Memory。

---

## 八、本项目特别说明（AI求职助手 / Chrome 扩展）

### 8.1 技术栈特定约束

| 约束 | 检查方式 |
|------|---------|
| **CSP** | 不引入外部 CDN、不使用 `eval()`、不内联 `<script>` |
| **侧边栏宽度** | 所有 UI 元素宽度 ≤ 384px（400px - 16px padding） |
| **权限** | 仅申请 `storage` / `sidePanel` / `activeTab` / `scripting` / `host_permissions: zhipin` |
| **消息传递** | 全部 `chrome.runtime.sendMessage`，监听器 `return true` 支持异步 |
| **DOM 选择器** | Boss 网站 class 不稳定，必须配 15+ 回退 + 启发式兜底 |
| **卡片截图** | 必须用"临时 fixed 定位"（禁止离屏 -9999px） |

### 8.2 项目专属 Skill

| Skill | 职责 |
|-------|------|
| `boss-extension-ui` | 强制 UI 硬约束（400px / Bento / Glass / CSP） |

### 8.3 项目专属协议

| 协议 | 触发 | 编排 |
|------|------|------|
| **协议 6** | "给扩展加新功能" | code-concept-tracer → boss-extension-ui → spec → verifier → coder → checklist |
| **协议 7** | "视觉问题修复" | boss-extension-ui → business-analyzer 聚焦 → coder → 视觉对比 |

---

**最后更新**：2026-06-13
**维护者**：AI求职助手项目 AI 工程师
**版本**：v1.0.0
