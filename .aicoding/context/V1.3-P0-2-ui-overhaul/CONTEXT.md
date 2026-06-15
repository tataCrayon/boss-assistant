# V1.3 P0-2：UI 全面优化 + Bug 修复 + Settings 区分

> **任务代号**: V1.3 P0-2
> **开始时间**: 2026-06-13
> **触发**: T1.1+T1.2 完成后用户手动验证反馈

---

## 一、用户反馈（4 条）

1. ✅ **基本功能没有问题** —— T1.1+T1.2 验证通过
2. ✅ **设置 tab 和后台设置要区分开来** —— 已完成（侧边栏「快速设置」+ options.html「后台管理 · 高级配置」深色 banner）
3. ✅ **设置页面的 AI 智能提取报错** —— 已修复（`options.js` 改为解构 `promptStore`，3 行改动）
4. 🎨 **现在的 UI 不是很好看，期待做一个全面的优化** —— 进行中（T1.15 Stage 1-2 已完成，Stage 3-5 + UI 全面重设计 T1.16-21 等待用户确认后启动）

---

## 二、用户要求

- 先更新任务（未完成 + 新增）—— ✅ 已完成（[TASKS.md](./TASKS.md)）
- **no spec no code** —— 设计 UI 和交互时也使用 Skills
- 加新任务（UI 优化、Bug 修复、Settings 区分）—— ✅ 已加 6 项新任务 T1.16-T1.21

---

## 三、本次产出

1. ✅ **任务清单** [TASKS.md](./TASKS.md) —— 21 项任务（P0-1 9 项 + P0-2 6 项 + P0-2 新增 6 项）
2. ✅ **三合一 Spec 草稿** [SPEC.md](./SPEC.md)：
   - T1.12 修复 bug（XS）✅
   - T1.14 区分 settings/options（S）✅
   - T1.15 UI 全面优化（L，分 5 阶段）—— S1+S2+S2.5+S3 已完成 ✅，仅 S4（anti-patterns）+ S5（a11y）待做
3. ✅ **已加载 Skills**：
   - `boss-extension-ui` —— UI 硬约束
   - `ui-ux-pro-max` —— 设计反模式
4. ✅ **state-ui.js**（288 行，9 状态机）+ **6 触点接入**（2026-06-13 22:50 完成）
   - state-ui.js 9 状态机 + ARIA 自动绑定
   - components.css 9 状态触点容器样式
   - sidepanel.html 自荐语主触点加 #recommend-block
   - sidepanel.js 23 处 setState() 调用覆盖 6+ 触点
   - `node --check` 双文件均通过

---

## 四、关键洞察（来自 Skills）

### boss-extension-ui 硬约束
- 400px 固定宽度
- CSP：无 eval / 无 inline script / 无远程 CDN
- Design tokens 已就位（`--color-primary: #6366f1` 等）
- 7 states for AI features
- 自荐语 150 字 + 对话语气
- DOM Debug card 必需

### ui-ux-pro-max 反模式
- 🚨 **No emoji icons** —— 当前 sidepanel 大量 emoji 必须换 SVG
- 缺 `cursor-pointer` / `whitespace-nowrap` / `shrink-0`
- 颜色对比度 `#6b7280` → `#4b5563` 提升到 4.5:1+
- Glass card light mode 80% opacity 起步
- 缺 `prefers-reduced-motion` 媒体查询

---

## 五、Spec 核心决策（待用户确认）

| 决策点 | 内容 |
|--------|------|
| T1.12 修复 | `options.js` line 706-707 改为解构 `promptStore`（3 行） |
| T1.14 区分 | 侧边栏「快速设置」+ options.html「后台管理」+ 深色 banner |
| T1.15 顺序 | 图标 → 令牌 → 7 states → anti-patterns → a11y（5 阶段，~7h） |

---

## 六、进度状态

### 已完成（9/21，约 43%）
- [x] T1.1 重构 sidepanel.html 6 tab DOM 结构
- [x] T1.2 重构 sidepanel.js - TABS 注册表 + switchTab
- [x] T1.12 修复 AI 智能提取 bug（`getActiveTemplate` 解构错误）
- [x] T1.14 区分 settings/options（深色 banner）
- [x] T1.13 输出 V1.3 P0-2 Spec 草稿（三合一）
- [x] T1.15-S1 emoji → SVG 图标重设计
- [x] T1.15-S2 设计令牌统一（30+ 处 var(--color-)）
- [x] T1.15-S2.5 state-ui.js 创建（9 状态机，288 行）
- [x] T1.15-S3 7 states 接入 6 个 AI 触点（23 处 setState 调用，6+ 触点全覆盖，node --check 通过）
- [x] T1.15-S4 anti-patterns 修复（硬编码颜色→token，HTML parse5 错误 2 处修复，`npm run build` 通过）

### P0 待开始（必修，影响 V1.3 P0-3 启动）
- [ ] T1.15-S5 a11y 完善（M）—— aria-label / focus-visible / Lighthouse ≥ 90 / 屏幕阅读器测试
- [ ] T1.3 panel-diagnosis JS 渲染（M）
- [ ] T1.4 事件总线 EventBus（S）
- [ ] T1.5 迁移旧 tab id（S）
- [ ] T1.6 CSS 适配 6 tab 宽度（S）
- [ ] T1.9 单元测试（M）
- [ ] T1.11 集成测试（M）

### P1 待开始（用户 4 条反馈 · 全面 UI 重设计）
- [ ] T1.16 UI 全面重设计 Spec（L，no spec no code）
- [ ] T1.17 新 Mock 渲染（M）
- [ ] T1.18 UI Review Checklist（S，沉淀 .notes/patterns/）
- [ ] T1.19 截图对比记录（S）
- [ ] T1.20 视觉细节打磨（M）—— 颜色对比度 / Glass 透明度 / border 可见性 / transition 统一（继承 T1.15-S4 移交项）
- [ ] T1.21 动效 / 微交互（M）

### P2 待开始（沉淀，可后置）
- [ ] T1.10 文档更新（S）

**总体进度**: 9/21 完成（约 43%）

**V1.3 P0-2 UI 优化整体进度**: T1.15-S1~S4 全部完成，仅 T1.15-S5 a11y 完善待做（5/6 = 83%）

---

## 七、对话记录关键节点

- 用户："1、测试了一下，基本功能没有问题"
- 用户："2、设置tab和后台设置要区分开来"
- 用户："3、设置页面的AI智能提取报错"
- 用户："4、现在的UI不是很好看，我期待做一个全面的优化，然后再开始继续T1.3"
- 用户："我们先更新任务，使用skills更新任务（未完成的整理一下，还有这些任务加一下），no spec no code，设计ui和交互的时候也可以使用SKills"
- 用户：选「出三合一 Spec 草稿（推荐）」+ "加油"
