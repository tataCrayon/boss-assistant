# 功能说明

> 完整功能清单 + 每个功能的 **输入 / 输出 / 依赖 / 验收**。
> 适用于：写 FEATURE / 修 Bug / 排期 / 新人 onboarding。
> **状态**反映 V1.1 发版后 (2026-06-12) 的实际情况。

---

## 一、功能地图

```
AI求职助手
├── 1. 岗位匹配度分析        ★ 核心
├── 2. 自荐语生成            ★ 核心
├── 3. 便利贴 Q&A           ★ 核心
├── 4. 沟通统计与记录
├── 5. 简历管理（含 AI 概要提取）★ V1.1
├── 6. 提示词工程化          ★ V1.1
├── 7. AI 评分               ★ V1.1 函数 / V1.2 UI
└── 8. 反馈与调试            ★ V1.0
```

---

## 二、功能详情

### 功能 1: 岗位匹配度分析

| 维度 | 内容 |
|------|------|
| **优先级** | P0 / 核心 |
| **首次交付** | V1.0 |
| **当前状态** | ✅ 完成 |
| **入口** | sidepanel Tab 1「岗位匹配」 |
| **数据源** | JD (content 抓取) + 简历 (storage.local) + 简历概要 (storage.local) |

**功能描述**：抓取当前 Boss 岗位 JD，结合用户简历和概要，调用 AI 生成结构化匹配分析。

**输入**：

- 抓取：`{jobTitle, company, salary, requirements, jobId}`
- 存储：`resume` (Markdown) + `resumeProfile` (6 字段)
- 模板：`tpl_match_default` (来自 `promptStore.getActiveTemplate('match-analysis')`)

**输出（AI 必须按 3 段输出）**：

```
自荐语：<150 字以内，模拟求职者口吻>
<匹配度>：<百分比>
<待补足清单>：
  - <技能 1>
  - <技能 2>
```

**UI 交互**：

- 按钮：「抓取 JD」/「开始分析」/「复制文字」/「复制卡片图」
- 7 States 视觉：loading（spinner）/ streaming（shimmer）/ success / error / partial / uncertain
- 卡片图：html-to-image → PNG Blob → navigator.clipboard.write

**关键依赖**：

- `content.js` 抓取（带容器白名单 `similar|recommend|related`）
- `background.js#relayToActiveTab`（失败自动重注入）
- `background.js#handleCallAi`（URL 清洗 + 智能协议识别）
- `prompt-store.js` 模板与变量插值
- `lib/html-to-image.min.js` 卡片图生成

**验收标准**：

- [x] 抓取详情页 JD（直返）
- [x] 抓取列表页 JD（自动点第 1 个 list card）
- [x] 排除 similar/recommend/related 容器
- [x] AI 输出符合 3 段格式
- [x] 卡片图可粘贴到聊天框
- [x] 复制文字保留 Markdown 格式

**已知限制 / V1.2 计划**：

- ⏳ 简历概要 `{resumeProfileSection}` 尚未注入 tpl_match_default（TASK-004-2 P0）
- ⏳ 自荐语评分 UI 未集成（TASK-004-1 P0）

---

### 功能 2: 自荐语生成

| 维度 | 内容 |
|------|------|
| **优先级** | P0 / 核心 |
| **首次交付** | V1.0，V1.1 大幅优化 |
| **当前状态** | ✅ V1.1 模板完成（V2 Few-shot + 10 正向规则） / 评分函数完成 / UI 待集成 |
| **入口** | sidepanel Tab 1 内「生成自荐语」按钮 |
| **数据源** | JD + 简历 + 简历概要 |

**功能描述**：基于岗位 + 简历，生成 150 字以内、对话式、可直接发给 HR 的自荐语。

**V1.1 重大变更（FEATURE-003）**：

