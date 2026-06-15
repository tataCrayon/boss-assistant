# 代码规范化整理 — 技术设计 Spec

> **作者**：Trae AI
> **创建时间**：2026-06-15
> **状态**：✅ **DONE 2026-06-15**（5 个 Phase 全部完成，质量防线全过）
> **工作目录**：`.aicoding/context/V1.3-CODE-RATIONALIZATION-20260615/`
> **关联文档**：
> - [.notes/foundation/system-map.md](../../../notes/foundation/system-map.md)（**严重脱节，待修复**）
> - [.notes/foundation/tech-context.md](../../../notes/foundation/tech-context.md)（硬约束来源）
> - [V1.3-P0-1-modular-restructure/SPEC.md](../V1.3-P0-1-modular-restructure/SPEC.md)（前次模块化经验）

---

## 一、目标与背景

### 1.1 用户反馈

> "现在的代码比较混乱，这是一个浏览器插件项目。加载来源：F:\Projects\AIProjects\boss-assistant\dist。但是项目代码很多，我期望你能帮我整理好代码。补充一下要求，不一定要以这个作为加载来源，来源是可以改的，但是我希望项目规范一些。"

### 1.2 现状诊断（已代码级核验）

#### 🔴 严重问题

| 问题 | 证据 | 影响 |
|------|------|------|
| **src 根平铺 14+ 文件** | `src/{background,content,sidepanel,options,records-page,...}.{html,js}` 全在根 | 无分层，违反 system-map.md 自身描述 |
| **system-map.md 描述与代码严重脱节** | 文档提的 `ai-provider.js`、`card-generator.js` **不存在**；真实存在的 `chat-history.js`、`state-ui.js`、`notify.js`、`prompt-ui.js`、`logger.js` **文档未提** | 新人看文档找不到代码 / 看代码对不上文档 |
| **根目录杂物** | `test-bg-logic.mjs`、`test-qiniu-api.mjs`、`test-qiniu-messages.mjs`、`mock-ui-optimized.html`、`icons.png`、`提示词/自荐语.md` | 干扰视线 |
| **无工程化配置** | 缺 `.editorconfig`、`.eslintrc`、`.prettierrc` | 每个编辑器/开发者风格各异 |
| **package.json scripts 不完整** | 只有 `dev/build/preview/test:*` | 缺 `lint` / `format` / `clean` / `package` |

#### 🟡 次要问题

- 5 个根目录 .md（README / AGENTS / BOOTSTRAP / WORKFLOW / architecture）让人困惑入口（其中 README 是项目级、AGENTS 是 AI 工作流、其余也是工作流）
- `tests/unit/state-ui.test.js` 引用 `../../src/state-ui.js`（迁移后路径会失效）

#### 🟢 现状良好的部分（**不动**）

- ESM 模块化（`import` / `export` 干净）
- Vite + @crxjs/vite-plugin 构建链
- 三层 CSS（tokens / base / components）
- 单元测试（vitest + jsdom）+ 集成测试
- 关键硬约束都已在 .notes 中记录

### 1.3 目标（已与用户对齐）

1. **结构规范化（中等）**：src 内部分层 + 与 system-map 对齐 + 根目录清理
2. **维持 Vite 构建**（加载来源仍是 dist/）
3. **加 Lint/Format**（.editorconfig + ESLint v9 + Prettier）

### 1.4 非目标

- ❌ 不引入 TypeScript
- ❌ 不改 manifest.json 的引用路径
- ❌ 不改硬约束（包名、锁版本、不可改字符串）
- ❌ 不重构核心业务逻辑
- ❌ 不改加载方式（仍 Vite → dist）
- ❌ 不删 AGENTS.md / README.md 等工作流文档

---

## 二、目标目录结构

### 2.1 目标树

```
src/
├── manifest.json              [不动] manifest 引用根
├── content.js                 [不动] content_scripts 入口
├── background.js              [不动] service worker 入口
├── sidepanel.html / .js       [不动] side_panel.default_path 入口
├── options.html / .js         [不动] options_page 入口
├── records-page.html          [不动] 独立 tab 页面
│
├── core/                      [新建] 领域服务层（与 system-map 对齐）
│   ├── prompt-store.js        ← 从 src/prompt-store.js 迁移
│   └── chat-history.js        ← 从 src/chat-history.js 迁移
│
├── ui/                        [新建] UI 业务/反馈层
│   ├── state-ui.js            ← 从 src/state-ui.js 迁移
│   ├── notify.js              ← 从 src/notify.js 迁移
│   └── prompt-ui.js           ← 从 src/prompt-ui.js 迁移
│
├── infra/                     [新建] 基础设施层
│   └── logger.js              ← 从 src/logger.js 迁移
│
├── lib/                       [不动] 第三方库（web_accessible_resources 声明 lib/*）
├── icons/                     [不动] 静态资源
└── styles/                    [不动] 三个 CSS 文件（硬约束）
```

