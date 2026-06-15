---
name: architecture-guard
version: 1.0.0
description: "架构合规性检查。新建文件或跨模块修改时，提供模块归属判定、依赖方向校验和设计模式合规检查，自动搜索现有实现作为范本。"
---

# Architecture Guard（架构守卫）

> **执行目标**：以架构合规性为首要目标审视代码结构，优先检查模块边界和依赖方向。
> 不仅检查"是否符合架构规范"，更要评估**"设计是否优雅"**。
> 参考范本时要**批判性继承**——范本本身可能存在坏味道，应识别并改进，而非盲目复制。

> **核心定位**：事前约束。在代码修改/创建之前，帮助 AI 判断"改哪里、怎么改才符合架构"，并找到现有的类似实现作为范本。
> **触发方式**：**询问式触发**。AI 感知到当前任务可能需要架构守卫时，先向用户输出建议并询问是否执行，用户确认后才执行完整检查。
> **与 change-impact-analyzer 的关系**：互补而非替代。architecture-guard 管"应该改哪里、怎么改"（事前），change-impact-analyzer 管"改了会影响什么"（事中）——本项目无后者，code-concept-tracer 的调用链追踪可部分替代。

---

## 一、感知与询问机制

### 1.1 何时应该感知到需要架构守卫？

AI 在规划代码修改方案时，如果发现以下任一信号，应主动向用户询问：

| 信号 | 说明 |
|------|------|
| **新建源文件** | 需要判定文件应该放在哪个模块、哪个包/目录路径下 |
| **跨模块修改**（≥2 个模块的文件） | 需要校验依赖方向是否合法 |
| **涉及扩展点/插件模式** | 新增/修改扩展点接口或实现 |
| **不确定代码放哪** | AI 自身对模块归属拿不准时 |
| **新增设计模式实例** | 新增 Rule、Strategy、Handler 等模式化组件 |

### 1.2 询问模板

当感知到上述信号时，AI 应输出以下询问（可根据场景裁剪）：

```
🏗️ 架构守卫提示：当前任务涉及 [新建文件 / 跨模块修改 / 扩展点变更]，建议执行架构守卫检查：
- 📍 模块归属判定（确认文件放在正确的模块）
- 🔗 依赖方向校验（确保不产生反向依赖）
- 📐 设计模式合规（确认符合项目架构模式）
- 📋 范本参考（搜索类似业务的现有实现作为参考）

是否执行？(Y/跳过)
```

用户确认后，按下方流程执行。用户选择跳过则直接进入代码编辑。

---

## 二、模块归属判定

### 2.1 模块职责矩阵（AI求职助手 / Chrome 扩展）

| 代码职责 | 目标模块 | 典型路径 |
|---------|---------|---------|
| **Sidepanel UI（侧边栏 400px 界面）** | sidepanel | `src/sidepanel.html` + `src/sidepanel.js` + `src/styles/*` |
| **Options 页（设置）** | options | `src/options.html` + `src/options.js` |
| **Popup 弹窗** | popup | `src/popup.html` + `src/popup.js` |
| **Content Script（Boss 页面注入）** | content | `src/content.js` |
| **Background Service Worker** | background | `src/background.js` |
| **跨模块消息路由** | background | `src/background.js`（统一中转） |
| **AI Provider 抽象** | lib | `src/lib/ai-provider.js`（多 Provider 切换） |
| **数据存储** | lib | `src/lib/storage.js`（chrome.storage 封装） |
| **DOM 选择器稳定性兜底** | lib | `src/lib/selectors.js`（15+ 回退选择器） |
| **Prompt 模板与评分** | lib | `src/prompt-store.js` |
| **UI 设计系统（tokens / components）** | styles | `src/styles/tokens.css` + `src/styles/components.css` |
| **manifest 声明** | root | `manifest.json`（项目根） |

### 2.2 判定流程

```
收到"新建文件"请求
    ↓
问自己：这个类/文件的职责是什么？
    ↓
查上方矩阵 → 确定目标模块
    ↓
查目标模块中同域的现有文件 → 确认包路径和命名规范
    ↓
输出判定结果
```

### 2.3 判定结果模板

```
📍 模块归属判定：
- 代码职责：[如：AI Provider 抽象层]
- 目标模块：lib
- 目标路径：src/lib/ai-provider.js
- 命名建议：ai-provider.js（kebab-case）
- 参考范本：src/lib/storage.js（同模块同域的现有封装）
```

---

## 三、依赖方向校验

### 3.1 合法依赖方向（Chrome 扩展 + AI求职助手）

```
sidepanel / options / popup（UI 层）
    ↓ 可以依赖
lib（公共库：storage / ai-provider / selectors / prompt-store）
    ↓ 可以依赖
content script / background（系统级层）
    ↓ 可以依赖
chrome.* API（浏览器底层）
```

### 3.2 违规依赖检测

以下依赖方向**严格禁止**：

| 违规类型 | 示例 | 正确做法 |
|---------|------|---------|
| lib 依赖 sidepanel | `lib/storage.js` import `sidepanel.js` 的工具函数 | 工具函数下沉到 lib |
| content 依赖 sidepanel | `content.js` import `sidepanel.js` | 反向依赖，破环消息传递边界 |
| background 依赖 sidepanel DOM | `background.js` 直接 `document.getElementById` | 跨模块只通过 `chrome.runtime.sendMessage` 通信 |
| UI 跨模块耦合 | sidepanel 直接 import options 的函数 | 通过 lib 共享 |
| 引用外部 CDN | `<script src="https://cdn.example.com/...">` | 违反 CSP，必须本地化 |

