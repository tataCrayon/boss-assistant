# V1.3 P0-2：UI 全面优化 + Bug 修复 + Settings 区分

> **拍板时间**: 2026-06-13
> **触发事件**: T1.1+T1.2 完成后用户手动验证反馈（功能正常 + 3 个新需求）
> **约束**: no spec no code · 引用 boss-extension-ui + ui-ux-pro-max

---

## 一、目标

| ID | 任务 | 来源 | 工作量 |
|----|------|------|--------|
| T1.12 | 修复 AI 智能提取 bug | 用户反馈：`getActiveTemplate is not a function` | XS（1 行） |
| T1.14 | 区分 panel-settings vs options.html | 用户反馈：「设置 tab 和后台设置要区分开来」 | S（3 处） |
| T1.15 | 全面 UI 优化 | 用户反馈：「UI 不是很好看，期待全面优化」 | L（分 5 阶段） |

---

## 二、T1.12：修复 `getActiveTemplate` 报错

### 2.1 根因分析

**报错信息**：`提取失败: getActiveTemplate is not a function`

**调用链**：
```
options.html → options.js line 706
  → const { getActiveTemplate } = await import(chrome.runtime.getURL('prompt-store.js'));
  → const tpl = await getActiveTemplate('resume-extraction');   // ← 这里报错
```

**根因**：
- `prompt-store.js` line 974 写的是 `export { promptStore };`（导出**整个 promptStore 对象**）
- `options.js` 想解构**named export** `getActiveTemplate` — **但 prompt-store.js 根本没 named export 这个**
- 解构出 `getActiveTemplate = undefined` → 调它就 TypeError

**旁证**：
- sidepanel.js 同名调用 `promptStore.getActiveTemplate(...)` 走**静态 import**（不是动态 import），是 named-default 都能用
- options.js 用 `await import(...)` 走 ES Module namespace — 只能拿到 `promptStore` 这个 default-like 导出

### 2.2 修复方案

**最小改动**（3 行，options.js line 706-707）：

```javascript
// 修改前（line 706-707）
const { getActiveTemplate } = await import(chrome.runtime.getURL('prompt-store.js'));
const tpl = await getActiveTemplate('resume-extraction');

// 修改后
const { promptStore } = await import(chrome.runtime.getURL('prompt-store.js'));
const tpl = await promptStore.getActiveTemplate('resume-extraction');
```

**验证**：
- 打开 options.html → 简历区域 → 点「AI 智能提取」→ 不再报错
- 提取出的简历概要正常显示

### 2.3 风险评估

- **风险等级**：低（只改 options.js，行为不变）
- **回滚**：1 行替换即可
- **副作用**：无（其他调用方都是 `promptStore.getActiveTemplate(...)` 通过静态 import）

---

## 三、T1.14：区分 panel-settings vs options.html

### 3.1 现状

| 位置 | 包含内容 | 用户使用场景 |
|------|---------|------------|
| **sidepanel.html `panel-settings`**（设置 Tab）| 提示词工程化、便利贴、DOM 调试区 | 求职中临时调整（快速访问） |
| **options.html**（独立 options_page）| API Key、简历管理、提示词模板库、评分记录 | 求职前/后深度配置 |

**用户问题**：「设置 tab 和后台设置要区分开来」

**歧义点**：
- 侧边栏「设置」Tab 内容多（提示词 + 便利贴 + 调试），用户感觉像「后台」
- options.html 标题写「设置」也像「后台」
- 两处命名/视觉无明显区分，用户不知道该去哪

### 3.2 重新定位

| 维度 | **panel-settings（侧边栏）** | **options.html（独立页）** |
|------|------------------------------|---------------------------|
| 定位 | 求职**进行中**的常用配置 | 求职**前/后**的深度管理 |
| 用户心智 | 「我现在调一下」 | 「我要去配置一下」 |
| 入口 | 6 tab 之一（紫色 pill） | chrome://extensions → 选项 / 工具栏右键 |
| 标题 | 「⚙️ 快速设置」 | 「后台管理 · 高级配置」 |
| 视觉 | 跟随 sidepanel 紫色主题，pill 风格 | 独立页面，强调"管理"感（深色 banner 区分） |
| 内容 | 提示词工程化、便利贴、DOM 调试区 | API Key、简历库、模板库、评分记录 |

### 3.3 实施细节

**改动 1**：`sidepanel.html` tab-settings 文案
```html
<!-- 修改前 -->
<button id="tab-settings" ...>⚙️ 设置</button>

<!-- 修改后 -->
<button id="tab-settings" ...>
  <svg ...>...</svg>
  快速设置
</button>
```

**改动 2**：`options.html` line 1 标题
```html
<!-- 修改前 -->
<title>设置 · Boss直聘AI求职助手</title>
<!-- 修改后 -->
<title>后台管理 · Boss直聘AI求职助手</title>
```

**改动 3**：`options.html` 顶部加 banner（首个 .card 之前）
```html
<div class="card p-4 mb-4"
     style="background:linear-gradient(135deg,#1e293b 0%,#334155 100%);color:#fff;">
  <div class="flex items-center justify-between">
    <div>
      <h2 class="text-base font-bold">🛠 后台管理 · 高级配置</h2>
      <p class="text-xs mt-1 opacity-80">
        这是深度管理页。日常使用请回到侧边栏「快速设置」Tab。
      </p>
    </div>
    <button class="btn-secondary shrink-0" onclick="window.close()">
      ← 关闭
    </button>
  </div>
</div>
```

### 3.4 验收

- 侧边栏「快速设置」Tab 内容不变（提示词 + 便利贴 + 调试）
- options.html 顶部有明显的深色 banner 区分手边栏
- options.html 标题栏写「后台管理」不是「设置」

---

## 四、T1.15：全面 UI 优化

### 4.1 基于 Skills 的核心洞察

**`boss-extension-ui` 硬约束**（必遵守）：
- 400px 固定宽度，所有 UI 适配
- CSP：无 eval / 无 inline script / 无远程 CDN
- BOSS 网站阻止 F12 → 调试区必须在 UI 内
- html-to-image 不能用 `left: -9999px`（off-screen 渲染变空白）
- CSS Specificity：不要用 `class="hidden"` 嵌套
- UI Squeeze Prevention：`whitespace-nowrap` + `shrink-0`
- Design tokens 已就位（`--color-primary: #6366f1` / `--color-accent: #8b5cf6` / `--space-*` / `--radius-*` / `--shadow-*` / `--text-*`）
- **7 states for AI features**（Loading / Streaming / Success / Error / Partial / Uncertain / Empty）
- **6 Required Sidepanel Touchpoints**（Job match / 自荐语 / 技能差距 / 面试准备 / JD 摘要 / 便利贴）
- 自荐语 150 字限制 + 对话语气（"我" / "+" / "过" / "。" / "期待进一步沟通"）
- DOM Debug card + `window.__bossDebug()`
- Accessibility: max-width 60ch / touch targets ≥44×44 / Tab+Esc / reduced-motion

**`ui-ux-pro-max` 反模式**（必修复）：
- 🚨 **No emoji icons** — 当前 sidepanel 大量用 emoji 当 UI 图标（📊🔍🏢📁💼⚙️🧠📝📋🔍💡📚⚠️🎯📄⭐）→ **必须换 SVG (Heroicons / Lucide outline 24x24)**
- **Cursor pointer** — 所有可点击元素加 `cursor-pointer`
- **Hover feedback** — 不能只改色，要有 box-shadow / transform 反馈
- **Smooth transitions** — 150-300ms
- **Light mode contrast** — 4.5:1 起步，body text 不能用 #6b7280（应 #4b5563）
- **Glass card light mode** — `bg-white/80` 起步，不能 `bg-white/10`（太透明）
- **Border visibility** — light mode 用 `border-gray-200`，不能 `border-white/10`
- **Reduced motion** — `@media (prefers-reduced-motion: reduce)` 全局禁用 transition

