# BOSS 直聘 DOM 抓取范本

> 本项目最常踩坑的地方：Boss 直聘高频改 class 名，且页面有"看过该职位的人还看过"等**干扰容器**。
> **写新抓取代码前必读本范本**。

---

## 一、原则

1. **永不依赖单一 class 名**——必须有三层降级链
2. **必须过滤相似职位容器**——黑名单关键词强制检查
3. **必须有调试入口**——失败时能快速定位
4. **抓取后必须用 `__bossDebug` 验证**——肉眼检查是否抓对

---

## 二、核心模式

### 2.1 三层降级链

```javascript
function trySelectors(selectors) {
    for (const sel of selectors) {
        const el = document.querySelector(sel);
        if (el) return { el, selector: sel };
    }
    return { el: null, selector: null };
}

const JD_SELECTORS = [
    '.job-detail-section .text',          // 主选择器
    '.job-sec-text',                      // 备选 1
    '.job-detail > div',                  // 备选 2
    '[class*="job-sec"]:not([class*="similar"])',  // 模糊匹配 + 黑名单排除
];

function fetchJobDetail() {
    const { el, selector } = trySelectors(JD_SELECTORS);
    if (!el) return { text: '', selector: null };
    if (isBlacklisted(el)) return { text: '', selector, blacklisted: true };
    return { text: el.textContent.trim(), selector };
}
```

### 2.2 黑名单过滤

```javascript
const CONTAINER_BLACKLIST = [
    'similar', 'recommend', 'related',
    '看过该职位', '相似职位', '推荐职位',
];

function isBlacklisted(el) {
    if (!el) return true;
    const className = (el.className && typeof el.className === 'string') ? el.className.toLowerCase() : '';
    const text = (el.textContent || '').slice(0, 50);
    return CONTAINER_BLACKLIST.some(keyword =>
        className.includes(keyword) || text.includes(keyword)
    );
}
```

### 2.3 调试入口

```javascript
window.__bossDebug = function() {
    return {
        url: location.href,
        jobTitle: trySelectors(TITLE_SELECTORS),
        salary: trySelectors(SALARY_SELECTORS),
        jd: trySelectors(JD_SELECTORS),
        blacklistHits: Array.from(document.querySelectorAll('[class*="similar"], [class*="recommend"]'))
            .map(el => el.className).slice(0, 5),
    };
};
```

---

## 三、必抓字段的选择器矩阵

| 字段 | 主选择器 | 备选 1 | 备选 2 |
|------|---------|--------|--------|
| **职位名** | `.job-title` | `h1.job-name` | `[class*="job-name"]` |
| **薪资** | `.salary` | `.red` | `[class*="salary"]` |
| **JD 详情** | `.job-detail-section .text` | `.job-sec-text` | `.job-detail > div` |
| **公司名** | `.company-name` | `.company-info a` | `[class*="company-name"]` |

---

## 四、反模式（禁止）

### ❌ 反模式 1：直接用 className 选择

```javascript
// ❌ 错误：BOSS 改 class 名就失效
const el = document.getElementsByClassName('job-card-wrapper')[0];
```

### ❌ 反模式 2：不过滤相似职位

```javascript
// ❌ 错误：抓到"看过该职位的人还看过"
const jd = document.querySelector('[class*="job-sec-text"]').textContent;
```

### ❌ 反模式 3：抓取后不验证

```javascript
// ❌ 错误：失败时无法定位
try {
    const jd = document.querySelector('.xxx').textContent;
} catch (e) {
    return '';  // 静默失败
}
```

---

## 五、验证流程

每次改完抓取逻辑后：

1. 打开 Boss 直聘岗位详情页
2. 打开 DevTools（**注意**：BOSS 检测 F12 改用 `Ctrl+Shift+I` 或断网打开）
3. 运行 `__bossDebug()` 检查所有字段
4. 验证抓到的不是相似职位
5. 切换到 2-3 个不同岗位（不同公司、不同行业）测试

---

**最后更新**：2026-06-13
**维护者**：Trae AI 助手
