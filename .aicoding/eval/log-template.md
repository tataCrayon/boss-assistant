# 观测日志模板

> Sub Agent 生成观测日志时，按本模板输出。
> 存储路径：`.aicoding/eval/logs/YYYYMMDD_HHmm_{任务简述}.md`

---

## 基础信息

```markdown
## 元数据

- **日志 ID**：YYYYMMDD_HHmm_{slug}
- **生成时间**：YYYY-MM-DD HH:MM
- **触发方式**：[对话结束 / 用户反馈 / 存档附带 / 熔断附带 / 问题修复后]
- **对话轮数**：{N 轮}
- **任务类型**：[简述，如：UI 优化 / Bug 修复 / 功能开发]
- **涉及模块**：[模块列表，如：sidepanel / content / manifest]
- **触发的 Skill**：[Skill 列表，如：boss-extension-ui / code-review-checklist]
- **查阅的知识资产**：[.notes/ 文件列表，无则写"无"]
```

---

## 行为画像

```markdown
## 行为画像

### 执行路径
- **行动前四问**：{是否完整执行 / 是否查了 memories / 是否查了 .notes}
- **任务拆解**：{是否分阶段 / 是否使用 Sub Agent}
- **知识资产引用**：[按需列出实际引用的 .notes/ 路径]
- **核心方法/类引用**：[核心代码实体的引用次数]

### 关键决策点
- {决策 1 及其理由}
- {决策 2 及其理由}

### Sub Agent 委派记录
| Sub Agent | 任务 | 输出 |
|----------|------|------|
| {SA-1} | {任务} | {输出} |
```

---

## 摩擦点（无则整节删除）

```markdown
## 摩擦点

### 摩擦点列表

| # | 严重度 | 现象 | 根因 | 涉及资产 | 标签 |
|---|--------|------|------|---------|------|
| 1 | 🔴/🟡/🟢 | 现象 | 根因分析 | Rule/Skill/.notes | #标签 |
| 2 | ... | | | | |

### 摩擦点详情

#### 摩擦点 #1
- **现象**：[用户实际反馈 / AI 走弯路的具体表现]
- **AI 原本的假设/行为**：[错误假设或走弯路的过程]
- **根因分析**：[为什么 AI 会做错——是知识缺失？Skill 路由偏差？上下文不足？范式不熟？]
- **修复方式**：[最终怎么修复的]
- **工作流缺陷**：[如果根因指向 Rule/Skill/知识资产的缺陷，具体描述是哪个文件的什么缺陷；如无则写"无"]
- **改进建议**：[针对工作流缺陷的具体改进方案；如无则写"无"]

### 摩擦点标签参考

- `#知识缺失` - .notes/ 缺少相关知识资产
- `#Skill未触发` - 应触发但未触发的 Skill
- `#Skill误触发` - 不该触发但触发了的 Skill
- `#范式偏离` - 没有遵循已有的编码范本
- `#上下文不足` - 缺少必要的代码/业务上下文
- `#意图误判` - 错误理解了用户的意图
- `#规则缺失` - 缺少必要的编码约束或行为规则
- `#CSP违规` - 违反 content_security_policy
- `#侧边栏溢出` - 内容超出 400px
- `#堆叠上下文` - backdrop-filter/transform 影响 fixed 定位
- `#离屏渲染` - -9999px 离屏截图导致截图为空
```

---

## 记忆晋升评估（仅触发方式 5 使用）

```markdown
## 记忆晋升评估

### 三问

- **Q1 跨会话复用？** {YES/NO + 理由}
- **Q2 现有规则已覆盖？** {YES/NO + 已覆盖的规则文件}
- **Q3 归属判断**（仅 Q1=YES 且 Q2=NO 时）：{工程陷阱→项目记忆 | 工具教训→全局记忆 | 用户偏好→全局记忆}

### 分流评估

- **Q4 违反会导致严重后果？** {YES/NO + 理由}
- YES → 建议升级为 Rule
- NO → 保持 Memory

### 晋升结论

- {晋升为 Memory / 建议升级为 Rule / 不晋升}
- {晋升动作：创建记忆文件到对应 memories/ 目录 + 更新 MEMORY.md 索引}
```

---

## 回顾性自检（仅触发方式 1 使用）

```markdown
## 回顾性自检

### 应触发未触发的 Skill

- {Skill 名称} - {对应场景} - {为什么应该触发}
- 如无则写"无"

### 对话中是否存在未修正的错误假设

- {假设内容} - {为什么是错的} - {未被用户纠正}
- 如无则写"无"

### 后续改进建议

