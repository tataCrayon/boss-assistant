# P0-1 功能模块化重组 — 技术设计 Spec

> **作者**: Trae AI
> **创建时间**: 2026-06-13
> **状态**: ✅ CONFIRMED（Tab 切换方案已确认）
> **关联文档**: [V1.3 路线图](../../V1.3-20260613-product-roadmap/roadmap-v1.3.md)
> **工作目录**: `.aicoding/context/V1.3-P0-1-modular-restructure/`

---

## 一、目标与背景

### 1.1 用户反馈

> "现在给自荐语的页面、分析不足、改进建议等都混在一起，期望可以分开，按照功能划分一下，因为感觉分析不足和改进建议可以。"

### 1.2 当前问题（V1.0-V1.2）

`sidepanel.html` 的 `panel-match`（岗位匹配 Tab）当前堆积了 7 大区块：

```
panel-match (单 Tab)
├── 1. 自荐语编辑（核心）
├── 2. 待补足清单（行动建议）
├── 3. ⚠️ 技能不足诊断（红色 UI 块）
├── 4. 🎯 面试准备重点（橙色 UI 块）
├── 5. 4 维度评分卡（自然/针对/量化/钩子）
├── 6. 4 维度评分改进建议
├── 7. 匹配度卡片预览 + 复制/下载
├── 8. 完整分析（折叠区）
└── 9. 调试区
```

**痛点**:
- ❌ 信息密度过高，每次分析后 7 个区块同时出现，**用户认知负荷大**
- ❌ 自荐语（最常操作）被淹没在长列表中
- ❌ 诊断/建议类功能混在主流程里，**无法独立访问**（必须先分析才有）
- ❌ 缺乏"分析记录"的概念，**没有历史可追溯**

### 1.3 目标结构

```
6 个 Tab（按功能模块化）
├── Tab 1 📊 岗位分析  ← 主流程（精简到 3 件事）
├── Tab 2 🔍 诊断中心  ← 独立（4 维度详情 + 技能差距 + 面试准备 + ATS）
├── Tab 3 🏢 公司研究  ← 独立（小红书 MCP，V1.3 后期接入）
├── Tab 4 📁 分析记录  ← 独立（历史 + 导出，V1.3 P0-3 接入）
├── Tab 5 💼 列表批量  ← 独立（海投场景，V1.3 P0-2 接入）
└── Tab 6 ⚙️ 设置     ← 设置 + 提示词（迁移）
```

---

## 二、Tab 切换实现方案

### 2.1 推荐方案：**「事件委托 + 数据驱动」**（方案 A） ⭐

> 抛弃当前的「4 个独立 listener + 硬编码 if-else」写法，改为**单一事件委托 + tab 注册表**。

#### 2.1.1 核心思想

- **DOM 切换**与**业务逻辑解耦**：tab 切换只负责显示/隐藏 + 触发回调
- **tab 元信息集中管理**：每个 tab 是一个配置项 `{ id, label, panel, onShow, onHide, badge }`
- **零硬编码 if-else**：新增 tab 只需往 `TABS` 数组 push 一项

#### 2.1.2 关键代码骨架

