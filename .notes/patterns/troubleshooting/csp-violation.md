# 排查：CSP 违规

> 症状：Console 报错 `Refused to evaluate a string as JavaScript because 'unsafe-eval' is not an allowed source of script in the following Content Security Policy directive`。

---

## 一、常见违规

### 1.1 用了 html2canvas

```javascript
// ❌ 触发 CSP：html2canvas 内部用 Function 构造器
import html2canvas from 'html2canvas';
const canvas = await html2canvas(el);
```

**修复**：
```javascript
// ✅ 改用 html-to-image（纯 DOM API，无 eval）
import { toBlob } from 'html-to-image';
const blob = await toBlob(el);
```

### 1.2 用了 `eval()` / `new Function()`

```javascript
// ❌ 禁止
const fn = new Function('a', 'b', 'return a + b');
eval('console.log(1)');
```

**修复**：用普通函数代替动态代码。

### 1.3 引用了外部 CDN

```html
<!-- ❌ CSP 禁止远程脚本 -->
<script src="https://cdn.jsdelivr.net/npm/vue@3"></script>
```

**修复**：
```bash
npm install vue
```
```html
<!-- ✅ 本地化引用 -->
<script src="./lib/vue.js"></script>
```

### 1.4 内联事件处理器

```html
<!-- ❌ CSP 严格模式禁止 onclick 内联 -->
<button onclick="handleClick()">点击</button>
```

**修复**：
```html
<button id="btn-click">点击</button>
```
```javascript
document.getElementById('btn-click').addEventListener('click', handleClick);
```

---

## 二、诊断

### 2.1 Chrome DevTools

1. 打开 DevTools → Console
2. 找到红色 CSP 违规错误
3. 点击错误，会显示违规资源 URL

### 2.2 检查 manifest.json

```json
{
  "content_security_policy": {
    "extension_pages": "script-src 'self'; object-src 'self'"
  }
}
```

**关键点**：
- 没有 `'unsafe-eval'` ✅
- 没有 `'unsafe-inline'` (script) ✅
- 只有 `'self'`（本地资源）✅

---

## 三、修复清单

| 违规源 | 替代方案 |
|--------|---------|
| html2canvas | html-to-image |
| eval / Function | 普通函数 |
| CDN 资源 | npm 安装 + 本地化 |
| 内联事件 | addEventListener |
| 内联 `<style>` | CSP 3 允许，可豁免 |
| `data:` URL 脚本 | 不支持，禁止 |

---

## 四、参考

- Chrome 扩展 CSP 规范：https://developer.chrome.com/docs/extensions/mv3/intro/mv3-migration/#content-security-policy
- 卡片截图范本：[../canonical/card-screenshot.md](../canonical/card-screenshot.md)

---

**最后更新**：2026-06-13
