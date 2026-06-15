# 系统架构

> AI求职助手的系统架构和模块划分。

---

## 一、架构概览

### 1.1 整体架构

```
┌─────────────────────────────────────────────────────────┐
│                     用户界面层                            │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  │
│  │  Side Panel  │  │   Options    │  │  Content     │  │
│  │  (侧边栏)     │  │   (设置页)    │  │  Script      │  │
│  └──────────────┘  └──────────────┘  └──────────────┘  │
└─────────────────────────────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────┐
│                     业务逻辑层                            │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  │
│  │  JD 抓取      │  │  AI 分析      │  │  数据管理     │  │
│  └──────────────┘  └──────────────┘  └──────────────┘  │
└─────────────────────────────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────┐
│                     数据存储层                            │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  │
│  │  chrome.     │  │  chrome.     │  │  chrome.     │  │
│  │  storage.    │  │  storage.    │  │  runtime.    │  │
│  │  sync        │  │  local       │  │  sendMessage │  │
│  └──────────────┘  └──────────────┘  └──────────────┘  │
└─────────────────────────────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────┐
│                     外部服务层                            │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  │
│  │  OpenAI API  │  │  Anthropic   │  │  Boss直聘     │  │
│  │              │  │  API         │  │  页面         │  │
│  └──────────────┘  └──────────────┘  └──────────────┘  │
└─────────────────────────────────────────────────────────┘
```

---

## 二、模块划分

### 2.1 Side Panel（侧边栏）

**文件**：`sidepanel.html`, `sidepanel.js`

**职责**：
- 显示主界面
- 处理用户交互
- 调用业务逻辑
- 展示分析结果

**核心功能**：
- 岗位匹配度分析
- 求职进度管理
- 快捷输入

### 2.2 Options（设置页）

**文件**：`options.html`, `options.js`

**职责**：
- 配置 API 设置
- 上传简历
- 管理快捷语

**核心功能**：
- API 配置
- 简历上传
- 快捷语管理

### 2.3 Content Script（页面脚本）

**文件**：`content.js`

**职责**：
- 抓取岗位信息
- 插入文本到输入框
- 监听页面变化

**核心功能**：
- JD 抓取
- 文本插入

### 2.4 Background（后台服务）

**文件**：`background.js`

**职责**：
- 消息路由
- 数据同步
- 扩展生命周期管理

**核心功能**：
- 消息传递
- 数据存储

---

## 三、数据流

### 3.1 岗位匹配度分析流程

```
用户点击"抓取JD并分析"
  │
  ├─ [Side Panel] 发送消息到 Content Script
  │   chrome.runtime.sendMessage({ action: 'fetchJd' })
  │
  ├─ [Content Script] 抓取 JD
  │   DOM 操作 → 提取岗位信息
  │
  ├─ [Content Script] 返回 JD
  │   chrome.runtime.sendMessage({ action: 'jdResult', data: jd })
  │
  ├─ [Side Panel] 调用 AI 分析
  │   fetch(apiUrl, { body: { resume, jd } })
  │
  ├─ [AI API] 返回分析结果
  │   { matchScore, analysis, suggestions }
  │
  ├─ [Side Panel] 展示结果
  │   渲染卡片 → 显示匹配度
  │
  └─ [Side Panel] 保存记录
      chrome.storage.local.set({ history: [...] })
```

### 3.2 快捷输入流程

```
用户点击快捷语
  │
  ├─ [Side Panel] 发送消息到 Content Script
  │   chrome.runtime.sendMessage({ action: 'insertText', text: '...' })
  │
  ├─ [Content Script] 插入文本
  │   找到输入框 → 设置 value → 触发 input 事件
  │
  └─ [Content Script] 返回结果
      chrome.runtime.sendMessage({ action: 'insertResult', success: true })
```

---

## 四、数据存储

### 4.1 chrome.storage.sync（同步存储）

存储用户配置，跨设备同步：

