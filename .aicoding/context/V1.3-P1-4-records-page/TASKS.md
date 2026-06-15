# P1-4 在线浏览记录网页 — 任务归档

> **状态**: ✅ DONE
> **完成时间**: 2026-06-14

## 功能描述

独立 HTML 页面，从 chrome.storage.local 读取 chatHistory 数据，以表格形式展示分析记录，支持搜索/筛选/在线编辑/导出 CSV。

## 改动文件

| 文件 | 改动 |
|------|------|
| `src/records-page.html` | 新增 — 独立记录浏览页面 |
| `src/sidepanel.html` | panel-records 新增"在线浏览"按钮 |
| `src/sidepanel.js` | 新增 btn-open-records-page 事件（chrome.tabs.create） |

## 功能清单

- 统计卡片（总记录/已分析/沟通中/已获Offer/平均匹配度）
- 搜索框 + 状态筛选 + 评分筛选
- 表格展示（岗位/公司/薪资/匹配度/评级/状态/自荐语/时间）
- 自荐语行内编辑（contenteditable → blur 保存回 chrome.storage）
- 详情展开（技能差距/改进建议/面试准备/技能不足）
- CSV 导出（BOM 头 + 中文支持）
- 响应式布局

## 入口

sidepanel 面板 → 分析记录 Tab → "在线浏览"按钮 → `chrome.runtime.getURL('records-page.html')`
