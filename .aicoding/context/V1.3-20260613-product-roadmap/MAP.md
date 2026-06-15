# MAP: V1.3 产品路线图 - 导航图

> **用途**：V1.3 任务目录的快速导航 + 状态可视化
> **最后更新**：2026-06-14

---

## 一、文档地图

```
.aicoding/context/
│
├── V1.3-REMAINING.md                     ← 剩余任务（P1-1 暂缓 + P2-MCP）
│
├── V1.3-20260613-product-roadmap/         ← 产品路线图（核心）
│   ├── TASK.md                            ← 任务索引 + 执行状态
│   ├── roadmap-v1.3.md                    ← V1.3 路线图
│   ├── CONTEXT.md / MAP.md                ← 推理上下文 + 本文件
│   └── research/                          ← 调研报告
│
├── V1.3-P0-1-modular-restructure/         ← ✅ 已完成（6 Tab + EventBus）
│   └── TASKS.md
│
├── V1.3-P0-2-ui-overhaul/                 ← ✅ 已完成（UI 重构 + 批量生成）
│   ├── TASKS.md
│   ├── SPEC.md / SPEC-P0-2-batch.md
│   └── design/
│
├── V1.3-P0-3-analysis-records/            ← ✅ 已完成（分析记录持久化）
│   ├── SPEC.md / TASKS.md
│
├── V1.3-P0-4-excel-export/                ← ✅ 已完成（CSV 导出）
│   └── SPEC.md
│
├── V1.3-P1-3-ats-score/                   ← ✅ 已完成（ATS 友好度评分）
│   └── TASKS.md
│
├── V1.3-P1-4-records-page/                ← ✅ 已完成（在线浏览记录网页）
│   └── TASKS.md
│
├── V1.3-P1-5-market-insights/             ← ✅ 已完成（市场趋势洞察）
│   └── TASKS.md
│
└── _archive/                              ← 已归档
    ├── V1.1/
    └── V1.2-20260611-residual-tasks/
```

---

## 二、V1.3 状态看板

| 状态 | 数量 | 任务 |
|------|------|------|
| ✅ DONE | 8 | P0-1, P0-2, P0-3, P0-4, P1-2, P1-3, P1-4, P1-5 |
| ⏸ 暂缓 | 1 | P1-1 AI 智能回复 HR |
| 📋 待启动 | 1 | P2-MCP 小红书 MCP 公司研究 |

---

## 三、已完成任务 → 改动文件映射

| 任务 | 核心改动文件 |
|------|-------------|
| P0-1 模块化重组 | sidepanel.html (6 Tab DOM), sidepanel.js (TABS+switchTab+EventBus), state-ui.js |
| P0-2 列表页批量生成 | content.js (fetchJobList), background.js (白名单), sidepanel.html (panel-batch), sidepanel.js (batchState) |
| P0-3 分析记录持久化 | sidepanel.js (buildAnalysisPayload+pruneOldRecords+analyzed), sidepanel.html (6卡片+搜索+详情), components.css |
| P0-4 CSV 导出 | sidepanel.js (exportRecordsToCSV+csvEscape), sidepanel.html (导出按钮) |
| P1-2 V1.2 backlog | 10/10 任务在 V1.1/V1.2 中已完成 |
| P1-3 ATS 评分 | sidepanel.js (renderAtsScore+extractKeywords), sidepanel.html (ATS 区域) |
| P1-4 在线浏览 | src/records-page.html (新增), sidepanel.html (在线浏览按钮), sidepanel.js |
| P1-5 市场趋势 | sidepanel.js (renderMarketInsights), sidepanel.html (趋势洞察区域) |

---

**最后更新**：2026-06-14