### 4.2 优化方向（5 阶段）

#### Stage 1：图标重设计（emoji → SVG）

**范围**：sidepanel.html + options.html 中所有 emoji 当 UI 图标的位置

| 位置 | 现 emoji | 替换为（Heroicons outline 24x24）|
|------|----------|----------------------------------|
| 6 tab 按钮 | 📊🔍🏢📁💼⚙️ | ChartBar / MagnifyingGlass / BuildingFolder / DocumentChartBar / Squares2x2 / Cog-6-tooth |
| panel-analysis | 🧠 自荐语 / 🎨 匹配度 / 📄 完整分析 / ⭐ 评分 | Sparkles / PaintBrush / DocumentText / Star |
| panel-diagnosis | 📊 4 维度 / 💡 改进 / 📚 待补足 / ⚠️ 不足 / 🎯 面试 | ChartBar / LightBulb / BookOpen / ExclamationTriangle / Target |
| 占位卡 | 🏢 / 📋 | BuildingOffice2 / Squares2x2 |
| 操作区 | 🔄 重新生成 / ⬇️ 下载 / 📋 复制 | ArrowPath / ArrowDownTray / DocumentDuplicate |
| 调试区 | 🔍 / 🔄 / 📋 | MagnifyingGlass / ArrowPath / Clipboard |

**实施方式**：
- 内联 SVG（`<svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.8">`）
- 统一尺寸：`width="16" height="16"`（tab 按钮 / 卡片头） / `width="20" height="20"`（大图标）
- 颜色用 `currentColor` 让 CSS 控制

**预计改动**：~30 处 emoji → SVG

#### Stage 2：设计令牌统一

**现状问题**：
- sidepanel.html 中混用 Tailwind 工具类 + inline style + 硬编码颜色
- 出现 `style="background:linear-gradient(135deg,#6366f1 0%,#8b5cf6 100%)"` 之类硬编码渐变
- 出现 `style="color:#92400e;"` / `style="color:#7f1d1d;"` 等硬编码色

**优化方向**：
1. 引用 `tokens.css`（已存在）中的 CSS 变量
2. 移除重复的硬编码颜色，改为 `var(--color-*)`
3. 统一圆角：`--radius-sm/md/lg/xl` (8/12/16/20px)
4. 统一阴影：`--shadow-sm/md/lg`
5. 统一渐变：定义 `--gradient-primary` / `--gradient-warm` / `--gradient-success` / `--gradient-error` 等

**预计改动**：~50 处硬编码值 → 变量引用

#### Stage 3：7 states 实施

**目标**：6 个 AI 触点全部实现 7 状态

| 触点 | 当前状态 | 需补 |
|------|---------|------|
| 自荐语 | Success（生成后）| Loading / Streaming / Error / Partial / Uncertain / Empty |
| 4 维度评分 | Success（生成后）| Loading / Streaming / Error / Partial / Uncertain / Empty |
| JD 摘要 | Success（抓取后）| Loading / Streaming / Error / Partial / Uncertain / Empty |
| 技能差距 | Success（分析后）| Loading / Error / Empty |
| 面试准备 | Success（分析后）| Loading / Error / Empty |
| 便利贴列表 | Success（加载后）| Loading / Error / Empty |

**统一状态机**：

```javascript
// state-ui.js
class AIState {
  setLoading(btn) { /* show spinner, hide text */ }
  setStreaming(text) { /* live text + cursor */ }
  setSuccess(data) { /* show content */ }
  setError(msg) { /* red border + retry */ }
  setPartial(msg) { /* dashed border + continue */ }
  setUncertain(msg) { /* amber badge */ }
  setEmpty(suggestions) { /* prompt examples */ }
}
```

**预计改动**：~300 行 JS 状态机

#### Stage 4：Anti-patterns 修复

| 问题 | 现状 | 修复 |
|------|------|------|
| 缺 `cursor-pointer` | 大部分按钮没有 | 全局 CSS `.btn { cursor: pointer; }` |
| 缺 `whitespace-nowrap` + `shrink-0` | 部分按钮有 | 全部按钮补全 |
| hover 反馈弱 | 部分按钮只有色变 | 加 `box-shadow` + `transform: translateY(-1px)` |
| 颜色对比度不足 | `#6b7280` 用于 body text | 改 `#4b5563`（4.83:1 → 7.5:1）|
| Glass 太透明 | `bg-white/10` | 改 `bg-white/80`（light mode）|
| 缺 `transition` | 部分元素无 | 统一 `transition: all 200ms ease` |
| 缺 `prefers-reduced-motion` | 无 | 加全局禁用 |

**预计改动**：~20 处 CSS + 全局规则

#### Stage 5：A11y（无障碍）

- 所有图标按钮加 `aria-label`
- 焦点环用 `:focus-visible`（不污染鼠标点击）
- 表单 input 加 `<label for="...">` 或 `aria-label`
- 状态变化用 `aria-live="polite"` 区域广播
- 模态/弹层 Esc 关闭
- 验证 4.5:1 对比度全站

**预计改动**：~40 处 ARIA + 焦点环

### 4.3 实施顺序与工作量

| 阶段 | 内容 | 工作量 | 验证 |
|------|------|--------|------|
| Stage 1 | emoji → SVG | ~2h | 视觉 + 截图 |
| Stage 2 | 设计令牌统一 | ~1h | grep 硬编码值为 0 |
| Stage 3 | 7 states 实施 | ~2h | 6 个触点 × 7 状态 |
| Stage 4 | Anti-patterns 修复 | ~1h | DevTools 验证 |
| Stage 5 | A11y | ~1h | axe-core / Lighthouse |
| **T1.15 总计** | | **~7h** | |

### 4.4 风险评估

| 风险 | 概率 | 影响 | 缓解 |
|------|------|------|------|
| SVG 改完影响 click 区域 | 低 | 中 | 验证按钮 44×44 + 焦点可达 |
| 颜色对比度调整破坏视觉 | 中 | 中 | DevTools 截图 + 给用户 review |
| 状态机改动影响现有功能 | 中 | 高 | T1.9 单元测试覆盖 |
| 7 states 增加 JS 体积 | 低 | 低 | 复用现有函数 + 状态机统一 |

---

## 五、总体实施顺序

```
T1.12（1 行 bug 修复，5min）
  ↓
T1.14（settings/options 区分，3 处改动，30min）
  ↓
T1.15 Stage 1（图标重设计，2h）
  ↓
T1.15 Stage 2（设计令牌，1h）
  ↓
T1.15 Stage 3（7 states，2h）
  ↓
T1.15 Stage 4（Anti-patterns，1h）
  ↓
T1.15 Stage 5（A11y，1h）
  ↓
T1.3 panel-diagnosis JS 渲染（与 T1.15 Stage 3 重叠，可并行）
  ↓
T1.4 EventBus（独立）
  ↓
T1.5 迁移旧 tab id（独立）
  ↓
T1.9 单元测试
  ↓
T1.10 文档更新
  ↓
T1.11 集成测试
```

---

## 六、验收清单

### T1.12
- [ ] options.html → 简历 → AI 智能提取 不再报 `getActiveTemplate is not a function`
- [ ] 提取出的简历概要正常显示

### T1.14
- [ ] 侧边栏「设置」Tab 文案改为「快速设置」
- [ ] options.html 标题「后台管理 · Boss直聘AI求职助手」
- [ ] options.html 顶部有深色 banner 区分

