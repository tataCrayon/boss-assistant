---
name: cr-review-pipeline
version: 1.0.0
description: "CR（Code Review）评审结果自动化处理流水线。自动获取、解析、分类 GitHub PR 的 CR 意见，转化为可修复的问题清单。触发词：处理 CR、CR 意见、Review comments、处理评审意见。"
---

# CR Review Pipeline (CR 评审结果自动化处理流水线)

> **核心定位**：把 GitHub PR 上的 CR 评审意见**自动化处理**——从拉取、解析、分类到生成可修复清单的全链路。
> **设计哲学**：CR 是协作，让机器帮你过滤噪音、聚焦关键。
> **项目适配**：基于 GitHub PR 工作流（项目托管在 GitHub），已剔除 Gitee/GitLab 特定语法。

## 工作流总览

```
GitHub PR URL
    ↓
Step 1: 获取 PR 元数据（PR 标题、描述、文件变更）
Step 2: 拉取所有 Review Comments
Step 3: 解析 comments → 提取问题清单
Step 4: 问题分类（🔴必修 / 🟡建议 / 🟢优化）
Step 5: 输出可修复清单（按文件分组，按严重度排序）
    ↓
交付给 Coder Agent 修复
```

---

## Step 1: 获取 PR 元数据

使用 `mcp_GitHub_get_pull_request` 工具获取：

```
输入：owner/repo + pull_number
输出：PR 标题、描述、base/head 分支、状态、作者
```

**关键信息**：
- PR 标题和描述 → 理解业务背景
- base 分支（通常为 `main`）→ 决定合并目标
- state（open/closed/merged）→ 决定是否需要继续处理

---

## Step 2: 拉取 Review Comments

使用 `mcp_GitHub_get_pull_request_comments` + `mcp_GitHub_get_pull_request_reviews` 工具拉取两类内容：

### 2.1 Review Comments（行内评论）

**位置**：`pull_request_comments`（具体到代码行）

**关键字段**：
- `path`：文件路径
- `line` / `position`：代码行号
- `body`：评论内容
- `user`：评论作者
- `created_at`：时间

### 2.2 Reviews（整体评审）

**位置**：`pull_request_reviews`（PR 级别评论）

**关键字段**：
- `state`：`APPROVED` / `CHANGES_REQUESTED` / `COMMENTED`
- `body`：评审整体意见
- `submitted_at`：时间

### 2.3 Issues Comments（PR 对话区评论）

使用 `mcp_GitHub_list_issues` 配合 `state` 过滤 PR。

---

## Step 3: 解析 Comments → 提取问题清单

### 3.1 解析策略

每条 Review Comment 通常包含以下要素：

| 要素 | 识别标志 | 用途 |
|------|---------|------|
| **问题描述** | 评论正文 | 核心内容 |
| **文件位置** | `path:line` | 定位 |
| **修复建议** | "建议改成..."、"可以用..." | 修复方向 |
| **讨论** | 多人回复 | 决策依据 |

### 3.2 输出格式：原始清单

```markdown
## 原始 CR 评论清单

| # | 作者 | 文件:行号 | 评论内容 | 修复建议 |
|---|------|----------|---------|---------|
| 1 | reviewer1 | `src/sidepanel.js:42` | 这里用了 `innerHTML`，可能 XSS | 改为 `textContent` 或 `escapeHtml()` |
| 2 | reviewer2 | `manifest.json:8` | 缺 `host_permissions` | 加上 `https://www.zhipin.com/*` |
```

---

## Step 4: 问题分类

### 4.1 严重度判定规则

按"安全 > 正确性 > 性能 > 可维护性 > 风格"优先级判定：

| 严重度 | 判定标准 | 示例 |
|--------|---------|------|
| 🔴 **必修** | 安全漏洞 / 正确性 bug / 性能事故 / 阻塞发布 | XSS、权限过大、内存泄漏、Bug |
| 🟡 **建议** | 重要但不阻塞 | 重构、命名、可测试性、缺失测试 |
| 🟢 **优化** | 锦上添花 | 注释、变量抽取、风格统一 |

### 4.2 关键判定

| 关键词/模式 | 严重度 |
|------------|-------|
| "XSS"、"安全"、"漏洞"、"权限" | 🔴 |
| "bug"、"错误"、"不工作"、"不兼容" | 🔴 |
| "性能"、"慢"、"内存泄漏" | 🟡-🔴 |
| "测试"、"测试覆盖" | 🟡 |
| "建议"、"可以"、"考虑" | 🟡 |
| "风格"、"命名"、"注释"、"typo" | 🟢 |
| "为什么"、"这样写的原因" | 🟢（仅询问） |
| "?"（纯疑问，无修改建议） | 🟢（仅讨论，无需修复） |

---

## Step 5: 输出可修复清单

### 5.1 按文件分组 + 按严重度排序

```markdown
## 🔧 CR 修复任务清单

