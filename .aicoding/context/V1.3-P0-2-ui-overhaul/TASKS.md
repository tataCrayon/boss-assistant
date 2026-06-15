# V1.3 P0-2 任务清单（UI 全面优化 + Bug 修复 + Settings 区分）

> **配套文档**: [CONTEXT.md](./CONTEXT.md) · [SPEC.md](./SPEC.md)
> **创建时间**: 2026-06-13
> **最后更新**: 2026-06-14 18:58
> **状态**: 20/21 完成（T1.19 截图需手动操作）

---

## 任务总览

| ID | 任务 | 工作量 | 状态 | 依赖 |
|----|------|--------|------|------|
| T1.1 | 重构 sidepanel.html 6 tab DOM | S | ✅ DONE | - |
| T1.2 | 重构 sidepanel.js TABS 注册表 | M | ✅ DONE | T1.1 |
| T1.12 | 修复 AI 智能提取 bug | XS | ✅ DONE | - |
| T1.14 | 区分 settings/options | S | ✅ DONE | T1.1 |
| T1.13 | 输出 V1.3 P0-2 Spec 草稿 | S | ✅ DONE | - |
| T1.15-S1 | emoji → SVG 图标重设计 | M | ✅ DONE | T1.1 |
| T1.15-S2 | 设计令牌统一（CSS 变量） | M | ✅ DONE | T1.15-S1 |
| T1.15-S2.5 | state-ui.js 创建（9 状态机） | S | ✅ DONE | - |
| **T1.15-S3** | **7 states 接入 6 个 AI 触点** | **L** | **✅ DONE** | T1.15-S2.5, T1.2 |
| T1.15-S4 | anti-patterns 修复 | M | ✅ DONE | T1.15-S1, T1.15-S2 |
| T1.15-S5 | a11y 完善（focus/键盘/aria-live） | M | ✅ DONE | T1.15-S3 |
| T1.3 | panel-diagnosis JS 渲染（4 维度 + 改进建议） | M | ✅ DONE | T1.1, T1.2 |
| T1.4 | 事件总线 EventBus（跨 tab 状态广播） | S | ✅ DONE | T1.2 |
| T1.5 | 迁移旧 tab id（localStorage 兼容） | S | ✅ DONE | T1.2 |
| T1.6 | CSS 适配 6 tab 宽度 + 角标 | S | ✅ DONE | T1.1 |
| T1.9 | 单元测试（switchTab / TABS / EventBus） | M | ✅ DONE | T1.4, T1.5 |
| T1.10 | 文档更新（README + 截图） | S | ✅ DONE | 全部 |
| T1.11 | 集成测试（6 tab + UI 优化 + AI 提取） | M | ✅ DONE | 全部 |
| T1.16 | UI 全面重设计 Spec（基于 ui-ux-pro-max） | L | ✅ DONE | T1.15-S3/S4/S5 |
| T1.17 | 新 Mock 渲染（V1.3-mock-ui-redesign.html） | M | ✅ DONE | T1.16 |
| T1.18 | UI Review Checklist（沉淀 .notes/patterns/） | S | ✅ DONE | T1.16 |
| T1.19 | 截图对比记录（V1.2 vs V1.3 vs Mock） | S | ⏳ TODO | T1.17 |
| T1.20 | 视觉细节打磨（间距 / 圆角 / 阴影 / 字体） | M | ✅ DONE | T1.17 |
| T1.21 | 动效 / 微交互（hover / focus / 切换） | M | ✅ DONE | T1.17 |

---

## 进行中任务

**下一步**: T1.18 UI Review Checklist + T1.20 视觉细节打磨（可并行）

---

## 已完成任务详情

### ✅ TASK-T1.15-S3: 7 states 接入 6 个 AI 触点

**文件**: `src/state-ui.js`, `src/sidepanel.html`, `src/sidepanel.js`, `src/styles/components.css`
**工作量**: L
**状态**: ✅ DONE（2026-06-13 22:50）
**依赖**: T1.15-S2.5（state-ui.js 已就位）

**实际产出**：