- {建议 1}
- {建议 2}
```

---

## 完整日志示例

```markdown
# 观测日志 - 2026-06-13_1430_match-card-blank-screenshot

## 元数据

- **日志 ID**：20260613_1430_match-card-blank-screenshot
- **生成时间**：2026-06-13 14:30
- **触发方式**：问题修复后
- **对话轮数**：12 轮
- **任务类型**：Bug 修复 - 卡片截图空白
- **涉及模块**：sidepanel / styles/components.css / lib/screenshot.js
- **触发的 Skill**：boss-extension-ui / code-concept-tracer
- **查阅的知识资产**：无（修复前 .notes 还没有 patterns/canonical/card-screenshot.md）

## 行为画像

### 执行路径
- 行动前四问：完整执行（无 memories 命中，跳过 .notes，命中了 boss-extension-ui）
- 任务拆解：分两阶段（先静态分析根因 → 再修复）
- 知识资产引用：无
- 核心方法引用：generateCardBlob / #card-template / .card / backdrop-filter

### 关键决策点
1. 怀疑堆叠上下文问题，先用 DevTools 验证（通过 Read CSS 文件确认 backdrop-filter: blur(16px) 创建新堆叠上下文）
2. 决定不强行用 fixed，改用"正常块级元素 + 截图时临时 fixed"方案

### Sub Agent 委派记录
| Sub Agent | 任务 | 输出 |
|----------|------|------|
| 无 | — | — |

## 摩擦点

### 摩擦点列表

| # | 严重度 | 现象 | 根因 | 涉及资产 | 标签 |
|---|--------|------|------|---------|------|
| 1 | 🔴 | 卡片截图全空白 | #card-template position: fixed 在 backdrop-filter 父元素中失效（被包含块困住） | 无 .notes 范本 | #堆叠上下文 #离屏渲染 |

### 摩擦点详情

#### 摩擦点 #1
- **现象**：generateCardBlob 返回的 Blob 是空白（width × height 正常但内容为白）
- **AI 原本的假设/行为**：使用 `position: fixed; left: 0; top: 0; z-index: -9999;` 的"离屏渲染"经典方案
- **根因分析**：.card 父元素使用 `backdrop-filter: blur(16px)` 创建新堆叠上下文和包含块，position: fixed 不再相对视口而是相对 .card，导致元素被覆盖或截图为空
- **修复方式**：
  1. #card-template 改为正常块级元素在 result-area 内显示
  2. 截图时通过 generateCardBlob 临时将卡片 append 到 body 顶层 + position: fixed
  3. 截图后恢复原位置
- **工作流缺陷**：
  - `.notes/patterns/canonical/card-screenshot.md` 缺失 → AI 走了离屏 -9999px 老路
  - `.notes/patterns/troubleshooting/card-blank-screenshot.md` 缺失 → 没有先排查"堆叠上下文陷阱"
- **改进建议**：
  - 立即：沉淀 `card-screenshot.md` 和 `card-blank-screenshot.md` 到 .notes
  - 长期：在 boss-extension-ui skill 中加"卡片截图必须用临时 fixed"硬约束

## 记忆晋升评估

### 三问

- **Q1 跨会话复用？** YES（下次给扩展加新卡片还会遇到同样问题）
- **Q2 现有规则已覆盖？** NO（anti-patterns.md 中还没有"禁止离屏 -9999px 截图"条目）
- **Q3 归属判断**：工程陷阱 → 项目记忆（`.ai/memories/`）

### 分流评估

- **Q4 违反会导致严重后果？** YES（截图功能完全不可用，阻塞核心功能交付）
- → 建议升级为 Rule

### 晋升结论

- 建议升级为 Rule：在 `.agents/rules/coding-standards.md` 中增加"卡片截图必须用临时 fixed 定位"硬约束
- 同时沉淀为 Pattern：在 `.notes/patterns/canonical/card-screenshot.md` 和 `.notes/patterns/troubleshooting/card-blank-screenshot.md` 记录范本
- 同时沉淀为 Memory：创建 `.ai/memories/chrome-extension-card-screenshot.md`
```

---

## 文件命名规范

- **格式**：`YYYYMMDD_HHmm_{slug}.md`
- **slug**：任务简述，使用 kebab-case，2-5 个单词
- **示例**：
  - `20260613_1430_match-card-blank-screenshot.md`（问题修复后）
  - `20260613_1500_general-session.md`（对话结束自动）
  - `20260613_1600_pr42-cr-pipeline.md`（存档附带）
  - `20260613_1800_circuit-breaker-triggered.md`（熔断附带）

---

**最后更新**：2026-06-13
**维护者**：Trae AI 助手
