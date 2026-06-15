# P0-3 分析记录持久化 — 技术设计 Spec

> **作者**: Trae AI
> **创建时间**: 2026-06-14
> **状态**: ✅ CONFIRMED
> **关联文档**: [V1.3 路线图](../V1.3-20260613-product-roadmap/roadmap-v1.3.md)
> **工作目录**: `.aicoding/context/V1.3-P0-3-analysis-records/`

---

## 一、目标与背景

### 1.1 用户诉求

> "分析记录应该可以追溯，每次分析的结果都应该保存下来，包括自荐语、评分、技能差距等。"

### 1.2 当前问题

1. **分析结果未完整持久化**：`upsertChatRecord` 只存基本元信息（岗位/公司/薪资/匹配度/状态），不存自荐语、评分详情、技能差距、改进建议等核心分析结果
2. **评分历史与记录脱节**：`persistScoreHistory` 存了评分趋势但只存 metadata，不与 chatHistory 关联
3. **panel-records 功能薄弱**：当前只有沟通统计 + 趋势图 + 简单列表，无法查看分析详情
4. **数据分散**：`scoreHistory` 和 `chatHistory` 是两个独立的 storage key，无法关联查询

### 1.3 目标

- 每次分析完成后，**完整保存分析结果**到 chatHistory 记录中
- panel-records 面板升级为**分析记录中心**，支持查看详情、筛选、搜索
- 评分历史与记录关联，不再独立存储
- 为 P0-4 Excel 导出和 P1-4 在线浏览网页提供数据基础

---

## 二、数据结构设计

### 2.1 扩展后的 chatHistory 记录结构

```javascript
{
  // ── 基础字段（已有，保持不变）──
  id: string,              // 唯一标识 (jobId)
  companyId: string,       // 公司ID
  companyName: string,     // 公司名称
  jobId: string,           // 岗位ID
  jobTitle: string,        // 岗位名称
  salary: string,          // 薪资
  url: string,             // 页面URL
  status: string,          // pending|chatting|interviewed|offered|rejected|analyzed
  matchScore: number,      // 匹配度 (0-100)
  aiSummary: string,       // AI 自动总结
  aiNotes: string,         // AI 辅助生成的面试笔记
  keyPoints: string[],     // 关键点（AI 提取）
  nextAction: string,      // 下一步行动建议（AI 生成）
  notes: string,           // 用户备注
  createdAt: timestamp,
  updatedAt: timestamp,
  lastChatAt: timestamp,

  // ── 新增：分析结果字段 ──
  analysis: {
    selfIntro: string,              // 自荐语文本
    overallScore: number,           // 总评分 (0-10)
    grade: string,                  // 评级 (A/B/C/D/F)
    dimensionScores: {              // 4 维度评分
      natural: number,              // 自然度 (0-10)
      targeted: number,             // 针对性 (0-10)
      quantified: number,           // 量化度 (0-10)
      hook: number,                 // 钩子力 (0-10)
    },
    skillGaps: string[],            // 技能差距列表
    improvements: string[],         // 改进建议列表
    interviewPrep: string[],        // 面试准备重点
    weaknesses: string[],           // 技能不足诊断
    jdSummary: string,              // JD 摘要（格式化后）
    issues: Array<{                 // 评分问题列表
      type: string,                 // 问题类型
      message: string,              // 问题描述
    }>,
    analyzedAt: timestamp,          // 分析完成时间
  },
}
```

### 2.2 新增 status 值

```javascript
// 在现有 5 个状态基础上新增：
analyzed: 'analyzed',  // 已分析（有完整分析结果，但尚未沟通）
```

状态流转：
```
pending → analyzed → chatting → interviewed → offered
                  ↘ rejected
```

### 2.3 存储容量估算

- 单条记录（含 analysis）：约 5-15KB
- chrome.storage.local 限制：5MB
- 预计可存 300-1000 条
- 保留 FIFO 清理策略（超过 500 条时清理最旧的 pending 记录）

### 2.4 scoreHistory 迁移

- 新分析完成后，评分数据直接存入 `chatHistory[].analysis`
- `scoreHistory` 保留读取兼容（不删除旧数据），但不再写入新数据
- `persistScoreHistory` 函数改为写入 `chatHistory[].analysis`

---

## 三、核心功能设计

### 3.1 分析结果自动保存

**触发时机**：`runAiAnalysisWithJd` 完成后（现有 `upsertChatRecord` 调用点，行 2028-2038）

**改动**：扩展 `upsertChatRecord` 的参数，增加 `analysis` 字段

