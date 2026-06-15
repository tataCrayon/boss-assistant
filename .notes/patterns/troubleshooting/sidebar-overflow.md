# 排查：侧边栏内容溢出/挤压

> 症状：按钮被压扁、文本截断、布局错位。

---

## 一、根因清单

### 1.1 缺少 `whitespace-nowrap`

```html
<!-- ❌ 错误：长按钮在窄容器被截断 -->
<button class="btn-primary">开始分析</button>
```

**修复**：
```html
<button class="btn-primary whitespace-nowrap">开始分析</button>
```

### 1.2 缺少 `shrink-0`

```html
<!-- ❌ 错误：flex 子项被压缩 -->
<div class="flex gap-2">
    <button class="btn-primary">主要操作</button>
    <button class="btn-secondary">次要</button>
</div>
```

**修复**：
```html
<div class="flex gap-2">
    <button class="btn-primary shrink-0">主要操作</button>
    <button class="btn-secondary shrink-0">次要</button>
</div>
```

### 1.3 缺少 `overflow-wrap` / `word-break`

```html
<!-- ❌ 错误：长 URL 撑破容器 -->
<div class="card">{longUrl}</div>
```

**修复**：
```css
.card {
    word-break: break-word;
    overflow-wrap: anywhere;
}
```

### 1.4 缺少滚动容器

```css
/* ❌ 错误：内容超出视口 */
.app-main {
    /* 缺 overflow */
}
```

**修复**：
```css
.app-main {
    overflow-y: auto;
    max-height: calc(100vh - 120px);
}
```

---

## 二、诊断

```javascript
// 在 DevTools Console
const el = document.querySelector('.btn-primary');
console.log({
    offsetWidth: el.offsetWidth,  // 是否被压缩
    scrollWidth: el.scrollWidth,  // 内容宽度
    computed: {
        whiteSpace: getComputedStyle(el).whiteSpace,
        flexShrink: getComputedStyle(el).flexShrink,
    },
});
```

---

## 三、参考

- 侧边栏范本：[../canonical/sidepanel-ui.md](../canonical/sidepanel-ui.md)
- 项目记忆：`.ai/memories/feedback-20260606-ui-issues.md`

---

**最后更新**：2026-06-13