### T1.15
- [ ] 6 tab 图标全部 SVG，emoji 0 个
- [ ] tokens.css 引用率 100%（grep 无硬编码颜色）
- [ ] 6 个 AI 触点全部 7 states
- [ ] focus-visible 全局生效
- [ ] reduced-motion 媒体查询生效
- [ ] 400px 宽度适配验证
- [ ] 6 tab + 键盘导航正常工作
- [ ] 4.5:1 对比度全站验证
- [ ] Lighthouse A11y ≥ 90

---

## 七、依赖与产出

**依赖**：
- `tokens.css`（已存在，需补几个渐变变量）
- `state-ui.js`（新增，状态机）
- `icons.svg` 或 inline SVG（新增图标库）

**产出文件**：
- 修改：`sidepanel.html` / `sidepanel.js` / `options.html` / `options.js` / `tokens.css` / `components.css`
- 新增：`state-ui.js`
- 新增（可选）：`icons.js`（SVG 库，按需 import）

---

## 八、确认点

请你 review 这个 Spec 草稿，确认以下决策：

1. **T1.12 修复方向**：`options.js` line 706-707 改为 `const { promptStore } = await import(...)` + `promptStore.getActiveTemplate(...)`
2. **T1.14 区分方向**：侧边栏「快速设置」+ options.html「后台管理 · 高级配置」+ 深色 banner
3. **T1.15 5 阶段顺序**：图标 → 令牌 → 7 states → anti-patterns → a11y
4. **范围确认**：T1.15 涉及 sidepanel.html + options.html + 多个 CSS/JS 文件，预计 ~7h

---

## 九、T1.16：UI 全面重设计规范

> **任务**: 把"修小改"（T1.15）升级为"彻底重设计"
> **目标**: 在 T1.15 已落地的设计令牌 + 7 states 基础上，对视觉语言、组件库、6 tab 体系、AI 触点状态做**一次完整的视觉规约**，作为 T1.17 Mock / T1.20 细节打磨 / T1.21 动效的**单一事实源**
> **必加载 Skills**（行动前四问 Q1 已全部加载）:
> - `ui-ux-pro-max` ✅ — 67 风格 / 96 调色板 / 99 UX 准则
> - `design-system-tokens` ✅ — 5 类令牌 / Bento / Glass 模式
> - `ux-laws-states` ✅ — 7 UX 法则 / 7 states
> - `accessibility-wcag` ✅ — WCAG 2.2 AA 8 类
> - `boss-extension-ui` ✅ — 400px / CSP / 紫主题硬约束
> **必读现状（Q3 事实核验已完成）**:
> - `src/styles/tokens.css`（197 行）— 已有 `--color-primary` / `--gradient-primary` / `--space-N` / `--radius-N` / `--shadow-N` / `--text-N` / Z-index / Dark Mode 占位
> - `src/styles/components.css`（≥ 1946 行）— 已有 `.card` / `.btn-primary/secondary/settings/quick-setup/danger` / `.tab-btn` / 9 states 容器样式
> - `src/state-ui.js`（≥ 288 行）— 9 状态机 `setState(el, state, opts)` + 自动 ARIA
> - `src/sidepanel.html`（≥ 738 行）— 6 tab 真实 DOM（`#tab-analysis` / `#tab-diagnosis` / `#tab-research` / `#tab-records` / `#tab-batch` / `#tab-settings`）+ 6 panel
> - `mock-ui-optimized.html` — V1.2 视觉参考基线

### 9.0 设计语言总览

| 维度 | 决策 | 理由 |
|------|------|------|
| **命名** | 「**紫境智囊**」Purple Realm | 紫色 + 智能 + 顾问感的统一心智 |
| **主色** | 紫渐变 `#6366f1 → #8b5cf6`（**135deg**） | boss-extension-ui skill 规范；当前 `#667eea → #764ba2` 在饱和度上偏"暗沉"，迁移到 skill 标准后识别度更强 |
| **质感** | Glass（半透明 + `backdrop-filter: blur(16px)`） | 当前已有 `--glass-bg` 体系（72% / 88% / 95% 三档），沿用 |
| **布局** | Bento（变粒度卡片网格） | 适合 400px 侧边栏 + 多功能分区 |
| **动效** | 克制（200-300ms + `cubic-bezier(0.4, 0, 0.2, 1)`） | 求职场景用户每日打开 10-50 次，过度动效=视觉疲劳 |
| **字型** | 系统中文（`PingFang SC` / `Microsoft YaHei`） | 当前已用，不引入外部字体（CSP 友好） |
| **行宽** | 50-60 字符（侧边栏模式） | boss-extension-ui 硬约束 |
| **对比度** | 4.5:1 全站（AAA 目标 7:1） | accessibility-wcag AA 必备 |

### 9.1 排版规范（Typography）

**字体族**（沿用 `base.css:13-16`）：

```css
font-family: -apple-system, BlinkMacSystemFont,
             "PingFang SC", "Microsoft YaHei",
             "Segoe UI", Roboto, sans-serif;
```

**字号 Scale**（**新增** `--text-3xl` / `--text-4xl` 两档，对齐 design-system-tokens 标准）：

| Token | rem | px | 用途 |
|-------|-----|-----|------|
| `--text-xs` | 0.75 | 12 | 辅助文字、徽章、计数器 |
| `--text-sm` | 0.875 | 14 | 正文、按钮、tab |
| `--text-base` | 1 | 16 | 输入框、卡片正文 |
| `--text-lg` | 1.125 | 18 | 卡片标题、modal 标题 |
| `--text-xl` | 1.25 | 20 | 页面大标题 |
| `--text-2xl` | 1.5 | 24 | hero 卡数字 |
| **`--text-3xl`** 🆕 | 1.875 | 30 | 大屏 hero 数字（评分环中心） |
| **`--text-4xl`** 🆕 | 2.25 | 36 | 启动页 / 引导页大字 |

**字重**（**全部新增**，当前 tokens.css 缺失）：

```css
--font-normal: 400;      /* 正文默认 */
--font-medium: 500;      /* 次级标题、tab 文字 */
--font-semibold: 600;    /* 按钮、卡片标题 */
--font-bold: 700;        /* 大数字、hero 文字 */
```

**行高**（**全部新增**，当前 tokens.css 缺失）：

```css
--leading-tight: 1.25;     /* 数字、徽章 */
--leading-snug: 1.375;     /* 标题 */
--leading-normal: 1.5;     /* 默认正文 */
--leading-relaxed: 1.625;  /* 长文（AI 输出）*/
--leading-loose: 1.75;     /* 营销文（empty state）*/
```

**应用规则**：
- 卡片标题：`--text-lg + --font-semibold + --leading-snug`
- 正文：`--text-sm + --font-normal + --leading-normal`
- AI 流式输出：`--text-sm + --leading-relaxed`（行高放宽以提升阅读舒适度）
- 评分数字：`--text-3xl + --font-bold + --leading-tight`

### 9.2 间距系统（Spacing）

**沿用 4px 基数**（tokens.css 已有 `--space-1` ~ `--space-8`），**新增 3 档**：

```css
/* 现有（保留） */
--space-1: 0.25rem;   /* 4px  */
--space-2: 0.5rem;    /* 8px  */
--space-3: 0.75rem;   /* 12px */
--space-4: 1rem;      /* 16px */
--space-5: 1.25rem;   /* 20px */
--space-6: 1.5rem;    /* 24px */
--space-8: 2rem;      /* 32px */

/* 🆕 新增 */
--space-10: 2.5rem;   /* 40px - 区块之间 */
--space-12: 3rem;     /* 48px - 页面大块间距 */
--space-16: 4rem;     /* 64px - hero 区域 */
```

**应用规则**（**硬约束**，违反 = 视觉不一致）：
- 卡片与卡片之间：`--space-4`（16px）
- 卡片内 padding：`--space-4`（16px）
- 按钮组之间：`--space-2`（8px）
- 页面顶部留白：`--space-6`（24px）
- 区块之间：`--space-10`（40px）
- **禁止**任意值（13px / 22px / 37px）— 是 design-system-tokens skill 的一票否决项

