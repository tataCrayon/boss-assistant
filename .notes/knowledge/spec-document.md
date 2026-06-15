# AI求职助手 - 项目规格说明书 (Spec)

> **文档类型**：规格说明书
> **创建时间**：2026-06-06
> **来源**：基于 PRD 扩展
> **版本**：v1.0

---

## 一、项目概述

### 1.1 项目定位
这是一个 **Chrome 浏览器插件（Manifest V3）**，作为用户在"Boss直聘"上的求职副驾驶（Copilot）。

### 1.2 核心设计理念
- **人机协同，安全第一**：拒绝全自动挂机聊天（防止平台风控封号）
- **AI 生成/辅助 -> 人工确认并发送**的交互模式
- **渐进式引导**：用户必须先完成必要配置才能使用核心功能

### 1.3 目标用户
- 在Boss直聘平台求职的求职者
- 需要AI辅助分析岗位匹配度的用户
- 希望提高求职效率的职场人士

---

## 二、用户故事与验收标准

### 2.1 核心用户流程

```
用户安装插件
    ↓
打开插件侧边栏
    ↓
【检查配置状态】
    ├─ 未配置API Key → 显示提示 → 引导到设置页
    ├─ 未上传简历 → 显示提示 → 引导到设置页
    └─ 配置完成 → 显示"开始分析"按钮
    ↓
打开Boss直聘岗位详情页
    ↓
点击"抓取JD并分析匹配度"按钮
    ↓
【自动抓取】
    ├─ 成功 → 显示岗位信息预览
    └─ 失败 → 显示错误提示，建议刷新页面
    ↓
【AI分析】
    ├─ 成功 → 显示匹配度分析结果
    └─ 失败 → 显示错误信息
    ↓
【结果展示】
    ├─ 复制文字 → Markdown格式
    ├─ 复制卡片图 → PNG图片
    └─ 自动保存到聊天记录
```

### 2.2 用户故事

#### US-1: 配置AI服务
**作为** 求职者
**我想要** 配置AI服务的API Key和BaseURL
**以便于** 使用AI分析岗位匹配度

**验收标准：**
- [x] 可以选择API类型（OpenAI/Anthropic）
- [x] 可以输入API Key
- [x] 可以自定义API BaseURL
- [x] 可以选择模型名称
- [x] 配置保存后，侧边栏提示消失

#### US-2: 上传简历
**作为** 求职者
**我想要** 上传或输入我的简历
**以便于** AI分析岗位匹配度

**验收标准：**
- [x] 支持直接文本输入
- [x] 支持PDF文件上传和解析
- [x] 支持Word文件上传和解析
- [x] 文件上传后显示解析结果
- [x] 可以移除已上传的文件

#### US-3: 分析岗位匹配度
**作为** 求职者
**我想要** 在Boss直聘岗位页面一键分析匹配度
**以便于** 快速了解自己与岗位的匹配程度

**验收标准：**
- [x] 自动检测当前页面是否为Boss直聘
- [x] 自动抓取岗位标题、薪资、描述
- [x] 显示抓取预览（标题、薪资、字数）
- [x] AI生成匹配度分析表格
- [x] 生成自荐语总结
- [x] 显示综合匹配度百分比

#### US-4: 复制分析结果
**作为** 求职者
**我想要** 复制分析结果到剪贴板
**以便于** 发送给HR

**验收标准：**
- [x] 可以复制Markdown格式文字
- [x] 可以复制PNG格式卡片图
- [x] 卡片图包含渐变背景和样式
- [x] 可以直接粘贴到聊天框

#### US-5: 管理聊天记录
**作为** 求职者
**我想要** 查看和管理已分析的岗位记录
**以便于** 跟踪求职进度

**验收标准：**
- [x] 显示统计概览（总计/沟通中/已获Offer）
- [x] 可以按状态筛选记录
- [x] 可以修改记录状态
- [x] 可以删除单条记录
- [x] 可以清空所有记录
- [x] 可以一键打开原页面

---

## 三、技术规格

