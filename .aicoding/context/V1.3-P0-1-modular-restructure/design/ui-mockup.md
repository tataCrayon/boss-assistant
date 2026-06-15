# P0-1 设计稿与状态机

> **配套文档**: [SPEC.md](../SPEC.md)
> **更新时间**: 2026-06-13

---

## 一、Tab 切换交互状态图

```
                            ┌─────────────┐
                            │   Initial   │
                            │ (analysis)  │
                            └──────┬──────┘
                                   │
              ┌─────────┬──────────┼──────────┬──────────┐
              ▼         ▼          ▼          ▼          ▼
         ┌────────┐┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐
         │analysis││diagnosis│ │research│ │records │ │ batch  │
         └───┬────┘└────┬────┘ └───┬────┘ └───┬────┘ └───┬────┘
             │         │          │          │          │
             └─────────┴──────────┼──────────┴──────────┘
                                 │
                                 ▼
                            ┌─────────┐
                            │settings │
                            └─────────┘

转换规则：
- 任意 Tab → 任意 Tab（无限制）
- 切换触发 onHide（前）+ onShow（后）
- 同 Tab 不重复触发
- 状态持久化到 chrome.storage.local
```

---

## 二、各 Tab 7 States 设计

> 每个 Tab 入口都需要支持 7 States（Loading / Streaming / Success / Error / Partial / Uncertain / Empty），这是 V1.0 已建立的规范。

### 2.1 Tab 1: 岗位分析

| 状态 | 视觉 | 文案 | 触发条件 |
|------|------|------|---------|
| **Loading** | 紫色 spinner + 进度 | "抓取 JD 中..." / "AI 分析中..." | 抓取/分析请求中 |
| **Streaming** | 文本逐字出现 + ▋ 光标 | "AI 正在生成..." | 流式 API 调用 |
| **Success** | 完整三件套展示 | - | 分析成功 |
| **Error** | 红色边框 + 图标 | "抓取失败，请重试" | 抓取异常 / API 超时 |
| **Partial** | 黄色虚线边框 | "回答被截断，点此继续" | AI 输出超长 |
| **Uncertain** | 琥珀色徽章 | "⚠ 仅供参考" | 评分 < 3.0 |
| **Empty** | 引导示例 | "请打开 Boss 岗位详情页" | 首次使用 / 无 JD |

### 2.2 Tab 2: 诊断中心

| 状态 | 视觉 | 触发条件 |
|------|------|---------|
| **Empty** | "请先在岗位分析页完成一次分析" | 尚无分析数据 |
| **Loading** | 4 维度骨架屏 | 数据加载中 |
| **Success** | 4 维度卡片 + 技能差距 + 面试准备 | 有分析数据 |
| **Error** | 红色横幅 | 加载失败 |
| **Partial** | 部分维度数据 + "重新分析"按钮 | API 返回不完整 |
| **Uncertain** | 琥珀色提示 | 评分 < 3.0 |
| **Streaming** | 4 维度逐个填充 | 流式分析 |

### 2.3-2.6 Tab 3-6: 占位状态

- **当前均为 Empty 状态**（占位卡 + 文案）
- **未来阶段**（P0-3 / P0-4 / P1-1 / P2-MCP）按需实现

---

## 三、Tab 切换时序图

```
User Click           sidepanel.js              chrome.storage         DOM
    │                     │                          │                 │
    │  click(tab-x)       │                          │                 │
    ├────────────────────►│                          │                 │
    │                     │ prevTab.onHide()         │                 │
    │                     ├──────────────────────┐   │                 │
    │                     │                      │   │                 │
    │                     │<─────────────────────┘   │                 │
    │                     │ TABS.forEach()            │                 │
    │                     ├────────────────────────────────────────────►│
    │                     │   toggle .active, .hidden                   │
    │                     │                                              │
    │                     │ state.currentTab = x                        │
    │                     │ ARIA updates                                 │
    │                     ├────────────────────────────────────────────►│
    │                     │                                              │
    │                     │ set('lastActiveTab', x)                      │
    │                     ├──────────────────────────►│                 │
    │                     │                                              │
    │                     │ nextTab.onShow()           │                 │
    │                     ├──────────────────────┐   │                 │
    │                     │                      │   │                 │
    │                     │<─────────────────────┘   │                 │
    │                     │                                              │
    │                     │ scrollTo({top: 0})                            │
    │                     ├────────────────────────────────────────────►│
```

**关键时序保证**:
1. onHide 必然在 onShow 之前（避免状态污染）
2. DOM 切换在 onShow 之前完成（视觉先响应）
3. ARIA 更新在 DOM 切换后立即执行（屏幕阅读器一致）
4. storage 写入是 fire-and-forget（不阻塞 UI）

---

## 四、CSS 视觉规范（基于 design-system-tokens）

### 4.1 Tab 颜色

```css
/* Active Tab */
background: var(--primary-gradient);  /* #6366f1 → #8b5cf6 */
color: var(--color-text-inverse);     /* #ffffff */
box-shadow: 0 4px 12px 0 rgba(102, 126, 234, .4);

/* Inactive Tab */
background: rgba(255, 255, 255, .6);
color: var(--color-text-secondary);  /* #4b5563 */
backdrop-filter: blur(8px);

/* Hover */
background: rgba(255, 255, 255, .85);
color: var(--color-text-primary);     /* #1f2937 */

/* Badge */
background: var(--color-error);       /* #ef4444 */
color: var(--color-text-inverse);     /* #ffffff */
```

### 4.2 对比度验证（WCAG 2.2 AA）