```javascript
// 现有调用点（sidepanel.js:2028）
await upsertChatRecord({
    id: state.currentJobInfo.id,
    jobId: state.currentJobInfo.jobId,
    jobTitle: state.currentJobInfo.jobTitle || jdMeta.title,
    salary: state.currentJobInfo.salary || jdMeta.salary,
    companyName: state.currentJobInfo.companyName || '',
    companyId: state.currentJobInfo.companyId || '',
    url: state.currentJobInfo.url || jdMeta.url,
    matchScore: matchScore,
    status: 'analyzed',  // 改为 analyzed（原 chatting）
    // ── 新增 ──
    analysis: buildAnalysisPayload(),
});
```

### 3.2 buildAnalysisPayload() 函数

从当前 state 和 DOM 中提取完整分析结果：

```javascript
function buildAnalysisPayload() {
    const pr = state.parsedResult;
    const score = state.prevRecommendScore;
    return {
        selfIntro: dom.recommendEdit?.value || pr?.recommend || '',
        overallScore: score?.total || 0,
        grade: score?.grade || '',
        dimensionScores: score?.dimensions || {},
        skillGaps: extractListItems('gap-list'),
        improvements: extractImprovements(pr),
        interviewPrep: extractListItems('prep-list'),
        weaknesses: extractListItems('weakness-list'),
        jdSummary: state.formattedJd?.text || '',
        issues: score?.issues || [],
        analyzedAt: Date.now(),
    };
}
```

### 3.3 panel-records 面板升级

#### 3.3.1 新增：记录详情弹层

点击记录行 → 展开详情面板（不用弹窗，用行内展开）：

```
┌─────────────────────────────────────┐
│ 📊 高级前端工程师 · 某科技公司       │
│ 25-50K · 匹配度 78% · 已分析        │
├─────────────────────────────────────┤
│ 自荐语：您好，我对贵公司...          │
│ 评分：7.5/10 (B)                    │
│ 维度：自然 8 | 针对 7 | 量化 7 | 钩 8│
│ 技能差距：React 18, 微前端           │
│ 改进建议：强调 React 经验...         │
│ [复制自荐语] [重新分析] [导出]       │
└─────────────────────────────────────┘
```

#### 3.3.2 新增：筛选增强

- 现有：按状态筛选
- 新增：按评分段筛选（≥8 / 6-8 / <6）
- 新增：搜索框（岗位名/公司名）

#### 3.3.3 新增：统计卡片扩展

现有 4 卡片（总沟通/沟通中/已面试/已获Offer）→ 增加 2 卡片：
- **已分析**：有完整分析结果的记录数
- **平均匹配度**：所有已分析记录的平均匹配度

### 3.4 记录容量管理

```javascript
const MAX_RECORDS = 500;

async function pruneOldRecords(history) {
    if (history.length <= MAX_RECORDS) return history;
    // 优先保留有 analysis 的记录
    // 清理最旧的 pending 记录
    const pending = history.filter(h => h.status === 'pending' && !h.analysis);
    const others = history.filter(h => h.status !== 'pending' || h.analysis);
    const excess = history.length - MAX_RECORDS;
    if (pending.length >= excess) {
        return [...others, ...pending.slice(excess)];
    }
    return history.slice(0, MAX_RECORDS);
}
```

---

## 四、实施计划

### 4.1 文件改动范围

| 文件 | 改动类型 | 说明 |
|------|---------|------|
| `src/sidepanel.js` | 修改 | 扩展 upsertChatRecord 调用 + 新增 buildAnalysisPayload + 升级 loadStatistics/renderRecentList |
| `src/sidepanel.html` | 修改 | panel-records 面板升级（搜索框 + 详情展开 + 统计卡片扩展） |
| `src/styles/components.css` | 修改 | 记录详情样式 + 搜索框样式 |
| `src/chat-history.js` | 修改 | 新增 analyzed 状态 + 容量管理 |
| `tests/unit/records.test.js` | 新增 | 记录持久化单元测试 |

### 4.2 不改动的文件

- `manifest.json`：无需新增权限（已有 storage）
- `background.js`：无需改动
- `content.js`：无需改动
- `state-ui.js`：无需改动

---

## 五、验收标准

1. 每次分析完成后，chatHistory 记录包含完整的 analysis 字段
2. panel-records 可查看每条记录的分析详情（自荐语/评分/技能差距/改进建议）
3. 支持按状态、评分段筛选 + 搜索
4. 统计卡片显示已分析数和平均匹配度
5. 记录超过 500 条时自动清理
6. 旧数据（无 analysis 字段）不报错，显示"暂无分析详情"
7. `npm run build` 通过 + `npx vitest run` 全部通过

---

## 六、风险与缓解

| 风险 | 概率 | 影响 | 缓解 |
|------|------|------|------|
| 存储空间不足 | 低 | 高 | FIFO 清理 + 容量检查 |
| 旧数据兼容 | 中 | 中 | analysis 字段可选，缺失时降级显示 |
| sidepanel.js 代码量继续增长 | 高 | 中 | 后续 P0-1 模块化拆分时处理 |
