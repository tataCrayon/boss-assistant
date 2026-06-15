---
name: spec-verifier
description: "Spec 自动验证器 — 消除 AI 幻觉的最后防线。在复杂任务的 Spec（技术方案）生成后、人类确认前，自动验证 Spec 中引用的函数/类/文件路径/manifest 配置是否在代码库中真实存在，方法签名是否与实际一致，技术方案是否符合项目架构模式，需求要点是否被完整覆盖。【自动触发】任务执行框架复杂任务流程生成 Spec 后必须执行，无需用户指令。【手动触发】当用户说'验证 Spec'、'检查 Spec'、'Spec 校验'、'这个方案靠谱吗'、'帮我确认一下技术方案'、'这些函数存在吗'、'检查一下引用的接口对不对'时触发。注意与 architecture-guard（事前架构合规）和 code-review-checklist（事后代码审查）区分：spec-verifier 专注于 Spec 文本中技术声明的事实性验证，确保 AI 没有编造不存在的函数或文件。"
---

# Spec Verifier（Spec 自动验证器）

> **核心定位**：在 Spec → Checkpoint 之间插入自动化验证层，确保 Spec 中的每一个技术声明都有代码库中的事实支撑，消除 AI 幻觉。
> **设计哲学**：Spec 是"承诺"，验证是"兑现检查"——在人类审阅之前，先让机器帮忙过滤掉明显的虚构。

```
需求文档 → AI 分析 → Spec 生成 → [Spec 验证] → 人类确认 → 编码
                                    ↑ 本 Skill
```

---

## 一、触发时机

### 1.1 自动触发（推荐）

在任务执行框架复杂任务流程中，AI 生成 Spec 后、输出给用户确认前，自动执行验证。验证结果附加在 Spec 末尾，一起呈现给用户。

### 1.2 手动触发

用户对已有 Spec 说"验证一下这个 Spec"、"检查 Spec"时触发。

### 1.3 不触发的场景

- 简单任务（单文件修改、纯逻辑修复）不需要 Spec，自然也不需要验证
- Spec 中没有引用任何具体函数/文件/配置（纯架构设计讨论）

---

## 二、验证维度

Spec 验证分为四个维度，按优先级排序：

### 2.1 存在性校验（P0 — 必须通过）

**目标**：Spec 中引用的每个函数、文件、manifest 配置项必须在代码库中真实存在。

**提取规则**：从 Spec 的以下区域提取待验证实体：
- **集成点**区域中提到的函数名、文件名、配置项
- **技术方案**表格中「涉及文件」列的文件路径
- **技术方案**表格中「变更说明」列提到的函数名、字段名

**验证方法**：

```
对于每个提取到的实体：
├── 函数/类名 → 搜索文件是否存在
├── 文件路径 → 检查文件路径是否存在
├── manifest 键 → 在 manifest.json 中搜索 key
└── 配置项    → 在对应文件（tokens.css / options.html）中搜索
```

**判定标准**：
| 结果 | 标记 | 处理 |
|------|------|------|
| 实体存在且唯一匹配 | ✅ EXISTS | 通过 |
| 实体存在但匹配多个（歧义） | ⚠️ AMBIGUOUS | 列出候选，要求 Spec 精确化 |
| 实体不存在 | ❌ NOT_FOUND | 标红，必须修正 |
| 实体是"待新建"的（Spec 中明确标注为新建） | 🆕 TO_CREATE | 通过，但检查其目标路径是否合理 |

### 2.2 签名一致性校验（P0 — 必须通过）

**目标**：Spec 中描述的方法参数、返回值与代码中的实际签名一致。

**提取规则**：从 Spec 中提取形如"调用 `extractJdData(tab, options)`"的方法调用描述。

**验证方法**：

```
1. 搜索文件找到模块文件
2. 读取对应方法签名
3. 对比 Spec 描述的参数类型/数量与实际签名
```

**判定标准**：
| 结果 | 标记 | 处理 |
|------|------|------|
| 签名完全匹配 | ✅ MATCH | 通过 |
| 参数数量/类型不匹配 | ❌ MISMATCH | 标红，输出实际签名供修正 |
| 方法存在重载，Spec 未明确是哪个 | ⚠️ OVERLOADED | 列出所有重载，要求 Spec 明确 |

### 2.3 模式合规性校验（P1 — 建议通过）

**目标**：技术方案中的实现方式是否符合项目已有的架构模式。

**验证方法**：

```
1. 从 Spec 技术方案中识别功能类型（侧边栏 UI、消息传递、content script 注入、存储等）
2. 对照 architecture-guard 的设计模式合规表，检查是否使用了正确的模式
3. 如果项目中有对应范本（.notes/patterns/chrome-extension-patterns.md），检查 Spec 方案是否与范本一致
```

**判定标准**：
| 结果 | 标记 | 处理 |
|------|------|------|
| 符合已有模式 | ✅ COMPLIANT | 通过 |
| 未使用推荐模式但有合理理由 | ⚠️ DEVIATION | 提示偏差，建议说明理由 |
| 违反架构模式 | ❌ VIOLATION | 标红，建议调整 |

### 2.4 需求覆盖度校验（P1 — 建议通过）

**目标**：Spec 是否完整覆盖了需求文档中的每个要点。

**前置条件**：需求文档已被加载到上下文中。

**验证方法**：

