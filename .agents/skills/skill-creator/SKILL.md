---
name: skill-creator
version: 1.0.0
description: "Skill 创建器。帮助创建、修改、改进 Skill 文件。提供 SKILL.md 模板、frontmatter 规范、测试评估流程。触发词：创建 Skill、修改 Skill、改进 Skill、新建技能、SKILL.md。"
---

# Skill Creator（Skill 创建器）

> **核心定位**：让 Skill 的创建和修改**有规范、有质量、有测试**——避免野路子。
> **设计哲学**：Skill 是"团队的 AI 资产"，和代码一样需要评审和测试。
> **项目适配**：基于 Trae IDE 的 .agents/skills/ 目录约定，已剔除 CLI Agent 工具特定说明。

## 核心能力

| 能力 | 触发 | 输出 |
|------|------|------|
| **创建新 Skill** | 用户说"创建 Skill"、"新增技能" | 完整 SKILL.md + 目录结构 |
| **修改现有 Skill** | 用户说"修改 Skill"、"改进 Skill" | diff + 更新说明 |
| **测试 Skill** | 用户说"测试 Skill"、"验证 Skill" | 测试用例 + 评估结果 |
| **诊断 Skill** | 用户说"为什么这个 Skill 不生效" | 诊断报告 + 修复建议 |

---

## 1. Skill 文件结构规范

### 1.1 标准目录结构

```
.agents/skills/{skill-name}/
├── SKILL.md                    # 必填：主文件
├── references/                 # 可选：参考文档
│   ├── {topic}-guide.md
│   └── {topic}-semantics.md
├── scripts/                    # 可选：辅助脚本
│   └── {helper}.js
├── examples/                   # 可选：示例输入输出
│   ├── input-1.md
│   └── output-1.md
└── tests/                      # 可选：测试用例
    └── test-cases.md
```

### 1.2 SKILL.md 必填章节

每个 SKILL.md 必须包含以下章节（顺序固定）：

```markdown
---
name: {kebab-case-name}
description: "{一句话说明技能}。触发词：{逗号分隔关键词}。注意与 {其他 Skill} 区分：{边界说明}"
---

# {Skill 显示名}（{英文}）

> **核心定位**：[一句话核心价值]
> **设计哲学**：[指导设计的基本原则]

[简介：1-2 段说明]

## 核心能力
[表格列出所有能力 + 触发 + 输出]

## 执行流程 / 主要模式
[主体内容]

## 与其他 Skill 的协作
[上下游]

## 约束
[边界条件、限制]

## 变更日志
[v1.0.0] YYYY-MM-DD: 初始版本
```

### 1.3 frontmatter 规范

| 字段 | 必填 | 说明 |
|------|------|------|
| `name` | ✅ | kebab-case，与目录名一致 |
| `description` | ✅ | 一句话定位 + 触发词 + 边界区分 |
| `version` | ❌ | 语义化版本 |
| `alwaysApply` | ❌ | 路由层使用（true=总加载，false=按需） |

**description 编写模板**：

```
"{核心能力}。{使用场景}。触发词：{关键词}。注意与 {其他 Skill} 区分：{边界}"
```

**反例**：
```
"工具类技能"  ← 过于笼统
"处理代码"   ← 没有触发词
```

**正例**：
```
"代码审查清单 — 系统化检查代码质量、可读性、可维护性、安全性，输出 3 级问题清单。触发词：CR、Code Review、自查、审查代码。注意与 spec-verifier（事前验证 Spec）区分：code-review-checklist 专注于事后代码审查。"
```

---

## 2. 创建 Skill 流程

### Step 1: 需求分析

问自己 / 问用户：

1. **这个 Skill 解决什么问题？**
2. **现有的 Skill 是否能覆盖？**（避免重复）
3. **它是分析型、生成型、还是工具型？**
4. **预期触发频率？**（高频 → 优化性能；低频 → 可重）
5. **是否需要 Sub Agent 委派？**（涉及大量文件操作 → 是）

### Step 2: 命名检查

- 是否已有同名 Skill？
- 命名是否清晰、自解释？
- 是否符合 kebab-case 规范？

### Step 3: 确定 frontmatter

```yaml
---
name: {skill-name}
description: "..."
version: 1.0.0
---
```

### Step 4: 起草主体内容

按 1.2 的必填章节起草，参考以下模板：

#### 2.4.1 分析型 Skill 模板

