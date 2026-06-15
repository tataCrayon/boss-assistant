---
name: code-review-checklist
version: 1.0.0
description: "Code Review 自查清单。系统化检查代码质量、可读性、可维护性、安全性、性能、可测试性，输出 3 级（🔴必修/🟡建议/🟢优化）问题清单。触发词：CR、Code Review、自查、审查代码。"
---

# Code Review Checklist (Code Review 自查清单)

> **核心定位**：让 AI 产出代码后**自查**或**互查**时，能用结构化的检查项发现显式/潜在问题。
> **设计哲学**：分维度、分严重度，按"先重大后微小"的顺序输出。
> **项目适配**：基于 Chrome 扩展（Manifest V3）+ JS 技术栈，已剔除 Java 特定检查项。

## 严重度分级

| 等级 | 图标 | 定义 | 处理 |
|------|------|------|------|
| 🔴 必修 | 🔴 | **必须修复**，否则会导致 Bug、安全漏洞、性能事故、阻塞发布 | 拒绝合并 |
| 🟡 建议 | 🟡 | **应该修复**，但有充分理由可推迟 | 讨论后决定 |
| 🟢 优化 | 🟢 | **锦上添花**，改善可读性、可维护性、健壮性 | 适时修复 |

## 审查工作流

```
[Step 1] 通读变更 → 理解业务背景
[Step 2] 8 维检查 → 发现问题
[Step 3] 分级排序 → 输出问题清单
[Step 4] 总结评级 → 通过/打回
```

---

## Step 2: 8 维检查清单

### 1. 正确性 (Correctness) 🔴
- [ ] 业务逻辑是否正确实现了需求？
- [ ] 边界条件（null/0/空/负数/Unicode）是否处理？
- [ ] 异常路径（错误码/重试/降级）是否覆盖？
- [ ] 异步逻辑（Promise/await/超时）是否正确？
- [ ] **Chrome 扩展特有**：消息监听是否 `return true` 支持异步响应？

### 2. 安全性 (Security) 🔴
- [ ] **XSS 防护**：用户输入是否通过 `textContent` 而非 `innerHTML` 插入？
- [ ] **敏感信息**：API Key 是否在代码中硬编码？是否使用 `chrome.storage.sync` 存储？
- [ ] **权限最小化**：manifest.json permissions 是否只申请必要权限？
- [ ] **host_permissions**：是否只声明 `https://www.zhipin.com/*`？
- [ ] **CSP 合规**：是否引入了外部 CDN？是否使用 `eval()` / `new Function()`？是否有 inline `<script>`？
- [ ] **DOM 选择器**：是否用 `querySelector` 处理不可信输入？
- [ ] **密码类型输入框**：API Key 输入是否使用 `type="password"`？
- [ ] **innerHTML 用户内容**：是否用 `escapeHtml()` 包装？

### 3. 性能 (Performance) 🟡
- [ ] **DOM 操作**：是否频繁操作 DOM？是否使用 DocumentFragment 批量更新？
- [ ] **事件委托**：是否给列表中每个元素都加了监听器？是否可以用事件委托？
- [ ] **内存泄漏**：是否在 sidepanel 关闭时清理监听器/定时器？
- [ ] **N+1 查询**：是否在循环中调用了 chrome.storage 多次？是否合并？
- [ ] **大消息传递**：是否传递了 >64KB 的消息？（Chrome 限制）
- [ ] **同步阻塞**：是否在主线程做了 >50ms 的同步操作？
- [ ] **大列表渲染**：是否在 innerHTML 中塞了 >100 个节点？是否虚拟滚动？

### 4. 可读性 (Readability) 🟡
- [ ] 命名（变量/函数/类）是否自解释？是否避免 `a/b/temp/data`？
- [ ] 函数是否单一职责？是否超过 50 行？
- [ ] 嵌套是否过深？是否超过 3 层？
- [ ] 魔法数字是否提取为常量？是否说明含义？
- [ ] 注释是否解释"为什么"而非"是什么"？
- [ ] JS 风格：是否一致使用 ES6+（`const/let`、箭头函数、解构）？

### 5. 可维护性 (Maintainability) 🟡
- [ ] 重复代码：是否同一逻辑出现 3 次以上？是否需要提取？
- [ ] 依赖方向：是否违反分层（UI → lib → background）？
- [ ] 配置项：是否硬编码？是否可通过 `chrome.storage` 配置？
- [ ] **Chrome 扩展特有**：跨模块通信是否走 `chrome.runtime.sendMessage` 而非共享状态？
- [ ] 模块边界：是否 sidepanel 直接 import options 的函数？

### 6. 可测试性 (Testability) 🟡
- [ ] 业务逻辑是否可测试？（避免 deep coupling with DOM）
- [ ] 外部依赖（chrome.* / 网络）是否可 mock？
- [ ] 是否有测试覆盖？（见 `unit-test-master`）
- [ ] 测试是否覆盖了边界和异常？
- [ ] **Chrome 扩展特有**：是否在 content script 中混合了 UI 和业务逻辑？

