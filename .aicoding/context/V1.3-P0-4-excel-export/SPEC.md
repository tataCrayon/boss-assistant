# P0-4 Excel 导出 — 技术设计 Spec

> **创建时间**: 2026-06-14
> **状态**: ✅ CONFIRMED
> **关联**: [V1.3 路线图](../V1.3-20260613-product-roadmap/roadmap-v1.3.md)

---

## 一、目标

将分析记录导出为 Excel 文件，方便用户离线查看和分享。

## 二、技术方案

### 2.1 库选择：SheetJS (xlsx)

- 轻量（~300KB min），纯 JS，无需服务端
- 支持 Chrome Extension CSP（无 eval）
- UMD 格式，通过 `<script>` 标签加载（与 html-to-image 一致）

### 2.2 导出内容

| 列 | 字段 | 说明 |
|----|------|------|
| A | 岗位名称 | jobTitle |
| B | 公司名称 | companyName |
| C | 薪资 | salary |
| D | 匹配度 | matchScore + '%' |
| E | 评级 | analysis.grade |
| F | 总评分 | analysis.overallScore |
| G | 状态 | STATUS_LABELS[status] |
| H | 自荐语 | analysis.selfIntro |
| I | 技能差距 | analysis.skillGaps.join('; ') |
| J | 改进建议 | analysis.improvements.filter→join('; ') |
| K | 面试准备 | analysis.interviewPrep.join('; ') |
| L | 分析时间 | analysis.analyzedAt → 格式化日期 |
| M | 页面链接 | url |

### 2.3 导出入口

- panel-records 面板底部"导出 Excel"按钮
- 支持导出当前筛选结果（搜索/状态/评分筛选后的记录）
- 文件名：`boss-assistant-records-YYYYMMDD.xlsx`

### 2.4 实施步骤

1. 下载 SheetJS UMD 文件到 `src/lib/xlsx.min.js`
2. 在 sidepanel.html 中添加 `<script src="lib/xlsx.min.js">`
3. 新增 `exportRecordsToExcel(records)` 函数
4. 在 panel-records 添加"导出 Excel"按钮
5. 绑定点击事件

---

## 三、验收标准

1. 点击"导出 Excel"按钮生成 .xlsx 文件并下载
2. Excel 包含所有筛选后的记录
3. 旧记录（无 analysis）的评分为空，不报错
4. `npm run build` 通过 + `npx vitest run` 全部通过
