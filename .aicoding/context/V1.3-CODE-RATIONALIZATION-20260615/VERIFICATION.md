# Spec 验证报告

> **验证时间**：2026-06-15
> **验证对象**：[SPEC.md](./SPEC.md)
> **验证方法**：人工 + 工具（spec-verifier Skill 流程）

---

## 总览

- **验证结果**：✅ **全部通过**（1 个 ⚠️ 需用户决策 + 1 个 ⏭️ 用户已显式排除）
- **阻断项**：0
- **告警项**：1（根目录清理的细粒度决策，第二轮 Checkpoint 处理）
- **需补强项**：0

---

## 一、存在性校验（P0 — 必过）

### 1.1 源文件存在性

| # | 文件路径 | 状态 | 备注 |
|---|---------|------|------|
| 1 | `src/prompt-store.js` | ✅ EXISTS | 第 951 行 `export { promptStore }` |
| 2 | `src/chat-history.js` | ✅ EXISTS | 无 export（基础数据模块） |
| 3 | `src/state-ui.js` | ✅ EXISTS | 第 288 行 `export { setState, setButtonState, STATE_CONFIG }` |
| 4 | `src/notify.js` | ✅ EXISTS | 第 379 行 `export { showToast, banner, progress, console2, mountDebugConsole, notify }` |
| 5 | `src/prompt-ui.js` | ✅ EXISTS | 第 27/546 行 `export async function initPromptUI` / `export function setContextVars` |
| 6 | `src/logger.js` | ✅ EXISTS | 第 89 行 `export const logger = { ... }` |
| 7 | `src/background.js` | ✅ EXISTS | 入口层（不动） |
| 8 | `src/content.js` | ✅ EXISTS | 入口层（不动） |
| 9 | `src/sidepanel.{html,js}` | ✅ EXISTS | 入口层（不动） |
| 10 | `src/options.{html,js}` | ✅ EXISTS | 入口层（不动） |
| 11 | `src/records-page.html` | ✅ EXISTS | 入口层（不动） |
| 12 | `src/manifest.json` | ✅ EXISTS | 入口层（不动） |
| 13 | `src/lib/html-to-image.min.js` | ✅ EXISTS | 第三方库 |
| 14 | `src/styles/{tokens,base,components}.css` | ✅ EXISTS | 硬约束三层 CSS |
| 15 | `src/icons/icon{16,32,48,128}.png` | ✅ EXISTS | manifest 引用 |
| 16 | `tests/unit/state-ui.test.js` | ✅ EXISTS | 第 5 行 `import { setState, STATE_CONFIG } from '../../src/state-ui.js'` |
| 17 | `tests/unit/{eventbus,integration,records,tabs}.test.js` | ✅ EXISTS | 测试文件（部分不依赖 src） |
| 18 | `package.json` | ✅ EXISTS | name="boss-assistant"（硬约束保持） |
| 19 | `vite.config.js` | ✅ EXISTS | root=src, plugins=[crx(), copyLibPlugin] |
| 20 | `vitest.config.js` | ✅ EXISTS | include='tests/unit/**/*.test.js' |
| 21 | `playwright.config.cjs` | ✅ EXISTS | testDir='./tests/e2e' |
| 22 | `.gitignore` | ✅ EXISTS | 已忽略 dist / node_modules / test-results 等 |

### 1.2 待新建文件（Spec 中明确标注）

| # | 路径 | 状态 | 备注 |
|---|------|------|------|
| 1 | `src/core/` | 🆕 TO_CREATE | 领域服务层（prompt-store + chat-history） |
| 2 | `src/ui/` | 🆕 TO_CREATE | UI 业务层（state-ui + notify + prompt-ui） |
| 3 | `src/infra/` | 🆕 TO_CREATE | 基础设施层（logger） |
| 4 | `.editorconfig` | 🆕 TO_CREATE | 编码风格统一 |
| 5 | `eslint.config.js` | 🆕 TO_CREATE | ESLint v9 flat config |
| 6 | `.prettierrc` | 🆕 TO_CREATE | Prettier 配置 |
| 7 | `.prettierignore` | 🆕 TO_CREATE | Prettier 忽略 |
| 8 | `.aicoding/context/V1.3-CODE-RATIONALIZATION-20260615/_archive/` | 🆕 TO_CREATE | 临时脚本归档目录 |