- **V1 旧模板**：50+ 行，10+ 禁止规则，AI 难以执行
- **V2 新模板**：40 行，**10 正向规则 + 2 Few-shot 优秀示例 + 1 反面教材**
- **核心正向规则**：
  - 用"我"做主语
  - 用"+"连接技术栈
  - 用"过"字（"主导过"）
  - 强制 2 个句号断句
  - 必含"期待进一步沟通"
- **Few-shot 关键技巧**：标注「学习文风，不要照抄内容」防 AI 抄示例

**输出限制（硬约束）**：

- 整段 ≤ 150 字（prompt / UI maxlength / 截断 / 计数 / 红色阈值 5 处一致）
- 必含 `自荐语：` 前缀（前端正则解析）
- 禁止 markdown 代码块包裹
- 禁止开场白 / 寒暄

**评分函数（V1.1 已就绪，V1.2 集成 UI）**：

```javascript
promptStore.scoreIntro(text, ctx) => {
    total: 0-5,                    // 保留 1 位小数
    grade: 'A' | 'B' | 'C' | 'D',
    dimensions: {
        naturalness: 0-5,           // 自然度 (30%)
        relevance: 0-5,            // 针对性 (30%)
        quantifiability: 0-5,      // 量化度 (20%)
        hook: 0-5                  // 钩子感 (20%)
    },
    issues: string[]                // 最多 3 条改进建议
}
```

**测试结果**：

| 输入 | 预期 | 实际 |
|------|------|------|
| 优秀示例 1 (Java 高级) | A 级 | 4.4 A ✅ |
| 优秀示例 2 (数据工程) | A 级 | 4.x A ✅ |
| 反面教材 (套话) | D 级 | 1.6 D ✅ |
| 空文本 | 0 D | 0 D ✅ |

**关键文件**：

- `src/prompt-store.js` line 166-216: V2 模板
- `src/prompt-store.js` line 786-932: scoreIntro 函数
- `src/prompt-store.js` line 961: 导出

**V1.2 任务**：

- [ ] TASK-004-1: 评分 UI 集成（侧边栏显示 A/B/C/D 徽章 + 折叠 issues）
- [ ] TASK-004-4: 评分阈值告警（< 3 分 toast 提示重生成）
- [ ] TASK-004-5: A/B 测试联动（自动按 scoreIntro.total 选高分）

---

### 功能 3: 便利贴 Q&A

| 维度 | 内容 |
|------|------|
| **优先级** | P0 / 核心 |
| **首次交付** | V1.0 |
| **当前状态** | ✅ 完成 |
| **入口** | sidepanel Tab 2「便利贴」 |
| **数据源** | `chrome.storage.local` (便利贴 list) |

**功能描述**：预设高频问题的标准答案，1 键复制到 Boss 聊天框。

**能力**：

- 单页最多 20 条（**硬约束**）
- 单击 → 复制到剪贴板 + 触发 `insertText` 消息 → content 自动填入聊天框
- 双击 → 进入编辑模式
- 导入 / 导出 JSON 备份

**关键依赖**：

- `content.js#insertText`（找到 contenteditable / textarea 并插入）
- `chrome.storage.local` 持久化

**验收**：

- [x] 单页 ≤ 20 条
- [x] 单击复制 + 自动填入
- [x] 双击编辑
- [x] 导入导出 JSON

---

### 功能 4: 沟通统计与记录

| 维度 | 内容 |
|------|------|
| **优先级** | P1 |
| **首次交付** | V1.0 |
| **当前状态** | ✅ 完成（V1.0 基础 + V1.x AI 增强） |
| **入口** | sidepanel Tab 3「沟通统计」 |
| **数据源** | `chat-history.js` (chrome.storage.local) |

**功能描述**：跟踪求职过程中的所有 HR 沟通，提供数据视角。

**5 个状态**（chat-history.js 枚举）：

| 状态 | 含义 |
|------|------|
| `pending` | 待沟通 |
| `chatting` | 沟通中 |
| `interviewed` | 已面试 |
| `offered` | 已获 Offer |
| `rejected` | 已结束 |