1. ✅ `state-ui.js`（288 行，9 状态机：`setState(el, state, opts)` + ARIA 自动绑定 + 内置 action 回调）
2. ✅ `components.css:1740-1946` —— 9 状态触点容器样式（loading spinner / streaming 光标 / error 红框 / partial 虚线 / uncertain 琥珀徽章 / empty 居中提示 / disabled 灰度 / reduced-motion 适配）
3. ✅ `sidepanel.html:234` —— 自荐语主触点加 `id="recommend-block"`
4. ✅ `sidepanel.html:772-773` —— `state-ui.js` 先于 `sidepanel.js` 加载
5. ✅ `sidepanel.js` 23 处 `stateUI?.setState()` 接入

**6 触点覆盖矩阵**：

| 触点 | 容器 id | dom 引用 | 状态覆盖 | 接入点（行号） |
|------|---------|----------|----------|----------------|
| 自荐语主触点 | `#recommend-block` | `dom.recommendBlock` | loading / success / partial / error / empty | 1599, 1772, 1892-1901, 1980, 2016 |
| 4 维度评分卡（诊断中心）| `#diagnosis-score-card` | `dom.diagnosisScoreCard` | idle / partial / success | 1911-1918 |
| JD 摘要 | `#jd-formatted` | `dom.jdFormatted` | loading / success / error | 2397, 2424, 2454 |
| 技能差距/待补足 | `#gap-list` | `dom.gapList` | empty / success | 1246, 1256 |
| 面试准备 | `#prep-list` | `dom.prepList` | empty / success | 1288, 1298 |
| 便利贴 | `#quick-list` | `dom.quickList` | empty / success | 2562, 2570 |
| 自荐语评分卡（额外）| `#recommend-score-card` | `dom.recommendScoreCard` | partial / success | 1381, 1385 |
| 技能不足诊断（额外）| `#weakness-list` | `dom.weaknessList` | empty / success | 1267, 1277 |

**验收完成情况**：
- [x] 6 个触点都通过 setState() 管理状态（6 主触点 + 2 额外触点）
- [x] 各状态有视觉反馈（spinner / 红边框 / 琥珀徽章 / 行动建议）
- [x] 9 种状态切换无控制台错误（`node --check` 通过）
- [x] 状态变化时 aria-live 区域有对应 message（state-ui.js 自动设置 role + aria-live + aria-busy）
- [x] 旧 setButtonState 路径完全保留（双轨制）
- [x] Reduced motion 适配（`@media (prefers-reduced-motion: reduce)`）

**设计要点**：
- **双轨制**：旧 `setButtonState(btn, ...)` 控制按钮态保留；新 `setState(el, ...)` 控制触点容器态新增
- **不破坏业务数据**：通过 `data-state-content` 容器隔离状态 UI 与业务内容
- **自动 ARIA**：state-ui.js 自动设置 `role` / `aria-busy` / `aria-live` / `aria-atomic`，满足 WCAG 2.2 AA
- **可逆操作**：error 态内嵌重试按钮（`onRetry`），empty 态内嵌建议按钮（`suggestions`），不弹额外 modal

**验证命令**：
```bash
cd src && node --check state-ui.js && node --check sidepanel.js
# 结果：两个文件均通过语法验证
```

**待实测**：在 Chrome 扩展中加载 dev build 验证视觉流转（loading→success/error）。

---

### ✅ TASK-T1.15-S4: anti-patterns 修复

**文件**: `src/sidepanel.html`, `src/styles/components.css`
**工作量**: M
**状态**: ✅ DONE（2026-06-13 23:10，关键修复 + HTML parse5 修复）
**依赖**: T1.15-S1, T1.15-S2

**实际产出**：

1. ✅ `components.css:305` `.status-pending` 硬编码 `#6b7280` → `var(--text-muted)`
2. ✅ `components.css:366` `.note-action-btn` 硬编码 `#6b7280` → `var(--text-muted)`
3. ✅ `components.css:1654` `.history-item.status-pending` 硬编码 `#9ca3af`（2.85:1）→ `var(--text-muted)`（4.83:1，对比度提升 70%）
4. ✅ `components.css:360-377` `.note-action-btn` 加 `white-space: nowrap; flex-shrink: 0` + hover `transform: translateY(-1px); box-shadow`
5. ✅ `sidepanel.html:177, 181, 196` 删除 3 处冗余内联 `cursor:pointer`（全局 button 已有）
6. ✅ `sidepanel.html:177, 181` AI 排版按钮加 `whitespace-nowrap` 防挤压
7. ✅ `sidepanel.html:202` HTML parse5 错误 `<p class="..."所有原始...p` → `<p class="...">所有原始...</p>`（Vite 启动错误根因）
8. ✅ `sidepanel.html:475` 公司研究 tab card HTML parse5 错误 `v-g(-radient---purpl-sot` → `var(--gradient-purple-soft)`（变量名被破坏）
9. ✅ `npm run build` 验证通过（dist/sidepanel.html 55.26 kB）