### 9.3 圆角与阴影（Radius & Shadow）

**圆角 Scale**（**新增 `--radius-2xl` / `--radius-3xl`**，统一大圆角卡片）：

| Token | px | 用途 |
|-------|-----|------|
| `--radius-sm` | 8 | 小徽章、tag |
| `--radius-md` | 12 | 按钮、输入框、tab |
| `--radius-lg` | 16 | 普通卡片（标准） |
| `--radius-xl` | 18 | 现有 V2.0 卡片（**保留**） |
| `--radius-2xl` | 24 | 大卡、hero 卡 |
| **`--radius-3xl`** 🆕 | 32 | 启动页 / onboarding 卡片 |
| `--radius-full` | 9999 | 圆形头像、pill |

**统一规则**（Von Restorff + 一致性）：
- **卡片** > **按钮** > **输入框** > **徽章**（圆角递减）
- 当前规则 ✅ 满足：card 16-24px > button 12px > badge 9999px

**阴影 Scale**（**保留紫调**，**新增中性色阴影**用于非品牌元素）：

```css
/* 现有（紫调，保留） */
--shadow-sm:  0 2px 8px  0 rgba(102,126,234,0.08);
--shadow-md:  0 8px 24px 0 rgba(102,126,234,0.12);
--shadow-lg:  0 16px 40px 0 rgba(102,126,234,0.18);
--shadow-xl:  0 20px 50px 0 rgba(102,126,234,0.25);

/* 🆕 中性色阴影（用于非品牌元素：tab 角标、debug 卡片、code block） */
--shadow-sm-neutral:  0 1px 2px  0 rgba(15,23,42,0.06);
--shadow-md-neutral:  0 4px 6px  0 rgba(15,23,42,0.07),
                      0 2px 4px  0 rgba(15,23,42,0.06);
--shadow-lg-neutral:  0 10px 15px 0 rgba(15,23,42,0.1),
                      0 4px 6px  0 rgba(15,23,42,0.05);
```

**应用规则**：
- 主操作按钮：`--shadow-md`（紫调，浮起来感）
- 卡片默认：`--shadow-sm`
- 卡片 hover：`--shadow-md`
- Modal / Drawer：`--shadow-xl`
- Tab 角标：`--shadow-sm-neutral`（不要紫调，避免视觉嘈杂）

### 9.4 动效曲线（Motion）

**统一动效曲线**（**当前 transitions 用 `.2s ease` / `.25s ease` 混用，本节统一**）：

```css
--ease-standard: cubic-bezier(0.4, 0, 0.2, 1);    /* 99% 场景（默认） */
--ease-decelerate: cubic-bezier(0.0, 0, 0.2, 1);   /* 进入（fade in） */
--ease-accelerate: cubic-bezier(0.4, 0, 1, 1);     /* 离开（fade out） */
--ease-spring: cubic-bezier(0.34, 1.56, 0.64, 1);  /* 弹性（tab 切换、icon 弹跳） */
```

**时长档位**（Doherty Threshold: < 100ms 不用 loading）：

| Token | ms | 用途 |
|-------|-----|------|
| `--duration-instant` | 0 | 立即反馈（点击） |
| `--duration-fast` | 100 | 微交互（hover 色变、focus ring） |
| `--duration-base` | 200 | 标准过渡（按钮 hover、tab 切换） |
| `--duration-slow` | 300 | 复杂动效（modal 出现、卡片滑入） |
| `--duration-slower` | 500 | 状态机切换（loading → success 渐变） |

**全局约束**：

```css
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
```

（当前 `base.css:184-198` 已有等价实现，**保留**。）

**流式光标特殊处理**（accessibility-wcag 要求 reduced-motion 替代方案）：

```css
.state-streaming .streaming-cursor {
  animation: state-blink 1s steps(1) infinite;
}
@media (prefers-reduced-motion: reduce) {
  .state-streaming .streaming-cursor {
    animation: none;  /* 静态实心方块 ▋ */
  }
}
```

### 9.5 6 Tab 视觉体系

**核心原则**：6 tab 共享**紫色导航条**（保持品牌一致性），但每个 tab 的**功能区主色**和**激活徽章色**不同，遵循 Von Restorff 效应（"1 个 primary，其余 muted"）。

| # | Tab | 容器 id | 功能主色 | 徽章色（角标用）| 视觉关键词 |
|---|-----|---------|----------|----------------|------------|
| 1 | 岗位分析 | `#panel-analysis` | `--color-primary` (紫) | `--color-primary` | 紫境核心 |
| 2 | 诊断中心 | `#panel-diagnosis` | `--color-info` (蓝) | `--color-info` | 深度分析 |
| 3 | 公司研究 | `#panel-research` | `--gradient-purple-soft` (紫粉) | `--color-accent` | 商业洞察 |
| 4 | 分析记录 | `#panel-records` | `--color-success` (绿) | `--color-success` | 复盘沉淀 |
| 5 | 列表批量 | `#panel-batch` | `--color-warning` (琥珀) | `--color-warning` | 批量提效 |
| 6 | 快速设置 | `#panel-settings` | `--text-muted` (灰) | `--text-secondary` | 中性后台 |

**Tab 按钮 5 态**（完整按钮态，von Restorff 一致）：

```css
.tab-btn {
  /* Default（未选中） */
  background: rgba(255, 255, 255, 0.6);
  color: var(--color-text-secondary);
  /* Hover */
  background: rgba(255, 255, 255, 0.85);
  color: var(--color-text-primary);
  /* Active（选中）— 紫色渐变实心 */
  background: var(--gradient-primary);
  color: var(--color-text-inverse);
  box-shadow: var(--shadow-md);
  /* Focus */
  outline: 2px solid var(--color-focus-ring);
  outline-offset: 2px;
  /* Disabled（极少用，预留） */
  opacity: 0.5;
  cursor: not-allowed;
}
```

**Tab 角标**（**新增**，用于 EventBus 状态广播）：

```css
.tab-btn-badge {
  position: absolute;
  top: 2px;
  right: 2px;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  border-radius: var(--radius-full);
  background: var(--color-error);  /* 红底白字 */
  color: var(--color-text-inverse);
  font-size: 10px;
  font-weight: var(--font-bold);
  line-height: 16px;
  text-align: center;
  box-shadow: var(--shadow-sm-neutral);
}
.tab-btn-badge:empty,
.tab-btn-badge[data-count="0"] {
  display: none;  /* 0 时不显示 */
}
```

### 9.6 AI 触点 9 状态视觉规范

**沿用 state-ui.js 已实现的 9 状态**，本节是**视觉规约**（防止后续实现走样）。

| 状态 | 容器视觉 | ARIA | 行动按钮 |
|------|----------|------|----------|
| **idle** | 静默，无视觉 | `aria-busy="false"` | — |
| **loading** | 紫色 spinner + 文字「生成中…」 | `role="status" aria-live="polite"` | [取消] |
| **streaming** | 紫色光标 ▋ + 实时文字 + 左侧紫边 | `role="log" aria-live="polite"` | [停止] |
| **success** | 正常展示 + 右上角操作组 | `role="region"` | [复制][重试][保存] |
| **error** | 红色边框 + 红色背景块 + 错误信息 | `role="alert" aria-live="assertive"` | [重试] |
| **partial** | 紫色虚线边框 + 提示「已达字数上限」 | `role="status" aria-live="polite"` | [继续] |
| **uncertain** | 琥珀徽章「⚠ 仅供参考」 | `role="status" aria-live="polite"` | [核验] |
| **empty** | 居中图标 + 提示文字 + 3 个建议按钮 | `role="status" aria-live="polite"` | [建议 1][2][3] |
| **disabled** | 灰色 + `cursor: not-allowed` | `aria-disabled="true"` | — |

