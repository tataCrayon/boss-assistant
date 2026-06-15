---
name: code-concept-tracer
version: 1.1.0
description: "业务概念定位与影响面扫描。输入业务术语或需求描述，扫描代码库中所有相关位置，输出命中矩阵。用于代码定位而非深度业务分析。触发词：XX在哪、找到所有XX、涉及哪些地方。"
---

# Code Concept Tracer (业务概念追踪器)

> **核心定位**：从业务语言出发 → 定位代码全景 → 防止修改遗漏。
> 是复杂任务流程的"前置侦察兵"，快速给出一张"地图"，不做深度分析。

## 🎯 两大核心能力

### 能力一：术语追踪
**用户意图**："匹配度怎么算的"、"AI API 怎么调用的"、"消息传递涉及哪些地方"

### 能力二：需求影响评估
**用户意图**："这个需求会影响哪些代码"、"改这个功能要动哪些地方"

---

## 执行流程

### Step 1：输入理解与关键词提取

从用户输入中提取关键信息：

| 维度 | 提取内容 | 示例 |
|------|---------|------|
| **业务概念** | 用户提到的核心术语 | "匹配度"、"AI 调用"、"消息传递" |
| **业务域** | 所属业务领域 | "岗位分析"、"推荐文本"、"卡片渲染" |
| **模块范围** | 涉及的系统模块 | "content/sidepanel/background" |
| **环境范围** | 涉及的环境或变体 | "dev/prod/ALL" |
| **变更类型** | 新增/修改/删除（仅需求影响评估时） | "新增" |

**关键词扩展**：将业务术语扩展为代码中可能出现的多种形式：
- 中文 → 英文（匹配度 → match / score / matchScore）
- 全称 → 缩写（chrome.runtime → runtime）
- 查阅项目术语表（如 `.notes/foundation/glossary.md`）匹配标准名称和别名

### Step 2：全量扫描

使用 `file_grep` 对扩展后的关键词进行全量扫描，按以下维度分组：

```
file_grep(query="matchScore|calculateMatch|匹配度", include_pattern="*.js")
file_grep(query="matchScore|calculateMatch|匹配度", include_pattern="*.html")
file_grep(query="matchScore|calculateMatch|匹配度", include_pattern="*.css")
file_grep(query="matchScore|calculateMatch|匹配度", include_pattern="*.json")
file_grep(query="matchScore|calculateMatch|匹配度", include_pattern="*.md")
```

**分组规则**：将命中结果按 `模块 × 业务环节` 分组：
- 模块：从文件路径提取（如 `src/sidepanel.js` → sidepanel 模块）
- 业务环节：从功能名/函数名推断（如 `calculateMatch` → 评分计算）

### Step 3：调用链追踪

对每个命中点，追踪其调用关系：
- 使用 `file_grep` 搜索该函数/标识符的引用位置（谁调用了它）
- 标注该命中点在业务流程中的位置（content → background → sidepanel）

### Step 4：输出追踪报告

---

## 输出格式

### 术语追踪报告

```markdown
## 概念追踪报告：{业务概念}

### 命中矩阵

| 模块 | 业务环节 | 文件 | 函数/标识符 | 一句话业务含义 |
|------|---------|------|----------|--------------|
| sidepanel | 评分计算 | `src/sidepanel.js` | `calculateMatchScore()` | 计算岗位匹配度 |
| prompt-store | 评分计算 | `src/prompt-store.js` | `scoreRecommendation()` | 评估推荐文本质量 |
| content | 数据抓取 | `src/content.js` | `extractJobInfo()` | 抓取岗位 JD |

### 调用关系

{概念} 的代码调用关系：
- `calculateMatchScore()` ← 被以下位置调用：
  - `sidepanel.js#handleAnalyze()` 📍 分析按钮处理
- `scoreRecommendation()` ← 被以下位置调用：
  - `sidepanel.js#renderResult()` 📍 结果渲染

### 修改建议
如果要修改"{概念}"相关逻辑，需要联动检查以下位置：
1. ⚠️ `calculateMatchScore` — 核心算法，修改会影响所有评分展示
2. ⚠️ `manifest.json` host_permissions — 修改抓取域名需同步更新
3. 💡 建议检查其他模块是否有类似的评分计算

### 分析盲区
- ⚠️ 未扫描 prompt 模板字符串（可能硬编码了关键词列表）
- ⚠️ 未扫描测试用例（tests/ 目录）
```

### 需求影响分析报告

```markdown
## 需求影响分析报告

### 需求概述
{一句话描述需求}