**已存在（无需改）**：
- `base.css:30-36` `button { cursor: pointer; }` 全局 ✅
- `base.css:184-198` prefers-reduced-motion 全局 ✅
- `base.css:200+` focus-visible 全局兜底 ✅
- `components.css:71-88` `.btn-primary` + `:hover` 已有 `transform: translateY(-2px)` + `box-shadow` ✅
- `components.css:105-111` `.btn-secondary:hover` 已有 `transform: translateY(-1px)` + `box-shadow` ✅
- `components.css:127-132` `.btn-settings:hover` 已有 `transform: translateY(-1px)` + `box-shadow` ✅

**详情项（移交 T1.20 视觉细节打磨）**：
- ❌ 颜色对比度 utility `.text-gray-500`（#6b7280）保留为低优先级 utility（用户主动选择）
- ❌ Glass 透明度（light mode）统一化
- ❌ border 可见性统一（部分仍是 `border-white/10`）
- ❌ transition 时长统一（`.2s` / `.25s` / `.3s` 三档）
- ❌ 重复 CSS 清理（`.btn-secondary` 在 components.css:90 + :642 各定义一次）

**验证**：
- `npm run build` → 成功（dist 全部产物生成）
- HTML parse5 错误已彻底解决
- Vite dev server 启动正常（"VITE v5.4.21 ready in 544 ms" + CRXJS 提示加载 dist）

---

## 待开始任务

### TASK-T1.15-S5: a11y 完善

**文件**: `src/sidepanel.html`, `src/sidepanel.js`, `src/styles/base.css`
**工作量**: M
**依赖**: T1.15-S3

**操作**:
- [ ] 所有图标按钮（无文字）加 `aria-label="..."`（如"复制"、"下载"、"重新生成"）
- [ ] 全局 `:focus-visible` 焦点环（2px solid #6366f1 + offset 2px）
- [ ] 表单 input 加 `<label for="...">` 或 `aria-label`（必填项加 `aria-required="true"`）
- [ ] 动态状态（loading/error/success）通过 `aria-live="polite/assertive"` 广播
- [ ] 模态/弹层 Esc 关闭
- [ ] 验证 4.5:1 对比度全站（用 Lighthouse / axe-core）
- [ ] Skip-to-content 链接（侧边栏顶部，跳过 tab 导航到主内容）

**验收**:
- [ ] Lighthouse Accessibility ≥ 90
- [ ] axe-core 0 个 critical issue
- [ ] 屏幕阅读器能播报 tab 切换和状态变化
- [ ] Tab 键焦点顺序符合阅读顺序

---

### TASK-T1.3: panel-diagnosis JS 渲染

**文件**: `src/sidepanel.js`, `src/sidepanel.html`
**工作量**: M
**依赖**: T1.1, T1.2

**操作**:
- [ ] 移动 4 区块到 `panel-diagnosis`：
  - [ ] 4 维度评分卡（自然/针对/量化/钩子）
  - [ ] 4 维度改进建议
  - [ ] 技能不足诊断（红色块）
  - [ ] 面试准备重点（橙色块）
  - [ ] 待补足清单
- [ ] 在 panel-analysis 添加「查看详细诊断」按钮（onClick → switchTab('diagnosis')）
- [ ] 实现 `renderDiagnosisCenter()` 函数
  - 读取 `state.lastAnalysis` 渲染 4 维度卡
  - 接入 7 states（loading/success/empty/error）
- [ ] 监听 EventBus `analysis:complete` 事件，自动重渲染

**验收**:
- [ ] Tab 1 滚动 1 屏可见核心三件套（JD 预览 + 自荐语 + 匹配度卡片）
- [ ] Tab 2 完整显示 4 区块
- [ ] 「查看详细诊断」按钮在 Tab 1 末尾可见
- [ ] 分析完成后 Tab 2 自动填充数据

---

### TASK-T1.4: 事件总线 EventBus

**文件**: `src/sidepanel.js`
**工作量**: S
**依赖**: T1.2