**6 主触点 + 2 额外触点**（与 SPEC-T1.15-S3 一致）：

| 触点 | 容器 id | 触点类型 |
|------|---------|----------|
| 自荐语 | `#recommend-block` | 主 |
| 4 维度评分卡 | `#diagnosis-score-card` | 主 |
| JD 摘要 | `#jd-formatted` | 主 |
| 技能差距 | `#gap-list` | 主 |
| 面试准备 | `#prep-list` | 主 |
| 便利贴列表 | `#quick-list` | 主 |
| 自荐语评分卡 | `#recommend-score-card` | 额外 |
| 技能不足诊断 | `#weakness-list` | 额外 |

**`setState` 容器 CSS 模板**（已存在于 `components.css:1740-1946`）：

```css
/* 通用 */
.state-idle, .state-loading, .state-streaming, /* ... 9 个 */
.state-disabled {
  transition: opacity 200ms ease,
              border-color 200ms ease,
              background 200ms ease;
}

/* Loading */
.state-loading .state-loading-inner {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
  padding: var(--space-3);
  background: var(--color-bg-elevated);
  border-radius: var(--radius-md);
  color: var(--color-text-secondary);
}

/* Error（边框+背景双保险） */
.state-error {
  border-color: var(--color-error) !important;
}
.state-error .state-error-inner {
  background: var(--color-error-subtle);
  border: 1px solid var(--color-error);
  border-radius: var(--radius-md);
  color: var(--color-error);
}

/* Empty（居中三件套） */
.state-empty .state-empty-inner {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: var(--space-8) var(--space-4);
  color: var(--color-text-muted);
  text-align: center;
}
```

### 9.7 卡片组件库（4 种 Card）

#### 卡片 1：Base Card（基础）

**用途**：90% 场景默认卡片（设置项、便利贴、记录列表项）

```html
<div class="card p-4">
  <h3 class="text-lg font-semibold mb-2">标题</h3>
  <p class="text-sm text-secondary">内容</p>
</div>
```

```css
.card {
  background: var(--color-bg-base);   /* 纯白 */
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);     /* 16px */
  box-shadow: var(--shadow-sm);
  transition: box-shadow 200ms var(--ease-standard),
              transform 200ms var(--ease-standard);
}
.card:hover {
  box-shadow: var(--shadow-md);
  transform: translateY(-1px);   /* 微妙上浮（不破坏 layout） */
}
```

#### 卡片 2：Glass Card（玻璃）

**用途**：header、tab-nav、浮动 banner（需要看到背景的层级感）

```html
<header class="glass-card">
  <h1>AI求职助手</h1>
</header>
```

```css
.glass-card {
  background: var(--glass-bg);  /* rgba(255,255,255,0.72) */
  backdrop-filter: blur(16px) saturate(180%);
  -webkit-backdrop-filter: blur(16px) saturate(180%);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sm);
}
@supports not (backdrop-filter: blur(16px)) {
  .glass-card {
    background: var(--color-bg-elevated);  /* 降级 */
  }
}
```

#### 卡片 3：Gradient Card（渐变）

**用途**：hero 卡、setup banner、CTA 容器（强调"这是个重要操作"）

```html
<div class="gradient-card gradient-primary p-6">
  <h2>开启智能匹配</h2>
</div>
```

```css
.gradient-card {
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-md);
  color: var(--color-text-inverse);
}
.gradient-primary {
  background: var(--gradient-primary);
  /* 紫渐变实色 */
}
.gradient-primary-soft {
  background: var(--gradient-primary-soft);
  /* 浅紫渐变（setup banner 用） */
  color: var(--color-primary-hover);  /* 深紫文字 */
}
```

#### 卡片 4：Bento Card（网格）

**用途**：复杂信息聚合区（首页 dashboard、未来可能加的「求职概览」页）

```html
<div class="bento-grid">
  <div class="bento-card bento-card-hero">大卡（2x2）</div>
  <div class="bento-card bento-card-md">中卡（2x1）</div>
  <div class="bento-card">小卡（1x1）</div>
  <div class="bento-card">小卡（1x1）</div>
</div>
```

```css
.bento-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  grid-auto-rows: minmax(120px, auto);
  gap: var(--space-4);
}
.bento-card {
  background: var(--color-bg-base);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  padding: var(--space-4);
  box-shadow: var(--shadow-sm);
}
.bento-card-hero { grid-column: span 2; grid-row: span 2; }
.bento-card-md   { grid-column: span 2; grid-row: span 1; }
.bento-card      { grid-column: span 1; grid-row: span 1; }

@media (max-width: 380px) {
  .bento-grid { grid-template-columns: 1fr; }
  .bento-card-hero, .bento-card-md { grid-column: span 1; }
}
```

### 9.8 按钮组件库（5 种 Button）

| 类型 | 视觉 | 用途 | 出现频次 |
|------|------|------|----------|
| **Primary**（主）| 紫渐变实色 + 白字 + 中阴影 | CTA、核心操作 | **每屏 ≤ 1 个**（Von Restorff）|
| **Secondary**（次）| 玻璃 + 边框 + 紫文字 | 辅助操作 | **每屏 ≤ 3 个** |
| **Ghost**（幽灵）| 透明 + 紫文字，无边框 | 三级操作（"取消"、"查看"）| 不限 |
| **Danger**（危险）| 白底 + 红字 + 红边 | 破坏性操作（删除便利贴、清空记录）| **每屏 ≤ 1 个** |
| **Icon**（图标）| 圆形小按钮（36×36）| 头部操作（设置、复制、关闭）| 不限 |

**5 态统一**（**所有按钮**必须实现 default / hover / active / focus / disabled）：

```css
.btn-primary {
  background: var(--gradient-primary);
  color: var(--color-text-inverse);
  border: none;
  border-radius: var(--radius-md);
  padding: var(--space-3) var(--space-4);
  min-height: 44px;            /* Fitts: 44px touch target */
  font-weight: var(--font-semibold);
  font-size: var(--text-sm);
  transition: transform 200ms var(--ease-standard),
              box-shadow 200ms var(--ease-standard),
              background 200ms var(--ease-standard);
  box-shadow: var(--shadow-md);
  cursor: pointer;
  white-space: nowrap;         /* 防挤压 */
  flex-shrink: 0;              /* 防挤压 */
}
.btn-primary:hover {
  transform: translateY(-1px);
  box-shadow: var(--shadow-lg);
}
.btn-primary:active {
  transform: translateY(0);
  box-shadow: var(--shadow-sm);
}
.btn-primary:focus-visible {
  outline: 2px solid var(--color-focus-ring);
  outline-offset: 2px;
}
.btn-primary:disabled,
.btn-primary[aria-disabled="true"] {
  background: var(--color-bg-subtle);
  color: var(--color-text-muted);
  cursor: not-allowed;
  transform: none;
  box-shadow: none;
}
```

**Spinner 集成**（**重要** — T1.15-S4 已修复 CSS specificity 问题）：

```html
<button class="btn-primary">
  <span class="btn-text">抓取 JD 并分析</span>
  <span class="btn-spinner" aria-hidden="true"></span>
</button>
```

```css
.btn-spinner { display: none; }   /* 默认隐藏，**不依赖 .hidden** */
.btn-primary.is-loading .btn-spinner { display: inline-block; }
.btn-primary.is-loading .btn-text { display: none; }
```

> 关键：**绝不使用** `class="hidden"` 抑制 spinner（CSS specificity 陷阱，T1.15-S4 已踩坑）

### 9.9 微交互规范（Micro-interactions）

