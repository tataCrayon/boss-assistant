# Chrome Storage 范本

> 配置数据 vs 业务数据的存储策略。

---

## 一、存储类型选型

| 数据类型 | 存储位置 | 配额 | 适用场景 |
|---------|---------|------|---------|
| **API Key / URL / Model** | `chrome.storage.sync` | 8KB | 跨设备同步 |
| **简历原文** | `chrome.storage.local` | 5MB | 仅本机（大文本） |
| **求职进度** | `chrome.storage.local` | 5MB | 频繁读写 |
| **快捷语** | `chrome.storage.sync` | 8KB | 跨设备同步 |
| **设置（主题等）** | `chrome.storage.sync` | 8KB | 跨设备同步 |

**核心原则**：
- 配置类（轻量、跨设备）→ `sync`
- 业务类（大量、本机）→ `local`

---

## 二、统一读写范本

```javascript
// src/storage.js
const SYNC_KEYS = ['apiKey', 'apiUrl', 'modelName', 'shortcuts', 'theme'];
const LOCAL_KEYS = ['resume', 'progress', 'recommendScore'];

async function getStorage(useSync = false) {
    const api = useSync ? chrome.storage.sync : chrome.storage.local;
    const keys = useSync ? SYNC_KEYS : LOCAL_KEYS;
    return new Promise((resolve) => {
        api.get(keys, resolve);
    });
}

async function setStorage(data, useSync = false) {
    const api = useSync ? chrome.storage.sync : chrome.storage.local;
    return new Promise((resolve, reject) => {
        api.set(data, () => {
            if (chrome.runtime.lastError) {
                reject(new Error(chrome.runtime.lastError.message));
            } else {
                resolve();
            }
        });
    });
}
```

---

## 三、加载配置范本

```javascript
async function loadConfig() {
    const defaults = {
        apiKey: '',
        apiUrl: 'https://api.openai.com/v1/chat/completions',
        modelName: 'gpt-4o-mini',
        provider: 'openai',
    };
    const stored = await chrome.storage.sync.get(defaults);
    return { ...defaults, ...stored };
}
```

---

## 四、保存范本

```javascript
async function saveConfig(config) {
    // 验证
    if (!config.apiKey) throw new Error('API Key 不能为空');

    // 清理：sync 存储限额 8KB，超长会抛错
    const cleanConfig = {
        apiKey: config.apiKey,
        apiUrl: config.apiUrl,
        modelName: config.modelName,
        provider: config.provider,
    };

    await chrome.storage.sync.set(cleanConfig);
}
```

---

## 五、监听变更

```javascript
chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === 'sync' && changes.apiKey) {
        console.log('API Key 已更新');
    }
    if (areaName === 'local' && changes.resume) {
        // 重新加载简历
    }
});
```

---

## 六、Quota 防护

```javascript
async function safeSetLocal(data) {
    // 计算 JSON 长度（粗略）
    const size = JSON.stringify(data).length;
    if (size > 5 * 1024 * 1024 * 0.9) {  // 5MB × 90% 警戒线
        throw new Error('存储即将超限，请清理求职进度');
    }
    await chrome.storage.local.set(data);
}
```

---

## 七、反模式

### ❌ 反模式 1：简历存 sync

```javascript
// ❌ 错误：简历 10KB 容易超 sync 限额（8KB）
await chrome.storage.sync.set({ resume: longText });
```

### ❌ 反模式 2：忘默认值

```javascript
// ❌ 错误：undefined 导致后续报错
const apiKey = (await chrome.storage.sync.get('apiKey')).apiKey;
callAi(apiKey);  // apiKey 可能 undefined
```

### ❌ 反模式 3：忘错误处理

```javascript
// ❌ 错误：写入失败静默
chrome.storage.local.set({ resume: text });
// 后续读不到数据时不知道原因
```

---

**最后更新**：2026-06-13
**维护者**：Trae AI 助手
