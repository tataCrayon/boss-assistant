# Boss直聘求职助手 - 编码标准

> 本文档定义项目的编码规范和自查清单，确保代码质量和可维护性。

---

## 一、命名规范

### 1.1 文件命名

| 类型 | 规范 | 示例 |
|------|------|------|
| HTML 文件 | 小写 + 连字符 | `sidepanel.html`, `options.html` |
| JavaScript 文件 | 小写 + 连字符 | `sidepanel.js`, `background.js` |
| CSS 文件（如有） | 小写 + 连字符 | `styles.css` |
| 配置文件 | 小写 + 连字符 | `manifest.json` |

### 1.2 变量命名

| 类型 | 规范 | 正例 | 反例 |
|------|------|------|------|
| 常量 | 大写下划线 | `MAX_RETRY_COUNT` | `maxRetryCount` |
| DOM 元素引用 | 小驼峰 + dom 前缀 | `dom.btnAnalyze` | `button`, `analyzeBtn` |
| 函数 | 小驼峰 | `getUserConfig()` | `get_user_config()` |
| 类名 | 大驼峰 | `ChatHistoryManager` | `chatHistoryManager` |
| 私有方法 | 下划线前缀 | `_parseMarkdown()` | `parseMarkdown()` |

### 1.3 ID 和 Class 命名

- **HTML ID**：小写 + 连字符（kebab-case）
  ```html
  <button id="btn-analyze">分析</button>
  <div id="setup-banner"></div>
  ```

- **HTML Class**：小写 + 连字符（kebab-case）
  ```html
  <div class="card p-4 mb-4"></div>
  <button class="btn-primary"></button>
  ```

---

## 二、代码组织

### 2.1 文件结构

每个 JavaScript 文件按以下顺序组织：

```javascript
/**
 * 文件描述
 *
 * 负责：
 *   1. 功能1
 *   2. 功能2
 *   3. 功能3
 */

// ============================================================
//  全局状态
// ============================================================

const state = {
    // 状态定义
};

// ============================================================
//  DOM 引用
// ============================================================

const $ = (id) => document.getElementById(id);

const dom = {
    // DOM 元素引用
};

// ============================================================
//  工具函数
// ============================================================

function utility1() {
    // 实现
}

// ============================================================
//  核心逻辑
// ============================================================

function coreLogic1() {
    // 实现
}

// ============================================================
//  事件监听
// ============================================================

dom.btnAnalyze.addEventListener('click', handleAnalyze);

// ============================================================
//  初始化
// ============================================================

async function init() {
    // 初始化逻辑
}

init();
```

### 2.2 CSS 组织

所有样式内联在 HTML 的 `<style>` 标签中，按以下顺序组织：

```css
/* 1. CSS 变量定义 */
:root {
    --primary-color: #6366f1;
    --radius-md: 12px;
}

/* 2. 基础重置 */
*,::before,::after{box-sizing:border-box}

/* 3. 布局类 */
.flex{display:flex}
.grid{display:grid}

/* 4. 间距类 */
.p-4{padding:1rem}
.mt-4{margin-top:1rem}

/* 5. 排版类 */
.text-sm{font-size:.875rem}
.font-bold{font-weight:700}

/* 6. 颜色类 */
.bg-white{background-color:#fff}
.text-gray-600{color:#4b5563}

/* 7. 组件类 */
.card{background:#fff;border-radius:16px}
.btn-primary{background:linear-gradient(135deg,#6366f1 0%,#8b5cf6 100%)}

/* 8. 动画 */
@keyframes spin{to{transform:rotate(360deg)}}
```

---

## 三、编码自查十问

在提交代码前，必须回答以下 10 个问题：

1. **命名是否自解释？**
   - 变量名、函数名是否清晰表达其用途？
   - 是否避免使用 `a`, `b`, `temp` 等无意义名称？

2. **函数是否单一职责？**
   - 一个函数是否只做一件事？
   - 函数长度是否超过 50 行？（超过则拆分）

3. **是否有重复代码？**
   - 是否有超过 3 次重复的逻辑？（提取为函数）
   - 是否有重复的样式定义？（提取为 class）

4. **错误处理是否完善？**
   - 所有异步操作是否有 try-catch？
   - 所有 API 调用是否有错误提示？

5. **是否有魔法数字？**
   - 硬编码的数字是否提取为常量？
   - 例如：`setTimeout(callback, 2000)` → `const TIMEOUT_MS = 2000`

6. **DOM 操作是否优化？**
   - 是否频繁操作 DOM？（考虑批量更新）
   - 是否使用事件委托减少监听器？

7. **注释是否必要？**
   - 代码本身是否足够清晰？
   - 注释是否解释"为什么"而非"是什么"？

8. **兼容性是否考虑？**
   - 是否使用了浏览器不支持的 API？
   - 是否添加了必要的 polyfill？

9. **性能是否优化？**
   - 是否有不必要的计算或渲染？
   - 是否使用了防抖/节流？

10. **测试是否覆盖？**
    - 核心逻辑是否有测试？
    - 边界情况是否处理？

---

## 四、Chrome 扩展特定规范

### 4.1 Manifest V3 规范

- ✅ 使用 Service Worker 替代 Background Page
- ✅ 使用声明式 API（declarativeContent）
- ✅ CSP 策略禁止 `eval()` 和 `new Function()`
- ❌ 禁止使用 `chrome.extension.getBackgroundPage()`
- ❌ 禁止使用远程代码（CDN）

### 4.2 权限申请

```json
{
  "permissions": [
    "storage",        // 本地存储
    "sidePanel",      // 侧边栏
    "activeTab",      // 当前标签页
    "scripting"       // 脚本注入
  ],
  "host_permissions": [
    "https://www.zhipin.com/*"  // 只申请必要的域名
  ]
}
```