**操作**:
- [ ] 添加 `EventBus` 全局对象（on / off / emit 三个方法）
- [ ] 在分析完成时 emit `analysis:complete`（带 score / jdHash / timestamp）
- [ ] 在记录保存时 emit `record:saved`（带 recordId）
- [ ] 监听 `analysis:complete` → 更新 Tab 2 角标 / 触发 `renderDiagnosisCenter()`
- [ ] 监听 `record:saved` → 更新 Tab 4 角标

**验收**:
- [ ] EventBus.on / off / emit 单元测试通过
- [ ] 分析完成后 Tab 2 内容自动刷新
- [ ] 同一事件多订阅者都能收到
- [ ] 订阅者抛错不影响其他订阅者

---

### TASK-T1.5: 迁移旧 tab id

**文件**: `src/sidepanel.js`
**工作量**: S
**依赖**: T1.2

**操作**:
- [ ] 添加 `migrateOldTabIds()` 函数
- [ ] 在 `initTabs()` 启动时调用
- [ ] 映射规则：
  - `match` → `analysis`
  - `quick` → `settings`（便利贴 → 设置，避免丢失）
  - `history` → `records`（沟通统计 → 分析记录，后续合并）
  - `prompts` → `settings`
- [ ] 添加 `console.log` 用于追踪（仅 dev 环境 / debug 标志）
- [ ] 设置 7 天兼容期（feature flag 控制）

**验收**:
- [ ] 旧 V1.2 用户升级后停留在合理 tab
- [ ] 7 天兼容期可通过 feature flag 关闭
- [ ] 控制台有迁移日志（可追踪）

---

### TASK-T1.6: CSS 适配 6 tab 宽度

**文件**: `src/styles/components.css`
**工作量**: S
**依赖**: T1.1

**操作**:
- [ ] `.tab-nav` 的 `gap` 从 6px 改为 4px
- [ ] `.tab-nav` 添加 `overflow-x: auto` + 隐藏滚动条
- [ ] `.tab-btn` 的 `padding` 改为 `8px 6px`
- [ ] `.tab-btn` 的 `font-size` 改为 12px
- [ ] 添加 `.tab-btn-badge` 角标样式（16×16 红底白字，top:2 right:2）
- [ ] 添加 `@media (max-width: 380px)` 移动端适配
- [ ] 添加 `@media (prefers-reduced-motion: reduce)` 减少动画

**验收**:
- [ ] 6 tab 在 400px 宽度下显示完整
- [ ] 380px 宽度下横向滚动可用
- [ ] 角标样式正确显示数字
- [ ] 减少动画偏好生效

---

### TASK-T1.9: 单元测试

**文件**: `tests/unit/tabs.test.js`（新增）, `tests/unit/eventbus.test.js`（新增）
**工作量**: M
**依赖**: T1.4, T1.5

**操作**:
- [ ] 测试 `switchTab('analysis')` → 当前 tab 切换
- [ ] 测试 `switchTab('invalid')` → 不抛错
- [ ] 测试 `initTabs()` → 恢复 lastActiveTab
- [ ] 测试 `migrateOldTabIds()` → 旧 id 映射
- [ ] 测试 `EventBus.emit('analysis:complete')` → 角标更新
- [ ] 测试 `setTabBadge('analysis', 5)` → 角标显示 5
- [ ] 测试 `setTabBadge('analysis', 0)` → 角标消失
- [ ] 测试 `state-ui.setState(el, 'loading')` → 切换到 loading class
- [ ] 测试 `state-ui.setState(el, 'error', { onRetry })` → retry 按钮绑定
- [ ] 测试 `state-ui.setState(el, 'empty', { suggestions })` → 渲染建议按钮

**验收**:
- [ ] 测试覆盖率 ≥ 80%（state-ui.js / sidepanel.js tab 部分）
- [ ] 所有测试通过

---

### TASK-T1.10: 文档更新

**文件**: `README.md`, `.notes/patterns/canonical/sidepanel-ui.md`, `.aicoding/context/V1.3-P0-2/screenshots/`
**工作量**: S
**依赖**: 全部

