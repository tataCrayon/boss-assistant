---
name: knowledge-asset-manager
version: 1.0.0
description: "知识资产管家。负责知识资产（.notes/）的沉淀、整理、盘点和校验。用于业务规则提取、模式提炼、知识库巡检。触发词：沉淀经验、整理知识、盘点知识资产、.notes 维护。"
---

# Knowledge Asset Manager（知识资产管家）

> **核心定位**：项目"记忆"的长期沉淀管家——把一次性经验转化为可复用知识。
> **设计哲学**：知识是"组织的资产"，不是"个人记忆"。分层管理、按需检索。
> **项目适配**：基于 AI求职助手 / Chrome 扩展业务领域，已剔除 Java 特定术语。

## 核心能力

| 能力 | 触发场景 | 输出 |
|------|---------|------|
| **资产沉淀** | 用户说"沉淀"、"整理"、"归纳" | 新建/更新 .notes/ 下的文件 |
| **资产盘点** | 用户说"盘点"、"清查" | 生成 .notes/ 报告 |
| **资产校验** | 用户说"校验"、"核对" | 找出过时/不一致的知识 |
| **资产检索** | 用户说"找一下"、"有没有关于 XX 的" | 返回匹配文件 |
| **Compound Learning** | 摩擦点晋升评估 | 创建 memory + 更新 MEMORY.md |

---

## 1. 资产沉淀

### 触发场景
- 用户在对话中说"沉淀 XX 经验"、"把刚才的修复记下来"、"整理到 .notes"
- 熔断触发后用户说"记录一下这次的过程"
- `code-business-analyzer` / `code-review-checklist` 完成后建议沉淀

### 沉淀流程

#### Step 1: 内容判断（决定沉淀到哪一层）

```
用户说"沉淀 XX"
  ↓
判断内容类型
  ├── 业务规则（"匹配度计算规则"）→ .notes/analysis/{domain}/
  ├── 通用编码范本（"侧边栏消息发送模式"）→ .notes/patterns/canonical/
  ├── SOP 流程（"如何发布新版本"）→ .notes/patterns/playbooks/
  ├── 排查手册（"卡片截图空白"）→ .notes/patterns/troubleshooting/
  ├── 项目基础信息（"项目做什么"）→ .notes/foundation/
  ├── 架构决策（"为什么选 Manifest V3"）→ .notes/foundation/decisions/
  └── 反模式（"禁止用 eval()"）→ .notes/patterns/anti-patterns.md
```

#### Step 2: 模板套用

按目标层级的标准模板创建文件：

| 层级 | 必填章节 | 模板来源 |
|------|---------|---------|
| `foundation/project-brief.md` | 项目名/定位/价值/用户/流程/约束 | `.notes/README.md` 或工作流模板 |
| `foundation/system-map.md` | 模块总览/依赖/分层/外部依赖 | 同上 |
| `foundation/tech-context.md` | 技术栈/项目结构/构建/配置/约定 | 同上 |
| `patterns/canonical/{name}.md` | 范本定位/代码示例/关键要点/反模式 | 自定义 |
| `patterns/playbooks/{name}.md` | 目的/前置条件/操作步骤/异常处理/参考 | 自定义 |
| `patterns/troubleshooting/{name}.md` | 现象/根因/排查步骤/解决方案/预防 | 自定义 |
| `analysis/{domain}/{name}.md` | 业务背景/规则卡片/场景对比/约束 | 自定义 |

#### Step 3: 文件创建与索引更新

```
1. 在目标路径创建文件
2. 更新 .notes/README.md（如新增子目录）
3. 更新 knowledge-index.md（按关键词索引）
4. 更新 knowledge-router.md（按场景路由）
```

#### Step 4: 报告

输出沉淀报告：

```markdown
## 知识资产沉淀完成

- **资产标题**：[简短标题]
- **归属层级**：[Foundation / Patterns / Analysis / Memory]
- **文件路径**：[相对路径]
- **关键词**：[3-5 个]
- **更新索引**：[knowledge-index.md / knowledge-router.md / MEMORY.md]
```

---

## 2. 资产盘点