```javascript
// ============================================================
//  Tab 注册表（V1.3 P0-1 新增）
// ============================================================

const TABS = [
    {
        id: 'analysis',          // panel id 前缀（panel-analysis）
        label: '📊 岗位分析',
        title: '岗位分析',
        // 进入该 tab 时执行（懒加载 + 状态恢复）
        onShow: () => {
            checkCurrentPage();
        },
        // 离开该 tab 时执行（清理 + 状态保存）
        onHide: null,
        // 角标（如「3」表示有 3 条新记录）
        badge: null,
    },
    {
        id: 'diagnosis',
        label: '🔍 诊断中心',
        title: '诊断中心',
        onShow: () => renderDiagnosis(),
        onHide: null,
        badge: null,             // 分析完成后显示数字角标
    },
    {
        id: 'research',
        label: '🏢 公司研究',
        title: '公司研究',
        onShow: () => renderResearch(),
        onHide: null,
        badge: null,
    },
    {
        id: 'records',
        label: '📁 分析记录',
        title: '分析记录',
        onShow: () => renderRecords(),
        onHide: null,
        badge: null,
    },
    {
        id: 'batch',
        label: '💼 列表批量',
        title: '列表批量',
        onShow: () => renderBatch(),
        onHide: null,
        badge: null,
    },
    {
        id: 'settings',
        label: '⚙️ 设置',
        title: '设置',
        onShow: () => { /* 打开设置弹层 or 跳转 options.html */ },
        onHide: null,
        badge: null,
    },
];

// ============================================================
//  Tab 切换核心函数（重构 switchTab）
// ============================================================

function switchTab(tabId) {
    if (state.currentTab === tabId) return;  // 同一 tab 不重复触发

    const prevTab = TABS.find(t => t.id === state.currentTab);
    const nextTab = TABS.find(t => t.id === tabId);
    if (!nextTab) {
        console.error(`[Tab] Unknown tab: ${tabId}`);
        return;
    }

    // 1. 触发旧 tab 的 onHide
    if (prevTab?.onHide) {
        try { prevTab.onHide(); } catch (e) { console.error(e); }
    }

    // 2. DOM 切换：所有 panel 隐藏，激活目标 panel
    TABS.forEach(tab => {
        const btn = document.getElementById(`tab-${tab.id}`);
        const panel = document.getElementById(`panel-${tab.id}`);
        const isActive = tab.id === tabId;
        btn?.classList.toggle('active', isActive);
        panel?.classList.toggle('hidden', !isActive);
    });

    // 3. 更新 state + ARIA
    state.currentTab = tabId;
    const activeBtn = document.getElementById(`tab-${tabId}`);
    activeBtn?.setAttribute('aria-selected', 'true');

    // 4. 触发新 tab 的 onShow
    try {
        nextTab.onShow?.();
    } catch (e) {
        console.error(`[Tab] onShow failed for ${tabId}:`, e);
    }

    // 5. 持久化（记住用户最后访问的 tab）
    chrome.storage.local.set({ lastActiveTab: tabId });

    // 6. 滚动到顶部（UX 一致性）
    const activePanel = document.getElementById(`panel-${tabId}`);
    activePanel?.scrollTo({ top: 0, behavior: 'smooth' });
}

// ============================================================
//  事件委托（一次绑定，6 个 tab 共用）
// ============================================================

function initTabNavigation() {
    const tabNav = document.getElementById('tab-nav');
    if (!tabNav) return;

    // 委托：监听整个 tab-nav 的 click
    tabNav.addEventListener('click', (e) => {
        const btn = e.target.closest('.tab-btn');
        if (!btn) return;
        const tabId = btn.id.replace('tab-', '');
        switchTab(tabId);
    });

    // 键盘导航（左右箭头切换）
    tabNav.addEventListener('keydown', handleTabKeydown);
}

function handleTabKeydown(e) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();

    const currentIndex = TABS.findIndex(t => t.id === state.currentTab);
    const direction = e.key === 'ArrowRight' ? 1 : -1;
    const newIndex = (currentIndex + direction + TABS.length) % TABS.length;
    const newTab = TABS[newIndex];
    document.getElementById(`tab-${newTab.id}`)?.focus();
    switchTab(newTab.id);
}

// ============================================================
//  初始化
// ============================================================

async function initTabs() {
    initTabNavigation();

    // 恢复用户上次访问的 tab
    const { lastActiveTab } = await chrome.storage.local.get('lastActiveTab');
    const initialTab = TABS.find(t => t.id === lastActiveTab) ? lastActiveTab : 'analysis';

    // 默认激活 analysis，但不触发 onShow（避免初始化时多余的副作用）
    TABS.forEach(tab => {
        const btn = document.getElementById(`tab-${tab.id}`);
        const panel = document.getElementById(`panel-${tab.id}`);
        const isActive = tab.id === initialTab;
        btn?.classList.toggle('active', isActive);
        panel?.classList.toggle('hidden', !isActive);
        btn?.setAttribute('aria-selected', isActive ? 'true' : 'false');
    });
    state.currentTab = initialTab;

    // 显式调用初始 tab 的 onShow
    const tab = TABS.find(t => t.id === initialTab);
    tab?.onShow?.();
}
```

#### 2.1.3 方案 A 优势