### 2.2 分层逻辑（与 system-map.md 严格对齐）

| 层 | 职责 | 现有文件 |
|---|------|---------|
| 入口层 | HTML 入口、HTML 顶部引用的 JS（content/background/sidepanel/options/records） | 5 个 html + 2 个 js + manifest.json |
| 业务逻辑层 | UI 交互、状态管理 | sidepanel.js / options.js（**留根**，因为是入口） |
| 领域服务层 | 业务规则、提示词工程、聊天记录 | `core/` |
| UI 组件层 | 状态机、通知、提示词 UI | `ui/` |
| 基础设施层 | 跨层工具（日志、存储封装） | `infra/` |
| 页面注入层 | DOM 抓取、内容注入 | content.js（**留根**） |
| 样式层 | Design Tokens + 组件样式 | `styles/` |

---

## 三、文件迁移映射表

### 3.1 源文件迁移

| 当前位置 | 目标位置 | 改动方式 |
|---------|---------|---------|
| `src/prompt-store.js` | `src/core/prompt-store.js` | 移动 + 更新 1 个 import（来自 prompt-ui.js） |
| `src/chat-history.js` | `src/core/chat-history.js` | 移动（无 import 依赖） |
| `src/state-ui.js` | `src/ui/state-ui.js` | 移动 + 更新 1 个测试 import |
| `src/notify.js` | `src/ui/notify.js` | 移动（无 import 依赖） |
| `src/prompt-ui.js` | `src/ui/prompt-ui.js` | 移动 + 更新 1 个 import（来自 prompt-store） |
| `src/logger.js` | `src/infra/logger.js` | 移动 + 更新 3 个 import（来自 background/sidepanel/options） |

### 3.2 完整的 import 路径更新矩阵

| 改动文件 | 旧路径 | 新路径 |
|---------|-------|-------|
| `src/background.js` | `import { logger } from './logger.js'` | `import { logger } from './infra/logger.js'` |
| `src/sidepanel.js` | `from './prompt-store.js'` | `from './core/prompt-store.js'` |
| `src/sidepanel.js` | `from './prompt-ui.js'` | `from './ui/prompt-ui.js'` |
| `src/sidepanel.js` | `from './notify.js'` | `from './ui/notify.js'` |
| `src/sidepanel.js` | `from './logger.js'` | `from './infra/logger.js'` |
| `src/options.js` | `from './logger.js'` | `from './infra/logger.js'` |
| `src/options.js` | `from './prompt-store.js'` | `from './core/prompt-store.js'` |
| `src/ui/prompt-ui.js`（迁移后）| `from './prompt-store.js'` | `from '../core/prompt-store.js'` |
| `tests/unit/state-ui.test.js` | `from '../../src/state-ui.js'` | `from '../../src/ui/state-ui.js'` |

### 3.3 不动项（**重要**：违反会破坏功能）

| 项 | 不动原因 |
|---|--------|
| `manifest.json` 中所有 `js`/`html` 路径 | manifest 引用固定路径 |
| `src/content.js`、`src/background.js`、`src/sidepanel.{html,js}`、`src/options.{html,js}` | 同上 |
| `src/lib/*` | `web_accessible_resources` 声明 `lib/*`，路径敏感 |
| `src/styles/*`（tokens/base/components）| 硬约束 |
| `src/icons/*` | manifest 中 `icons/icon*.png` 引用 |
| `package.json` 中 `"name": "boss-assistant"` | 硬约束（影响 Vite import 路径） |
| `package.json` 中 Vite 5.4 / @crxjs/vite-plugin beta28 | 锁版本 |
| `vite.config.js` 的 `root: src` | CRXJS 插件依赖 |
| `vitest.config.js` 的 `include: ['tests/unit/**/*.test.js']` | 路径匹配模式 |
| `globalThis.window.xxx` 暴露（promptStore, setState, showToast 等）| sidepanel.html 内联调用 |
| 卡片水印 "Generated by Boss Assistant" | 国际化硬约束 |
| log 文件名 `boss-assistant-*.log` | 系统命名 |
| npm 包内部名 `boss-assistant` | 硬约束 |