```javascript
{
  apiKey: 'sk-xxx',
  apiUrl: 'https://api.openai.com/v1/chat/completions',
  modelName: 'gpt-3.5-turbo',
  apiType: 'openai',
  resume: '简历内容...',
  quickPhrases: [
    { label: '自荐语1', text: '...' },
    { label: '自荐语2', text: '...' }
  ]
}
```

### 4.2 chrome.storage.local（本地存储）

存储聊天记录，仅本地保存：

```javascript
{
  history: [
    {
      id: 'uuid',
      company: '公司名',
      position: '岗位名',
      status: '沟通中',
      matchScore: 85,
      lastContact: '2026-06-06',
      messages: [...]
    }
  ]
}
```

---

## 五、消息传递

### 5.1 消息类型

| 消息类型 | 发送方 | 接收方 | 数据 |
|---------|--------|--------|------|
| `fetchJd` | Side Panel | Content Script | - |
| `jdResult` | Content Script | Side Panel | `{ jd: string }` |
| `insertText` | Side Panel | Content Script | `{ text: string }` |
| `insertResult` | Content Script | Side Panel | `{ success: boolean }` |
| `saveHistory` | Side Panel | Background | `{ history: array }` |

### 5.2 消息格式

```javascript
// 发送消息
chrome.runtime.sendMessage(
  { action: 'fetchJd' },
  (response) => {
    if (chrome.runtime.lastError) {
      console.error(chrome.runtime.lastError);
      return;
    }
    // 处理响应
  }
);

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

## 六、扩展生命周期

### 6.1 安装

```
用户安装扩展
  │
  ├─ [Background] onInstalled 事件触发
  │
  ├─ 初始化默认配置
  │   chrome.storage.sync.set(defaults)
  │
  └─ 打开欢迎页
      chrome.tabs.create({ url: 'options.html' })
```

### 6.2 启动

```
用户打开侧边栏
  │
  ├─ [Side Panel] 加载 HTML
  │
  ├─ [Side Panel] 加载 JS
  │
  ├─ [Side Panel] 读取配置
  │   chrome.storage.sync.get(['apiKey', 'resume', ...])
  │
  └─ [Side Panel] 渲染界面
```

### 6.3 更新

```
扩展更新
  │
  ├─ [Background] onInstalled 事件触发
  │
  ├─ 检查版本变化
  │
  ├─ 迁移数据（如有）
  │
  └─ 显示更新提示
```

---

## 七、安全架构

### 7.1 CSP 策略

```json
{
  "content_security_policy": {
    "extension_pages": "script-src 'self'; object-src 'self'"
  }
}
```

**禁止**：
- 外部脚本
- `eval()`
- `new Function()`

### 7.2 权限最小化

只申请必要的权限：

```json
{
  "permissions": [
    "storage",      // 数据存储
    "sidePanel",    // 侧边栏
    "activeTab",    // 当前标签页
    "scripting"     // 脚本注入
  ],
  "host_permissions": [
    "https://www.zhipin.com/*"  // 只访问 Boss直聘
  ]
}
```

---

## 八、性能优化

### 8.1 懒加载

- 第三方库按需加载
- 图片懒加载

### 8.2 事件委托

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

### 8.3 缓存策略

- 配置缓存到 chrome.storage.sync
- JD 分析结果缓存到 chrome.storage.local

---

## 九、扩展性

### 9.1 支持更多招聘平台

通过配置支持不同平台：

```javascript
const platforms = {
  zhipin: {
    name: 'Boss直聘',
    url: 'https://www.zhipin.com/*',
    selectors: { /* 选择器 */ }
  },
  lagou: {
    name: '拉勾',
    url: 'https://www.lagou.com/*',
    selectors: { /* 选择器 */ }
  }
};
```

### 9.2 支持更多 AI 模型

通过配置支持不同 AI 模型：

```javascript
const aiModels = {
  openai: {
    name: 'OpenAI',
    apiUrl: 'https://api.openai.com/v1/chat/completions',
    format: 'openai'
  },
  anthropic: {
    name: 'Anthropic',
    apiUrl: 'https://api.anthropic.com/v1/messages',
    format: 'anthropic'
  }
};
```

---

**最后更新**：2026-06-06
**维护者**：Trae AI 助手