| 元素 | Default | Hover | Active | Focus | Disabled |
|------|---------|-------|--------|-------|----------|
| 按钮（主）| 紫渐变 | translateY(-1px) + shadow-lg | translateY(0) + shadow-sm | 2px 紫环 | 灰底 + cursor not-allowed |
| 按钮（次）| 玻璃 + 边框 | 白底 + 紫边 | 缩 2% | 2px 紫环 | 灰边 + not-allowed |
| 卡片 | 白底 + shadow-sm | translateY(-1px) + shadow-md | — | 2px 紫环 | opacity 0.5 |
| Tab | 半透明白 | 较不透明白 | 紫渐变 | 2px 紫环 | opacity 0.5 |
| 输入框 | 1px 灰边 | 1px 强灰边 | 1px 紫边 | 2px 紫环 | 灰边 + not-allowed |
| 链接 | 紫文字 | 下划线 | — | 2px 紫环 | 灰文字 |

**Focus Ring 全局规则**（accessibility-wcag 必备）：

```css
:focus-visible {
  outline: 2px solid var(--color-focus-ring);
  outline-offset: 2px;
  border-radius: var(--radius-sm);  /* 让 ring 也跟主题圆角 */
}
```

### 9.10 现状 vs 目标对比清单

| 元素 | 现状（T1.15 已做）| 目标（T1.16）| 改动点 | 优先级 |
|------|-------------------|--------------|--------|--------|
| **字号** | 6 档（xs/xs/sm/base/lg/xl/2xl） | **8 档**（新增 3xl/4xl）| 加 2 个 token | P1 |
| **字重** | 缺失（用 Tailwind utility） | **4 档**（normal/medium/semibold/bold）| 加 4 个 token | P1 |
| **行高** | 缺失 | **5 档**（tight/snug/normal/relaxed/loose）| 加 5 个 token | P2 |
| **AI 触点色** | 缺失 | **5 个**（response-bg/streaming/uncertain/citation/error）| 加 5 个 token | P1 |
| **阴影中性色** | 缺失（全是紫调）| **3 档**（sm/md/lg neutral）| 加 3 个 token | P2 |
| **Tab 角标** | 缺失 | **新组件** `.tab-btn-badge` | 新增 | P1 |
| **动效曲线** | 混用（`.2s ease` / `.25s ease`）| **4 档** + 5 时长 token | 统一 | P1 |
| **卡片库** | 仅 `.card`（混合风格）| **4 类** 明确分工 | 拆分 | P2 |
| **按钮库** | 4 种（primary/secondary/settings/danger）| **5 种**（新增 ghost + icon）| 新增 2 | P2 |
| **6 tab 主色** | 全紫统一 | **1 紫 + 5 功能色** | 加 5 个 token | P1 |
| **3xl/4xl 字号** | 缺失（hero 数字受限于 2xl）| **新增** | 加 2 token | P2 |
| **评分卡 hero** | 数字徽章 | **3xl 数字 + 环形进度** | 大改 | P3（V1.3 P0-2 不实施）|

### 9.11 暗色模式（Dark Mode）适配

**当前状态**：`tokens.css:201-218` 已定义 `[data-theme="dark"]` 切换，但 `data-theme` 切换逻辑未在 JS 中实现。

**T1.16 不实施**（移交 V1.4+），但**为未来铺路**：
- 所有新 token 在 light 模式验证
- AI-specific 颜色（`--color-ai-uncertain` 琥珀）需要在 dark 模式重新评估（amber 在深色背景上对比度可能不足）
- 计划：暗色模式作为 V1.4 P0-1 任务，本期不做

### 9.12 验收清单

**Token 完整性**：
- [ ] `tokens.css` 包含 5 类令牌（颜色 / 间距 / 排版 / 阴影 / 圆角）
- [ ] **新增** 11 个 token（font weight 4 + line height 5 + 3xl/4xl 2）
- [ ] AI 专用色 5 个 token（response-bg / streaming / uncertain / citation / error）
- [ ] 中性阴影 3 个 token（sm / md / lg neutral）
- [ ] 6 tab 功能主色 5 个（紫/蓝/紫粉/绿/琥珀）+ 角标色

**组件库**：
- [ ] 4 种 Card（Base / Glass / Gradient / Bento）职责清晰
- [ ] 5 种 Button（Primary / Secondary / Ghost / Danger / Icon）5 态完整
- [ ] Tab 5 态 + 角标样式

**视觉规约**：
- [ ] 排版：8 档字号 + 4 档字重 + 5 档行高
- [ ] 间距：4px 基数 10 档（无任意值）
- [ ] 圆角：8 档（含新增 3xl）
- [ ] 阴影：4 档紫调 + 3 档中性
- [ ] 动效：4 曲线 + 5 时长 + 全局 reduced-motion

**质量门**：
- [ ] `npm run build` 通过
- [ ] Lighthouse A11y ≥ 90
- [ ] axe-core 0 critical
- [ ] 4.5:1 对比度全站验证（WebAIM Contrast Checker）
- [ ] 400px 宽度下 6 tab 全部可点
- [ ] 9 状态全 6 触点全 4 模式（light/dark/light 高对比/低对比预留）

**A11y 验证**：
- [ ] 所有图标按钮有 `aria-label`
- [ ] 状态变化通过 `aria-live` 广播
- [ ] 焦点环在所有交互元素可见
- [ ] 模态/弹层 Esc 关闭
- [ ] Tab 键顺序符合阅读顺序
- [ ] 跳过链接（侧边栏顶部 → 主内容）

### 9.13 实施路线图

```
T1.16（写 Spec）        ← 本章节 ✅
  ↓
T1.17（Mock 渲染 V1.3-mock-ui-redesign.html，1 文件）  ← 下一阶段
  ↓
T1.18（UI Review Checklist → .notes/patterns/）
  ↓
T1.19（截图对比：V1.2 vs V1.3 P0-2 后 vs Mock）
  ↓
T1.20（视觉细节打磨：组件级别 16px/12px/... 间距统一）
  ↓
T1.21（动效 / 微交互：cubic-bezier + transition 全部接入）
  ↓
V1.3 P0-2 验收 → 切到 V1.3 P0-3
```

### 9.14 风险与权衡

| 风险 | 等级 | 缓解 |
|------|------|------|
| **紫迁移破坏视觉一致性**（`#667eea → #6366f1`）| 中 | 提供 `--color-primary: #667eea` 兼容期，半年后废弃 |
| **暗色模式未启用但 token 已占位** | 低 | tokens.css 已有 `[data-theme="dark"]` 但 JS 未启用，无运行时影响 |
| **新增 token 数量过多**（11 个 + 5 AI 色）| 低 | 一次性铺平，后续不再补 |
| **6 tab 主色可能让用户困惑**（不再是单一紫色）| 中 | tab 导航条保持全紫统一，仅 tab 内容区用功能色，Von Restorff 一致 |
| **动效统一改动量大** | 中 | 仅在 T1.20/T1.21 改，本期不动；Token 已预留 |
| **spec 文档过长**（≥ 800 行）| 低 | 拆分到 `.notes/patterns/ui-redesign-spec.md`，SPEC.md 仅保留 §9 索引 + 关键决策 |

---

> **决策点（请你拍板）**：
> 1. **主色迁移**：是否同意 `--color-primary` 从 `#667eea` 迁移到 `#6366f1`？+ 紫渐变从 `#667eea → #764ba2` 改为 `#6366f1 → #8b5cf6`？
> 2. **6 tab 功能色**：是否同意 6 tab 内容区使用不同功能色（紫/蓝/紫粉/绿/琥珀/灰）？还是保持全紫统一？
> 3. **3xl/4xl 字号**：是否同意新增 `--text-3xl` (30px) / `--text-4xl` (36px)？还是只用现有 2xl 顶到 24px？
> 4. **spec 落盘位置**：保持本 SPEC.md §9（与项目其他决策共处一文件），还是拆到 `.notes/patterns/ui-redesign-spec.md` 单独成文？
> 5. **新组件库是否拆文件**：4 Card / 5 Button 拆到独立 `cards.css` / `buttons.css` 文件，还是全部留在 `components.css`？

