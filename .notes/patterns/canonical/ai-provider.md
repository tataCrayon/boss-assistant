# AI Provider 集成范本

> 统一封装 OpenAI / Anthropic API 调用。**所有 AI 调用必须走 background service worker**（绕 CORS）。

---

## 一、架构

```
Side Panel (sidepanel.js)
    ↓ chrome.runtime.sendMessage({action: 'callAi', prompt})
Background (background.js)
    ↓ fetch (CORS-free)
AI Provider API (OpenAI / Anthropic)
    ↓ response
Side Panel (解析 + 渲染)
```

**为什么不让 Side Panel 直接 fetch？**
- Side Panel 跑在 `chrome-extension://` 协议下，**有 CORS 限制**
- 第三方 API 不一定允许 `chrome-extension://` 域
- 走 background 跨域无限制（host_permissions 已声明）

---

## 二、Provider 抽象

```javascript
// src/ai-provider.js
const PROVIDERS = {
    openai: {
        endpoint: (config) => config.apiUrl,
        buildRequest: (config, messages) => ({
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${config.apiKey}`,
            },
            body: JSON.stringify({
                model: config.modelName,
                messages,
                temperature: 0.7,
            }),
        }),
        parseResponse: (data) => data.choices?.[0]?.message?.content || '',
    },
    anthropic: {
        endpoint: () => 'https://api.anthropic.com/v1/messages',
        buildRequest: (config, messages) => ({
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'x-api-key': config.apiKey,
                'anthropic-version': '2023-06-01',
            },
            body: JSON.stringify({
                model: config.modelName,
                max_tokens: 2048,
                messages,
            }),
        }),
        parseResponse: (data) => data.content?.[0]?.text || '',
    },
};
```

---

## 三、Background 端调用

```javascript
// src/background.js
async function callAiProvider(config, prompt) {
    const provider = PROVIDERS[config.provider] || PROVIDERS.openai;
    try {
        const response = await fetch(provider.endpoint(config), provider.buildRequest(config, [{ role: 'user', content: prompt }]));

        if (!response.ok) {
            const errBody = await response.text();
            throw new Error(`AI API ${response.status}: ${errBody.slice(0, 200)}`);
        }

        const data = await response.json();
        return provider.parseResponse(data);
    } catch (e) {
        console.error('[background] AI call failed:', e);
        throw e;
    }
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'callAi') {
        (async () => {
            try {
                const config = await loadConfig();
                const text = await callAiProvider(config, request.prompt);
                sendResponse({ success: true, data: text });
            } catch (e) {
                sendResponse({ success: false, error: e.message });
            }
        })();
        return true;  // ⭐ 异步
    }
});
```

---

## 四、错误处理与重试

```javascript
async function callWithRetry(fn, maxRetries = 3) {
    let lastError;
    for (let i = 0; i < maxRetries; i++) {
        try {
            return await fn();
        } catch (e) {
            lastError = e;
            // 4xx 客户端错误不重试
            if (e.message.includes('400') || e.message.includes('401') || e.message.includes('403')) {
                throw e;
            }
            // 指数退避
            await new Promise(r => setTimeout(r, 1000 * Math.pow(2, i)));
        }
    }
    throw lastError;
}
```

---

## 五、配置验证

```javascript
function validateConfig(config) {
    const errors = [];
    if (!config.apiKey) errors.push('API Key 未配置');
    if (!config.apiUrl && config.provider === 'openai') errors.push('API URL 未配置');
    if (!config.modelName) errors.push('Model 名称未配置');
    return errors;
}

// 在 options 页面保存前调用
const errors = validateConfig(config);
if (errors.length) {
    showToast(errors[0], 'error');
    return;
}
```

---

## 六、反模式

### ❌ 反模式 1：Side Panel 直连 API

```javascript
// ❌ 错误：CORS 必失败
const response = await fetch('https://api.openai.com/v1/chat/completions', { ... });
```

### ❌ 反模式 2：硬编码 API Key

```javascript
// ❌ 错误：API Key 进 Git
const API_KEY = 'sk-xxxxx';
```

### ❌ 反模式 3：try-catch 吞错

```javascript
// ❌ 错误：失败静默
try {
    const text = await callAi(prompt);
    return text;
} catch (e) {
    return '';  // 用户看不到失败
}
```

---

**最后更新**：2026-06-13
**维护者**：Trae AI 助手
