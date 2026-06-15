# 排查：卡片截图空白

> 症状：点击「复制卡片」或「下载卡片」后，得到的图片是**纯白**或**没有卡片内容**。

---

## 一、根因清单

### 1.1 用了 `visibility: hidden` 隐藏预览

```css
/* ❌ 错误 */
#card-template {
    position: fixed;
    left: -9999px;
    visibility: hidden;  /* 截图时也隐藏了 */
}
```

**修复**：用本项目 ADR-002 的"临时移出到 body"方案。

参考：`.notes/patterns/canonical/card-screenshot.md`

### 1.2 父元素是堆叠上下文根

```css
/* ❌ 错误：backdrop-filter 创建堆叠上下文 */
.card {
    backdrop-filter: blur(16px);
}
#card-template {
    position: fixed;  /* 失效：相对 .card 定位 */
    left: -9999px;
}
```

**修复**：把 `#card-template` 改为正常块级元素（不要 fixed）。

### 1.3 没等布局完成就截图

```javascript
/* ❌ 错误：offsetWidth/offsetHeight 还没更新 */
cardEl.style.cssText = '...';
const blob = await htmlToImage.toBlob(cardEl);  // 可能截到 0x0
```

**修复**：等 2 帧 `requestAnimationFrame`：

```javascript
await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
```

### 1.4 用了 html2canvas

```javascript
/* ❌ 错误：触发 CSP unsafe-eval */
const canvas = await html2canvas(cardEl);
```

**修复**：改用 `html-to-image`（CSP 友好）。

---

## 二、诊断步骤

1. **检查父元素**：
   ```javascript
   console.log(getComputedStyle(cardEl.parentElement).backdropFilter);
   // 如果不是 'none'，就是堆叠上下文根
   ```

2. **检查 visibility**：
   ```javascript
   console.log(getComputedStyle(cardEl).visibility);
   // 应该是 'visible'
   ```

3. **检查尺寸**：
   ```javascript
   console.log(cardEl.offsetWidth, cardEl.offsetHeight);
   // 必须 > 0
   ```

4. **手动运行截图函数**：
   ```javascript
   const blob = await generateCardBlob();
   const url = URL.createObjectURL(blob);
   window.open(url);  // 直接看图片
   ```

---

## 三、参考

- 完整修复方案：[../../foundation/decisions/002-card-screenshot-strategy.md](../../foundation/decisions/002-card-screenshot-strategy.md)
- 代码范本：[../canonical/card-screenshot.md](../canonical/card-screenshot.md)

---

**最后更新**：2026-06-13