### 触发场景
- 用户说"盘点知识资产"、"看看 .notes 里有什么"
- 定期复盘（如季度复盘）

### 盘点流程

#### Step 1: 全量扫描

```bash
# 扫描 .notes/ 目录结构
ls -R .notes/

# 扫描 .ai/memories/ 目录
ls -R .ai/memories/

# 扫描全局记忆
ls ~/.ai/memories/
```

#### Step 2: 数量统计

| 层级 | 文件数 | 文件名清单 |
|------|-------|----------|
| Foundation | X | xxx.md, ... |
| Patterns/canonical | Y | ... |
| Patterns/architecture | Z | ... |
| Patterns/playbooks | W | ... |
| Patterns/troubleshooting | V | ... |
| Analysis/{domain1} | ... | |
| Analysis/{domain2} | ... | |

#### Step 3: 健康度评估

| 指标 | 评分标准 | 健康 |
|------|---------|------|
| **Foundation 完整度** | 必填文件是否齐全（project-brief/system-map/tech-context） | ≥3 个 ✅ |
| **Patterns 覆盖度** | canonical/playbooks/troubleshooting/anti-patterns 是否都有 | ≥4 类 ✅ |
| **Analysis 数量** | 业务域是否至少有 1 个深度分析 | ≥1 ✅ |
| **索引同步** | knowledge-index.md / knowledge-router.md 是否与文件一致 | 一致 ✅ |
| **最后更新** | 距今多久未更新 | <30 天 ✅ |

#### Step 4: 报告

```markdown
## 知识资产盘点报告

### 📊 总体
- **总文件数**：X 个
- **最近更新**：YYYY-MM-DD
- **健康度**：✅ 优秀 / ⚠️ 待补全 / ❌ 严重不足

### 📁 各层级
[详细统计表]

### 🩺 健康度评估
[指标清单]

### 💡 改进建议
- 缺失文件：
- 索引不同步：
- 过期内容：
```

---

## 3. 资产校验

### 触发场景
- 用户说"校验"、"核对"、"过时了吗"
- 大型重构前确认现有规则仍然有效

### 校验流程

#### Step 1: 选取校验范围

- 校验所有 → 全量盘点模式
- 校验特定文件 → 单文件模式

#### Step 2: 验证项

| 验证项 | 方法 |
|-------|------|
| **文件存在** | `read_file` 确认 |
| **路径引用** | 文件中提到的路径/类/方法在代码中是否存在 |
| **类/方法引用** | grep 验证 |
| **配置项引用** | manifest.json / tokens.css 中是否仍然存在 |
| **过期检测** | 最后更新时间 > 90 天需重点检查 |
| **冲突检测** | 不同文件对同一概念是否描述一致 |

#### Step 3: 输出校验报告

```markdown
## 知识资产校验报告

### ✅ 通过
- 5 个文件无问题

### ⚠️ 需更新
- `chrome-extension-patterns.md` — 提到的 `handleAnalyze` 方法签名已变
- `ai-provider-patterns.md` — 引用的 `getProvider` 已废弃

### ❌ 严重过时
- `troubleshooting/card-blank.md` — 提到的"position: fixed"方案已弃用
```

---

## 4. 资产检索

### 触发场景
- 用户说"找一下"、"有没有关于 XX 的"
- 工作流中其他 Skill 需要查找 .notes/ 资料

### 检索流程

#### Step 1: 关键词提取

从用户问题中提取关键词（中英文同义词扩展）：
- "匹配度计算" → `match score, calculate, score, 匹配度, 评分`
- "卡片截图" → `card, screenshot, html-to-image, 卡片, 截图`

#### Step 2: 检索策略

```
1. 先查 knowledge-index.md 关键词索引 → 找到候选文件
2. 读取候选文件 → 判断是否相关
3. 列出匹配的文件 + 相关章节
```

#### Step 3: 输出

```markdown
## 知识资产检索结果

| 关键词 | 文件 | 相关章节 |
|--------|------|---------|
| 匹配度 | `.notes/analysis/match-scoring.md` | 评分维度 |
| 评分 | `.notes/foundation/glossary.md` | "matchScore" 术语 |
```

---

## 5. Compound Learning（与 eval-observer 联动）