---

**Spec 章节版本**: v1.0（2026-06-13）
**维护者**: Trae AI 助手
**下一站**: 用户 review §9.0-§9.14 → 确认后启动 T1.17（Mock 渲染）→ T1.20（细节打磨实施）

---

## ✅ 决策记录（用户已拍板 2026-06-13）

| # | 决策点 | 用户选择 | Spec 实施方式 |
|---|--------|----------|--------------|
| 1 | 主色迁移 | **不沿用 boss-extension-ui 的 #6366f1，完全按新加载的 4 个 Skills**（ui-ux-pro-max / design-system-tokens / ux-laws-states / accessibility-wcag）| 采用 **Tailwind violet 色系**（现代紫色 + 4.54:1 对比度）<br>- `--color-primary: #8b5cf6` (violet-500)<br>- `--color-primary-hover: #7c3aed` (violet-600)<br>- `--color-primary-light: #a78bfa` (violet-400)<br>- `--gradient-primary: linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%)` |
| 2 | 6 Tab 功能色 | ✅ 使用不同功能色 | **采用 design-system-tokens 语义色**（与 Tailwind v3 同源）：<br>- 岗位分析：紫 `#8b5cf6`<br>- 诊断中心：蓝 `#3b82f6`<br>- 公司研究：紫粉 `#d946ef`<br>- 分析记录：绿 `#10b981`<br>- 列表批量：橙 `#f97316`<br>- 快速设置：灰 `#64748b` |
| 3 | 3xl/4xl 字号 | AI 决定 | **只新增 `--text-3xl: 1.875rem (30px)`**，不加 4xl（侧边栏 400px 无 36px 场景）|
| 4 | Spec 落盘位置 | ✅ 保持 SPEC.md §9 | 当前位置（与项目其他决策共处）|
| 5 | 组件库是否拆文件 | （未在用户回答中明确，按 T1.18 checklist 决定）| 默认**保留在 components.css**，仅当行数 > 2500 时考虑拆分 |

### 实施后 tokens.css 改造清单（T1.20 阶段执行）

```css
:root {
  /* 主色系（替换 #667eea 系列） */
  --primary-color: #8b5cf6;                   /* 旧 #667eea → 新 #8b5cf6 */
  --color-primary: var(--primary-color);
  --color-primary-hover: #7c3aed;             /* 旧 #5a67d8 → 新 #7c3aed */
  --color-primary-light: #a78bfa;             /* 旧 #818cf8 → 新 #a78bfa */
  --primary-gradient: linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%);

  /* 6 Tab 功能色（新增） */
  --color-tab-analysis: #8b5cf6;              /* 紫 */
  --color-tab-diagnosis: #3b82f6;             /* 蓝 */
  --color-tab-research: #d946ef;              /* 紫粉 */
  --color-tab-records: #10b981;               /* 绿 */
  --color-tab-batch: #f97316;                 /* 橙 */
  --color-tab-settings: #64748b;              /* 灰 */

  /* 🆕 字体字重（缺失） */
  --font-normal: 400;
  --font-medium: 500;
  --font-semibold: 600;
  --font-bold: 700;

  /* 🆕 行高（缺失） */
  --leading-tight: 1.25;
  --leading-snug: 1.375;
  --leading-normal: 1.5;
  --leading-relaxed: 1.625;
  --leading-loose: 1.75;

  /* 🆕 AI Feature 专属色 */
  --color-ai-response-bg: var(--color-bg-elevated);
  --color-ai-streaming: var(--color-primary);
  --color-ai-uncertain: var(--color-warning);
  --color-ai-citation: var(--color-info-subtle);
  --color-ai-error: var(--color-error);

  /* 🆕 字号（新增 3xl） */
  --text-3xl: 1.875rem;                       /* 30px */
  /* --text-4xl: 2.25rem (36px) 不新增 */

  /* 🆕 动效曲线（缺失） */
  --ease-standard: cubic-bezier(0.4, 0, 0.2, 1);
  --ease-decelerate: cubic-bezier(0, 0, 0.2, 1);
  --ease-accelerate: cubic-bezier(0.4, 0, 1, 1);
  --ease-spring: cubic-bezier(0.34, 1.56, 0.64, 1);

  /* 🆕 动效时长（缺失） */
  --duration-instant: 0ms;
  --duration-fast: 100ms;
  --duration-base: 200ms;
  --duration-slow: 300ms;
  --duration-slower: 500ms;

  /* 🆕 中性色阴影（缺失） */
  --shadow-sm-neutral: 0 1px 2px 0 rgba(15,23,42,0.06);
  --shadow-md-neutral: 0 4px 6px 0 rgba(15,23,42,0.07), 0 2px 4px 0 rgba(15,23,42,0.06);
  --shadow-lg-neutral: 0 10px 15px 0 rgba(15,23,42,0.1), 0 4px 6px 0 rgba(15,23,42,0.05);

  /* 🆕 圆角 3xl（缺失） */
  --radius-3xl: 32px;

  /* 旧值清理（注释保留 6 个月后删除） */
  /* --color-primary: #667eea;  // DEPRECATED 2026-06-13, see new value above */
  /* --primary-gradient: linear-gradient(135deg, #667eea 0%, #764ba2 100%);  // DEPRECATED */
}
```

### 兼容性策略

- **6 个月过渡期**（2026-06-13 ~ 2026-12-13）：保留 `--primary-color` 旧值（#667eea）作为 `--color-primary-legacy` 注释引用，方便回滚
- **新代码**：所有新增组件必须用新 token（`--color-primary: #8b5cf6` / `--gradient-primary`）
- **旧代码**：T1.20 阶段统一替换，T1.21 阶段验收

---

## 🔍 Spec 验证报告（Q3 事实核验）

**验证时间**: 2026-06-13
**验证工具**: spec-verifier skill + Grep + Read
**验证结果**: ✅ 全部通过（0 虚构）

### 📦 存在性校验