```
1. 从需求文档中提取关键要点（功能点、约束条件、非功能需求）
2. 逐一检查 Spec 中是否有对应的子任务或验收标准覆盖
3. 输出覆盖矩阵
```

**判定标准**：
| 结果 | 标记 | 处理 |
|------|------|------|
| 需求要点在 Spec 中有对应覆盖 | ✅ COVERED | 通过 |
| 需求要点未在 Spec 中体现 | ❌ UNCOVERED | 标红，建议补充 |
| 需求要点被 Spec 显式排除（在「显式约束」中说明） | ⏭️ EXCLUDED | 通过，已有明确理由 |

---

## 三、执行流程

```
Spec 生成完成
    ↓
Step 1: 实体提取
  → 扫描 Spec 全文，提取所有函数名、文件名、文件路径、manifest 配置项
  → 区分"引用已有"和"标注为新建"的实体
    ↓
Step 2: 存在性校验（并行）
  → 对每个"引用已有"的实体，使用 search_file / file_grep 验证存在性
  → 标记结果：EXISTS / AMBIGUOUS / NOT_FOUND
    ↓
Step 3: 签名一致性校验
  → 对 Spec 中描述了参数/返回值的方法调用，read_file 对比实际签名
  → 标记结果：MATCH / MISMATCH / OVERLOADED
    ↓
Step 4: 模式合规性校验
  → 对照 architecture-guard 模式表和 .notes/patterns/ 范本
  → 标记结果：COMPLIANT / DEVIATION / VIOLATION
    ↓
Step 5: 需求覆盖度校验（如有需求文档）
  → 提取需求要点，与 Spec 子任务/验收标准交叉比对
  → 标记结果：COVERED / UNCOVERED / EXCLUDED
    ↓
Step 6: 生成验证报告
  → 汇总所有维度的结果
  → 附加在 Spec 末尾，一起呈现给用户
```

---

## 四、验证报告模板

```markdown
## 🔍 Spec 验证报告

### 总览
- **验证时间**：[时间]
- **验证结果**：✅ 全部通过 / ⚠️ 有告警需确认 / ❌ 存在阻断项需修正

### 📦 存在性校验

| # | 实体 | 类型 | 来源位置 | 结果 | 备注 |
|---|------|------|---------|------|------|
| 1 | `extractJdData` | 函数 | 集成点 | ✅ EXISTS | `src/content.js:45` |
| 2 | `manifest.json` | 文件 | 技术方案 #2 | ✅ EXISTS | |
| 3 | `host_permissions` | manifest 字段 | 技术方案 #3 | ❌ NOT_FOUND | 当前 manifest 未声明该字段 |
| 4 | `newAnalysisSection` | DOM ID | 技术方案 #1 | 🆕 TO_CREATE | 目标路径合理 |

### ✍️ 签名一致性

| # | 方法调用 | Spec 描述 | 实际签名 | 结果 |
|---|---------|----------|---------|------|
| 1 | `extractJdData()` | `extractJdData(tab, options)` | `extractJdData(tabUrl)` | ❌ MISMATCH |

### 📐 模式合规性

| # | 功能 | 推荐模式 | Spec 方案 | 结果 |
|---|------|---------|----------|------|
| 1 | 侧边栏 UI 更新 | chrome.runtime.sendMessage + 监听 | 同 | ✅ COMPLIANT |
| 2 | 数据持久化 | chrome.storage.sync | chrome.storage.local | ⚠️ DEVIATION | sync 跨设备同步更友好 |

### 📋 需求覆盖度

| # | 需求要点 | Spec 覆盖 | 结果 |
|---|---------|----------|------|
| 1 | 支持一键复制推荐文本 | 技术方案 #3 | ✅ COVERED |
| 2 | 卡片可保存为图片 | — | ❌ UNCOVERED |
| 3 | 仅支持 Boss 直聘 | manifest host_permissions | ⏭️ EXCLUDED |

### 🛠️ 修正建议
...
```

---

## 五、项目特定校验项（AI求职助手 / Chrome 扩展）

每次验证 Spec 时，额外检查以下项目硬约束：

| 类别 | 校验项 | 判定 |
|------|-------|------|
| **CSP** | 是否引入了外部 CDN / `eval()` / inline `<script>` | ❌ 阻断 |
| **权限** | 是否超出最小权限（仅需 storage/sidePanel/activeTab/scripting/host_permissions zhipin） | ❌ 阻断 |
| **侧边栏宽度** | 是否涉及 >400px 宽度的元素 | ❌ 阻断 |
| **消息传递** | 是否使用 `chrome.runtime.sendMessage` 而非 `chrome.extension.sendMessage` | ⚠️ 警告 |
| **存储配额** | 写入 `chrome.storage.sync` 的单条数据是否 >8KB | ❌ 阻断 |
| **侧边栏 UI 调整** | 是否参考 `boss-extension-ui` skill 的硬约束 | ⚠️ 警告 |

---

## 六、与其他 Skill 的协作

| 上游 | 本 Skill | 下游 |
|------|---------|------|
| `code-business-analyzer` → 业务分析 | **事实性验证** | → Coder Agent 实施 |
| `architecture-guard` → 模式合规 | **与架构守卫互补** | → Checkpoint 人类确认 |

## Sub Agent 委派策略

Step 2 和 Step 3 可委派给 Sub Agent 并行执行（仅当 Spec 涉及的实体数 >10 个时建议委派），主对话仅负责 Step 1（提取）和 Step 6（汇总）。
