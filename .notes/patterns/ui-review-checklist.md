# UI Review Checklist — BOSS Extension Sidepanel

> V1.3 P0-2 沉淀 · 2026-06-14
> 每次修改 sidepanel / options / popup / result-card UI 后，逐项检查。

## 1. Design Token 合规

- [ ] 无硬编码颜色值（全部使用 `var(--color-*)` / `var(--gradient-*)` / `var(--glass-*)`）
- [ ] 无硬编码间距（全部使用 `var(--space-*)` 或 utility class）
- [ ] 无硬编码圆角（全部使用 `var(--radius-*)`）
- [ ] 无硬编码阴影（全部使用 `var(--shadow-*)`）
- [ ] 无硬编码字号（全部使用 `var(--text-*)` 或 utility class）
- [ ] 动效使用 `var(--duration-*)` + `var(--ease-*)`，不写 `.2s ease`

## 2. 400px 宽度适配

- [ ] 侧边栏宽度 400px，内容区有效宽度 384px（16px padding）
- [ ] 无水平滚动（tab-nav 除外，允许 overflow-x）
- [ ] 长文本不挤压按钮（`whitespace-nowrap` + `shrink-0`）
- [ ] 卡片内容不溢出（`min-w-0` + `overflow: hidden`）

## 3. 6 Tab 导航

- [ ] Tab 按钮使用 `flex: 0 0 auto`（不均分，按内容宽度）
- [ ] Tab 导航 `overflow-x: auto` + 隐藏滚动条
- [ ] 每个 Tab 有 `role="tab"` + `aria-selected` + `aria-controls`
- [ ] Panel 有 `role="tabpanel"` + `aria-labelledby`
- [ ] 角标 `.tab-btn-badge` count=0 时隐藏

## 4. 7 States AI 触点

- [ ] 6 个 AI 触点（自荐语/评分/JD摘要/技能差距/面试准备/便利贴）全部接入 state-ui.js
- [ ] 每个触点有 9 状态视觉：idle/loading/streaming/success/error/partial/uncertain/empty/disabled
- [ ] Loading 态有 spinner，Streaming 态有光标闪烁
- [ ] Error 态有红色边框 + 重试按钮
- [ ] Partial 态有虚线边框 + 继续按钮
- [ ] Empty 态有行动建议按钮

## 5. 按钮系统

- [ ] Primary：紫渐变 + 白字 + hover 上浮
- [ ] Secondary：白底 + 边框 + hover 变紫
- [ ] Ghost：透明底 + hover 背景
- [ ] Danger：红字 + 红边框 + hover 红底
- [ ] Glass CTA：半透明白 + hover 实色化（仅 Liquid Glass Banner 内）
- [ ] 所有按钮 `min-height: 44px`（Fitts's Law）
- [ ] 三态结构：`.btn-content` + `.btn-spinner` + `data-state`

## 6. 卡片系统

- [ ] Base Card：白底 + 边框 + 阴影 + hover 上浮
- [ ] Glass Card：半透明 + backdrop-filter + @supports fallback
- [ ] Gradient Card：渐变底 + 白字
- [ ] Bento Grid：2×2 网格 + 统一间距

## 7. 自荐语（AI Chat Bubble）

- [ ] 左侧 AI 头像（项目 logo icon）+ "AI 生成" 标签
- [ ] 左侧紫色竖条（`::before`）
- [ ] 浮动工具条：复制（primary）+ 重新生成 + 评分 + 字数计数器
- [ ] 字数限制 150，>130 变黄，>150 变红
- [ ] textarea 有 `aria-label`

## 8. Setup Banner（Liquid Glass）

- [ ] 多层半透明 + `backdrop-filter: blur(20px) saturate(180%)`
- [ ] 内发光边框 + 顶部折射高光线（`::before`）
- [ ] 玻璃球图标（`radial-gradient` + `inset box-shadow`）
- [ ] 步骤指示器（`.step-dots`）
- [ ] `@supports not (backdrop-filter)` fallback

## 9. Accessibility

- [ ] 文字对比度 ≥ 4.5:1（`--text-muted` 使用 `#64748b`）
- [ ] 所有交互元素有 `focus-visible` 样式（`outline: 2px solid var(--color-focus-ring)`）
- [ ] 键盘可达（Tab 导航 + Enter/Space 激活）
- [ ] `aria-live="polite"` 用于 AI 输出区域
- [ ] `@media (prefers-reduced-motion: reduce)` 覆盖所有动画（spinner 除外）

## 10. CSP 合规

- [ ] 无 `eval()` / `new Function()`
- [ ] 无外部 CDN 引用
- [ ] 无内联 `<script>`（Vite 构建除外）
- [ ] 所有库本地化（`lib/` 目录）

## 11. Chrome Extension 特定

- [ ] Manifest V3 兼容
- [ ] `web_accessible_resources` 声明 `lib/*`
- [ ] API 请求通过 background service worker（CORS bypass）
- [ ] BOSS 网站 className 选择器有 fallback（15 个选择器 + 启发式）
- [ ] DOM 调试区可用（不开 F12）