### 3.3 校验方法

检查修改计划中的 `import` / `require` / 脚本引用 / 消息传递方向，确认：
1. 每个文件的依赖只引用**同层或下层**模块
2. 不存在上述违规依赖表中的任何模式
3. 跨模块通信只通过 `chrome.runtime.sendMessage`（不进 context script DOM）

---

## 四、设计模式合规检查

### 4.1 模式识别与合规

当新增功能时，根据功能类型判断应使用的模式：

| 功能类型 | 应使用的模式 | 违规信号 |
|---------|------------|---------|
| **AI 多 Provider 切换** | Strategy（接口 + 多实现）+ Factory | 在调用处 if-else 写死 provider 切换 |
| **DOM 抓取（不稳定 class）** | Selector Fallback Chain（15+ 回退 + 启发式） | 直接 `querySelector('.job-card')` 单一选择器 |
| **消息路由** | Message Router（`chrome.runtime.onMessage` 中转） | 多个模块直接互相 sendMessage |
| **状态持久化** | Storage Wrapper（统一封装 chrome.storage） | 在业务代码里直接调 `chrome.storage.sync.set` |
| **Toast 通知** | Singleton（全局唯一 toast 实例） | 每次创建新 toast 元素 |
| **卡片生成** | Template + 临时 fixed 定位截图 | 离屏 -9999px（截图为空）+ 长期 fixed（破坏布局） |
| **AI Prompt 模板** | Prompt Registry（key → 模板 + 评分） | 字符串硬编码 |

### 4.2 合规检查输出

```
📐 设计模式合规：
- 功能类型：[如：新增 AI Provider 接入]
- 应使用模式：Strategy + Factory
- 合规状态：✅ 符合 / ⚠️ 建议调整
- 调整建议：[如有]
```

---

## 五、范本参考（核心能力）

这是本 Skill 最重要的能力之一：**自动搜索项目中类似业务的现有实现，作为新代码的设计参考**。

### 5.1 范本搜索策略

根据当前任务的业务域和代码类型，按以下优先级搜索范本：

| 优先级 | 搜索范围 | 说明 |
|:------:|---------|------|
| 0 | **项目编码范本文档** | 先查阅 `.notes/patterns/chrome-extension-patterns.md` 或 `.notes/patterns/canonical/` |
| 1 | **同模块 + 同业务域** | 如：在 `src/lib/` 中找存储相关的现有封装 |
| 2 | **同模块 + 相近业务域** | 如：在 `src/lib/` 中找其他 AI 工具的封装 |
| 3 | **其他模块 + 同业务域** | 如：sidepanel.js 调 chrome.runtime 的现有模式 |
| 4 | **基础层的默认实现** | 如：`chrome.storage` 默认行为 |

### 5.2 搜索执行方法

```bash
# 步骤 0：查阅项目编码范本（最高优先级）
# 检查 .notes/patterns/ 是否有 chrome-extension-patterns.md

# 步骤 1：确定业务域关键词（如 storage、ai、selector）
# 步骤 2：在目标模块中搜索同域文件
search_file: "src/lib/{domain}/**/*.{js,html}"

# 步骤 3：如果是 Selector Fallback，搜索同类型的现有实现
file_grep: query="querySelector|querySelectorAll" include_pattern="*.js"
```

### 5.3 范本参考输出

```
📋 范本参考：
- 业务域：AI Provider 抽象
- 范本文件：src/lib/ai-provider.js（如存在）
- 关键模式：Strategy 接口 + Factory 注册
- 建议结构：
  ```js
  class AIProvider {
    async call(prompt) { throw new Error('not implemented'); }
  }
  class OpenAIProvider extends AIProvider { ... }
  class AnthropicProvider extends AIProvider { ... }
  const providers = { openai: OpenAIProvider, anthropic: AnthropicProvider };
  function getProvider(name) { return new providers[name](); }
  ```
```

---

## 六、项目硬约束集成（AI求职助手）

执行架构守卫时，**必须**额外检查以下项目级硬约束：

| 约束 | 检查方式 |
|------|---------|
| **CSP 合规** | 不引入外部 CDN、不使用 `eval()`、不内联 `<script>` |
| **侧边栏 400px** | 所有 UI 元素宽度 ≤ 384px（400px - 16px padding） |
| **权限最小化** | manifest.json permissions 严格匹配实际需求 |
| **host_permissions** | 仅 `https://www.zhipin.com/*`（不随意扩展） |
| **存储选择** | sync（<8KB/项，跨设备同步）vs local（>8KB，单设备） |
| **消息传递** | 全部走 `chrome.runtime.sendMessage`（非 `chrome.extension.*`） |
| **DOM 选择器** | 必须配 15+ 回退 + 启发式兜底（Boss 网站 class 不稳定） |

---

## 七、与其他 Skill 的协作

| 上游 | 本 Skill | 下游 |
|------|---------|------|
| `code-concept-tracer` → 命中矩阵 | **架构合规验证** | → `spec-verifier` 进一步验证 Spec |
| `boss-extension-ui` → UI 硬约束 | **联动检查 UI 调整** | → Coder Agent 实施 |

---

## 八、Sub Agent 委派策略

- 模块归属判定（Step 2）：主对话执行（涉及业务判断）
- 依赖方向校验（Step 3）：主对话执行
- 设计模式合规（Step 4）：主对话执行
- 范本参考搜索（Step 5）：可委派 Sub Agent 并行扫描（涉及全量文件搜索）