**数据结构**：

```javascript
{
    id: string,           // 唯一 (jobId)
    companyName, jobTitle, salary, url,
    status: 'pending' | 'chatting' | 'interviewed' | 'offered' | 'rejected',
    matchScore: number,   // 0-100
    aiSummary: string,    // AI 自动总结
    aiNotes: string,      // AI 面试笔记
    keyPoints: string[],  // 关键点
    nextAction: string,   // 下一步建议
    notes: string,        // 用户备注
    createdAt, updatedAt, lastChatAt
}
```

**能力**：

- 7 天趋势图（主动打招呼 / 被查看 / 收到消息）
- 状态分布饼图
- AI 自动总结（关键技能 + 下一步行动）
- AI 状态建议（自动判断应该更新到哪个状态）
- AI 面试笔记（预测问题 + 反问问题 + 亮点陈述）

**验收**：

- [x] 5 状态流转
- [x] 7 日趋势图
- [x] AI 总结 + 笔记
- [x] 时间格式化（刚刚 / X 分钟前 / X 天前）

---

### 功能 5: 简历管理

| 维度 | 内容 |
|------|------|
| **优先级** | P0 |
| **首次交付** | V1.0 基础 / V1.1 AI 提取（FEATURE-002） |
| **当前状态** | ✅ V1.1 完成（提取 + 确认 + 持久化） |
| **入口** | options.html「简历」 + 「简历概要确认」 卡 |
| **数据源** | `chrome.storage.local.resume` (Markdown) + `chrome.storage.local.resumeProfile` (6 字段) |

**功能描述**：管理用户简历，支持 PDF/Word/文本导入，并通过 AI 提取关键字段。

**3 种导入方式**：

| 方式 | 解析器 | 限制 |
|------|--------|------|
| 文本粘贴 | - | 无 |
| PDF | `lib/pdfjs/pdf.min.js` | 文本型 PDF（扫描件不行） |
| Word | `lib/mammoth.min.js` | .docx（不支持 .doc） |

**6 字段 AI 提取（FEATURE-002）**：

| 字段 | 示例 |
|------|------|
| `workYears` | "5年" |
| `currentTitle` | "高级工程师" |
| `industries` | "金融科技,电商" |
| `techStack` | "Java,Spring Cloud,Redis,K8s" |
| `expectedSalary` | "25-40K" |
| `expectedCities` | "杭州,上海" |

**提取流程**：

```
粘贴/上传简历 → 保存 (chrome.storage.local.resume)
    ↓
点「AI 智能提取」(options.html)
    ↓
extractResumeInfo():
    ├─ 校验 resume 长度 ≥ 20
    ├─ 校验 API 已配置
    ├─ getActiveTemplate('resume-extraction')
    ├─ callAi → 解析 JSON → 容错 (regex 宽松匹配)
    └─ 字段映射回表单 → pill 切到"待确认"
    ↓
用户核对/修改 → pill 切到"待保存"
    ↓
点「确认保存」→ 写入 resumeProfile
```

**Schema**：

```javascript
resumeProfile: {
    workYears, currentTitle, industries, techStack,
    expectedSalary, expectedCities,
    extractedAt: timestamp,   // AI 提取时间
    savedAt: timestamp        // 用户保存时间
}
```

**关键决策**：

- ❌ **不自动触发提取**（避免每次保存消耗 API 配额）
- ✅ 启动时自动加载已存概要
- ✅ 字段修改实时切 pill 状态

**V1.2 任务**：

- [ ] TASK-004-2: 简历概要注入 tpl_match_default `{resumeProfileSection}`
- [ ] TASK-004-3: PDF/Word 上传时自动填概要（目前只保存原文）

---

### 功能 6: 提示词工程化