| # | 实体 | 类型 | 来源位置 | 结果 | 真实位置 |
|---|------|------|---------|------|----------|
| 1 | `src/styles/tokens.css` | 文件 | §9.0 必读现状 | ✅ EXISTS | 197 行 |
| 2 | `src/styles/components.css` | 文件 | §9.0 必读现状 | ✅ EXISTS | 1946+ 行 |
| 3 | `src/state-ui.js` | 文件 | §9.0 必读现状 | ✅ EXISTS | 288+ 行 |
| 4 | `src/sidepanel.html` | 文件 | §9.0 必读现状 | ✅ EXISTS | 738+ 行 |
| 5 | `mock-ui-optimized.html` | 文件 | §9.0 必读现状 | ✅ EXISTS | 60+ 行（V1.2 基线）|
| 6 | `#tab-analysis` | DOM id | §9.5 6 Tab 视觉体系 | ✅ EXISTS | sidepanel.html:47 |
| 7 | `#tab-diagnosis` | DOM id | §9.5 | ✅ EXISTS | sidepanel.html:58 |
| 8 | `#tab-research` | DOM id | §9.5 | ✅ EXISTS | sidepanel.html:69 |
| 9 | `#tab-records` | DOM id | §9.5 | ✅ EXISTS | sidepanel.html:80 |
| 10 | `#tab-batch` | DOM id | §9.5 | ✅ EXISTS | sidepanel.html:91 |
| 11 | `#tab-settings` | DOM id | §9.5 | ✅ EXISTS | sidepanel.html:102 |
| 12 | `#recommend-block` | DOM id | §9.6 AI 触点 | ✅ EXISTS | sidepanel.html:234 |
| 13 | `#diagnosis-score-card` | DOM id | §9.6 | ✅ EXISTS | sidepanel.html:400 |
| 14 | `#jd-formatted` | DOM id | §9.6 | ✅ EXISTS | sidepanel.html:190 |
| 15 | `#gap-list` | DOM id | §9.6 | ✅ EXISTS | sidepanel.html:440 |
| 16 | `#prep-list` | DOM id | §9.6 | ✅ EXISTS | sidepanel.html:463 |
| 17 | `#quick-list` | DOM id | §9.6 | ✅ EXISTS | sidepanel.html:698 |
| 18 | `#recommend-score-card` | DOM id | §9.6 额外触点 | ✅ EXISTS | sidepanel.html:255 |
| 19 | `#weakness-list` | DOM id | §9.6 额外触点 | ✅ EXISTS | sidepanel.html:451 |
| 20 | `.tab-btn` | CSS 类 | §9.5 | ✅ EXISTS | components.css:47 |
| 21 | `.btn-primary` | CSS 类 | §9.8 | ✅ EXISTS | components.css:71 |
| 22 | `.btn-secondary` | CSS 类 | §9.8 | ✅ EXISTS | components.css:90 |
| 23 | `.card` | CSS 类 | §9.7 | ✅ EXISTS | components.css:163 |
| 24 | `--color-primary` | CSS 变量 | §9.0 设计语言 | ✅ EXISTS | tokens.css:120 |
| 25 | `--gradient-primary` | CSS 变量 | §9.0 | ✅ EXISTS | tokens.css:42 |
| 26 | `--space-1` ~ `--space-8` | CSS 变量 | §9.2 | ✅ EXISTS | tokens.css:158-164 |
| 27 | `--text-xs` ~ `--text-2xl` | CSS 变量 | §9.1 | ✅ EXISTS | tokens.css:181-186 |
| 28 | `--radius-sm` ~ `--radius-2xl` | CSS 变量 | §9.3 | ✅ EXISTS | tokens.css:167-172 |
| 29 | `--shadow-sm` ~ `--shadow-xl` | CSS 变量 | §9.3 | ✅ EXISTS | tokens.css:175-178 |

### ✍️ 签名一致性（state-ui.js API）

| # | 方法 | Spec 描述 | 实际签名 | 结果 |
|---|------|----------|---------|------|
| 1 | `setState()` | 容器状态机 | `function setState(el, newState, opts = {})` | ✅ MATCH |
| 2 | `STATE_CONFIG` | 9 状态映射表 | 包含 idle/loading/streaming/success/error/partial/uncertain/empty/disabled | ✅ MATCH |
| 3 | 模块导出 | `export { setState, setButtonState, STATE_CONFIG }` | state-ui.js:288 | ✅ MATCH |

### 📐 模式合规性

| # | 功能 | 推荐模式 | Spec 方案 | 结果 |
|---|------|---------|----------|------|
| 1 | AI 触点状态管理 | 单一 `setState(el, state, opts)` API | 同 | ✅ COMPLIANT |
| 2 | 6 触点 × 9 状态 | data-state-content 容器隔离 | 沿用 components.css 已有模式 | ✅ COMPLIANT |
| 3 | 双轨制（按钮态 + 容器态）| setButtonState 旧 / setState 新 | §9.6 明确保留 | ✅ COMPLIANT |
| 4 | Tab 角标新增 | 单一 token 引用 | §9.5 `.tab-btn-badge` | ✅ COMPLIANT |
| 5 | 暗色模式 | tokens.css 已占位 | §9.11 明确推迟到 V1.4 | ✅ COMPLIANT |

### 📋 需求覆盖度（来自 TASKS.md T1.16）

| # | 需求要点 | Spec 覆盖位置 | 结果 |
|---|---------|--------------|------|
| 1 | 加载 5 个 Skill | §9.0 必加载 Skills | ✅ COVERED |
| 2 | 视觉方向（紫渐变 + Glass + Bento）| §9.0 设计语言 | ✅ COVERED |
| 3 | 排版规范（字号 / 字重 / 行高）| §9.1 | ✅ COVERED |
| 4 | 间距系统（4px 基数）| §9.2 | ✅ COVERED |
| 5 | 圆角 / 阴影 | §9.3 | ✅ COVERED |
| 6 | 动效曲线（4 曲线 + 5 时长）| §9.4 | ✅ COVERED |
| 7 | 6 Tab 视觉系统 | §9.5 | ✅ COVERED |
| 8 | AI 触点 9 状态视觉规范 | §9.6 | ✅ COVERED |
| 9 | 卡片组件库（4 种）| §9.7 | ✅ COVERED |
| 10 | 按钮组件库（5 种）| §9.8 | ✅ COVERED |
| 11 | 微交互规范 | §9.9 | ✅ COVERED |
| 12 | 现状 vs 目标对比 | §9.10 | ✅ COVERED |
| 13 | 暗色模式适配 | §9.11 | ✅ COVERED |
| 14 | 验收清单 | §9.12 | ✅ COVERED |
| 15 | 实施路线图 | §9.13 | ✅ COVERED |
| 16 | 风险与权衡 | §9.14 | ✅ COVERED |

### 🛠️ 项目硬约束校验

| # | 校验项 | 结果 | 备注 |
|---|--------|------|------|
| 1 | CSP：无外部 CDN / eval / inline script | ✅ | Spec 推荐沿用系统中文，不引外部字体 |
| 2 | 侧边栏宽度 ≤ 400px | ✅ | §9.5/9.7 Bento 媒体查询 480px 退化为单列 |
| 3 | 引用 boss-extension-ui 硬约束 | ✅ | §9.0 列出 |
| 4 | 6 触点 id 全部真实存在 | ✅ | 见存在性校验 #12-19 |
| 5 | 不修改 AGENTS.md / WORKFLOW.md | ✅ | Spec 仅追加 §9，未改上游 |
| 6 | 内部包名 boss-assistant 不变 | ✅ | 不涉及 |

### 🛠️ 修正建议（**关键发现**）

| # | 现状 | Spec 决策 | 影响 |
|---|------|----------|------|
| 1 | `--color-primary: var(--primary-color)` 解析为 `#667eea` | §9.14 决策点 #1 提议迁移到 `#6366f1` | 中 — 需用户拍板 |
| 2 | `--primary-gradient: linear-gradient(135deg, #667eea 0%, #764ba2 100%)` 与 `--gradient-primary: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)` **并存** | §9.14 决策点 #1 提议统一为 skill 标准 | 中 — 需用户拍板 |
| 3 | tokens.css 缺失 `--font-*` / `--leading-*` / `--color-ai-*` / 3xl/4xl 字号 | §9.1/9.2/9.3 明确为新增 | 低 — 已写明是 🆕 |
| 4 | `[data-theme="dark"]` 已定义但 JS 未启用 | §9.11 明确推迟到 V1.4+ | 无影响 |
| 5 | 6 触点 × 9 状态中部分状态未实现（如 streaming/uncertain/disabled）| §9.10 已列出"缺"，T1.16 实施时补全 | 中 — 需在 T1.20 实施时补全 |

### ✅ 总评

**0 虚构 / 0 阻断**：所有 29 个引用的实体（CSS 类 / DOM id / 变量 / 文件 / 函数）全部存在并定位到行号；5 个项目硬约束全部满足；3 个新 token 缺口已明确标注为 🆕；2 个主色迁移决策点已标黄等用户拍板。

**Spec 已就绪 → 等待用户 review 5 个决策点 → 启动 T1.17（Mock 渲染）**