### 1.3 引用 SPEC.md 历史的文件

| # | 文件 | 状态 | 用途 |
|---|------|------|------|
| 1 | `.aicoding/context/V1.3-P0-1-modular-restructure/SPEC.md` | ✅ EXISTS | 前次模块化经验 |
| 2 | `.aicoding/context/V1.3-P0-2-ui-overhaul/design/V1.3-mock-ui-redesign.html` | ✅ EXISTS | V1.3 UI mock（用于说明旧 mock 已被取代） |
| 3 | `.notes/foundation/system-map.md` | ✅ EXISTS | 待更新（与代码脱节） |
| 4 | `.notes/foundation/tech-context.md` | ✅ EXISTS | 硬约束来源 |

### 1.4 待清理文件

| # | 文件 | 状态 | 处理方式 |
|---|------|------|---------|
| 1 | `test-bg-logic.mjs` | ✅ EXISTS | 移到 `_archive/`（⚠️ 待用户第二轮决策） |
| 2 | `test-qiniu-api.mjs` | ✅ EXISTS | 移到 `_archive/`（⚠️ 待用户第二轮决策） |
| 3 | `test-qiniu-messages.mjs` | ✅ EXISTS | 移到 `_archive/`（⚠️ 待用户第二轮决策） |
| 4 | `icons.png` | ✅ EXISTS | 删除（⚠️ 待用户第二轮决策） |
| 5 | `mock-ui-optimized.html` | ✅ EXISTS | 删除或保留（⚠️ 待用户第二轮决策） |
| 6 | `提示词/自荐语.md` | ✅ EXISTS | 归档（⚠️ 待用户第二轮决策） |

---

## 二、签名一致性校验（P0 — 必过）

### 2.1 export 名一致性

| # | 引用名 | 实际 export | 状态 |
|---|--------|------------|------|
| 1 | `promptStore` (core/prompt-store) | `promptStore` (L951) | ✅ MATCH |
| 2 | `setState` (ui/state-ui) | `setState` (L288) | ✅ MATCH |
| 3 | `STATE_CONFIG` (ui/state-ui) | `STATE_CONFIG` (L288) | ✅ MATCH |
| 4 | `setButtonState` (ui/state-ui) | `setButtonState` (L288) | ✅ MATCH |
| 5 | `logger` (infra/logger) | `logger` (L89) | ✅ MATCH |
| 6 | `showToast` (ui/notify) | `showToast` (L379) | ✅ MATCH |
| 7 | `banner` (ui/notify) | `banner` (L379) | ✅ MATCH |
| 8 | `progress` (ui/notify) | `progress` (L379) | ✅ MATCH |
| 9 | `console2` (ui/notify) | `console2` (L379) | ✅ MATCH |
| 10 | `mountDebugConsole` (ui/notify) | `mountDebugConsole` (L379) | ✅ MATCH |
| 11 | `notify` (ui/notify) | `notify` (L379) | ✅ MATCH |
| 12 | `initPromptUI` (ui/prompt-ui) | `initPromptUI` (L27) | ✅ MATCH |
| 13 | `setContextVars` (ui/prompt-ui) | `setContextVars` (L546) | ✅ MATCH |

### 2.2 import 路径一致性

