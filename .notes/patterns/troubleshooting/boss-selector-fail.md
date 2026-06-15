# 排查：BOSS 选择器失效

> 症状：抓不到 JD、抓错职位（抓到"看过该职位的人还看过"）、薪资显示为空。

---

## 一、立即诊断

```javascript
// 在 BOSS 岗位详情页 Console 运行
__bossDebug()
```

输出类似：
```json
{
    "url": "https://www.zhipin.com/job_detail/xxx",
    "jobTitle": { "el": <h1>, "selector": ".job-title" },
    "salary": { "el": null, "selector": null },  // ❌ 命中失败
    "jd": { "el": <div>, "selector": ".job-sec-text" },
    "blacklistHits": [".job-recommend", ".similar-jobs"]
}
```

---

## 二、根因分类

### 2.1 BOSS 改了 class 名

**症状**：`__bossDebug()` 显示 `selector: null`

**修复**：在 `src/content.js` 的 `XXX_SELECTORS` 数组中**追加新选择器**：

```javascript
const JD_SELECTORS = [
    '.job-detail-section .text',  // 新版
    '.job-sec-text',              // 旧版
    // 追加：
    '.job-detail-content',        // 再旧版
];
```

**提交后**通知团队更新 BOSS 监控脚本。

### 2.2 抓到了相似职位

**症状**：JD 文本包含「看过该职位的人还看过」

**修复**：检查黑名单：

```javascript
const CONTAINER_BLACKLIST = [
    'similar', 'recommend', 'related',
    '看过该职位', '相似职位', '推荐职位',  // ← 可能要新增
];
```

### 2.3 抓到了列表页而非详情页

**症状**：在 BOSS 列表页打开侧边栏

**修复**：检查 URL：

```javascript
function isJobDetailPage() {
    return /\/job_detail\//.test(location.pathname);
}
```

侧边栏按钮在非详情页**禁用**或**提示**。

### 2.4 SPA 路由切换未触发 content script

**症状**：在 SPA 内点击跳转后，`__bossDebug()` 返回旧 DOM

**修复**：在 `content.js` 监听 URL 变化：

```javascript
let lastUrl = location.href;
new MutationObserver(() => {
    if (location.href !== lastUrl) {
        lastUrl = location.href;
        // 重新初始化或通知 sidepanel
    }
}).observe(document, { subtree: true, childList: true });
```

---

## 三、选择器维护流程

1. **定期巡检**：每周访问 BOSS 详情页，运行 `__bossDebug()`
2. **失败告警**：在 `E2E` 测试中加 BOSS 抓取断言
3. **降级链**：始终保持 3+ 备选选择器
4. **黑名单迭代**：发现新的相似职位容器就加入黑名单

---

## 四、参考

- 抓取范本：[../canonical/boss-dom-scraping.md](../canonical/boss-dom-scraping.md)
- 决策记录：[../../foundation/decisions/003-selector-fallback-chain.md](../../foundation/decisions/003-selector-fallback-chain.md)

---

**最后更新**：2026-06-13