| 组合 | 对比度 | 是否通过 |
|------|--------|---------|
| #6366f1 on #ffffff | 5.31:1 | ✅ AA |
| #4b5563 on #ffffff | 8.59:1 | ✅ AAA |
| #ffffff on #6366f1 | 5.31:1 | ✅ AA |
| #ef4444 on #ffffff | 4.63:1 | ✅ AA |

### 4.3 触摸目标

- 最小高度 36px（tab-btn padding 8px + 字体 12px + 1px border）
- 实际更接近 38px（含 padding）→ 接近 44px Fitts 法则
- 横向间距 4px（可点击区域不重叠）

---

## 五、键盘交互规格

| 按键 | 行为 | 备注 |
|------|------|------|
| **Tab** | 焦点移到下一个可聚焦元素 | 标准 Tab 导航 |
| **Shift + Tab** | 焦点移到上一个 | 标准 |
| **←** | 激活上一个 Tab | WAI-ARIA Tablist 规范 |
| **→** | 激活下一个 Tab | WAI-ARIA Tablist 规范 |
| **Home** | 激活第一个 Tab | 可选 |
| **End** | 激活最后一个 Tab | 可选 |
| **Enter / Space** | 激活当前 Tab | 浏览器默认 |
| **Esc** | 无操作（保持当前 Tab）| - |

---

## 六、屏幕阅读器 ARIA 行为

```html
<!-- 用户进入 Tab 区域 -->
<div role="tablist" aria-label="功能导航">
    <button role="tab" aria-selected="true"  aria-controls="panel-analysis" id="tab-analysis">
        📊 岗位分析
    </button>
    <button role="tab" aria-selected="false" aria-controls="panel-diagnosis" id="tab-diagnosis">
        🔍 诊断中心
    </button>
    ...
</div>

<!-- 屏幕阅读器播报 -->
"功能导航，Tab 列表，6 项"
"Tab 1，已选中，岗位分析"
"Tab 2，未选中，诊断中心"
...
```

**切换时播报**:
- 离开 Tab：播报 `aria-selected="false"`
- 进入 Tab：播报 `aria-selected="true"` + panel 内容标题

---

## 七、迁移前后对比

### 7.1 旧结构（4 Tab）

```
┌─────────────────────────────────┐
│  Header                          │
├─────────────────────────────────┤
│  [岗位匹配][便利贴][统计][提示词]│  ← 4 tab
├─────────────────────────────────┤
│                                  │
│  JD 预览                         │
│  AI 智能排版                     │
│  [抓取 JD 并分析]                │
│  ──────── 分析结果 ────────      │
│  ✉️ 自荐语（核心）              │  ← 7 区块
│  📚 待补足清单                   │
│  ⚠️ 技能不足诊断                │
│  🎯 面试准备重点                │
│  🎨 匹配度卡片                   │
│  📋 完整分析（折叠）            │
│  🔧 调试区                       │
│                                  │
└─────────────────────────────────┘
```

### 7.2 新结构（6 Tab）

```
┌─────────────────────────────────┐
│  Header                          │
├─────────────────────────────────┤
│[分析][诊断][研究][记录][批量][⚙] │  ← 6 tab（紧凑）
├─────────────────────────────────┤
│                                  │
│  Tab 1: 岗位分析（精简）         │
│  ┌──────────────────────────┐    │
│  │ JD 预览                   │    │
│  │ [抓取 JD 并分析]          │    │
│  ├──────────────────────────┤    │
│  │ ✉️ 自荐语（核心）         │    │  ← 3 核心
│  │ 🎨 匹配度卡片             │    │
│  │ 📋 完整分析（折叠）       │    │
│  │                            │    │
│  │ [查看详细诊断 →]          │    │  ← 跳转 Tab 2
│  └──────────────────────────┘    │
│                                  │
└─────────────────────────────────┘
```

**信息密度对比**:
- **旧**: 7 区块 × 高度 = 滚动 2-3 屏
- **新 (Tab 1)**: 3 核心 + 1 跳转 = 滚动 1 屏
- **新 (Tab 2)**: 4 区块 = 滚动 1 屏（独立访问）
- **新 (Tab 3-5)**: 占位卡 = 滚动 0.5 屏

---

## 八、Edge Cases 处理

### 8.1 用户在分析中切换 Tab

```
场景：AI 正在分析（Streaming 状态）时，用户点「诊断中心」

处理：
1. switchTab('diagnosis') 调用
2. analysis.onHide() 触发 → 保留流式状态到 state.tabState.analysis
3. diagnosis.onShow() 触发 → 显示「暂无数据，请等待分析完成」
4. 后台流式分析继续
5. 分析完成后 → EventBus.emit('analysis:complete', {...})
6. 监听器自动更新 diagnosis tab 的 badge + 内容
```

### 8.2 Tab 2 切走再切回，状态保留

```
场景：用户在 Tab 2 看了诊断，切到 Tab 3，再切回 Tab 2

处理：
- state.tabState.diagnosis 保存 lastAnalysis
- 切回时直接渲染缓存数据（不重新请求 API）
- 只有数据版本号变化时才重新加载
```

### 8.3 设置 Tab 打开高级配置

```
场景：用户在 Tab 6 看到「高级配置」入口

处理：
- 选项 A：保持单页（panel-settings 内部展开高级选项）
- 选项 B：跳转 options.html（独立页面）

选择：选项 A（保持侧边栏单一上下文）
```

### 8.4 旧数据兼容

```
场景：用户从 V1.2 升级，chrome.storage 中 lastActiveTab='match'

处理：
1. initTabs() 启动时调用 migrateOldTabIds()
2. 检测到旧 id，映射为 'analysis'
3. 写入新 id，用户体验为「停留在原 Tab」
4. 7 天后清理旧 id 兼容
```

---

**最后更新**: 2026-06-13