### 3.1 技术栈
| 技术 | 版本/规范 | 用途 |
|------|----------|------|
| Chrome Extension | Manifest V3 | 浏览器扩展框架 |
| Chrome APIs | sidePanel, tabs, scripting, storage | 核心功能API |
| UI框架 | Tailwind CSS (内联样式) | 样式设计 |
| 图片生成 | html2canvas (本地版本) | HTML转PNG |
| PDF解析 | pdf.js | PDF文件解析 |
| Word解析 | mammoth.js | Word文件解析 |
| AI接入 | OpenAI/Anthropic API | 大模型调用 |

### 3.2 文件结构
```
boss-assistant/
├── src/                      # 源代码目录
│   ├── manifest.json         # 扩展配置文件
│   ├── background.js         # Service Worker
│   ├── content.js           # 内容脚本
│   ├── sidepanel.html       # 侧边栏界面
│   ├── sidepanel.js         # 侧边栏逻辑
│   ├── options.html          # 配置页
│   ├── options.js           # 配置页逻辑
│   ├── chat-history.js       # 聊天记录模块
│   ├── icons/                # 图标资源
│   │   ├── icon16.png
│   │   ├── icon32.png
│   │   ├── icon48.png
│   │   └── icon128.png
│   └── lib/                  # 第三方库
│       ├── html2canvas.min.js
│       ├── pdfjs/
│       │   ├── pdf.min.js
│       │   └── pdf.worker.min.js
│       └── mammoth.min.js
├── dist/                     # 打包输出目录
├── task/                     # 任务文档目录
│   ├── spec.md              # 本规格说明书
│   ├── task.md              # 原始需求文档
│   ├── check-report.md      # 功能检查报告
│   ├── issues.md            # 问题修复记录
│   └── iterations.md        # 迭代记录
└── generate-icons.ps1       # 图标生成脚本
```

### 3.3 数据结构

#### 3.3.1 用户配置 (chrome.storage.sync)
```javascript
{
  resume: string,           // 简历文本
  apiType: 'openai' | 'anthropic',  // API类型
  apiKey: string,           // API密钥
  apiUrl: string,           // API地址
  modelName: string,        // 模型名称
  quickPhrases: Array<{     // 快捷语列表
    label: string,          // 标签
    text: string            // 内容
  }>
}
```

#### 3.3.2 聊天记录 (chrome.storage.local)
```javascript
{
  chatHistory: Array<{
    id: string,             // 唯一标识
    jobId: string,          // 岗位ID
    jobTitle: string,       // 岗位名称
    salary: string,         // 薪资
    companyName: string,    // 公司名称
    companyId: string,      // 公司ID
    url: string,            // 页面URL
    status: string,         // 状态
    matchScore: number,     // 匹配度
    aiSummary: string,      // AI总结
    aiNotes: string,        // AI笔记
    keyPoints: string[],    // 关键点
    nextAction: string,     // 下一步行动
    notes: string,          // 用户备注
    createdAt: timestamp,   // 创建时间
    updatedAt: timestamp,   // 更新时间
    lastChatAt: timestamp   // 最后聊天时间
  }>
}
```

### 3.4 API规格

#### 3.4.1 OpenAI兼容格式
```javascript
POST {apiUrl}
Headers: {
  'Content-Type': 'application/json',
  'Authorization': 'Bearer {apiKey}'
}
Body: {
  model: string,
  messages: [
    { role: 'system', content: string },
    { role: 'user', content: string }
  ],
  temperature: 0.7,
  max_tokens: 4096
}
```

#### 3.4.2 Anthropic格式
```javascript
POST {apiUrl}
Headers: {
  'Content-Type': 'application/json',
  'x-api-key': {apiKey},
  'anthropic-version': '2023-06-01'
}
Body: {
  model: string,
  messages: [
    { role: 'user', content: string }
  ],
  system: string,
  max_tokens: 4096
}
```

---

## 四、界面设计规格

### 4.1 侧边栏布局
```
┌─────────────────────────────┐
│  🐱 Boss直聘求职 AI 助手      │
├─────────────────────────────┤
│  [岗位匹配] [快捷输入] [记录]  │
├─────────────────────────────┤
│  【配置提示横幅】(如未配置)    │
│  【页面状态提示】             │
│  【JD预览卡片】(抓取后显示)    │
│  【开始分析按钮】             │
│  【分析结果区域】             │
│  【操作按钮组】               │
└─────────────────────────────┘
```

