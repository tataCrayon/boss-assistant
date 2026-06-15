# ADR-002: 卡片截图策略

**状态**：已采纳
**日期**：2026-06-13

---

## 一、背景

用户需要将"匹配度分析结果"导出为图片分享。需要解决两个核心问题：

1. **可视化预览**：在侧边栏中实时看到卡片效果
2. **高清截图**：生成 2x 倍率图片供下载/复制

## 二、决策

采用 **"正常块级预览 + 截图时临时 fixed"** 方案：

1. **预览态**：`#card-template` 是 `result-area` 内的正常块级元素（`display: block; width: 100%`）
2. **截图态**：调用 `html-to-image.toBlob` 前，临时将卡片 `appendChild` 到 `document.body` 顶层，并设置 `position: fixed; top: 0; left: 0; z-index: -9999; visibility: visible`
3. **恢复**：在 `finally` 块中恢复原始 `style.cssText` 和 `parentElement`

## 三、原因

### 3.1 为什么不用 `position: fixed` 直接隐藏在 DOM 中？

**根本原因**：`backdrop-filter` / `transform` / `filter` / `will-change` 会创建**新的堆叠上下文**和**包含块**，导致 `position: fixed` 的元素不会相对视口定位，而是相对该祖先元素。

本项目 `.card` 类使用 `backdrop-filter: blur(16px)`，正是这种情况：
- ❌ 旧方案：`#card-template { position: fixed; left: -9999px; }` → 元素**仍然显示**在卡片内，与按钮重叠
- ❌ 旧方案：单纯加 `z-index: -9999` → 仅在**本地堆叠上下文**内下移，**无法**移到 body 之下
- ❌ `left: -9999px` + `visibility: hidden` → 截图出来是**空白**（元素被渲染时已隐藏）

### 3.2 为什么用 html-to-image 不用 html2canvas？

- html2canvas 需要 `eval()` 注入，**违反 CSP 策略**（Manifest V3 禁止 `unsafe-eval`）
- html-to-image 纯 DOM API 实现，**无 CSP 冲突**

### 3.3 为什么临时移出 + 恢复（不是复制）？

- 复制节点会丢失事件绑定、引用关系
- 恢复原始 parent 是关键，否则预览会丢失
- `finally` 块保证异常路径也能恢复

## 四、关键代码

```javascript
async function generateCardBlob(parsedResult) {
    const card = dom.cardTemplate;
    const originalStyle = card.style.cssText;
    const originalParent = card.parentElement;
    try {
        document.body.appendChild(card);
        card.style.cssText = 'position: fixed; left: 0; top: 0; z-index: -9999; width: 600px; visibility: visible;';
        await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
        const width = card.offsetWidth;
        const height = card.offsetHeight;
        if (!width || !height) throw new Error('卡片测量尺寸为 0');
        return await htmlToImage.toBlob(card, { width, height, pixelRatio: 2, cacheBust: true, backgroundColor: '#ffffff' });
    } finally {
        card.style.cssText = originalStyle;
        if (originalParent && card.parentElement !== originalParent) {
            originalParent.appendChild(card);
        }
    }
}
```

## 五、后果

- ✅ 预览态可正常看到卡片
- ✅ 截图态避开祖先元素干扰
- ✅ 异常路径有 finally 保护
- ⚠️ 调用方仍需 await + 错误处理
- ⚠️ 需在 2 帧 requestAnimationFrame 后再测量尺寸

---

**最后更新**：2026-06-13