### 触发场景
- `eval-observer` 委派 Sub Agent 时附带摩擦点 + 根因分析
- 涉及"知识缺失"、"规则缺失"、"范式偏离"等标签

### 处理流程

#### 评估三问

```
Q1: 跨会话复用？——下次做类似事情会再犯吗？
  ├─ NO → 仅保留日志，不晋升
  └─ YES → 继续

Q2: 现有规则已覆盖？——anti-patterns/coding-standards 已有此条？
  ├─ YES → 标注"规则遵守失败"，不晋升规则
  └─ NO → 继续

Q3: 归属判断
  ├─ 工程陷阱（模块位置/类用法/项目架构）→ 项目记忆 `.ai/memories/`
  ├─ 工具教训（搜索技巧/编辑技巧/AI 使用技巧）→ 全局记忆 `~/.ai/memories/`
  └─ 用户偏好（PR 风格/代码风格/沟通风格）→ 全局记忆
```

#### 严重度评估

```
Q4: 违反会导致严重后果吗？
  ├─ YES → 建议升级为 Rule
  └─ NO → 保持 Memory
```

#### 晋升动作

```markdown
## 晋升为 Memory 的处理
1. 在对应 memories 目录创建文件：
   - `.ai/memories/{name}.md`（项目级）
   - 或 `~/.ai/memories/{name}.md`（全局级）
2. 文件 frontmatter:
   ```yaml
   ---
   name: {name}
   description: {description}
   type: project|tool|user-preference
   createdAt: YYYY-MM-DD
   ---
   ```
3. 更新对应 `MEMORY.md` 索引
4. 在原始日志中标注 "已晋升为 Memory"
```

#### 建议升级为 Rule

```markdown
## 建议升级为 Rule（严重后果）
1. 在 `.agents/rules/` 创建新 rule 文件
2. 引用原始日志编号
3. 列入下次规则评审议程
```

---

## 6. 项目特定领域知识

### AI求职助手 / Chrome 扩展的常用知识域

| 业务域 | 知识资产路径 | 包含内容 |
|-------|------------|---------|
| 侧边栏 UI | `.notes/patterns/canonical/sidepanel-ui.md` | 400px 宽、CSS tokens、事件监听范本 |
| Boss DOM 抓取 | `.notes/analysis/boss-dom-scraping/` | 选择器链、启发式兜底、回退策略 |
| AI Provider 抽象 | `.notes/patterns/canonical/ai-provider.md` | Strategy + Factory 模式 |
| 消息传递 | `.notes/patterns/canonical/message-passing.md` | chrome.runtime.sendMessage 范本 |
| 卡片截图 | `.notes/patterns/canonical/card-screenshot.md` | 临时 fixed 定位截图方案 |
| 评分计算 | `.notes/analysis/match-scoring/` | 评分规则、维度权重 |
| 推荐文本 | `.notes/analysis/recommendation-text/` | 评分维度（自然度/相关性/量化性/钩子） |

---

## 与其他 Skill 的协作

| 上游 | 本 Skill | 下游 |
|------|---------|------|
| `code-business-analyzer` → 业务规则 | **沉淀为 Analysis** | → `knowledge-router` 路由查询 |
| `code-review-checklist` → 范式检查 | **沉淀为 Patterns** | → `code-concept-tracer` 检索 |
| `eval-observer` → 摩擦点 + 晋升评估 | **晋升为 Memory/Rule** | → 复利学习闭环 |
| `code-concept-tracer` → 概念定位 | **查询 .notes/** | → 返回命中文件 |

---

## Sub Agent 委派策略

| 步骤 | 是否可委派 | 备注 |
|------|----------|------|
| 资产沉淀 | ✅ 可委派（内容已确定时） | 委派 prompt 包含完整内容 + 目标路径 |
| 资产盘点 | ✅ 可委派（全量扫描时） | 委派 prompt 包含扫描路径 + 输出格式 |
| 资产校验 | ✅ 可委派 | 委派 prompt 包含目标文件 + 验证项 |
| 资产检索 | ✅ 可委派（关键词已确定时） | |
| 晋升评估 | ❌ 主对话执行 | 涉及业务判断 |