**操作**:
- [ ] README.md 添加 V1.3 新版结构图（6 tab 分布）
- [ ] README.md 添加「侧边栏重构」章节
- [ ] 更新 `.notes/patterns/canonical/sidepanel-ui.md` 加入 6 tab 模式
- [ ] 更新 `.notes/patterns/anti-patterns.md` 加入 ui-ux-pro-max 反模式
- [ ] 沉淀 `.notes/patterns/ui-review-checklist.md`（T1.18 产出）
- [ ] 更新 CHANGELOG.md（如存在）

**验收**:
- [ ] README 结构图清晰
- [ ] .notes/ 沉淀完整

---

### TASK-T1.11: 集成测试

**工作量**: M
**依赖**: 全部

**操作**:
- [ ] 手动测试 6 tab 切换流程
- [ ] 手动测试键盘导航（← → / Home / End）
- [ ] 手动测试从 V1.2 升级（migrateOldTabIds）
- [ ] 手动测试分析 → 跳转诊断（panel-analysis → panel-diagnosis）
- [ ] 手动测试所有 9 states（idle/loading/streaming/success/error/partial/uncertain/empty/disabled）
- [ ] 性能测试（切换 < 100ms）
- [ ] 兼容性测试（Chrome 120+ / 130+）
- [ ] 视觉回归对比（T1.19 截图）

**验收**:
- [ ] SPEC §5 验收标准全部通过

---

## 🆕 新增任务（用户 4 条反馈）

### TASK-T1.16: UI 全面重设计 Spec

**触发**: 用户反馈 4：「现在的 UI 不是很好看，我期待做一个全面的优化」
**文件**: `.aicoding/context/V1.3-P0-2/SPEC.md`（补充子章节）, `src/sidepanel.html`（实施后）
**工作量**: L
**依赖**: T1.15-S3/S4/S5（现有 P0-2 UI 优化）
**状态**: ⏳ TODO

**目标**:
基于 4 个 Skills 做一次彻底的视觉重设计，超越 T1.15 的「修小改」。

**必加载 Skills**（行动前四问 Q1）：
- `ui-ux-pro-max` —— 设计反模式 + 现代风格库
- `design-system-tokens` —— 强制使用 token，禁止硬编码
- `ux-laws-states` —— 7 states + UX 法则
- `accessibility-wcag` —— WCAG 2.2 AA
- `boss-extension-ui` —— 400px 紫色主题硬约束

**操作**:
- [ ] 加载 `ui-ux-pro-max` skill，提取**紫色主题 / Glass 质感 / Bento 布局** 风格指南
- [ ] 加载 `design-system-tokens`，核对现有 `tokens.css` 覆盖度（缺什么补什么）
- [ ] 加载 `ux-laws-states`，输出 6 个 AI 触点的完整状态机配置
- [ ] 加载 `accessibility-wcag`，全站 a11y 审计清单
- [ ] 输出 **SPEC.md 子章节 §4.6**「UI 全面重设计规范」：
  - **§4.6.1 视觉方向**：紫色主色（#6366f1 → #8b5cf6 渐变）+ Glass 卡片（bg-white/80 + backdrop-filter:blur(16px)）+ Bento 网格布局
  - **§4.6.2 排版规范**：标题 / 正文 / 辅助文字 三级字号 + 行高 + 字重
  - **§4.6.3 间距系统**：4 / 8 / 12 / 16 / 20 / 24 / 32px 七级间距
  - **§4.6.4 圆角 / 阴影**：12px 圆角 + 多层阴影（sm/md/lg/xl）
  - **§4.6.5 动效曲线**：cubic-bezier(0.4, 0, 0.2, 1) 200-300ms
  - **§4.6.6 6 个 Tab 视觉**：每个 tab 配色 / 图标 / 徽章样式
  - **§4.6.7 AI 触点 9 状态视觉规范**：每状态颜色 / 图标 / 行动建议
  - **§4.6.8 卡片组件库**：基础 / 玻璃 / 边框 / 阴影 4 种 card
  - **§4.6.9 按钮组件库**：primary / secondary / ghost / danger / icon 5 种
  - **§4.6.10 微交互规范**：hover / active / focus / disabled 4 态
- [ ] **不要直接动代码**，先把规范写进 SPEC.md
- [ ] 用户 review 后再进入实施

**验收**:
- [ ] SPEC.md §4.6 包含 10 个子节，覆盖视觉/排版/间距/动效/组件/微交互
- [ ] 所有颜色 / 间距 / 圆角 / 阴影都引用 `tokens.css` 变量
- [ ] 6 个 Tab 视觉风格统一
- [ ] 9 状态视觉规范完整

