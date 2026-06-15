# V1.3 产品路线图规划

> **任务 ID**: V1.3-20260613-product-roadmap
> **创建时间**: 2026-06-13
> **状态**: ✅ PHASE 1+2 完成（P2-MCP 待启动）
> **范围**: 产品战略 + 功能优化 + 升级方向
> **执行上下文**: [CONTEXT.md](./CONTEXT.md)

---

## 一、版本概述

V1.3 不是单一功能版本，而是一次**产品战略梳理 + 路线图规划**。本任务产出 3 大类成果：

| 类型 | 文档 | 用途 |
|------|------|------|
| **现状盘点** | [research/01-existing-features-inventory.md](./research/01-existing-features-inventory.md) | 已有功能清单 + 能力地图 |
| **外部调研** | [research/02-market-research.md](./research/02-market-research.md) | 8 款竞品/同行产品分析 |
| **差距分析** | [research/03-gap-analysis.md](./research/03-gap-analysis.md) | 我们的差距 + 用户未满足的痛点 |
| **路线图** | [roadmap-v1.3.md](./roadmap-v1.3.md) | V1.3-V2.0 优先级排序 + 验收指标 |

---

## 二、目录结构

```
V1.3-20260613-product-roadmap/
├── TASK.md                        ← 本文件
├── CONTEXT.md                     ← 推理上下文
├── MAP.md                         ← 导航图
├── roadmap-v1.3.md                ← V1.3 路线图（核心交付）
└── research/
    ├── 01-existing-features-inventory.md   ← 现有功能盘点
    ├── 02-market-research.md               ← 市场调研
    └── 03-gap-analysis.md                  ← 差距分析
```

---

## 三、核心结论速览

### 3.1 我们做得好的（护城河）

| 优势 | 量化指标 |
|------|---------|
| **本地优先 + 隐私安全** | 零服务器、零 CDN、API Key 自配 |
| **AI 深度分析** | 4 维度评分 + 改进建议，竞品多为 0-1 维评分 |
| **卡片图分享** | html-to-image 零 CSP 风险，3 套模板（科技/商务/极简）|
| **Bento + 玻璃质感 UI** | 400px 侧边栏定制，硬约束遵守度高 |
| **7 States AI 状态机** | loading/streaming/partial/uncertain/empty/error/success |
| **Manifest V3 + Vite + HMR** | 现代工程体验，热重载 |
| **零外部依赖** | 全部库本地化（pdf.js / mammoth / html-to-image）|

### 3.2 主要差距（详见 [03-gap-analysis.md](./research/03-gap-analysis.md)）

| 维度 | 现状 | 差距 | 优先级 |
|------|------|------|--------|
| **多平台支持** | 仅 Boss 直聘 | 竞品普遍 4-5 平台 | P0 |
| **批量投递（列表页）** | ❌ 无 | Boss海投/Get Jobs 等都已实现 | P0 |
| **AI 智能回复 HR 消息** | ❌ 无 | BOSS海投助手/鹅来面都做 | P0 |
| **模拟面试** | ❌ 无 | 鹅来面/AI简历姬杀手锏 | P1 |
| **公司研究/背调** | ❌ 无 | 求职匠/JobLens 都有 | P1 |
| **ATS 简历优化** | ❌ 无 | 简历姬/Rezi 标配 | P1 |
| **数据洞察 dashboard** | 4 卡片+7天趋势 | 行业转化率/分行业对比 | P1 |
| **Offer 进度看板** | 4 状态枚举 | 8 阶段 + 优先级 + 提醒 | P2 |
| **薪资谈判助手** | ❌ 无 | AI简历姬/CompBot 都在做 | P2 |
| **面试复盘** | ❌ 无 | 面试后逐字稿 + 评分 | P2 |
| **多端同步** | ❌ 无 chrome.storage.sync 跨设备 | JobPilot/JobLens 默认 | P2 |
| **黑名单/标签系统** | ❌ 无 | 求职匠/Boss海投标配 | P2 |

### 3.3 V1.3 推荐方向（详见 [roadmap-v1.3.md](./roadmap-v1.3.md)）

```
V1.3 = 4 个 P0 + 4 个 P1 + 1 个 P2-MCP（共 9 个 FEATURE）
```

| 优先级 | 名称 | 工作量 | 预期收益 |
|--------|------|--------|---------|
| **P0-1** | **功能模块化重组** | L | ✅ DONE — 在 V1.3 P0-2 UI Overhaul 中一并完成 |
| **P0-2** | **列表页批量生成**（不发送）| M | ✅ DONE — content.js fetchJobList + panel-batch 功能面板 + 串行分析 |
| **P0-3** | **分析记录持久化** | M | ✅ DONE — 8/8 任务完成 |
| **P0-4** | **Excel 导出** | S | ✅ DONE — 改为 CSV 导出（零依赖） |
| **P1-1** | AI 智能回复 HR | M | ⏸ 暂缓 — 用户指示暂不做 |
| **P1-2** | V1.2 backlog 收口 | M-L | ✅ DONE — 10/10 任务已完成 |
| **P1-3** | ATS 评分+建议 | M | ✅ DONE — 诊断中心新增 ATS 友好度评分 + 关键词匹配 + 改进建议 |
| **P1-4** | **在线浏览记录网页** | M | ✅ DONE — records-page.html 独立页面 + 表格 + 搜索/筛选 + 在线编辑 |
| **P1-5** | **市场趋势洞察** | S | ✅ DONE — 高频技能 TOP10 + 技能短板 + 匹配度分布 |
| **P2-MCP** | **小红书 MCP 公司研究** | M | 接入 MCP 协议，真实数据来源 |