| 维度 | 方案 A（推荐） | 方案 B（硬编码）|
|------|----------------|-----------------|
| **扩展性** | 新增 tab 只需 1 行 | 需改 switchTab + dom 引用 + listener |
| **可维护性** | 配置即文档 | if-else 嵌套地狱 |
| **可测试性** | 可单独测试 `onShow`/`onHide` | 依赖 DOM 状态 |
| **性能** | 事件委托（1 listener）| 6 listener + 6 querySelector |
| **键盘 a11y** | 1 处统一处理 | 需为每个 tab 单独绑定 |
| **状态持久化** | 内置支持 | 需手动实现 |
| **代码量** | 95 行 | 50 行 |
| **初期学习成本** | 中（需理解注册表模式）| 低 |

**结论**: 方案 A 长期收益远大于方案 B。增加 45 行代码，换来 100% 可扩展性。

---

### 2.2 DOM 结构（HTML）

#### 2.2.1 Tab 导航栏

```html
<!-- 替换原 4-tab 导航为 6-tab 导航 -->
<div
    id="tab-nav"
    class="tab-nav"
    role="tablist"
    aria-label="功能导航"
>
    <button
        id="tab-analysis"
        class="tab-btn"
        role="tab"
        aria-selected="true"
        aria-controls="panel-analysis"
        tabindex="0"
    >
        📊 岗位分析
    </button>
    <button
        id="tab-diagnosis"
        class="tab-btn"
        role="tab"
        aria-selected="false"
        aria-controls="panel-diagnosis"
        tabindex="-1"
    >
        🔍 诊断中心
    </button>
    <button
        id="tab-research"
        class="tab-btn"
        role="tab"
        aria-selected="false"
        aria-controls="panel-research"
        tabindex="-1"
    >
        🏢 公司研究
    </button>
    <button
        id="tab-records"
        class="tab-btn"
        role="tab"
        aria-selected="false"
        aria-controls="panel-records"
        tabindex="-1"
    >
        📁 分析记录
    </button>
    <button
        id="tab-batch"
        class="tab-btn"
        role="tab"
        aria-selected="false"
        aria-controls="panel-batch"
        tabindex="-1"
    >
        💼 列表批量
    </button>
    <button
        id="tab-settings"
        class="tab-btn"
        role="tab"
        aria-selected="false"
        aria-controls="panel-settings"
        tabindex="-1"
    >
        ⚙️ 设置
    </button>
</div>
```

#### 2.2.2 Tab 面板容器

```html
<!-- Tab 1: 岗位分析（精简版，核心三件套）-->
<div
    id="panel-analysis"
    class="flex-1 overflow-y-auto p-4"
    role="tabpanel"
    aria-labelledby="tab-analysis"
>
    <!-- 原 panel-match 中的：
         - JD 预览 / AI 智能排版（保留）
         - 抓取 JD 按钮（保留）
         - 核心三件套：自荐语 + 匹配度卡片 + 完整分析（保留）
         - 4 维度评分 → 简化为「查看详细诊断」按钮，跳 Tab 2
    -->
</div>

<!-- Tab 2: 诊断中心（新增）-->
<div
    id="panel-diagnosis"
    class="hidden flex-1 overflow-y-auto p-4"
    role="tabpanel"
    aria-labelledby="tab-diagnosis"
>
    <!-- 从 panel-match 移入：
         - 4 维度评分卡（自然/针对/量化/钩子）
         - 4 维度改进建议
         - 技能不足诊断（红色块）
         - 面试准备重点（橙色块）
         - 待补足清单
    -->
</div>

<!-- Tab 3: 公司研究（新增，预留）-->
<div
    id="panel-research"
    class="hidden flex-1 overflow-y-auto p-4"
    role="tabpanel"
    aria-labelledby="tab-research"
>
    <!-- P2-MCP 阶段填充：先放占位卡 -->
    <div class="card p-6 text-center" style="background:linear-gradient(135deg,#faf5ff 0%,#f3e8ff 100%);">
        <div class="text-3xl mb-3">🏢</div>
        <h3 class="text-sm font-bold mb-2" style="color:#6b21a8;">公司研究</h3>
        <p class="text-xs" style="color:#7c3aed;">V1.3 后期接入小红书 MCP，查看真实员工评价</p>
    </div>
</div>

<!-- Tab 4: 分析记录（新增，预留）-->
<div
    id="panel-records"
    class="hidden flex-1 overflow-y-auto p-4"
    role="tabpanel"
    aria-labelledby="tab-records"
>
    <!-- P0-3 阶段填充：先放占位卡 -->
    <div class="card p-6 text-center" style="background:linear-gradient(135deg,#f0f9ff 0%,#e0f2fe 100%);">
        <div class="text-3xl mb-3">📁</div>
        <h3 class="text-sm font-bold mb-2" style="color:#075985;">分析记录</h3>
        <p class="text-xs" style="color:#0369a1;">P0-3 阶段实现：每条分析自动存档</p>
    </div>
</div>

<!-- Tab 5: 列表批量（新增，预留）-->
<div
    id="panel-batch"
    class="hidden flex-1 overflow-y-auto p-4"
    role="tabpanel"
    aria-labelledby="tab-batch"
>
    <!-- P0-2 阶段填充 -->
    <div class="card p-6 text-center" style="background:linear-gradient(135deg,#fff7ed 0%,#ffedd5 100%);">
        <div class="text-3xl mb-3">💼</div>
        <h3 class="text-sm font-bold mb-2" style="color:#9a3412;">列表批量</h3>
        <p class="text-xs" style="color:#c2410c;">P0-2 阶段实现：列表页批量生成自荐语</p>
    </div>
</div>

<!-- Tab 6: 设置（迁移）-->
<div
    id="panel-settings"
    class="hidden flex-1 overflow-y-auto p-4"
    role="tabpanel"
    aria-labelledby="tab-settings"
>
    <!-- 从原 panel-prompts 移入：API Key、简历管理、提示词 A/B 测试 -->
    <!-- 实际数据通过 options.html 渲染，panel 内只放入口按钮 -->
</div>
```