---

## 四、Lint/Format 工具链

### 4.1 选型

| 工具 | 版本 | 理由 |
|------|------|------|
| **ESLint** | v9 (flat config) | 现代标准、零配置可用 |
| **@eslint/js** | 最新 | 官方推荐基础规则集 |
| **globals** | 最新 | 浏览器/Node 全局变量声明 |
| **Prettier** | v3 | 与 ESLint 独立运行（避免兼容问题） |
| **eslint-config-prettier** | 最新 | 关闭与 Prettier 冲突的规则 |

**不引入**：
- ❌ React/Vue 插件（项目无框架）
- ❌ TypeScript 插件（暂不引入 TS）
- ❌ 过于严格的风格规则（避免一次性大量 fix 干扰业务）

### 4.2 新增文件

#### `.editorconfig`
```ini
root = true

[*]
charset = utf-8
end_of_line = lf
indent_style = space
indent_size = 4
insert_final_newline = true
trim_trailing_whitespace = true

[*.{json,yml,yaml,md}]
indent_size = 2

[*.md]
trim_trailing_whitespace = false
```

#### `eslint.config.js`（v9 flat config）
- 浏览器环境 + ESM + Node（测试文件用 Node）
- 规则：recommended + 自定义少量规则
- 忽略：`node_modules/`、`dist/`、`tests/e2e/reports/`、`*.config.js`

#### `.prettierrc`
```json
{
  "singleQuote": true,
  "semi": true,
  "tabWidth": 4,
  "printWidth": 100,
  "trailingComma": "es5",
  "arrowParens": "always",
  "endOfLine": "lf"
}
```

#### `.prettierignore`
```
node_modules
dist
tests/e2e/reports
playwright-report
.aicoding/skills-research
package-lock.json
```

### 4.3 package.json scripts 新增

```jsonc
{
  "scripts": {
    // 已有
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview",
    "test:unit": "vitest run",
    "test:unit:watch": "vitest",
    "test:e2e": "playwright test",
    "test:e2e:ui": "playwright test --ui",
    "test:install": "playwright install chromium",
    // 新增
    "lint": "eslint src tests",
    "lint:fix": "eslint src tests --fix",
    "format": "prettier --write \"src/**/*.{js,css,html,json}\" \"tests/**/*.js\"",
    "format:check": "prettier --check \"src/**/*.{js,css,html,json}\" \"tests/**/*.js\"",
    "clean": "rimraf dist .vite test-results playwright-report",
    "verify": "npm run lint && npm run format:check && npm run test:unit"
  }
}
```

### 4.4 devDependencies 新增

```jsonc
{
  "devDependencies": {
    // 已有
    "@crxjs/vite-plugin": "^2.0.0-beta.28",
    "@playwright/test": "^1.48.0",
    "jsdom": "^29.1.1",
    "vite": "^5.4.0",
    "vitest": "^4.1.8",
    // 新增
    "eslint": "^9.0.0",
    "@eslint/js": "^9.0.0",
    "globals": "^15.0.0",
    "eslint-config-prettier": "^9.1.0",
    "prettier": "^3.3.0",
    "rimraf": "^5.0.10"
  }
}
```

**注意**：包名 `boss-assistant` 保持不变（硬约束）。

---

## 五、根目录清理清单

### 5.1 确认删除（执行前会再问你一次）

| 文件 | 理由 | 建议动作 |
|------|------|---------|
| `test-bg-logic.mjs` | 根目录临时测试脚本 | 移到 `.aicoding/context/V1.3-CODE-RATIONALIZATION-20260615/_archive/` |
| `test-qiniu-api.mjs` | 一次性 API 测试 | 同上 |
| `test-qiniu-messages.mjs` | 一次性 API 测试 | 同上 |
| `icons.png` | 重复资源（src/icons/ 已有完整尺寸） | 删除 |
| `mock-ui-optimized.html` | V1.0 旧 mock（已被 `.aicoding/context/V1.3-P0-2-ui-overhaul/design/V1.3-mock-ui-redesign.html` 取代）| 删除 |
| `提示词/自荐语.md` | 业务资产已固化到 `src/core/prompt-store.js` 的 DEFAULT_TEMPLATES | 归档到 `.notes/archive/` |

### 5.2 保留（不动）

