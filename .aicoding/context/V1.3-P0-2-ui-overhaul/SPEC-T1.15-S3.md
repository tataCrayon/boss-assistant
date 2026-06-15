# T1.15-S3 小 Spec：7 states 接入 6 个 AI 触点

> **配套任务**: [TASKS.md §TASK-T1.15-S3](./TASKS.md)
> **配套文件**: [src/state-ui.js](../../../src/state-ui.js) · [src/sidepanel.html](../../../src/sidepanel.html) · [src/sidepanel.js](../../../src/sidepanel.js)
> **创建时间**: 2026-06-13

---

## 一、问题陈述

### 1.1 现状

- 已有 [src/state-ui.js](../../../src/state-ui.js) —— 9 状态机（`setState(el, state, opts)`）✅
- 已有 `setButtonState(btn, state, text)`（sidepanel.js:329）—— 旧 5/7 状态按钮态 ✅
- 6 个 AI 触点的**按钮态**已经能切换（loading / success / error / partial / uncertain）
- **触点容器**没有状态机 —— loading 时整个区域除了按钮文字，无视觉反馈
- 状态变化不通过 aria-live 广播，屏幕阅读器用户错过信息

### 1.2 目标

把"按钮态"升级为"容器态"：
- 旧 setButtonState 控制**按钮**（保留向后兼容）
- 新 setState 控制**触点容器**（6 个 AI 触点全部接入）
- 9 状态视觉规范一致（颜色 / 图标 / 行动建议 全部走 state-ui.js）

---

## 二、6 个 AI 触点 × 9 状态配置

### 触点 1：自荐语（Self-Recommendation）

**容器**: `#recommend-block`（自荐语编辑卡，需要在 HTML 中加 wrapper id）
**关联按钮**: `#btn-regenerate`（重新生成）
**现有逻辑**: setButtonState(btnRegenerate, 'loading', '重新生成中...')

| 状态 | 触发时机 | 视觉 | 行动 |
|------|---------|------|------|
| `idle` | 初始 / 重置后 | 提示「点击下方按钮生成自荐语」 | — |
| `empty` | JD 未抓取 | 琥珀提示「先抓取 JD」 | — |
| `loading` | 点击「重新生成」 | spinner + 按钮 loading 态 | [取消] |
| `streaming` | AI 流式输出 | 文字逐字出现 + 光标 ▋ | [停止] |
| `success` | 生成完成 | textarea 填充 + 复制按钮激活 | [重新生成] [复制] |
| `partial` | 150 字被截断 | 虚线边框 + 提示「已达字数上限」 | [继续] |
| `uncertain` | 置信度低 | 琥珀徽章「⚠ 仅供参考」 | [核验] |
| `error` | AI 失败 | 红边框 + 错误信息 | [重试] |
| `disabled` | 无 API Key | 灰色 + cursor not-allowed | — |

### 触点 2：4 维度评分（Match Score Card）

**容器**: `#recommend-score-card`（HTML 254 行）
**关联按钮**: `#btn-copy-card` / `#btn-download-card`（复制卡片 / 下载卡片）
**现有逻辑**: 已用 setButtonState 处理复制/下载按钮态

| 状态 | 触发时机 | 视觉 |
|------|---------|------|
| `idle` | 初始 | 提示「生成自荐语后自动显示评分」 |
| `loading` | AI 输出评分中 | spinner + 4 维度骨架屏 |
| `success` | 评分完整 | 4 维度徽章 + 改进建议列表 |
| `partial` | 仅部分维度 | 虚线 + 「A 维度缺失」 |
| `uncertain` | 置信度低 | 琥珀「⚠ 评分仅供参考」 |
| `error` | 评分失败 | 红边框 + 重试 |
| `empty` | 无分析数据 | 「请先生成自荐语」 |

### 触点 3：JD 摘要（JD Preview + AI 智能排版）

**容器**: `#jd-preview`（HTML 154 行）+ `#jd-formatted`（HTML 190 行）
**关联按钮**: `#btn-grab-jd`（抓取 JD）/ `#btn-ai-format-jd`（AI 排版）