> 用户 2026-06-13 新增需求：
> 1. **功能模块化**：把诊断/建议/公司研究从主分析流程拆出独立 Tab
> 2. **分析记录系统**：持久化 + Excel 导出 + 在线浏览网页
> 3. **公司研究改用小红书 MCP**：从 AI 编造改为真实搜索总结
> 4. **在线编辑**（2026-06-13 补充）：记录表格支持行内编辑（自荐语/状态/技能差距），保存回 chrome.storage
> 5. **市场趋势洞察**（2026-06-13 补充）：基于分析记录聚合统计，发现高频技能需求、个人技能短板、匹配度分布、投递转化率，辅助全局分析

---

## 四、推荐执行顺序

```
Phase 1（V1.3 启动必做，4-6 周）
  ├─ Step 1：P0-1 功能模块化重组（结构性变更，必须先做）
  │   ├─ 1.1 主分析页：只保留核心三件套（匹配度+自荐语+卡片图）
  │   ├─ 1.2 独立「诊断」Tab：技能不足 + 改进建议 + ATS 评分
  │   ├─ 1.3 独立「公司研究」Tab：小红书 MCP
  │   └─ 1.4 独立「分析记录」Tab：历史记录 + 导出 + 入口
  │
  ├─ Step 2：P0-3 分析记录持久化（结构化存储）
  │   └─ 每条分析自动存档，关联 JD + 简历 + 评分 + 自荐语
  │
  ├─ Step 3：P0-4 Excel 导出
  │   └─ 用 SheetJS (xlsx.js) 生成 .xlsx
  │
  └─ Step 4：P0-2 列表页批量生成（仅生成不发送）
      └─ 列表页 → 批量分析 → 批量展示自荐语 + 评分 → 用户手动复制

Phase 2（V1.3 中期，3-4 周）
  ├─ P1-4 在线浏览记录网页（独立 HTML 页面）
  ├─ P1-1 AI 智能回复 HR
  └─ P1-2 V1.2 backlog 收口

Phase 3（V1.3 后期，2-3 周）
  ├─ P1-3 ATS 评分+建议
  └─ P2-MCP 小红书 MCP 公司研究
```

---

## 六、验收标准

### 6.1 调研阶段（已完成）
- [x] 现有功能清单：100% 模块覆盖
- [x] 竞品调研：≥ 6 款产品分析
- [x] 差距分析：按 P0/P1/P2 排序
- [x] 路线图：明确 V1.3 的 9 个 FEATURE

### 6.2 决策阶段（已拍板）
- [x] 6 个关键决策点拍板
- [x] V1.3 启动时间确认（待定）
- [x] Phase 1 / Phase 2 资源分配（待规划）

### 6.3 执行阶段（Phase 1+2 已完成）
- [x] P0-1 功能模块化重组 — 在 V1.3 P0-2 UI Overhaul 中完成（6 Tab + EventBus + 9 状态机）
- [x] P0-3 分析记录持久化 — 8/8 任务完成（buildAnalysisPayload + analyzed 状态 + 搜索筛选 + 详情展开 + 6 统计卡片）
- [x] P0-4 Excel 导出 — 改为 CSV 导出（零依赖），9 个测试用例
- [x] P0-2 列表页批量生成 — content.js fetchJobList + panel-batch 功能面板 + 串行分析 + CSV 导出
- [x] P1-4 在线浏览记录网页 — records-page.html 独立页面 + 表格 + 搜索/筛选 + 在线编辑
- [x] P1-5 市场趋势洞察 — 高频技能 TOP10 + 技能短板 + 匹配度分布
- [x] P1-2 V1.2 backlog 收口 — 10/10 任务已完成
- [x] P1-3 ATS 评分+建议 — 诊断中心新增 ATS 友好度评分 + 关键词匹配 + 改进建议
- [x] P1-1 AI 智能回复 HR — ⏸ 暂缓（用户指示）
- [ ] P2-MCP 小红书 MCP 公司研究

---

## 七、相关文件

- **V1.1/V1.2 已完成项**：参考 [../V1.1/](../V1.1/) 和 [../V1.2-20260611-residual-tasks/](../V1.2-20260611-residual-tasks/)
- **核心代码**：`src/sidepanel.js`（~3000 行）、`src/prompt-store.js`、`src/chat-history.js`
- **设计规范**：`.agents/rules/coding-standards.md`、`.agents/skills/boss-extension-ui/`

---

**最后更新**：2026-06-14