- `README.md` / `AGENTS.md` / `BOOTSTRAP.md` / `WORKFLOW.md` / `ai-coding-workflow-architecture.md`（工作流文档）
- `mock-ui-optimized.html` **也保留**（如上 V1.3 mock 已有但仍可能用到）

**等等** —— 上表有冲突。需要**第二项决定**再细化（见 §8 Checkpoint）

### 5.3 新增（清理后根目录布局）

```
项目根/
├── src/                # 源码（结构化后）
├── tests/              # 单元 + e2e
├── docs/               # DEPLOYMENT.md
├── .notes/             # 知识资产
├── .aicoding/          # 任务上下文 + skills-research
├── .agents/            # rules + skills（AI 工作流）
├── .ai/                # 记忆 + 反馈
├── templates/          # 脚手架
│
├── .editorconfig       [新增]
├── .eslintrc → eslint.config.js  [新增]
├── .prettierrc         [新增]
├── .gitignore          [已存在]
│
├── package.json        [更新]
├── package-lock.json   [已存在]
├── vite.config.js      [不动]
├── vitest.config.js    [不动]
├── playwright.config.cjs  [不动]
│
└── README.md / AGENTS.md / BOOTSTRAP.md / WORKFLOW.md / ai-coding-workflow-architecture.md  [不动]
```

---

## 六、文档对齐

### 6.1 `.notes/foundation/system-map.md` 更新要点

**删除虚构引用**：
- 表格中移除 `ai-provider.js`、`card-generator.js` 引用
- 依赖图、扩展点列表中相应位置同步删除
- 重新组织"模块依赖关系"图（基于真实模块）

**补充真实模块**：
- 在"模块总览"添加 `core/prompt-store.js`、`core/chat-history.js`、`ui/state-ui.js`、`ui/notify.js`、`ui/prompt-ui.js`、`infra/logger.js`
- 在"代码分层"表添加 `core/`、`ui/`、`infra/` 三个目录

**重写数据流**：基于实际代码（sidepanel 调 background → content → 返回 → 调 AI → 渲染）

### 6.2 `.notes/foundation/tech-context.md` 视情况更新

- 1.1 构建工具链：补充"Lint/Format 工具链"小节
- 1.2 Chrome 扩展规范：不动
- 1.3 存储策略：不动
- 1.4 UI 硬约束：不动
- 三、代码风格：补充"src 内部分层规则"（入口 / 业务 / 领域 / UI / 基础设施）

### 6.3 README.md 视情况更新

- 仅在根目录清理导致路径变化时调整
- 核心内容（项目介绍、功能、上手指南）不动

---

## 七、实施蓝图（按阶段）

### Phase 1：基础设施（**低风险**，不破坏代码）
1. 写 `.editorconfig`、`.prettierrc`、`.prettierignore`
2. 写 `eslint.config.js`
3. 更新 `package.json` scripts + devDependencies
4. 跑 `npm install` 安装新依赖
5. **验证**：`npx prettier --check src` 应能跑（可能有一些既有文件格式不一致，**记录但不修**，留到 Phase 5 用 format 统一）

### Phase 2：目录迁移（**核心动作**）
1. 创建 `src/core/`、`src/ui/`、`src/infra/`
2. 移动 6 个 .js 文件到目标位置
3. 更新 5 个文件的 import 路径（见 §3.2 矩阵）
4. 更新 `tests/unit/state-ui.test.js` 的 import
5. **验证**：`npm run build` 必须 0 错

### Phase 3：根目录清理（**可逆**，移到 _archive 即可）
1. 把临时测试脚本移到 `.aicoding/context/V1.3-CODE-RATIONALIZATION-20260615/_archive/`
2. 删除 `icons.png`、`mock-ui-optimized.html`（**第二轮 Checkpoint 后执行**）
3. 归档 `提示词/自荐语.md`

### Phase 4：文档对齐
1. 重写 `.notes/foundation/system-map.md`
2. 视情况更新 `.notes/foundation/tech-context.md`

### Phase 5：质量防线
1. `npm run format` → 统一代码风格
2. `npm run lint` → 必须 0 错
3. `npm run lint:fix` 处理可自动修复的
4. `npm run test:unit` → 全过
5. `npm run build` → 0 错
6. （可选）`npm run test:e2e` → 跑 Playwright（需要先 build + 装浏览器）

---

## 八、Checkpoint（请你确认）

### 8.1 范围确认（**已确认**）

- ✅ 中等结构规范化
- ✅ 维持 Vite 构建（dist/ 加载）
- ✅ 加 Lint/Format