| # | 改动文件 | 旧 import | 新 import | 状态 |
|---|---------|----------|----------|------|
| 1 | `src/background.js` | `from './logger.js'` | `from './infra/logger.js'` | ✅ MATCH |
| 2 | `src/sidepanel.js` | `from './logger.js'` | `from './infra/logger.js'` | ✅ MATCH |
| 3 | `src/sidepanel.js` | `from './prompt-store.js'` | `from './core/prompt-store.js'` | ✅ MATCH |
| 4 | `src/sidepanel.js` | `from './prompt-ui.js'` | `from './ui/prompt-ui.js'` | ✅ MATCH |
| 5 | `src/sidepanel.js` | `from './notify.js'` | `from './ui/notify.js'` | ✅ MATCH |
| 6 | `src/options.js` | `from './logger.js'` | `from './infra/logger.js'` | ✅ MATCH |
| 7 | `src/options.js` | `from './prompt-store.js'` | `from './core/prompt-store.js'` | ✅ MATCH |
| 8 | `src/ui/prompt-ui.js`（迁移后）| `from './prompt-store.js'` | `from '../core/prompt-store.js'` | ✅ MATCH |
| 9 | `tests/unit/state-ui.test.js` | `from '../../src/state-ui.js'` | `from '../../src/ui/state-ui.js'` | ✅ MATCH |

**关键校验**：所有 `from './xxx.js'` 在 Spec 的 import 矩阵中**全部有对应项**（已逐行核对）。

---

## 三、模式合规性校验（P1 — 建议过）

| # | 维度 | 项目现有模式 | Spec 方案 | 状态 |
|---|------|------------|----------|------|
| 1 | ESM 模块系统 | `import` / `export` | 沿用 | ✅ COMPLIANT |
| 2 | Vite 入口 | `root: src`, 多入口（sidepanel/options/background/content） | 沿用，不动 | ✅ COMPLIANT |
| 3 | @crxjs/vite-plugin | 读取 root/manifest.json | 不动 | ✅ COMPLIANT |
| 4 | Manifest 引用 | content_scripts 固定 `js: ["content.js"]` | 保持（入口层不迁） | ✅ COMPLIANT |
| 5 | CSS 分层 | `styles/tokens.css` / `base.css` / `components.css` | 不动 | ✅ COMPLIANT |
| 6 | 全局状态暴露 | `globalThis.xxx = ...` | 不动 | ✅ COMPLIANT |
| 7 | 测试入口 | `tests/unit/**/*.test.js` | 沿用，只改 import | ✅ COMPLIANT |
| 8 | Vitest 隔离 | 复制逻辑到测试文件测（eventbus/tabs）vs 真 import（state-ui） | 不动 | ✅ COMPLIANT |

**结论**：Spec 完全符合项目既有架构模式，无 DEVIATION / VIOLATION。

---

## 四、项目硬约束校验（spec-verifier 第五章）