| 维度 | 内容 |
|------|------|
| **优先级** | P0 |
| **首次交付** | V1.0 基础 / V1.x 完善 |
| **当前状态** | ✅ 完成 |
| **入口** | sidepanel Tab 4「提示词」 |
| **数据源** | `chrome.storage.local.promptSystemV1` |

**功能描述**：4 个 scope 的提示词模板管理 + 版本控制 + 评分 + A/B + AI 优化。

**4 个 scope**：

| Scope | 用途 | 默认模板 |
|-------|------|---------|
| `match-analysis` | 岗位匹配度分析 | `tpl_match_default` |
| `self-introduction` | 自荐语 | `tpl_intro_default` (V2) |
| `skill-match` | 3 个技能匹配点 | `tpl_skill_default` |
| `resume-extraction` | 简历信息提取 (V1.1) | `tpl_extract_default` |

**核心能力**：

- **CRUD**：增 / 删 / 改 / 查 / 复制 / 设默认
- **版本管理**：每次保存生成 snapshot，**最多保留 10 个版本**，可 diff / 回滚
- **变量插值**：`{jobTitle} {company} {salary} {requirements} {resume} {resumeProfileSection}`
- **导入 / 导出**：JSON 备份
- **AI 优化器**：基于评分 + 反馈让 AI 自动改写
- **A/B 对比**：保存 2 个输出结果

**Schema**：

```javascript
promptSystemV1: {
    templates: [
        {
            id: 'tpl_match_default',
            scope: 'match-analysis',
            name: '岗位匹配度分析（精简版）',
            description: '...',
            template: '<完整 prompt 文本>'
        }
    ],
    versions: { [templateId]: Version[] },    // 最多 10
    ratings: { [templateId]: Rating[] },
    active: { [scope]: templateId }
}
```

**模板自动升级机制**：

- 模板 ID 固定，更新只改 `template` 字段
- 老用户升级时，新版自动覆盖默认模板
- 用户自定义模板**不受影响**

**关键文件**：

- `src/prompt-store.js` — 数据层
- `src/prompt-ui.js` — 编辑器 UI

---

### 功能 7: AI 评分（V1.1 函数 / V1.2 UI）

| 维度 | 内容 |
|------|------|
| **优先级** | P0 |
| **首次交付** | V1.1 (FEATURE-003) |
| **当前状态** | ⏳ 函数完成 / UI 集成 V1.2 |
| **入口** | （V1.2 集成后）自荐语卡片底部 |
| **数据源** | AI 输出的自荐语 |

**功能描述**：本地启发式评分，0-5 分 + A/B/C/D 等级 + 改进建议。

**4 个维度**：

| 维度 | 权重 | 启发式规则 |
|------|------|----------|
| 自然度 | 30% | 客套语 -2 / 套话 -1.5 / 句号>1 -1 / 无"我" -1 / "过"字 -1 |
| 针对性 | 30% | 关键词命中率 0-100% 映射到 1.0-5.0 |
| 量化度 | 20% | 数字+单位 0/1/2+ 个 → 0.5/2/3.5/5；含降幅/百分比 +0.5 |
| 钩子感 | 20% | "可分享/可发/可提供" → 5；"期待交流" → 1 + 警告 |

**等级阈值**：

- A ≥ 4.0
- B ≥ 3.0
- C ≥ 2.0
- D < 2.0

**V1.2 计划**：

- TASK-004-1: 评分 UI 集成（徽章 + 折叠 issues）
- TASK-004-4: 阈值告警
- TASK-004-5: A/B 联动选优

---

### 功能 8: 反馈与调试

| 维度 | 内容 |
|------|------|
| **优先级** | P1 |
| **首次交付** | V1.0 |
| **当前状态** | ✅ 完成 |
| **入口** | options.html「调试控制台」 + 全局 `notify.toast/banner` |
| **数据源** | `chrome.storage.local.appLogs` (5K 条环形) |

**功能描述**：统一的反馈层 + 持久化日志 + 调试控制台。

