# Side Panel UI 范本

> 项目核心 UI 在 400px 宽的侧边栏。所有 UI 必须遵循本范本。
> V1.3 起采用 6 Tab 导航 + EventBus + 9 状态机架构。

---

## 一、布局原则

1. **固定宽度 400px**——所有元素必须适配
2. **6 Tab 导航**——岗位分析 / 诊断中心 / 公司研究 / 分析记录 / 列表批量 / 设置
3. **内容可滚动**——`overflow-y: auto; max-height: calc(100vh - 120px)`
4. **关键操作优先**——配置提示 > 状态消息 > 次要操作
5. **不挤压原则**——关键元素加 `whitespace-nowrap shrink-0`

---

## 二、6 Tab 结构（V1.3）

```html
<!-- Tab 导航 -->
<nav id="tab-nav" role="tablist" class="tab-nav">
  <button id="tab-analysis" role="tab" data-tab="analysis" aria-selected="true">岗位分析</button>
  <button id="tab-diagnosis" role="tab" data-tab="diagnosis">诊断中心</button>
  <button id="tab-research"  role="tab" data-tab="research">公司研究</button>
  <button id="tab-records"   role="tab" data-tab="records">分析记录</button>
  <button id="tab-batch"     role="tab" data-tab="batch">列表批量</button>
  <button id="tab-settings"  role="tab" data-tab="settings">设置</button>
</nav>

<!-- Tab 面板 -->
<div id="panel-analysis" role="tabpanel">...</div>
<div id="panel-diagnosis" role="tabpanel" class="hidden">...</div>
<div id="panel-research"  role="tabpanel" class="hidden">...</div>
<div id="panel-records"   role="tabpanel" class="hidden">...</div>
<div id="panel-batch"     role="tabpanel" class="hidden">...</div>
<div id="panel-settings"  role="tabpanel" class="hidden">...</div>
```

### Tab 注册表

```javascript
const TABS = [
  { id: 'analysis', btnId: 'tab-analysis', panelId: 'panel-analysis', label: '岗位分析' },
  { id: 'diagnosis', btnId: 'tab-diagnosis', panelId: 'panel-diagnosis', label: '诊断中心' },
  { id: 'research',  btnId: 'tab-research',  panelId: 'panel-research',  label: '公司研究' },
  { id: 'records',   btnId: 'tab-records',   panelId: 'panel-records',   label: '分析记录' },
  { id: 'batch',     btnId: 'tab-batch',     panelId: 'panel-batch',     label: '列表批量' },
  { id: 'settings',  btnId: 'tab-settings',  panelId: 'panel-settings',  label: '设置' },
];

// 旧 tab id 兼容映射
const TAB_ID_LEGACY = {
  match: 'analysis', quick: 'settings', history: 'records', prompts: 'settings',
};
```

---

## 三、EventBus（跨 Tab 状态广播）

```javascript
const EventBus = {
  _handlers: {},
  on(event, handler) { ... },
  off(event, handler) { ... },
  emit(event, data) { ... },  // 订阅者抛错不影响其他订阅者
};

// 使用示例
EventBus.on('analysis:complete', (data) => { setTabBadge('diagnosis', 1); });
EventBus.emit('analysis:complete', { score: 85, jdHash: 'abc' });
```

---

## 四、9 状态机（state-ui.js）

| 状态 | className | ARIA | 视觉 |
|------|-----------|------|------|
| idle | state-idle | aria-busy=false | 无操作 |
| loading | state-loading | aria-busy=true, role=status | spinner + 文字 |
| streaming | state-streaming | aria-busy=true, role=log | 文字 + 光标 ▋ |
| success | state-success | aria-busy=false, role=region | 正常展示 |
| error | state-error | role=alert, aria-live=assertive | 红边框 + 重试按钮 |
| partial | state-partial | role=status, aria-live=polite | 虚线边框 + 继续按钮 |
| uncertain | state-uncertain | role=status, aria-live=polite | 琥珀徽章 + 核验按钮 |
| empty | state-empty | role=status, aria-live=polite | 居中提示 + 建议按钮 |
| disabled | state-disabled | aria-disabled=true | 灰度 + cursor: not-allowed |

```javascript
import { setState } from './state-ui.js';
setState(el, 'loading', { text: '生成中…' });
setState(el, 'error', { message: 'AI 失败', onRetry: () => retry() });
setState(el, 'empty', { suggestions: ['先抓取 JD', '试试 Demo'] });
```

---

## 五、CSS 范本

```css
:root {
    --primary-color: #8b5cf6;
    --primary-gradient: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%);
    --text-primary: #1f2937;
    --text-muted: #64748b;  /* WCAG AA ≥ 4.5:1 */
    --bg-card: rgba(255, 255, 255, 0.8);
    --radius-md: 12px;
    --radius-lg: 16px;
    --duration-fast: 150ms;
    --duration-base: 200ms;
    --duration-normal: 300ms;
    --ease-default: cubic-bezier(.4, 0, .2, 1);
}

/* Tab 导航（6 tab 适配 400px） */
.tab-nav {
  display: flex;
  padding: 6px 8px;
  gap: 4px;
  overflow-x: auto;
  scrollbar-width: none;
}
.tab-btn {
  flex: 0 0 auto;
  padding: 7px 8px;
  font-size: 11px;
  border-radius: 10px;
  white-space: nowrap;
}

/* Tab 角标 */
.tab-btn-badge {
  position: absolute;
  top: 2px; right: 2px;
  min-width: 16px; height: 16px;
  border-radius: var(--radius-full);
  background: var(--color-error);
  color: var(--color-text-inverse);
  font-size: 10px; font-weight: 700;
}
```

---

## 六、必须遵守的硬约束

1. ❌ **禁止**用 `getElementsByClassName` 硬编码 BOSS class 名
2. ❌ **禁止**用 `position: fixed; left: -9999px` 隐藏预览卡片
3. ❌ **禁止**用外链 CSS/JS/字体（**CSP 限制**）
4. ❌ **禁止**重复定义同选择器（特异性冲突）
5. ❌ **禁止**使用旧主色 `#667eea`（已迁移到 `#8b5cf6`）
6. ✅ **必须**给关键按钮加 `whitespace-nowrap shrink-0`
7. ✅ **必须**用 design tokens，不用硬编码颜色/间距
8. ✅ **必须**用动效 token（`--duration-*` / `--ease-*`），不用硬编码 transition
9. ✅ **必须**给 AI 触点容器接入 9 状态机（`state-ui.js`）
10. ✅ **必须**通过 EventBus 广播跨 tab 事件

---

**最后更新**：2026-06-14
**维护者**：Trae AI 助手
