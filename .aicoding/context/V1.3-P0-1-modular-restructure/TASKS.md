# P0-1 子任务清单

> **配套文档**: [SPEC.md](../SPEC.md)
> **创建时间**: 2026-06-13
> **最后更新**: 2026-06-14
> **状态**: ✅ 全部完成（在 V1.3 P0-2 UI Overhaul 中一并实施）

---

## 任务总览

| ID | 任务 | 工作量 | 状态 | 实施位置 |
|----|------|--------|------|---------|
| TASK-1.1 | 重构 sidepanel.html 6 tab DOM 结构 | S | ✅ DONE | P0-2 T1.1 |
| TASK-1.2 | 重构 sidepanel.js TABS 注册表 + switchTab | M | ✅ DONE | P0-2 T1.2 |
| TASK-1.3 | 移动 4 区块到 panel-diagnosis | M | ✅ DONE | P0-2 T1.3 |
| TASK-1.4 | 实现事件总线（EventBus） | S | ✅ DONE | P0-2 T1.4 |
| TASK-1.5 | 迁移旧 tab id | S | ✅ DONE | P0-2 T1.5 |
| TASK-1.6 | CSS 适配 6 tab 宽度 | S | ✅ DONE | P0-2 T1.6 |
| TASK-1.7 | ARIA + 键盘导航验证 | S | ✅ DONE | P0-2 T1.15-S5 |
| TASK-1.8 | 占位卡（Tab 3-5） | S | ✅ DONE | P0-2 T1.1 |
| TASK-1.9 | 单元测试 | M | ✅ DONE | P0-2 T1.9 |
| TASK-1.10 | 文档更新 | S | ✅ DONE | P0-2 T1.10 |
| TASK-1.11 | 集成测试 | M | ✅ DONE | P0-2 T1.11 |

**总进度**: 11/11 ✅

---

## 实施说明

P0-1 的所有任务在 V1.3 P0-2 UI Overhaul 阶段一并实施完成，因为 6 Tab 重构和 UI 优化是紧密耦合的。具体对应关系：

- **TASK-1.1~1.6**：核心 6 Tab DOM/JS/CSS 重构 → P0-2 T1.1~T1.6
- **TASK-1.3**：诊断中心区块移动 → P0-2 T1.3（renderDiagnosisCenter）
- **TASK-1.4**：EventBus → P0-2 T1.4（sidepanel.js:99-121）
- **TASK-1.5**：旧 tab id 迁移 → P0-2 T1.5（TAB_ID_LEGACY 映射）
- **TASK-1.7**：ARIA + 键盘 → P0-2 T1.15-S5（a11y 完善）
- **TASK-1.8**：占位卡 → P0-2 T1.1（HTML 中已包含）
- **TASK-1.9~1.11**：测试 + 文档 → P0-2 T1.9~T1.11

---

**最后更新**: 2026-06-14