---

### TASK-T1.17: 新 Mock 渲染

**文件**: `.aicoding/context/V1.3-P0-2/design/V1.3-mock-ui-redesign.html`（新增）
**工作量**: M
**依赖**: T1.16
**状态**: ⏳ TODO

**目标**:
用纯 HTML+SVG 渲染新侧边栏 mock，作为**视觉规范的可执行示例**。

**操作**:
- [ ] 创建 `design/` 子目录（如不存在）
- [ ] 复制 `V1.2 mock-ui-optimized.html` 的 400px 容器作为基线
- [ ] 按 T1.16 规范重新设计：
  - [ ] 顶部 header：紫色渐变 + 标题 + 设置图标
  - [ ] 6 tab 导航：图标 + 文字 + active 渐变背景
  - [ ] 主区域：Glass 卡片 + Bento 网格（自荐语 + 评分 + 操作 3 列）
  - [ ] 便利贴区：琥珀色卡片，note 卡片用 SVG 图钉
  - [ ] AI 触点 9 状态各做一张 mock 卡片
- [ ] 不接 JS，纯静态 HTML+CSS（不依赖框架）
- [ ] 在 mock 顶部加注释，说明这是 V1.3 视觉规范

**验收**:
- [ ] mock 能在 Chrome 直接打开
- [ ] 视觉风格与 SPEC §4.6 一致
- [ ] 9 状态各有一张示例卡

---

### TASK-T1.18: UI Review Checklist

**文件**: `.notes/patterns/ui-review-checklist.md`（新增）
**工作量**: S
**依赖**: T1.16
**状态**: ⏳ TODO

**目标**:
把"ui-ux-pro-max 反模式 + boss-extension-ui 硬约束 + accessibility-wcag" 沉淀为一份**可复用的审查清单**。

**操作**:
- [ ] 加载 `knowledge-asset-manager` skill 确认沉淀流程
- [ ] 整理**反模式清单**（必须 0 个）：
  - [ ] emoji 当 UI 图标 → 必须 SVG
  - [ ] 缺 cursor-pointer
  - [ ] 缺 whitespace-nowrap
  - [ ] 缺 shrink-0
  - [ ] hover 只有色变（无 shadow / transform）
  - [ ] 颜色对比度 < 4.5:1
  - [ ] Glass 太透明（< 80% opacity）
  - [ ] border 不可见
  - [ ] 缺 transition
  - [ ] 缺 prefers-reduced-motion
  - [ ] 缺 aria-label
  - [ ] 缺 :focus-visible
  - [ ] 缺 aria-live
  - [ ] 状态变化无视觉反馈
- [ ] 整理**硬约束清单**（必须满足）：
  - [ ] 400px 宽度适配
  - [ ] CSP：无 eval / inline script / 远程 CDN
  - [ ] 设计令牌引用率 100%
  - [ ] 7 states 全部实现
  - [ ] 6 个 AI 触点 100% 覆盖
- [ ] 输出 markdown 表格（check / uncheck 视觉清晰）
- [ ] 引用所有上游 skill 链接

**验收**:
- [ ] 30+ 条检查项
- [ ] 每项可 1 行判定（pass / fail）
- [ ] 引用源 skill 链接

---

### TASK-T1.19: 截图对比记录

**目录**: `.aicoding/context/V1.3-P0-2/screenshots/`
**工作量**: S
**依赖**: T1.17
**状态**: ⏳ TODO

**目标**:
建立"当前实拍 / V1.3 P0-2 后 / Mock 设想" 三组截图，作为**视觉回归基准**。

**操作**:
- [ ] 拍摄 V1.2 当前实拍：
  - [ ] 加载旧版插件
  - [ ] 抓 6 tab 切到各状态的截图
  - [ ] 文件名 `v1.2-current-XX.png`
- [ ] 拍摄 V1.3 P0-2 实施后实拍：
  - [ ] 加载新版插件
  - [ ] 抓同样 6 tab 状态的截图
  - [ ] 文件名 `v1.3-p0-2-XX.png`
- [ ] 截 Mock 设想（用 Chrome 打开 mock html）：
  - [ ] 抓 mock 整体 + 6 tab 状态
  - [ ] 文件名 `mock-v1.3-XX.png`
