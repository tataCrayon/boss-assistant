# P0-2 列表页批量生成 — 技术设计 Spec

> **创建时间**: 2026-06-14
> **状态**: ✅ CONFIRMED
> **关联**: [V1.3 路线图](../V1.3-20260613-product-roadmap/roadmap-v1.3.md)

---

## 一、目标

在 BOSS 直聘列表页（/web/geek/job），批量抓取所有岗位卡片，逐个生成自荐语和评分，**仅生成不发送**。

## 二、核心约束

1. **仅生成不发送**：不自动投递/打招呼，避免封号风险
2. **串行分析**：逐个调用 AI API，避免并发触发限流
3. **可中断**：用户可随时停止批量分析
4. **进度可视**：显示 N/M 进度 + 当前正在分析的岗位

## 三、技术方案

### 3.1 content.js: 新增 fetchJobList action

抓取列表页所有岗位卡片的基本信息：

```javascript
function fetchJobList() {
    const cards = findListCards();  // 复用现有 findListCard 逻辑
    return cards.map(card => ({
        title: extractCardTitle(card),
        company: extractCardCompany(card),
        salary: extractCardSalary(card),
        url: extractCardUrl(card),
        jobId: extractCardJobId(card),
    }));
}
```

### 3.2 background.js: 白名单新增 fetchJobList

```javascript
if (['fetchJd', 'fetchJobInfo', 'insertText', 'dumpListDom', 'fetchJobList'].includes(message.action))
```

### 3.3 sidepanel.js: 批量分析流程

```
用户点击"批量分析" →
  1. 调用 fetchJobList 获取列表
  2. 显示岗位列表（可勾选）
  3. 用户选择后点击"开始分析"
  4. 逐个分析：fetchJd → callAi → 解析结果 → 保存记录
  5. 显示进度条 + 当前岗位
  6. 完成后显示汇总
```

### 3.4 panel-batch 面板设计

```
┌─────────────────────────────────────┐
│ 📋 列表批量分析                       │
│ 抓取当前列表页岗位，批量生成自荐语      │
│                                     │
│ [抓取列表]                           │
│                                     │
│ ┌ 已发现 15 个岗位 ──────────────┐   │
│ │ ☑ 高级前端工程师 · 某科技 25-50K │   │
│ │ ☑ Java开发 · 某金融 20-40K     │   │
│ │ ☐ 产品经理 · 某互联网 30-50K   │   │
│ │ ...                             │   │
│ └─────────────────────────────────┘   │
│                                     │
│ [全选] [全不选]  已选 2/15            │
│                                     │
│ [开始分析 (2个岗位)]                  │
│                                     │
│ ─── 分析进度 ───                     │
│ ████████░░ 2/5  高级前端工程师...     │
│ [停止]                               │
│                                     │
│ ─── 分析结果 ───                     │
│ ✅ 高级前端工程师 78% B               │
│ ✅ Java开发 65% C                    │
│ ❌ 产品经理 失败                      │
│                                     │
│ [导出结果 CSV]                       │
└─────────────────────────────────────┘
```

### 3.5 状态管理

```javascript
const batchState = {
    phase: 'idle',          // idle | fetching | selecting | analyzing | done
    jobs: [],               // 抓取到的岗位列表
    selectedIds: new Set(), // 选中的岗位 ID
    results: [],            // 分析结果
    currentIndex: 0,        // 当前分析到第几个
    abortController: null,  // 用于中断
};
```

---

## 四、文件改动范围

| 文件 | 改动类型 | 说明 |
|------|---------|------|
| `src/content.js` | 修改 | 新增 fetchJobList + findListCards + extractCard* 函数 |
| `src/background.js` | 修改 | 白名单新增 fetchJobList |
| `src/sidepanel.js` | 修改 | 批量分析流程 + batchState + renderBatchPanel |
| `src/sidepanel.html` | 修改 | panel-batch 从占位升级为功能面板 |
| `src/styles/components.css` | 修改 | 批量分析进度条 + 岗位列表样式 |
| `tests/unit/batch.test.js` | 新增 | 批量分析单元测试 |

---

## 五、验收标准

1. 在列表页点击"抓取列表"可获取所有岗位卡片信息
2. 岗位列表可勾选，支持全选/全不选
3. 点击"开始分析"后逐个分析，显示进度
4. 分析结果自动保存到 chatHistory（复用 buildAnalysisPayload）
5. 可随时停止批量分析
6. 完成后可导出 CSV
7. `npm run build` 通过 + `npx vitest run` 全部通过