### 4.2 配置页布局
```
┌─────────────────────────────┐
│  ⚙️ 设置                     │
├─────────────────────────────┤
│  📄 简历配置                 │
│  ├─ 文件上传区域             │
│  └─ 文本输入区域             │
├─────────────────────────────┤
│  🤖 AI 配置                  │
│  ├─ API类型选择              │
│  ├─ API Key输入              │
│  ├─ Base URL输入             │
│  └─ 模型选择                 │
├─────────────────────────────┤
│  ⚡ 快捷语配置                │
│  └─ 快捷语列表               │
└─────────────────────────────┘
```

### 4.3 视觉设计原则
- **配色**：主色调为紫色渐变 (#667eea → #764ba2)
- **圆角**：统一使用 8px/12px/16px 圆角
- **阴影**：使用柔和的阴影提升层次感
- **图标**：使用SVG图标，保持清晰度
- **动效**：使用CSS transition实现平滑过渡

---

## 五、质量保证

### 5.1 功能测试清单

#### 配置测试
- [x] 未配置时显示提示横幅
- [x] 配置API Key后横幅消失
- [x] 上传简历后横幅消失
- [x] 配置持久化保存

#### 页面检测测试
- [x] 非Boss直聘页面显示提示
- [x] Boss直聘页面显示成功状态
- [x] 页面URL正确识别

#### JD抓取测试
- [x] 岗位标题正确抓取
- [x] 薪资信息正确抓取
- [x] 岗位描述正确抓取
- [x] 多种页面结构兼容

#### AI分析测试
- [x] OpenAI API调用成功
- [x] Anthropic API调用成功
- [x] Markdown正确渲染
- [x] 匹配度百分比提取

#### 结果复制测试
- [x] 文字复制成功
- [x] 图片复制成功
- [x] 图片样式正确

#### 聊天记录测试
- [x] 记录自动保存
- [x] 状态修改成功
- [x] 记录删除成功
- [x] 筛选功能正常

### 5.2 兼容性测试
- [x] Chrome 最新版
- [x] Edge 最新版
- [x] 不同Boss直聘页面版本

### 5.3 性能测试
- [x] 插件加载时间 < 1s
- [x] JD抓取时间 < 500ms
- [x] AI响应时间 < 10s (取决于API)
- [x] 图片生成时间 < 2s

---

## 六、发布清单

### 6.1 发布前检查
- [x] 所有功能测试通过
- [x] 无console错误
- [x] 图标资源完整
- [x] manifest.json配置正确
- [x] CSP策略合规
- [x] 敏感信息未硬编码

### 6.2 打包步骤
1. 清理dist目录
2. 复制src目录到dist
3. 压缩dist目录为.zip
4. 上传到Chrome Web Store

### 6.3 版本管理
- 版本号格式：MAJOR.MINOR.PATCH
- MAJOR：重大功能变更
- MINOR：新功能添加
- PATCH：问题修复

---

## 七、风险与限制

### 7.1 已知限制
1. Boss直聘页面结构可能变化，需要持续维护选择器
2. 图片复制功能依赖浏览器Clipboard API支持
3. PDF/Word解析可能不完美，建议用户检查结果

### 7.2 风险缓解
1. 使用多种选择器策略提高兼容性
2. 提供降级方案（下载图片）
3. 提示用户检查解析结果

### 7.3 安全考虑
1. API Key存储在chrome.storage.sync，已加密
2. 不收集用户隐私数据
3. 不自动发送消息，防止封号
4. CSP策略防止XSS攻击

---

## 八、相关文档

- [prd-original.md](./prd-original.md) - 原始需求文档
- [.ai/memories/issues-log.md](../../.ai/memories/issues-log.md) - 问题修复记录
- [.notes/analysis/iterations-log.md](../../.notes/analysis/iterations-log.md) - 迭代记录

---

**最后更新**：2026-06-06
**维护者**：Trae AI 助手