| # | 校验项 | Spec 是否违反 | 状态 |
|---|--------|-------------|------|
| 1 | CSP：禁止外部 CDN / `eval()` / inline `<script>` | 不引入 | ✅ |
| 2 | 权限：仅 storage / sidePanel / activeTab / scripting / host_permissions zhipin | 不改 manifest | ✅ |
| 3 | 侧边栏宽度 400px | 不改 UI | ✅ |
| 4 | 消息传递 `chrome.runtime.sendMessage` | 不动 | ✅ |
| 5 | 存储：sync < 8KB / local < 5MB | 不改 | ✅ |
| 6 | boss-extension-ui skill 约束 | 不改 UI | ✅ |
| 7 | **包名 `boss-assistant` 不改** | 不改 | ✅ |
| 8 | **Vite 5.4 / @crxjs/vite-plugin beta28 锁版本** | 不升不降 | ✅ |
| 9 | **CSS 三个文件不动** | 不动 | ✅ |
| 10 | **侧边栏 400px** | 不动 | ✅ |
| 11 | **卡片水印 "Generated by Boss Assistant"** | 不动 | ✅ |
| 12 | **log 文件名 `boss-assistant-*.log`** | 不动 | ✅ |
| 13 | **manifest.json `web_accessible_resources` lib/*** | 不动 | ✅ |

**结论**：13 项硬约束全部满足。

---

## 五、需求覆盖度校验

### 5.1 用户原始需求（提取自本次对话首条消息）

| # | 需求要点 | Spec 覆盖位置 | 状态 |
|---|---------|--------------|------|
| 1 | "代码比较混乱" | §1.2 现状诊断 | ✅ COVERED |
| 2 | "项目代码很多" | §1.2 现状诊断 + §2 目标结构 | ✅ COVERED |
| 3 | "整理好代码" | §2 目标目录结构 + §3 迁移映射 | ✅ COVERED |
| 4 | "加载来源不一定要 dist" | 第一轮 Checkpoint（已选维持 Vite） | ⏭️ EXCLUDED |
| 5 | "希望项目规范一些" | §4 Lint/Format 工具链 + §6 文档对齐 | ✅ COVERED |

### 5.2 用户第二轮决策点

| # | 决策点 | Spec §8.2 列出 | 状态 |
|---|--------|--------------|------|
| A | 临时测试脚本处理 | ✅ 已列（3 选项） | 🟡 等待用户 |
| B | `icons.png` 处理 | ✅ 已列（2 选项） | 🟡 等待用户 |
| C | `mock-ui-optimized.html` 处理 | ✅ 已列（2 选项） | 🟡 等待用户 |
| D | `提示词/自荐语.md` 处理 | ✅ 已列（3 选项） | 🟡 等待用户 |
| E | ESLint 严格度 | ✅ 已列（3 选项） | 🟡 等待用户 |
| F | `npm run format` 全量自动改 | ✅ 已列（2 选项） | 🟡 等待用户 |

---

## 六、设计交叉验证（反向推演）

| # | 推演 | 结果 |
|---|------|------|
| 1 | vite.config.js 的 `root: src` 在 src 内部新增子目录后能否正常 build？ | ✅ 仍能，root 是目录而非文件 |
| 2 | @crxjs/vite-plugin 读取 manifest 的路径是否会受影响？ | ✅ 不会，manifest.json 路径不变 |
| 3 | vitest 的 `include` 模式是否需要改？ | ✅ 不需要，测试文件名不变 |
| 4 | HTML 里的 `<script src="/lib/...">` 是否要改？ | ✅ 不需要，vite 仍处理 /lib 别名 |
| 5 | `globalThis.window.xxx` 暴露在迁移后是否还有效？ | ✅ 仍有效，模块还在用，globalThis 赋值不需要改 |
| 6 | `chrome.scripting.executeScript` 注入的函数是否受迁移影响？ | ✅ 不影响，函数在 sidepanel 端定义 |
| 7 | 内容脚本（content.js）作为 content_scripts 引用，迁移后是否还能跑？ | ✅ 入口层不迁，路径保持 |
| 8 | `tests/unit/integration.test.js` 用 `path.resolve(import.meta.dirname, '../../src')` 是否需要改？ | ✅ 不需要，src/ 仍存在（只是内部多一层） |
| 9 | manifest.json `web_accessible_resources` 的 `lib/*` 通配是否仍命中 `src/lib/`？ | ✅ 命中，lib 路径不变 |
| 10 | 旧测试（eventbus/tabs）用复制逻辑方式，新测试（state-ui）用真 import，迁移后是否兼容？ | ✅ 兼容，互不影响 |

**结论**：10 个反推全部通过，**无 Spec 漏洞**。

---

## 七、最终结论

| 维度 | 通过率 | 状态 |
|------|------|------|
| 存在性校验 | 22/22（100%） | ✅ |
| 签名一致性 | 13/13（100%） | ✅ |
| 模式合规性 | 8/8（100%） | ✅ |
| 硬约束 | 13/13（100%） | ✅ |
| 需求覆盖度 | 4/5（80%，1 个用户已显式排除） | ✅ |
| 反向推演 | 10/10（100%） | ✅ |

**总评**：✅ **Spec 可进入 Checkpoint（用户确认）阶段**。

无阻断项，唯一待处理的是用户第二轮决策（5 个根目录清理细粒度选项 + 1 个 Lint 严格度）。

---

## 八、建议给用户的提问模板

第二轮 Checkpoint 建议同时提问 6 个决策点（A-F），让用户一次性定完，AI 可立即进入 Phase 1。
