# 技术栈

> AI求职助手的技术栈清单和版本要求。

---

## 一、核心技术栈

### 1.1 前端技术

| 技术 | 版本 | 用途 |
|------|------|------|
| HTML5 | - | 页面结构 |
| CSS3 | - | 样式设计 |
| JavaScript | ES6+ | 业务逻辑 |

### 1.2 Chrome 扩展 API

| API | 版本 | 用途 |
|-----|------|------|
| Manifest | V3 | 扩展配置 |
| Side Panel | - | 侧边栏 |
| Content Script | - | 页面脚本 |
| Service Worker | - | 后台服务 |
| Storage | - | 数据存储 |
| Runtime | - | 消息传递 |

---

## 二、第三方库

### 2.1 html2canvas

| 属性 | 值 |
|------|-----|
| 版本 | 1.4.1 |
| 用途 | 生成卡片图 |
| 路径 | `src/lib/html2canvas.min.js` |
| 来源 | https://html2canvas.hertzen.com/ |

### 2.2 pdf.js

| 属性 | 值 |
|------|-----|
| 版本 | 3.11.174 |
| 用途 | 解析 PDF 文件 |
| 路径 | `src/lib/pdfjs/` |
| 来源 | https://mozilla.github.io/pdf.js/ |

### 2.3 mammoth.js

| 属性 | 值 |
|------|-----|
| 版本 | 1.6.0 |
| 用途 | 解析 Word 文件 |
| 路径 | `src/lib/mammoth.min.js` |
| 来源 | https://github.com/mwilliamson/mammoth.js |

---

## 三、AI API

### 3.1 OpenAI API

| 属性 | 值 |
|------|-----|
| 版本 | v1 |
| 用途 | AI 分析 |
| 文档 | https://platform.openai.com/docs/api-reference |
| 兼容性 | 支持兼容 OpenAI 格式的 API |

### 3.2 Anthropic API

| 属性 | 值 |
|------|-----|
| 版本 | v1 |
| 用途 | AI 分析 |
| 文档 | https://docs.anthropic.com/claude/reference |

---

## 四、开发工具

### 4.1 代码编辑器

- **VS Code**：推荐
- **Trae IDE**：当前使用

### 4.2 浏览器

- **Chrome**：版本 114+（支持 Manifest V3）
- **Edge**：版本 114+（支持 Manifest V3）

### 4.3 调试工具

- **Chrome DevTools**：调试扩展
- **Chrome Extensions 页面**：管理扩展

---

## 五、版本要求

### 5.1 最低要求

| 组件 | 最低版本 |
|------|---------|
| Chrome | 114 |
| Edge | 114 |
| JavaScript | ES6 |

### 5.2 推荐版本

| 组件 | 推荐版本 |
|------|---------|
| Chrome | 最新稳定版 |
| Edge | 最新稳定版 |

---

## 六、依赖管理

### 6.1 本地依赖

所有第三方库必须本地化，禁止使用外部 CDN：

```
src/lib/
├── html2canvas.min.js
├── pdfjs/
│   ├── pdf.min.js
│   └── pdf.worker.min.js
└── mammoth.min.js
```

### 6.2 依赖更新

更新第三方库时：

1. 下载最新版本
2. 替换本地文件
3. 测试功能是否正常
4. 更新本文件中的版本号

---

## 七、兼容性

### 7.1 浏览器兼容性

| 浏览器 | 版本 | 支持状态 |
|--------|------|---------|
| Chrome | 114+ | ✅ 支持 |
| Edge | 114+ | ✅ 支持 |
| Firefox | - | ❌ 不支持 |
| Safari | - | ❌ 不支持 |

### 7.2 API 兼容性

| API | Chrome | Edge |
|-----|--------|------|
| Side Panel | 114+ | 114+ |
| Service Worker | 97+ | 97+ |
| Storage API | - | - |

---

## 八、性能要求

### 8.1 加载性能

- 首次加载时间 < 2s
- 侧边栏打开时间 < 500ms
- AI 分析响应时间 < 10s

### 8.2 运行性能

- 内存占用 < 100MB
- CPU 占用 < 10%
- 不影响页面性能

---

## 九、安全要求

### 9.1 CSP 策略

```json
{
  "content_security_policy": {
    "extension_pages": "script-src 'self'; object-src 'self'"
  }
}
```

### 9.2 权限申请

```json
{
  "permissions": [
    "storage",
    "sidePanel",
    "activeTab",
    "scripting"
  ],
  "host_permissions": [
    "https://www.zhipin.com/*"
  ]
}
```

---

## 十、未来规划

### 10.1 可能引入的技术

- **TypeScript**：类型安全
- **Vite**：构建工具
- **Tailwind CSS**：样式框架（内联版本）

### 10.2 可能支持的 API

- **更多招聘平台**：拉勾、智联等
- **更多 AI 模型**：文心一言、通义千问等

---

**最后更新**：2026-06-06
**维护者**：Trae AI 助手