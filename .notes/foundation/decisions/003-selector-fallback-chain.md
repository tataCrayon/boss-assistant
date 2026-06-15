# ADR-003: BOSS 直聘选择器降级链

**状态**：已采纳
**日期**：2026-06-13

---

## 一、背景

Boss 直聘是**已知**的 class 名高频变动网站：

- `.job-card-wrapper` → 改过
- `.job-primary` → 改过
- `.salary` → 改过

直接用 `getElementsByClassName` 经常失败，导致 JD 抓取错误或抓到"看过该职位的人还看过"等**非主要**信息。

## 二、决策

### 2.1 三层降级链

```javascript
function fetchJobDetail() {
    // 1. 主选择器（新版本）
    let el = document.querySelector('.job-detail-section .text');
    // 2. 备选 1（中等版本）
    if (!el) el = document.querySelector('.job-sec-text');
    // 3. 备选 2（旧版本）
    if (!el) el = document.querySelector('.job-detail > div');
    return el?.textContent || '';
}
```

### 2.2 黑名单过滤（防止"看过该职位"污染）

```javascript
const BLACKLIST = ['similar', 'recommend', 'related', '看过', '推荐'];

function isBlacklisted(el) {
    if (!el) return true;
    const className = (el.className || '').toLowerCase();
    return BLACKLIST.some(keyword => className.includes(keyword));
}
```

### 2.3 调试入口

`window.__bossDebug()` 全局函数，输出 DOM 树结构、命中候选、最终选择。

## 三、原因

1. **业务连续性**：BOSS 改 class 名不应导致扩展失效
2. **数据准确性**：避免抓到"看过该职位的人还看过"等非主要职位信息
3. **可调试性**：黑名单命中或选择器全部失败时，能快速定位

## 四、后果

- ✅ BOSS 改 class 名时扩展仍可用
- ✅ 数据质量有保障
- ✅ 调试快速
- ❌ 需要维护选择器列表
- ❌ 黑名单可能误伤（需持续迭代）

---

**最后更新**：2026-06-13