### 📊 总览
- **PR 编号**：#N
- **总评论数**：X 条
- **🔴 必修**：Y 项
- **🟡 建议**：Z 项
- **🟢 优化**：W 项
- **讨论/询问**：V 项（无需修复）

### 🔴 必修项（必须修复）

#### CR-1. [简短标题]
- **位置**：`src/sidepanel.js:42`
- **问题**：[描述]
- **建议**：[修复方向]
- **预期工作量**：[小/中/大]

```js
// 建议代码
```

#### CR-2. [下一项]...

### 🟡 建议项（应当修复）

#### CR-3. [简短标题]
- **位置**：`src/sidepanel.js:78`
- **问题**：[描述]
- **建议**：[方向]

### 🟢 优化项（可选）

#### CR-5. [简短标题]
- **位置**：`src/sidepanel.js:120`
- **问题**：[描述]
- **建议**：[方向]

### 💬 讨论/询问（无需修复）
- CR-7. reviewer3 询问 "为什么选择 OffscreenCanvas"——可回复解释
```

### 5.2 修复后回复模板

```markdown
✅ 已修复 CR-1：innerHTML 改为 textContent
✅ 已修复 CR-2：manifest 加上 host_permissions
⏭️ 暂不修复 CR-3：原因为 [充分理由]
💬 关于 CR-7：[回复内容]
```

---

## 全流程示例

### 用户输入

```
处理 PR #42 的 CR 意见
```

### 执行流程

1. **`mcp_GitHub_get_pull_request`** → 获取 PR 元数据
   - 标题：「feat(sidepanel): 添加岗位匹配度卡片」
   - base: main, head: feature/match-card

2. **`mcp_GitHub_get_pull_request_comments`** → 拉取所有行内评论
   - 共 8 条评论

3. **`mcp_GitHub_get_pull_request_reviews`** → 拉取整体评审
   - 1 条 CHANGES_REQUESTED

4. **解析 + 分类**

| # | 文件:行号 | 评论 | 分类 |
|---|----------|------|------|
| 1 | `sidepanel.js:42` | innerHTML XSS 风险 | 🔴 |
| 2 | `manifest.json:8` | 缺 host_permissions | 🔴 |
| 3 | `sidepanel.js:78` | 建议提取魔法数字 | 🟡 |
| 4 | `sidepanel.js:120` | 命名用 a 不好 | 🟢 |
| 5 | `README.md:5` | typo | 🟢 |
| 6 | `sidepanel.js:60` | 为什么用 webp | 💬 |

5. **输出可修复清单**（见 Step 5.1）

---

## 与其他 Skill 的协作

| 上游 | 本 Skill | 下游 |
|------|---------|------|
| `code-review-checklist`（与本 Skill 互补） | **自动化 CR 处理** | → Coder Agent 修复 → 提交 |

### 协作场景

```
场景 1：用户给 PR 链接 → CR 修复
  cr-review-pipeline（本 Skill）
  → 拉取评论 → 分类清单
  → Coder Agent 修复
  → 用户确认 → 提交

场景 2：用户说"自 CR"→ 自主 CR
  code-review-checklist
  → 多维自查 → 输出问题清单
  → Coder Agent 修复

场景 3：PR 链接 + 要求深度审查
  cr-review-pipeline（拉取评论）
    + code-review-checklist（深度补充）
  → 合并输出
```

---

## Sub Agent 委派策略

| Step | 是否可委派 | 备注 |
|------|----------|------|
| Step 1（获取 PR 元数据） | ❌ 主对话执行 | MCP 工具调用 |
| Step 2（拉取 Comments） | ❌ 主对话执行 | MCP 工具调用 |
| Step 3（解析清单） | ✅ 可委派（大批量时） | 委派 prompt 包含 PR 元数据 + 原始评论 |
| Step 4（分类） | ✅ 可委派 | 与解析合并委派 |
| Step 5（输出清单） | ❌ 主对话执行 | 用户最终交付物 |

---

## 约束与注意

1. **CHANGES_REQUESTED 必须修复**才能让 reviewer 重新 review
2. **APPROVED + 后续评论**：仍需处理评论
3. **多 reviewer 重复评论**：合并为一条，避免重复修复
4. **已解决对话**（resolved）：跳过，无需重复处理
5. **机器人评论**（如 Copilot）：仍然处理，与人类评论等同
6. **过期评论**（>30 天且代码已重构）：需用户确认是否仍需处理