### 关键信息
| 维度 | 值 |
|------|-----|
| 业务域 | {所属业务领域} |
| 模块范围 | {涉及的模块} |
| 环境范围 | {涉及的环境} |
| 变更类型 | {新增/修改/删除} |

### 直接影响（必须修改）

| 序号 | 文件路径 | 修改内容 | 修改原因 |
|------|---------|---------|---------|

### 关联影响（需要检查）

| 序号 | 文件路径 | 影响原因 | 风险等级 |
|------|---------|---------|---------|

### 影响的业务流程

| 流程名 | 影响环节 | 影响方式 |
|--------|---------|---------|

### 风险评估

| 风险 | 等级 | 说明 | 缓解措施 |
|------|------|------|---------|

### 实现建议
1. **修改步骤**（按顺序）
2. **测试建议**
3. **发布注意事项**
```

---

## ⚠️ 常量与枚举值解读规范（强制）

分析过程中遇到常量值、枚举值、魔法字符串，**严禁根据英文名称自行翻译推测业务含义**，必须先获取代码中的注释后再输出。

**强制执行步骤**：
1. **先定位定义**：通过 `read_file` 或 `file_grep` 找到常量/枚举的定义位置
2. **读取注释**：读取该定义上方的文档注释、行内注释或类级注释
3. **有注释 → 引用注释**：业务含义直接引用注释原文，标注 📍 代码位置
4. **无注释 → 标注推测**：用 ⚠️ 标注"无注释，以下为推测"

## 依赖库类读取技巧

当分析过程中遇到定义在依赖库（非本项目源码）中的类时，如果需要查看依赖库的类定义，使用 `read_file` 工具通过全路径类名读取。不同语言/框架的读取方式可能不同，请根据项目实际情况灵活选择。

---

## 与其他 Skill 的协作

```
用户问："匹配度怎么算的，要怎么改？"
  ↓
code-concept-tracer（本 Skill）
  → 快速扫描，输出命中矩阵："匹配度相关代码在这 N 个地方"
  ↓
用户："帮我深入分析第3个的业务规则"
  ↓
code-business-analyzer
  → 深入分析具体规则（全链路/规则卡片/场景对比）
  ↓
用户确认要改代码
  ↓
（项目无 java-change-impact-analyzer，由 code-concept-tracer 的 Step 3 调用链追踪替代）
  → 输出"改这个方法会影响哪些调用方"
```

> **与 `code-business-analyzer` 的边界**：
> - 本 Skill：从**业务语言**出发，定位"哪些地方和这个概念有关"
> - `code-business-analyzer`：对命中文件做**深度业务规则解读**（规则卡片/全链路）

---

## Sub Agent 委派策略

> **核心原则**：Step 1（输入理解）和 Step 4（输出报告）在主对话执行，Step 2（全量扫描）和 Step 3（调用链追踪）优先委派给 Sub Agent。

### 委派触发条件

当以下任一条件满足时，**应主动委派**而非在主对话中执行：
- 扫描范围跨越 ≥2 个模块（如 content + sidepanel + background）
- 关键词扩展后有 ≥3 组搜索模式
- 用户要求"找出所有 XX 相关的代码"

### 委派编排模式

```
主对话 (Step 1)  →  一次性委派最多 3 个 Sub Agent
                       ├ Sub Agent 1: 扫描 src/*.js
                       ├ Sub Agent 2: 扫描 src/styles/*
                       └ Sub Agent 3: 扫描 manifest.json + .notes/
                    ↓
主对话 (Step 4)  →  汇总所有 Sub Agent 结果 → 输出追踪报告
```

---

## 项目特定追踪模式（AI求职助手 / Chrome 扩展）

### Chrome 扩展事件追踪

**追踪目标**："分析按钮点击 → 弹窗出现" 的完整事件流

**追踪步骤**：
1. 在 sidepanel.html 找 `id="btn-analyze"` 按钮
2. 找 `dom.btnAnalyze.addEventListener('click', ...)` 监听
3. 追踪 click handler → `handleAnalyze()` 函数
4. 追踪 `handleAnalyze()` 内的 `chrome.runtime.sendMessage({action: 'fetchJd'})`
5. 在 background.js 找 `chrome.runtime.onMessage.addListener` 监听 `fetchJd`
6. 追踪 background → content script → sidepanel 完整数据流

### CSS 类追踪

**追踪目标**："`.card` 这个类在哪里用"

**追踪步骤**：
1. `file_grep(".card", include_pattern="*.html")` → 所有 HTML 中的使用
2. `file_grep(".card", include_pattern="*.js")` → JS 动态添加
3. `file_grep(".card", include_pattern="*.css")` → CSS 定义
4. 输出使用矩阵（HTML/JS/CSS 三列）