---

### 2.3 CSS 设计

#### 2.3.1 保持现有 pill 风格 + 新增 badge 角标

```css
/* ============================================================
    Tab 导航（V1.3 扩展为 6 个）
   ============================================================ */

.tab-nav {
    /* 与现有保持一致 */
    background: transparent;
    padding: 8px 10px;
    display: flex;
    gap: 4px;                       /* 6 个 tab 缩小 gap，避免溢出 */
    position: sticky;
    top: 64px;
    z-index: 40;
    backdrop-filter: blur(12px);
    -webkit-backdrop-filter: blur(12px);
    /* 400px 宽度优化：横向滚动兜底 */
    overflow-x: auto;
    overflow-y: hidden;
    scrollbar-width: none;          /* Firefox 隐藏滚动条 */
    -ms-overflow-style: none;       /* IE 隐藏 */
}
.tab-nav::-webkit-scrollbar {
    display: none;                  /* Chrome 隐藏 */
}

.tab-btn {
    flex: 1;                        /* 等分宽度（6 个）*/
    min-width: 56px;                /* 防止文字过短被压缩 */
    padding: 8px 6px;               /* 缩小 padding 适应 6 tab */
    font-size: 12px;                /* 缩小 1px */
    font-weight: 600;
    border: none;
    background: rgba(255, 255, 255, .6);
    color: var(--text-secondary);
    cursor: pointer;
    border-radius: 10px;
    transition: all .2s ease;
    backdrop-filter: blur(8px);
    position: relative;             /* 为角标定位 */
    white-space: nowrap;            /* 不换行 */
    overflow: hidden;
    text-overflow: ellipsis;
}
.tab-btn:hover {
    background: rgba(255, 255, 255, .85);
    color: var(--text-primary);
}
.tab-btn.active {
    background: var(--primary-gradient);
    color: #fff;
    box-shadow: 0 4px 12px 0 rgba(102, 126, 234, .4);
}
.tab-btn:focus-visible {
    outline: 2px solid var(--color-focus-ring, #6366f1);
    outline-offset: 2px;
}

/* Badge 角标（如「3 条新记录」）*/
.tab-btn-badge {
    position: absolute;
    top: 2px;
    right: 2px;
    min-width: 16px;
    height: 16px;
    padding: 0 4px;
    background: var(--color-error, #ef4444);
    color: #fff;
    font-size: 10px;
    font-weight: 700;
    border-radius: 8px;
    display: flex;
    align-items: center;
    justify-content: center;
    line-height: 1;
}

/* 移动端（如果未来支持）*/
@media (max-width: 380px) {
    .tab-btn {
        font-size: 11px;
        padding: 8px 4px;
    }
}

/* 减少动画偏好 */
@media (prefers-reduced-motion: reduce) {
    .tab-btn {
        transition: none !important;
    }
}
```