```markdown
## 模式总览
[模式列表表格]

## 模式 A: {名称}
### 适用场景
### 执行流程
[Step 1, Step 2, ...]
### 输出格式
[模板]

## 模式 B: {名称}
...

## 与其他 Skill 的协作
```

#### 2.4.2 生成型 Skill 模板

```markdown
## 适用场景
## 输入规范
[输入 JSON / 字段说明]
## 输出规范
[输出 JSON / 字段说明]
## 执行流程
[Step 1, Step 2, ...]
## 约束
## 示例
[输入 → 输出]
```

#### 2.4.3 工具型 Skill 模板

```markdown
## 命令列表
[命令 + 用途]
## 典型用法
[示例]
## 错误处理
[错误码 → 处理]
```

### Step 5: 创建 references/（可选）

如果 Skill 涉及大量细节，按主题拆分为 `references/{topic}.md`，主 SKILL.md 中按需引用，避免单文件过大。

**拆分的判断标准**：
- SKILL.md 超过 200 行 → 考虑拆分
- 有独立的"参考表"/"字段表" → 拆为 references
- 多个独立子主题 → 拆为多个 references

### Step 6: 创建 examples/（可选）

为复杂 Skill 提供 2-3 个典型输入输出示例，便于评估。

### Step 7: 创建 tests/test-cases.md（推荐）

```markdown
# {Skill Name} 测试用例

## TC-1: {场景名}
- **输入**：[具体输入]
- **预期输出**：[具体输出]
- **通过标准**：[断言]

## TC-2: ...
```

### Step 8: 输出 Skill 创建报告

```markdown
## Skill 创建完成

- **Skill 名称**：`{name}`
- **文件路径**：[相对路径]
- **frontmatter**：[YAML]
- **模式**：[分析型/生成型/工具型]
- **references**：[N 个]
- **examples**：[N 个]
- **tests**：[N 个]
- **路由建议**：[在 skill-routing.md 中的位置]
- **待测试**：[运行测试用例的指引]
```

---

## 3. 修改 Skill 流程

### Step 1: 明确修改类型

| 修改类型 | 触发 |
|---------|------|
| **新增模式** | 现有 Skill 缺少新场景 |
| **修正错误** | 用户发现 Skill 内容有误 |
| **优化结构** | 重新组织 Skill 内容 |
| **更新示例** | 旧示例已过时 |
| **废弃模式** | 模式不再适用 |

### Step 2: Diff 现有内容

```
1. read_file 现有 SKILL.md
2. 标注：哪些章节需要修改
3. 标注：是否影响 description 触发词
4. 标注：是否影响与其他 Skill 的边界
```

### Step 3: 评估影响

| 评估项 | 风险 |
|-------|------|
| **description 改了** | 路由可能失效 → 必须同步更新 skill-routing.md |
| **执行流程改了** | 已有的测试用例可能失效 → 必须同步更新 tests |
| **新增模式** | 是否与现有模式冲突？ |
| **删除章节** | 是否有调用方依赖？ |

### Step 4: 应用修改 + 测试

### Step 5: 更新变更日志

```markdown
## 变更日志
[v1.1.0] YYYY-MM-DD: 新增 {模式} 模式
[v1.0.1] YYYY-MM-DD: 修正 {章节} 错误
[v1.0.0] YYYY-MM-DD: 初始版本
```

---

## 4. 测试 Skill 流程

### Step 1: 准备测试用例

从 `tests/test-cases.md` 加载测试用例（如果没有，临时创建 3-5 个）。

### Step 2: 执行测试

```
对每个测试用例：
  1. 在新对话中触发 Skill（提供用例输入）
  2. 收集输出
  3. 对比预期
  4. 标注：✅ 通过 / ❌ 失败 / ⚠️ 部分通过
```

### Step 3: 评估

| 评估维度 | 评分标准 |
|---------|---------|
| **触发准确率** | 期望触发时，100% 触发 |
| **执行完整度** | 100% 输出符合预期 |
| **效率** | 不超过 {时间} 完成 |
| **可读性** | 输出可被人类直接理解 |
| **可复用性** | 输出可被其他 Skill 消费 |

### Step 4: 输出评估报告

```markdown
## Skill 评估报告

- **Skill**：`{name}`
- **版本**：v{version}
- **测试用例**：{N 个}
- **通过**：{M 个}（{百分比}）
- **失败**：{K 个}

### 通过
- TC-1 ✅
- TC-2 ✅

### 失败
- TC-3 ❌
  - 预期：...
  - 实际：...
  - 原因：...
  - 修复建议：...

### 评估结论
- [ ] 建议发布
- [ ] 需要修复后重新评估
```

