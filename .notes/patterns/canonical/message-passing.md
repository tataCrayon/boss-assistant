# Chrome 消息传递范本

> 跨上下文（Side Panel ↔ Background ↔ Content Script）通信的标准模式。

---

## 一、三种通信场景

| 场景 | 模式 | 示例 |
|------|------|------|
| **Side Panel → Background** | `chrome.runtime.sendMessage` | 调用后台 fetch 绕 CORS |
| **Side Panel → Content Script** | `chrome.tabs.sendMessage` | 抓取 BOSS DOM |
| **Background → Content Script** | `chrome.tabs.sendMessage` | 同上（中间层） |

---

## 二、Side Panel → Background

### 2.1 发送

```javascript
function callBackground(action, payload) {
    return new Promise((resolve, reject) => {
        chrome.runtime.sendMessage({ action, ...payload }, (response) => {
            if (chrome.runtime.lastError) {
                reject(new Error(chrome.runtime.lastError.message));
                return;
            }
            if (!response) {
                reject(new Error('No response from background'));
                return;
            }
            if (!response.success) {
                reject(new Error(response.error || 'Unknown error'));
                return;
            }
            resolve(response.data);
        });
    });
}
```

### 2.2 Background 接收

```javascript
const ACTION_WHITELIST = ['fetchJd', 'callAi', 'dumpListDom'];  // 白名单

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    // 安全检查：只处理白名单内的 action
    if (!ACTION_WHITELIST.includes(request.action)) {
        sendResponse({ success: false, error: 'Unknown action' });
        return false;
    }

    if (request.action === 'fetchJd') {
        handleFetchJd(request, sender)
            .then(data => sendResponse({ success: true, data }))
            .catch(err => sendResponse({ success: false, error: err.message }));
        return true;  // ⭐ 必须 return true 启用异步响应
    }
});
```

**关键点**：
- ✅ Action **必须白名单**——防注入
- ✅ **必须** `return true`——否则异步响应会被销毁
- ✅ **必须**检查 `chrome.runtime.lastError`
- ✅ 错误用 `sendResponse` 回传，**不要 throw**

---

## 三、Side Panel → Content Script

### 3.1 发送

```javascript
async function fetchJdFromPage(tabId) {
    try {
        const response = await chrome.tabs.sendMessage(tabId, { action: 'fetchJd' });
        if (!response?.success) throw new Error(response?.error || 'fetchJd failed');
        return response.data;
    } catch (e) {
        // Content Script 未注入（页面非 BOSS 直聘）
        if (e.message.includes('Receiving end does not exist')) {
            throw new Error('请在 BOSS 直聘岗位详情页使用本扩展');
        }
        throw e;
    }
}
```

### 3.2 Content Script 接收

```javascript
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'fetchJd') {
        try {
            const data = fetchJobDetail();  // BOSS 抓取函数
            sendResponse({ success: true, data });
        } catch (e) {
            sendResponse({ success: false, error: e.message });
        }
        return false;  // 同步响应，不需要 return true
    }
});
```

---

## 四、超时处理

```javascript
function withTimeout(promise, ms = 10000) {
    return Promise.race([
        promise,
        new Promise((_, reject) => setTimeout(() => reject(new Error('请求超时')), ms))
    ]);
}

// 使用
try {
    const data = await withTimeout(callBackground('fetchJd', {}), 8000);
} catch (e) {
    showToast(e.message, 'error');
}
```

---

## 五、反模式

### ❌ 反模式 1：忘 `return true`

```javascript
// ❌ 错误：异步响应会被销毁
chrome.runtime.onMessage.addListener(async (request, sender, sendResponse) => {
    const data = await fetchSomething();
    sendResponse({ success: true, data });
    // 缺少 return true，sendResponse 会无效
});
```

### ❌ 反模式 2：未白名单 action

```javascript
// ❌ 错误：任何 action 都会被处理（注入风险）
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'execute') {
        eval(request.code);  // 💀 CSP 违规 + 安全漏洞
    }
});
```

### ❌ 反模式 3：try-catch 吞错

```javascript
// ❌ 错误：失败静默
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    try {
        sendResponse({ success: true, data: doSomething() });
    } catch (e) {
        // 没传回错误
    }
});
```

---

**最后更新**：2026-06-13
**维护者**：Trae AI 助手