**4 类反馈**（`notify.js`）：

| 类型 | 用途 | 时长 |
|------|------|------|
| `toast` | 浮层提示，自动消失 | success 3.5s / error 5s / warning 4s / info 2.5s |
| `banner` | 页面级，可带 action | 持续到关闭 |
| `progress` | 进度任务（update/finish/fail） | 任务结束 |
| `console` | 调试控制台（仅 options 页） | - |

**设计原则**：

- 所有提示都有 emoji 前缀
- 错误提示时长 ≥ 4s
- 失败信息含「刚才发生了什么 + 下一步该做什么」
- `role="status" aria-live="polite"` (a11y)

**持久化日志（`logger.js`）**：

- 键：`appLogs`
- 容量：5000 条环形
- 字段：`{ts, level, source, msg, ctx}`
- 集成：background / sidepanel / options 三处 import
- 调试控制台：刷新 / 清空 / 复制 / 下载 / 自动滚动

---

## 三、功能依赖关系

```
┌─────────────────┐
│ 1. 岗位匹配度分析 │  ← 依赖 JD 抓取 + AI 调用 + html-to-image
└────────┬────────┘
         │ 复用
         ▼
┌─────────────────┐
│ 2. 自荐语生成    │  ← 依赖 AI 调用 + 评分（V1.2 集成）
└────────┬────────┘
         │ 复用
         ▼
┌─────────────────┐
│ 6. 提示词工程化  │  ← 提供 4 个 scope 模板
└─────────────────┘

┌─────────────────┐
│ 5. 简历管理      │  ← 提供 resume + resumeProfile
└────────┬────────┘
         │ 注入
         ▼
   1 + 2 + 4（AI 上下文）

┌─────────────────┐
│ 3. 便利贴 Q&A   │  ← 独立功能，依赖 insertText
└─────────────────┘

┌─────────────────┐
│ 4. 沟通统计      │  ← 独立功能，依赖 AI 调用
└─────────────────┘

┌─────────────────┐
│ 7. AI 评分       │  ← 服务于 2（自荐语）
└─────────────────┘

┌─────────────────┐
│ 8. 反馈与调试    │  ← 横切关注点，服务所有功能
└─────────────────┘
```

---

## 四、未处理项台账（V1.2 启动时查阅）

完整清单见 [V1.2 CONTEXT.md](../V1.2-20260611-residual-tasks/CONTEXT.md) 与 [FEATURE-004](../V1.2-20260611-residual-tasks/FEATURE-20260611-004.md)。

**P0（3 项）**：

| # | 项目 | 工作量 | 状态 |
|---|------|--------|------|
| 1 | 简历概要注入 match-analysis 提示词 | M | 📋 TODO |
| 2 | PDF/Word 文件解析 → 自动填概要 | L | 📋 TODO |
| 3 | 评分 UI 集成（侧边栏显示 A/B/C/D 徽章） | M | 📋 TODO |

**P1（4 项）**：阈值告警 / A/B 联动 / 清理重复 ID / 7 States JS 接入

**P2（3 项）**：保存简历后自动提取 / tpl_match & tpl_skill 模板优化 / 评分历史持久化

**P3（4 项）**：字段级回滚 / 概要导出 / 硬编码颜色清理 / 全量 token 重命名

---

## 五、相关资产

- [TECHNICAL-ARCHITECTURE.md](./TECHNICAL-ARCHITECTURE.md) — 架构与数据流
- [PRODUCT-OVERVIEW.md](./PRODUCT-OVERVIEW.md) — 用户视角
- [ROADMAP.md](./ROADMAP.md) — 迭代计划 + 未处理项优先级
- [../V1.1/](../V1.1/) — V1.1 三个 FEATURE 详细记录
- [../V1.2-20260611-residual-tasks/](../V1.2-20260611-residual-tasks/) — V1.2 任务台账

---

**最后更新**：2026-06-12
**维护者**：Trae AI 助手