| 状态 | 触发时机 | 视觉 |
|------|---------|------|
| `idle` | 初始 | 隐藏整块（保留 `hidden` class） |
| `empty` | 抓取前 | 提示「在岗位页点此按钮」 |
| `loading` | 抓取中 | spinner + 「抓取中...」 |
| `success` | 抓取成功 | 显示 JD 标题 / 公司 / 薪资 + 全文可折叠 |
| `streaming` | AI 排版中 | 排版内容逐段出现 |
| `error` | 抓取失败 | 红边框 + 错误 |
| `disabled` | 非 BOSS 页 | 灰色 + 「请打开 BOSS 岗位页」 |

### 触点 4：技能差距（Skill Gap）

**容器**: `#gap-list`（HTML 439 行）
**关联**: 分析完成后自动填充

| 状态 | 触发时机 | 视觉 |
|------|---------|------|
| `idle` | 初始 | 隐藏 |
| `loading` | 分析中 | 红色块骨架屏 |
| `success` | 完成后 | 红色 UI 块（insight-block-gap） + 列表 |
| `partial` | 部分识别 | 虚线 + 「A 技能未识别」 |
| `empty` | 无差距 | 绿色「✓ 技能完全匹配」 |
| `error` | 分析失败 | 红边框 |

### 触点 5：面试准备重点（Interview Prep）

**容器**: `#prep-list`（HTML 需加 id）
**关联**: 分析完成后自动填充

| 状态 | 触发时机 | 视觉 |
|------|---------|------|
| `idle` | 初始 | 隐藏 |
| `loading` | 分析中 | 橙色块骨架屏 |
| `success` | 完成后 | 橙色 UI 块（insight-block-prep） + 列表 |
| `partial` | 部分识别 | 虚线 + 「A 重点未识别」 |
| `empty` | 无建议 | 灰色「暂无建议」 |
| `error` | 分析失败 | 红边框 |

### 触点 6：便利贴列表（Sticky Notes List）

**容器**: `#quick-list`（HTML 697 行）+ `#note-empty`（HTML 698 行）
**关联按钮**: `#btn-add-note`（新增便利贴）

| 状态 | 触发时机 | 视觉 |
|------|---------|------|
| `idle` | 初始 | 显示「#note-empty」空状态卡 |
| `loading` | 加载中 | spinner + 「加载便利贴...」 |
| `success` | 加载完成 | 便利贴卡片列表（≤20） |
| `empty` | 0 条 | 「还没有便利贴」+ 添加按钮 |
| `error` | 加载失败 | 红边框 + 重试 |

---

## 三、接入方式

### 3.1 双轨制（不破坏现有按钮态）

```javascript
// 旧 API：setButtonState(btn, state, text)
//   控制按钮的 className + 文字 + disabled
//   保留！向后兼容

// 新 API：setState(el, state, opts)
//   控制触点容器的 className + ARIA + 内部内容
//   新增！接在 setButtonState 之后

// 用法示例（自荐语触点）：
const recommendBlock = $('#recommend-block');
setState(recommendBlock, 'loading', { text: 'AI 生成中...' });
setButtonState(dom.btnRegenerate, 'loading', '重新生成中...');
```

### 3.2 事件总线接入（为 T1.4 铺垫）

- 自荐语生成开始 → emit `recommend:loading`
- 自荐语生成完成 → emit `recommend:complete` → 自动调用 setState('success')
- 失败 → emit `recommend:error` → 自动调用 setState('error')
- 6 个触点都接相同模式

### 3.3 状态切换时机（侧边栏 hook 点）

```javascript
// 触点 1：自荐语
//   - 点击「重新生成」→ setState('loading') + setButtonState('loading')
//   - AI 流式回调 onChunk → setState('streaming', { text: chunk })
//   - AI 完成回调 onSuccess → setState('success', { data: text })
//   - 失败 onError → setState('error', { message, onRetry })

// 触点 2：评分
//   - 在自荐语 success 后 → setState('loading')（评分生成中）
//   - 评分完成 → setState('success')
//   - 部分维度缺失 → setState('partial')

// 触点 3：JD
//   - 点击「抓取 JD」→ setState('loading')
//   - 抓取成功 → setState('success')
//   - 点击「AI 排版」→ setState('streaming')

// 触点 4-5：技能差距 / 面试准备
//   - 与触点 2 同时 setState('loading')
//   - 分析完成 → 各自 setState('success' / 'empty' / 'partial')

// 触点 6：便利贴
//   - 启动时 → setState('loading')
//   - 加载完成 → setState('success' / 'empty')
//   - 添加便利贴 → 重新 setState('success')
```