### 8.2 第二轮需要你定的细节

| # | 决策点 | 选项 |
|---|--------|------|
| A | 临时测试脚本（test-*.mjs）处理 | (1) 移到 `_archive/` (2) 直接删除 (3) 移到 `tests/_archive/` |
| B | `icons.png` 处理 | (1) 删除（src/icons/ 已有完整尺寸） (2) 保留 |
| C | `mock-ui-optimized.html` 处理 | (1) 删除（V1.3 mock 已取代） (2) 保留 |
| D | `提示词/自荐语.md` 处理 | (1) 归档到 `.notes/archive/` (2) 移到 `_archive/` (3) 删除 |
| E | ESLint 严格度 | (1) `recommended`（默认） (2) `recommended` + 少量自定义（推荐） (3) 极简（仅语法检查） |
| F | 是否运行 `npm run format` 自动全量改格式 | (1) 是（一次性把代码格式化） (2) 否（仅保证新代码符合风格） |

---

## 九、测试用例清单（验收标准）

### 9.1 自动化测试

| # | 命令 | 通过标准 |
|---|------|---------|
| 1 | `npm install` | 无错误，新依赖安装成功 |
| 2 | `npm run lint` | 0 errors（warnings 可接受但应 < 5） |
| 3 | `npm run format:check` | 0 errors |
| 4 | `npm run test:unit` | 全部通过，**特别是** `state-ui.test.js`（验证 import 路径正确） |
| 5 | `npm run build` | 成功生成 `dist/`，0 errors |

### 9.2 构建产物验证（手动 / 集成测试）

打开 `dist/`，验证以下文件存在：

- [ ] `manifest.json`
- [ ] `content.js`（manifest 引用）
- [ ] `background.js`（manifest 引用）
- [ ] `sidepanel.html`（manifest 引用）
- [ ] `options.html`（manifest 引用）
- [ ] `lib/html-to-image.min.js`（sidepanel.html 引用）

### 9.3 运行时验证（手动）

1. Chrome → `chrome://extensions` → 加载 `dist/`
2. 点击扩展图标 → 侧边栏应正常打开
3. 顶部"AI求职助手"标题应正常显示
4. Tab 切换（6 个 tab）应正常
5. 打开 BOSS 详情页 → 点"开始分析" → 出现 loading → 出现结果

---

## 十、风险与回滚

### 10.1 风险点

| 风险 | 概率 | 影响 | 缓解 |
|------|------|------|------|
| @crxjs/vite-plugin 不识别子目录结构 | 低 | 高 | Phase 2 立即 `npm run build` 验证 |
| 某 import 路径漏改 | 中 | 中 | 跑单元测试能立即发现 |
| 5 个 .md 文档命名混淆 | 已存在 | 低 | 不在本次范围 |
| Lint 规则过严导致大量现有代码报错 | 中 | 低 | 选 recommended + 少量自定义；可逐文件 disable |
| Prettier 一次性大改格式，干扰 review | 中 | 中 | 单独一个 commit 做 format |

### 10.2 回滚方案

- **Phase 1**（配置文件新增）：直接删除即可
- **Phase 2**（目录迁移 + import 更新）：
  - 有 git：单个 revert commit 即可
  - 无 git：精确反向操作（把 6 个文件移回 src 根 + 反向更新 5 处 import）
- **Phase 3**（根目录清理）：移走的脚本都在 `_archive/`，可直接恢复
- **Phase 4**（文档更新）：用 git diff 可视化对比

### 10.3 关键防御

- **每个 Phase 完成后立即 `npm run build` 验证**
- **任何"看起来不对"的中间状态都停下，先解决再继续**

---

## 十一、状态流转

- ⏳ PENDING → ✅ **CONFIRMED 2026-06-15**（用户第二轮 Checkpoint 通过）→ 🔄 IN_PROGRESS → ✅ DONE

### 11.1 用户决策（已锁定 2026-06-15）

| 决策点 | 用户选择 |
|--------|---------|
| 临时脚本处理 | ✅ 移到 `tests/_archive/` |
| 散落文件处理 | ✅ 按 Spec §5.1：icons.png 删除 / mock-ui-optimized.html 删除 / 提示词/自荐语.md 归档到 .notes/archive/ |
| ESLint 严格度 | ✅ recommended + 少量自定义 |
| 全量 format | ✅ 一次性全量格式化（单独 commit 隔离） |

每次 Phase 完成更新 todo list。