### 7. 一致性 (Consistency) 🟢
- [ ] 命名风格是否与项目保持一致？（kebab-case 文件 / camelCase 函数 / 蛇形常量）
- [ ] 错误处理风格是否统一？（try-catch vs 返回值）
- [ ] 异步风格是否统一？（async/await vs Promise.then）
- [ ] CSS 风格是否一致？（CSS 变量 / 工具类 / 组件类）
- [ ] **设计系统**：颜色/圆角/间距是否用 tokens（`var(--primary-color)`）而非硬编码？

### 8. 可访问性 (Accessibility) 🟢
- [ ] 按钮/链接是否提供键盘焦点指示？
- [ ] 交互元素是否 ≥ 44×44px 触摸目标？
- [ ] 颜色对比度是否 ≥ 4.5:1（WCAG 2.2 AA）？
- [ ] 表单是否关联 label？
- [ ] ARIA 属性是否正确使用？

---

## Step 3: 问题清单输出格式

```markdown
## 🔍 Code Review 报告

### 📊 总体评价
- **评级**：[✅ 通过 / ⚠️ 需修改 / ❌ 需重写]
- **变更范围**：[X 个文件，Y 行变更]
- **核心改动**：[一句话总结]

### 🔴 必修项（必须修复）

#### 1. [简短标题]
- **文件位置**：`src/sidepanel.js:42`
- **问题**：[具体描述]
- **影响**：[可能造成的 Bug / 安全 / 性能事故]
- **建议**：[修复方案或代码示例]

```js
// ❌ 当前代码
function handleAnalyze() {
    document.getElementById('result').innerHTML = userInput;
}

// ✅ 建议代码
function handleAnalyze() {
    document.getElementById('result').textContent = userInput;
}
```

#### 2. [下一项]...

### 🟡 建议项（应当修复）

#### 1. [简短标题]
- **文件位置**：`src/sidepanel.js:78`
- **问题**：[描述]
- **建议**：[方案]

### 🟢 优化项（锦上添花）

#### 1. [简短标题]
- **文件位置**：`src/sidepanel.js:120`
- **问题**：[描述]
- **建议**：[方案]

### 💡 亮点
- [做得好的地方]

### 📈 改进建议（非问题，仅观察）
- [架构/性能/测试覆盖度方面的中长期建议]
```

---

## Step 4: 评级标准

| 评级 | 条件 | 处理 |
|------|------|------|
| ✅ **通过** | 无 🔴 必修项，🟡 ≤ 3 个 | 可提交 |
| ⚠️ **需修改** | 🟡 建议项 4-7 个 | 修改后重新 CR |
| ❌ **需重写** | ≥ 1 个 🔴 必修项 / 🟡 建议项 ≥ 8 个 | 打回重做 |

---

## Chrome 扩展专项 CR 检查

| 检查项 | 描述 | 等级 |
|-------|------|------|
| **manifest 权限最小化** | permissions/host_permissions 只申请必要项 | 🔴 |
| **CSP 合规** | 无外部 CDN、无 eval()、无 inline script | 🔴 |
| **侧边栏宽度** | 所有 UI 元素宽度 ≤ 384px（400px - 16px padding） | 🔴 |
| **消息传递** | 跨模块用 `chrome.runtime.sendMessage` | 🟡 |
| **异步响应** | 监听器 `return true` 支持 sendResponse 异步 | 🔴 |
| **Service Worker** | 无长连接、无全局变量、无 DOM 操作 | 🔴 |
| **存储选择** | sync（<8KB/项）vs local（>8KB） | 🟡 |
| **存储限额错误** | `chrome.storage.sync` 写入 >8KB 时处理 | 🟡 |
| **DOM 注入** | `chrome.scripting.executeScript` vs content_scripts 选对 | 🟡 |
| **Boss DOM 选择器** | 15+ 回退 + 启发式兜底 | 🟡 |
| **card 截图** | 临时 fixed 定位截图（非离屏 -9999px） | 🔴 |
| **后端 API 调用的 CORS** | 如需绕过，应走 background.js | 🔴 |

---

## 与其他 Skill 的协作

| 上游 | 本 Skill | 下游 |
|------|---------|------|
| `cr-review-pipeline` → 平台 CR 意见 | **多维审查（深度补充）** | → Coder Agent 修复 |
| `unit-test-master` → 测试用例 | **审查测试代码质量** | → 任务交付 |

```
本 Skill 触发场景：
1. 用户说"帮我 CR"、"Code Review"、"自查一下" → 立即执行
2. 工作流协议 5（实现需求并 CR）→ 自动触发
3. 工作流协议 2（CR 并修复）步骤 2 → 自主 CR 模式触发
```