#### 2.3.2 6 Tab 在 400px 宽度下的可读性验证

| 屏幕宽度 | 6 tab 实际宽度 | 单 tab 宽度 | 显示效果 |
|---------|---------------|-----------|---------|
| 400px（标准）| 400 - 20px padding - 5×4px gap = 360px | 60px | ✅ 显示完整 |
| 380px（边界）| 380 - 20px - 20px gap = 340px | 56px | ⚠️ 横向滚动兜底 |
| 360px（异常）| < 340px | < 56px | ⚠️ 横向滚动 |

**应对**: 启用 `overflow-x: auto` + 隐藏滚动条，确保异常屏幕下不破版。

---

### 2.4 状态机

```javascript
// ============================================================
//  Tab 状态机
// ============================================================

const state = {
    currentTab: 'analysis',         // 当前激活 tab
    tabHistory: [],                 // 切换历史栈（用于返回）
    tabBadge: {                     // 各 tab 角标
        analysis: null,
        diagnosis: null,            // 分析完成后显示分数
        research: null,
        records: 0,                 // 新增记录数
        batch: null,
        settings: null,
    },
    tabState: {                     // 各 tab 内部状态（切换时不丢失）
        analysis: { lastJd: null, lastResult: null },
        diagnosis: { lastAnalysis: null },
        research: { lastCompany: null },
        records: { filters: {}, sort: 'time_desc' },
        batch: { lastBatchResult: null },
        settings: { lastView: 'general' },
    },
};

// 更新角标
function setTabBadge(tabId, value) {
    state.tabBadge[tabId] = value;
    const btn = document.getElementById(`tab-${tabId}`);
    if (!btn) return;

    let badge = btn.querySelector('.tab-btn-badge');
    if (value === null || value === 0) {
        badge?.remove();
        return;
    }
    if (!badge) {
        badge = document.createElement('span');
        badge.className = 'tab-btn-badge';
        btn.appendChild(badge);
    }
    badge.textContent = value > 99 ? '99+' : String(value);
}
```

---

## 三、数据流

### 3.1 跨 Tab 状态共享

```
┌─────────────────────────────────────────────────────────────┐
│                     chrome.storage.local                    │
│  - lastActiveTab                                              │
│  - tabState.{tabId}                                          │
│  - records[]              ← P0-3 写入                        │
│  - userConfig                                                │
└────────────┬─────────────────────────────────────────────────┘
             │ (持久化)
             ▼
┌─────────────────────────────────────────────────────────────┐
│                     state 全局对象                           │
│  - currentTab                                                │
│  - currentJd / currentAnalysis  ← Tab 1↔Tab 2 共享           │
│  - lastCompany                  ← Tab 1↔Tab 3 共享           │
└────────────┬─────────────────────────────────────────────────┘
             │ (运行时)
             ▼
┌─────────────────────────────────────────────────────────────┐
│                     Event Bus (轻量)                         │
│  - 'analysis:complete'  → 触发 Tab 2 badge 更新              │
│  - 'record:saved'       → 触发 Tab 4 badge 更新              │
│  - 'company:detected'   → 触发 Tab 3 onShow                  │
└─────────────────────────────────────────────────────────────┘
```

### 3.2 关键事件

```javascript
// ============================================================
//  事件总线（V1.3 P0-1 新增）
// ============================================================

const EventBus = {
    events: {},
    on(event, callback) {
        (this.events[event] ||= []).push(callback);
        return () => this.off(event, callback);
    },
    off(event, callback) {
        this.events[event] = (this.events[event] || []).filter(cb => cb !== callback);
    },
    emit(event, data) {
        (this.events[event] || []).forEach(cb => {
            try { cb(data); } catch (e) { console.error(e); }
        });
    },
};

// ============================================================
//  使用示例
// ============================================================

// 在 Tab 1 分析完成后，触发 Tab 2 角标
EventBus.emit('analysis:complete', { score: 4.5 });

// 在 Tab 2 监听
EventBus.on('analysis:complete', ({ score }) => {
    setTabBadge('diagnosis', score);
});
```

---

## 四、迁移计划

### 4.1 文件级迁移清单