### 4.3 消息传递

使用 `chrome.runtime.sendMessage` 和 `chrome.runtime.onMessage`：

```javascript
// 发送消息
chrome.runtime.sendMessage({ action: 'fetchJd' }, (response) => {
    if (chrome.runtime.lastError) {
        console.error(chrome.runtime.lastError);
        return;
    }
    // 处理响应
});

// 接收消息
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'fetchJd') {
        // 处理请求
        sendResponse({ success: true, data: result });
        return true; // 异步响应
    }
});
```

---

## 五、UI/UX 规范

### 5.1 设计系统

- **主色调**：紫色渐变 `#6366f1` → `#8b5cf6`
- **圆角规范**：8px / 12px / 16px / 20px
- **阴影规范**：sm / md / lg / xl
- **间距规范**：4px 基数（4, 8, 12, 16, 20, 24, 32）

### 5.2 响应式设计

侧边栏宽度固定 400px，所有 UI 必须适配：

```css
.sidepanel {
    width: 400px;
    min-height: 600px;
}

/* 内容区域可滚动 */
.content {
    overflow-y: auto;
    max-height: calc(100vh - 120px);
}
```

### 5.3 交互反馈

- **按钮状态**：normal / hover / active / disabled
- **加载状态**：显示 loading 动画
- **错误提示**：使用 Toast 消息
- **成功提示**：使用 Toast 消息

---

## 六、AI API 集成规范

### 6.1 错误处理

```javascript
async function callAiApi(config, prompt) {
    try {
        const response = await fetch(config.apiUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${config.apiKey}`,
            },
            body: JSON.stringify({
                model: config.modelName,
                messages: [{ role: 'user', content: prompt }],
            }),
        });

        if (!response.ok) {
            const errorBody = await response.text();
            throw new Error(`API 请求失败 (${response.status}): ${errorBody}`);
        }

        const data = await response.json();
        return data.choices[0].message.content;
    } catch (error) {
        console.error('AI API 调用失败:', error);
        showToast('AI 分析失败，请重试', 'error');
        throw error;
    }
}
```

### 6.2 重试机制

```javascript
async function callWithRetry(fn, maxRetries = 3) {
    for (let i = 0; i < maxRetries; i++) {
        try {
            return await fn();
        } catch (error) {
            if (i === maxRetries - 1) throw error;
            await new Promise(resolve => setTimeout(resolve, 1000 * (i + 1)));
        }
    }
}
```

---

## 七、性能优化

### 7.1 DOM 操作优化

```javascript
// ❌ 错误：频繁操作 DOM
for (let i = 0; i < 100; i++) {
    document.body.appendChild(createElement(i));
}

// ✅ 正确：使用 DocumentFragment
const fragment = document.createDocumentFragment();
for (let i = 0; i < 100; i++) {
    fragment.appendChild(createElement(i));
}
document.body.appendChild(fragment);
```

### 7.2 事件委托

```javascript
// ❌ 错误：为每个元素添加监听器
items.forEach(item => {
    item.addEventListener('click', handleClick);
});

// ✅ 正确：使用事件委托
container.addEventListener('click', (e) => {
    if (e.target.matches('.item')) {
        handleClick(e);
    }
});
```

---

## 八、安全规范

### 8.1 XSS 防护

```javascript
// ❌ 错误：直接插入 HTML
element.innerHTML = userInput;

// ✅ 正确：转义 HTML
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}
element.innerHTML = escapeHtml(userInput);
```

### 8.2 敏感信息保护

- ❌ 禁止在代码中硬编码 API Key
- ✅ 使用 `chrome.storage.sync` 存储敏感信息
- ✅ API Key 使用 password 类型输入框

---

## 九、版本控制

### 9.1 Commit 规范

```
<type>(<scope>): <subject>

<body>

<footer>
```

**Type 类型**：
- `feat`: 新功能
- `fix`: 修复 Bug
- `refactor`: 重构
- `style`: 样式调整
- `docs`: 文档更新
- `test`: 测试相关
- `chore`: 构建/工具链

**示例**：
```
feat(sidepanel): 添加岗位匹配度分析功能

- 实现 JD 抓取逻辑
- 集成 AI API 分析匹配度
- 添加结果展示和复制功能

Closes #1
```

---

## 十、文档规范

### 10.1 代码注释

```javascript
/**
 * 获取用户配置
 *
 * @returns {Promise<Object>} 用户配置对象
 */
async function getUserConfig() {
    const defaults = {
        resume: '',
        apiKey: '',
        // ...
    };
    const result = await chrome.storage.sync.get(defaults);
    return { ...defaults, ...result };
}
```

### 10.2 README 更新

每次重大功能更新后，更新 README.md：
- 添加新功能说明
- 更新使用指南
- 更新截图（如有）

---

## 附录：常用工具函数

```javascript
/**
 * 显示 Toast 提示
 */
function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = `toast-show toast-${type}`;
    setTimeout(() => {
        toast.classList.remove('toast-show');
    }, 2000);
}

/**
 * 格式化文件大小
 */
function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

/**
 * 防抖函数
 */
function debounce(fn, delay) {
    let timer = null;
    return function(...args) {
        clearTimeout(timer);
        timer = setTimeout(() => fn.apply(this, args), delay);
    };
}

/**
 * 节流函数
 */
function throttle(fn, delay) {
    let lastTime = 0;
    return function(...args) {
        const now = Date.now();
        if (now - lastTime >= delay) {
            fn.apply(this, args);
            lastTime = now;
        }
    };
}
```

---

**最后更新**：2026-06-06
**维护者**：Trae AI 助手