---

## 四、components.css 补充样式

state-ui.js 已经定义了 `data-state-content` 内部结构和 `state-*` className。需要补 components.css：

```css
/* ==================== 7 States 触点容器样式（V1.3 P0-2 补充）==================== */

/* Loading 内框 */
.state-loading-inner {
    padding: var(--space-3);
    background: var(--color-bg-elevated);
    border-radius: var(--radius-md);
    color: var(--color-text-secondary);
}
.spinner-mini {
    display: inline-block;
    width: 14px;
    height: 14px;
    border: 2px solid var(--color-border);
    border-top-color: var(--color-primary);
    border-radius: 50%;
    animation: spin 0.8s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }

/* Streaming 光标 */
.streaming-cursor {
    display: inline-block;
    color: var(--color-primary);
    animation: blink 1s steps(1) infinite;
    margin-left: 2px;
}
@keyframes blink { 50% { opacity: 0; } }

/* Error / Partial / Uncertain 已经在 state-ui.js 中用 inline style 实现 */

/* Empty 建议按钮 */
.state-suggestion-btn {
    background: var(--color-primary-light);
    color: var(--color-text-inverse);
    border: none;
    border-radius: var(--radius-sm);
    padding: 6px 12px;
    font-size: var(--text-xs);
    cursor: pointer;
    transition: all 200ms ease;
}
.state-suggestion-btn:hover {
    background: var(--color-primary);
    transform: translateY(-1px);
}

/* Action 按钮（retry/continue/verify） */
.state-retry-btn, .state-continue-btn, .state-verify-btn {
    margin-top: var(--space-2);
    background: var(--color-primary);
    color: var(--color-text-inverse);
    border: none;
    border-radius: var(--radius-sm);
    padding: 4px 12px;
    font-size: var(--text-xs);
    font-weight: 600;
    cursor: pointer;
    transition: all 200ms ease;
}

/* Reduced motion */
@media (prefers-reduced-motion: reduce) {
    .spinner-mini, .streaming-cursor { animation: none !important; }
}
```

---

## 五、风险与回滚

| 风险 | 概率 | 影响 | 缓解 |
|------|------|------|------|
| 触点容器 state 与按钮 state 同步失败 | 中 | 中 | setButtonState 和 setState 在同一处调用 |
| state-ui.js 体积影响首屏 | 低 | 低 | 仅 9 KB，懒加载即可 |
| 9 状态视觉过载 | 中 | 中 | 不常用状态（partial/uncertain）只在真正出现时显示 |
| 现有 setButtonState 路径被破坏 | 低 | 高 | 保留旧函数，state-ui.js 兼容 |
| aria-live 区域轰炸 | 低 | 中 | 仅 loading→success/error 时触发 |

**回滚方案**：
- 删除 sidepanel.js 中的 setState() 调用，保留 setButtonState
- state-ui.js 保留但不引用
- 不影响核心分析流程

---

## 六、验收标准

- [ ] 6 个触点都通过 setState() 管理状态
- [ ] 9 状态切换无控制台错误
- [ ] 各状态视觉与 SPEC §3 一致
- [ ] aria-live 区域在 loading→success/error 时被屏幕阅读器播报
- [ ] 旧 setButtonState 路径完全保留
- [ ] `node --check src/sidepanel.js` 通过
- [ ] 视觉回归对比（T1.19 截图）

---

## 七、依赖与产出

**依赖**：
- state-ui.js（已就位）✅
- components.css（需补 7 states 样式）⏳

**产出**：
- `src/sidepanel.html` —— 6 个触点容器加 `id`
- `src/sidepanel.js` —— 6 个触点接入 setState
- `src/styles/components.css` —— 补 state-* 样式

---

## 八、确认点

请确认以下决策：

1. **双轨制**（保留 setButtonState + 新增 setState 触点容器）—— 是否接受？
2. **9 状态范围**：idle / loading / streaming / success / error / partial / uncertain / empty / disabled —— 是否合适？
3. **6 个触点**（自荐语 / 4 维度评分 / JD 摘要 / 技能差距 / 面试准备 / 便利贴）—— 是否覆盖完整？
4. **触发时机**（侧边栏 hook 点）—— 是否合理？

如有调整请告诉我，确认后我按 Spec 执行。