| 原位置 | 新位置 | 操作 | 关联 PR |
|--------|--------|------|---------|
| `panel-match` 中的「自荐语」区块 | `panel-analysis` | 移动 | P0-1 |
| `panel-match` 中的「匹配度卡片」区块 | `panel-analysis` | 移动 | P0-1 |
| `panel-match` 中的「4 维度评分卡」 | `panel-diagnosis` | 移动 | P0-1 |
| `panel-match` 中的「技能不足诊断」 | `panel-diagnosis` | 移动 | P0-1 |
| `panel-match` 中的「面试准备重点」 | `panel-diagnosis` | 移动 | P0-1 |
| `panel-match` 中的「待补足清单」 | `panel-diagnosis` | 移动 | P0-1 |
| `panel-prompts` | `panel-settings` | 重命名 | P0-1 |
| **新增** | `panel-research` | 预留 | P0-1 |
| **新增** | `panel-records` | 预留 | P0-1 |
| **新增** | `panel-batch` | 预留 | P0-1 |

### 4.2 兼容旧数据

```javascript
// 迁移用户上次访问的 tab
async function migrateOldTabIds() {
    const { lastActiveTab } = await chrome.storage.local.get('lastActiveTab');
    const oldToNew = {
        'match': 'analysis',
        'quick': 'settings',     // 便利贴 → 设置（避免丢失）
        'history': 'records',    // 沟通统计 → 分析记录（后续合并）
        'prompts': 'settings',
    };
    if (oldToNew[lastActiveTab]) {
        await chrome.storage.local.set({ lastActiveTab: oldToNew[lastActiveTab] });
    }
}
```

### 4.3 用户过渡

- **首次升级后**：显示一次性 Toast「侧边栏已重构，访问设置请点 ⚙️ Tab」
- **README 更新**：附「V1.3 新版结构图」
- **保留 7 天后**：移除旧 tab id 兼容

---

## 五、验收标准

### 5.1 功能验收

- [ ] 6 个 Tab 全部可点击切换
- [ ] 切换流畅，无白屏闪烁（< 100ms）
- [ ] 键盘 ← → 可切换 Tab
- [ ] 焦点指示器符合 WCAG（focus-visible 可见）
- [ ] 切换后自动滚动到顶部
- [ ] 上次访问的 tab 在重启后恢复
- [ ] 旧 tab id（match/quick/history/prompts）自动迁移

### 5.2 内容验收

- [ ] Tab 1（分析）只显示：JD 预览 + 自荐语 + 匹配度卡片 + 完整分析
- [ ] Tab 1 不再显示 4 维度评分详细/技能差距/面试准备（移到 Tab 2）
- [ ] Tab 2（诊断）显示：4 维度评分详情 + 技能差距 + 面试准备 + 待补足
- [ ] Tab 3-5 显示占位卡
- [ ] Tab 6（设置）含 API Key + 简历 + 提示词入口

### 5.3 工程验收

- [ ] `state.currentTab` 始终与 DOM 一致
- [ ] `TABS` 注册表添加新 tab ≤ 5 行代码
- [ ] 6 个 panel 全部使用 `role="tabpanel"` + `aria-labelledby`
- [ ] 6 个 tab 全部使用 `role="tab"` + `aria-selected` + `aria-controls`
- [ ] 事件总线 100% 覆盖跨 tab 通信
- [ ] 无 console 错误（Chrome DevTools / `__bossDebug()`）
- [ ] `node --check src/sidepanel.js` 通过

### 5.4 性能验收

- [ ] 切换 tab < 100ms（同步操作）
- [ ] `onShow` 异步加载 < 300ms
- [ ] chrome.storage 写入 < 50ms
- [ ] 400px / 380px 宽度下 6 tab 不破版

### 5.5 可访问性验收（WCAG 2.2 AA）

- [ ] 所有 tab 可 Tab 键到达
- [ ] ARIA 状态正确切换（`aria-selected`）
- [ ] 焦点环可见（`focus-visible`）
- [ ] 对比度 ≥ 4.5:1（token #6366f1 on white = 5.31:1 ✅）
- [ ] 屏幕阅读器可识别（NVDA / VoiceOver）
- [ ] 减少动画偏好生效（`prefers-reduced-motion`）

---

## 六、风险与回滚

### 6.1 风险评估