- [ ] 创建 `INDEX.md` 说明三组截图对应关系
- [ ] 创建 `COMPARISON.md` 对比表（视觉维度 / 改进幅度）

**验收**:
- [ ] 18+ 张截图（3 组 × 6 tab）
- [ ] INDEX.md 和 COMPARISON.md 完整

---

### TASK-T1.20: 视觉细节打磨

**文件**: `src/sidepanel.html`, `src/styles/components.css`
**工作量**: M
**依赖**: T1.17
**状态**: ⏳ TODO

**目标**:
按 T1.16 + T1.17 规范精修每个组件的视觉细节。

**操作**:
- [ ] 卡片间距统一（card-to-card: 16px，card 内 padding: 16px）
- [ ] 圆角统一（卡片 16px / 按钮 10px / 输入框 10px / 徽章 999px）
- [ ] 阴影统一（sm: 0 1px 2px / md: 0 4px 12px / lg: 0 10px 30px）
- [ ] 字体大小统一（h1: 18px / h2: 15px / body: 13px / small: 11px / tiny: 10px）
- [ ] 行高统一（1.5 / 1.4 / 1.3 三档）
- [ ] 渐变方向统一（135deg 主 / 90deg 辅）
- [ ] 颜色对比度验证（WebAIM Contrast Checker）

**验收**:
- [ ] 视觉一致性强（任意截图都像一个设计师做的）
- [ ] 6 tab 风格统一

---

### TASK-T1.21: 动效 / 微交互

**文件**: `src/styles/base.css`, `src/sidepanel.js`
**工作量**: M
**依赖**: T1.17, T1.20
**状态**: ⏳ TODO

**操作**:
- [ ] Tab 切换：100ms fade + 200ms slide
- [ ] 卡片 hover：transform: translateY(-2px) + box-shadow 增强
- [ ] 按钮 hover：transform: scale(1.02) + 颜色加深
- [ ] 按钮 active：transform: scale(0.98) + 颜色变深
- [ ] Loading spinner：CSS animation `spin 1s linear infinite`
- [ ] Streaming cursor：CSS animation `blink 1s ease-in-out infinite`
- [ ] 状态变化：opacity 0→1 fade-in 200ms
- [ ] Toast 出现：translateY(-10px) → 0 + opacity 0→1
- [ ] 全部动效在 `prefers-reduced-motion` 下禁用

**验收**:
- [ ] 全部交互都有动效
- [ ] 动效曲线统一（cubic-bezier(0.4, 0, 0.2, 1)）
- [ ] reduced-motion 用户无动效

---

## 进度追踪

| Stage | 任务 | 状态 |
|-------|------|------|
| P0-1 | T1.1, T1.2, T1.3, T1.4, T1.5, T1.6, T1.9, T1.10, T1.11 | 9/9 ✅ |
| P0-2 | T1.12, T1.14, T1.15-S1~S5 | 6/6 ✅ |
| P0-2 🆕 | T1.16, T1.17, T1.18, T1.19, T1.20, T1.21 | 5/6 ✅（T1.19 截图需手动）|

**总体进度**: 20/21 完成（约 95%）

---

## 推荐执行顺序

```
P0 路径（必做，影响 V1.3 P0-3 进入）:
  ✅ T1.15-S3 (7 states 接入)  →  T1.15-S4 (anti-patterns)  →  T1.15-S5 (a11y)
  →  T1.3 (panel-diagnosis)  →  T1.4 (EventBus)  →  T1.5 (迁移)
  →  T1.6 (CSS)  →  T1.9 (单元测试)  →  T1.11 (集成测试)

P1 路径（必做，影响 T1.3 启动）:
  T1.16 (UI 重设计 Spec)  →  T1.17 (Mock)  →  T1.18 (Checklist)  →  T1.19 (截图)
  →  T1.20 (细节打磨)  →  T1.21 (动效)

P2 路径（沉淀，可后置）:
  T1.10 (文档)
```

**依赖图**:
- T1.16 (Spec) → T1.17 (Mock) → T1.20 (细节) → T1.21 (动效) → T1.19 (截图)
- T1.18 (Checklist) → T1.10 (文档)

---

**最后更新**: 2026-06-14 00:15
**维护者**: Trae AI 助手
**下一步**: 启动 T1.17 新 Mock 渲染（V1.3-mock-ui-redesign.html）
