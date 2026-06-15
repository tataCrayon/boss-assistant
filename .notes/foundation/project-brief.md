# 项目简介

> AI求职助手 - 一个帮助求职者分析岗位匹配度、管理求职进度的 Chrome 扩展。

---

## 一、项目概述

### 1.1 项目名称

AI求职助手

### 1.2 项目类型

Chrome 扩展（Manifest V3）

### 1.3 项目目标

帮助求职者：
- 分析简历与岗位的匹配度
- 管理求职进度（聊天记录、面试状态）
- 快速生成自荐语和回复话术
- 提高求职效率和成功率

---

## 二、核心功能

### 2.1 岗位匹配度分析

- 自动抓取 Boss直聘岗位描述（JD）
- 使用 AI 分析简历与岗位的匹配度
- 生成匹配度报告（文字版 + 卡片图）

### 2.2 求职进度管理

- 记录聊过的公司
- 跟踪沟通进度（待沟通、沟通中、已面试、已获Offer、已结束）
- 统计求职数据（总计、沟通中、已获Offer）

### 2.3 快捷输入

- 预设常用话术
- 快速插入到聊天输入框
- 支持自定义快捷语

### 2.4 AI 集成

- 支持 OpenAI 兼容 API
- 支持 Anthropic Claude API
- 支持自定义 API Base URL

---

## 三、技术栈

### 3.1 前端技术

- **HTML5**：页面结构
- **CSS3**：样式设计（内联，无框架）
- **JavaScript (ES6+)**：业务逻辑（无框架）

### 3.2 Chrome 扩展 API

- **Manifest V3**：扩展配置
- **Side Panel API**：侧边栏
- **Content Script**：页面脚本
- **Service Worker**：后台服务
- **Storage API**：数据存储

### 3.3 第三方库

- **html2canvas**：生成卡片图
- **pdf.js**：解析 PDF 文件
- **mammoth.js**：解析 Word 文件

### 3.4 AI API

- **OpenAI API**：AI 分析
- **Anthropic API**：AI 分析
- **自定义 API**：支持兼容 OpenAI 格式的 API

---

## 四、项目架构

### 4.1 模块划分

```
boss-assistant/
├── src/
│   ├── manifest.json          # 扩展配置
│   ├── background.js          # 后台服务
│   ├── content.js             # 页面脚本
│   ├── sidepanel.html         # 侧边栏 HTML
│   ├── sidepanel.js           # 侧边栏逻辑
│   ├── options.html           # 设置页 HTML
│   ├── options.js             # 设置页逻辑
│   └── lib/                   # 第三方库
│       ├── html2canvas.min.js
│       ├── pdfjs/
│       └── mammoth.min.js
├── dist/                      # 打包输出
├── task/                      # 任务文档
├── .aicoding/                 # AI 工作流
├── .ai/                       # AI 记忆
└── .notes/                    # 知识资产
```

### 4.2 数据流

```
用户操作
  │
  ├─ 侧边栏 UI (sidepanel.html)
  │   │
  │   ├─ 读取配置 (chrome.storage.sync)
  │   ├─ 调用 AI API (fetch)
  │   └─ 存储数据 (chrome.storage.local)
  │
  ├─ 页面脚本 (content.js)
  │   │
  │   ├─ 抓取 JD (DOM 操作)
  │   └─ 插入文本 (DOM 操作)
  │
  └─ 后台服务 (background.js)
      │
      ├─ 消息路由 (chrome.runtime.onMessage)
      └─ 数据同步 (chrome.storage)
```

---

## 五、设计原则

### 5.1 用户体验优先

- 简洁直观的界面
- 清晰的操作流程
- 及时的反馈提示

### 5.2 性能优化

- 最小化 DOM 操作
- 使用事件委托
- 懒加载资源

### 5.3 安全性

- 不使用外部 CDN
- 不存储敏感信息
- 最小化权限申请

### 5.4 可维护性

- 清晰的代码结构
- 统一的命名规范
- 完善的注释文档

---

## 六、项目约束

### 6.1 Chrome 扩展约束

- 必须遵循 Manifest V3 规范
- 禁止使用已废弃的 API
- 禁止使用外部 CDN

### 6.2 前端开发约束

- 不使用 React/Vue 等框架
- 所有样式内联在 HTML 中
- 侧边栏宽度固定 400px

### 6.3 AI API 集成约束

- 必须有完善的错误处理
- 必须有超时控制
- 必须有重试机制

---

## 七、项目愿景

### 7.1 短期目标

- 完善核心功能
- 优化用户体验
- 提高稳定性

### 7.2 中期目标

- 支持更多招聘平台
- 增加更多 AI 功能
- 优化性能和加载速度

### 7.3 长期目标

- 成为求职者的必备工具
- 帮助更多人找到心仪的工作
- 持续迭代和优化

---

## 八、相关资源

- [GitHub 仓库](https://github.com/your-username/boss-assistant)
- [Chrome 网上应用店](链接)
- [用户文档](链接)

---

**最后更新**：2026-06-06
**维护者**：Trae AI 助手