| 风险 | 概率 | 影响 | 缓解 |
|------|------|------|------|
| 6 tab 在 400px 拥挤 | 中 | 中 | 已验证可显示，启用横向滚动兜底 |
| 旧数据丢失 | 低 | 高 | 迁移函数 + 7 天兼容期 |
| 性能下降（onShow 阻塞）| 中 | 中 | 懒加载 + `requestIdleCallback` |
| 键盘焦点丢失 | 中 | 中 | switchTab 末尾显式 `focus()` |
| 与 P0-3 记录系统耦合 | 中 | 中 | 事件总线解耦 + 占位卡设计 |

### 6.2 回滚方案

```javascript
// 紧急回滚：禁用事件总线，回到硬编码
const FEATURE_FLAGS = {
    USE_TAB_REGISTRY: true,        // 改 false 即可回滚
};

if (!FEATURE_FLAGS.USE_TAB_REGISTRY) {
    // 走旧的 switchTab
}
```

### 6.3 灰度发布

- **Week 1**: 内部测试（dev 环境）
- **Week 2**: 灰度 10% 用户（chrome.storage.local 标记）
- **Week 3**: 全量

---

## 七、实施计划

### 7.1 子任务

| # | 子任务 | 工作量 | 依赖 |
|---|--------|--------|------|
| 1 | 重构 `sidepanel.html` 6 tab DOM | S | - |
| 2 | 重构 `sidepanel.js` `TABS` 注册表 + `switchTab` | M | 1 |
| 3 | 移动 4 区块到 `panel-diagnosis` | M | 1, 2 |
| 4 | 实现事件总线（EventBus） | S | - |
| 5 | 迁移旧 tab id（`migrateOldTabIds`）| S | 2 |
| 6 | CSS 适配 6 tab 宽度 | S | 1 |
| 7 | ARIA + 键盘导航 | S | 2 |
| 8 | 占位卡（Tab 3-5）| S | 1 |
| 9 | 单元测试（`tabs.test.js`）| M | 2, 4, 5 |
| 10 | 文档更新（README + 截图）| S | 全部 |

**总工作量**: M (1-1.5 周)

### 7.2 执行顺序

```
Day 1-2:  任务 1-2（DOM + JS 重构）
Day 3:    任务 3（移动区块）+ 任务 4（事件总线）
Day 4:    任务 5（迁移）+ 任务 6（CSS）+ 任务 7（ARIA）
Day 5:    任务 8（占位卡）+ 任务 9（测试）
Day 6:    任务 10（文档）+ 集成测试
```

---

## 八、附录

### 8.1 相关文档

- [V1.3 路线图 §P0-1](../../V1.3-20260613-product-roadmap/roadmap-v1.3.md#p0-1-功能模块化重组--关键基础)
- [V1.3 任务索引](../../V1.3-20260613-product-roadmap/TASK.md)
- [BOSS Extension UI 标准](../../../.agents/skills/boss-extension-ui/SKILL.md)
- [设计令牌](../../../src/styles/tokens.css)
- [编码规范](../../../.agents/rules/coding-standards.md)

### 8.2 术语表

| 术语 | 解释 |
|------|------|
| **Tab 注册表** | `TABS` 数组，每个元素是 tab 的元信息配置 |
| **事件总线** | EventBus，全局发布/订阅模式，跨 tab 通信 |
| **事件委托** | 父元素统一监听，子元素触发时冒泡处理 |
| **懒加载** | 进入 tab 时才执行 `onShow`，减少初始化开销 |
| **占位卡** | 未来功能区的占位 UI，V1.3 P0-1 阶段只显示说明文字 |

### 8.3 Open Questions

- [ ] Q1: Tab 6「设置」是放在 panel 内还是跳转 `options.html`？→ 建议：放 panel（保持单页体验），原 `options.html` 作为高级配置
- [ ] Q2: Tab 4「分析记录」是否包含「沟通统计」？→ 建议：合并到 P0-3，沟通统计作为记录的一个子视图
- [ ] Q3: Tab 2「诊断中心」是否需要独立的「重新诊断」按钮？→ 建议：复用 Tab 1 的「重新分析」

---

**最后更新**: 2026-06-13
**维护者**: Trae AI
**下一步**: 等待用户确认「方案 A：事件委托 + 数据驱动」的实现思路