---

## 5. 诊断 Skill 流程

### Step 1: 收集症状

| 症状 | 可能原因 |
|------|---------|
| 期望触发但未触发 | description 触发词缺失 / alwaysApply 错误 / 路由层问题 |
| 触发后输出不完整 | 参考文档缺失 / 上下文不足 / Sub Agent 委派失败 |
| 触发但行为不对照 | 主对话未遵循 SKILL.md 流程 / 与其他 Skill 冲突 |
| 完全找不到 Skill | 目录结构错 / frontmatter 格式错 / 文件名错 |

### Step 2: 诊断

```
1. 读 SKILL.md frontmatter → 检查 name/description/alwaysApply
2. 读 SKILL.md 主体 → 检查流程是否完整
3. 查 skill-routing.md → 检查路由表是否有该 Skill
4. 查 references/ → 检查依赖文件是否齐全
5. 查 examples/ → 检查示例是否对得上
```

### Step 3: 输出诊断报告

```markdown
## Skill 诊断报告

- **Skill**：`{name}`
- **症状**：[用户描述]

### 检查项

| # | 检查项 | 结果 |
|---|--------|------|
| 1 | frontmatter 格式 | ✅ / ❌ |
| 2 | description 触发词 | ✅ / ❌ |
| 3 | 路由表登记 | ✅ / ❌ |
| 4 | 主体内容完整 | ✅ / ❌ |
| 5 | references 完整 | ✅ / ❌ |

### 根因
[具体原因]

### 修复建议
[具体步骤]
```

---

## 6. Skill 命名规范

| 规范 | 说明 |
|------|------|
| **kebab-case** | 全小写 + 连字符 |
| **自解释** | 名字能说明做什么 |
| **避免缩写** | `cr-pipeline` ❌ → `cr-review-pipeline` ✅ |
| **避免泛词** | `helper` / `utils` / `tools` 过于宽泛 |
| **避免冲突** | 不与已存在 Skill 同名 |

**已使用命名参考**：
- `task-spawner` ✅
- `code-business-analyzer` ✅
- `code-concept-tracer` ✅
- `architecture-guard` ✅
- `unit-test-master` ✅
- `code-review-checklist` ✅
- `cr-review-pipeline` ✅
- `spec-verifier` ✅
- `knowledge-asset-manager` ✅
- `workflow-retrospective` ✅
- `skill-creator` ✅
- `boss-extension-ui` ✅（项目专属）

---

## 7. 评估检查清单（自评用）

创建 / 修改 Skill 后，逐项自评：

| # | 检查项 | 通过 |
|---|--------|------|
| 1 | name 符合 kebab-case 且目录名一致 | ☐ |
| 2 | description 一句话 + 触发词 + 边界区分 | ☐ |
| 3 | 必填章节齐全（核心定位/能力/流程/协作/约束） | ☐ |
| 4 | 主流程清晰可执行（步骤明确，不含糊） | ☐ |
| 5 | 输出格式有模板（表格/JSON/Markdown） | ☐ |
| 6 | 至少 1 个示例（如有 examples/） | ☐ |
| 7 | 边界与约束有说明 | ☐ |
| 8 | 与其他 Skill 的协作有说明 | ☐ |
| 9 | 变更日志已更新 | ☐ |
| 10 | 测试用例已创建（如有 tests/） | ☐ |

---

## 8. Sub Agent 委派策略

| 场景 | 委派 | 原因 |
|------|------|------|
| 创建 Skill 的内容起草 | ✅ 可委派 | 内容多，加快速度 |
| 修改 Skill 的 diff | ✅ 可委派 | 但主对话必须审核 |
| 测试 Skill | ✅ 可委派 | 多个测试用例并行 |
| 诊断 Skill | ❌ 主对话执行 | 涉及路由理解 |
| 评估自评 | ❌ 主对话执行 | 涉及质量判断 |

---

## 9. 与其他 Skill 的协作

| 上游 | 本 Skill | 下游 |
|------|---------|------|
| `workflow-retrospective` → "需要新 Skill" | **创建新 Skill** | → 路由表更新（`skill-routing.md`） |
| 用户反馈 → "Skill 不好用" | **诊断 + 修改** | → 重新测试 |
| `code-business-analyzer` → 业务模式 | **沉淀为 Skill** | → 后续复用 |
