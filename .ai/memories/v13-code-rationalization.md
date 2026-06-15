# V1.3 代码规范化

**时间**：2026-06-15
**范围**：6 文件迁移 + Lint/Format 工具链 + 根目录清理
**Spec**：[SPEC.md](../../.aicoding/context/V1.3-CODE-RATIONALIZATION-20260615/SPEC.md)

## 关键经验

### 1. Chrome 扩展 ESM 入口文件不能移
manifest.json 用相对路径引用 `src/content.js` / `src/background.js`，**重命名/移位会破坏扩展加载**。
sidepanel.html / options.html / records-page.html 顶部 `<script type="module" src="...">` 也锁定了路径。
**只有"被 import 的纯模块"才能移**到 `core/` `ui/` `infra/`。

### 2. ESLint v9 flat config 三件套
- `js.configs.recommended` —— JS 基础规则
- 自定义块中用 `languageOptions.globals` 注入全局变量（**Vitest 必须手动加** `describe/it/test/expect/beforeAll/vi`）
- `eslint-config-prettier` 放在最后关闭风格冲突
- **catch 块的 `_` 参数要加** `caughtErrorsIgnorePattern: '^_'`，否则空 catch 会报 `no-unused-vars`

### 3. Prettier + ESLint 范围要重叠
- prettierignore 要覆盖 dist / lib / pdfjs（这些是构建产物或第三方）
- eslint ignore 也要覆盖 dist（构建产物不需要 lint）
- `tests/_archive/` 双向都加 ignore（临时归档文件）

### 4. 迁移前先 grep 引用
**删/移文件前必须 grep 整个项目确认无引用**（不只看 src/，还要看 build config 和 e2e reports）。
错误做法：直接 `Remove-Item` 后看 build 是否过。正确做法：Grep 工具全仓库搜。

### 5. 散落文件的两种归宿
- **临时脚本**（test-*.mjs）→ `tests/_archive/`（保留 .mjs 扩展名便于识别为 node 脚本）
- **业务草稿**（提示词/自荐语.md）→ `.notes/archive/`（带语义目录，归档到知识体系）
- **过时 UI 文件**（mock-ui-optimized.html）→ 直接删（被 sidepanel.html 完全替代）
- **重复资源**（icons.png 在根目录 vs src/icons/）→ 删根的（manifest 只引 src/icons/）

### 6. 全量 format 的安全网
非 git 仓库时，"单独 commit 隔离"策略失效。Prettier 只改空白/缩进/引号等**机械风格**，本质低风险，可直接 `npm run format`。
git 仓库时建议用 `git commit -am "style: format" 单独提交`，便于回滚。

### 7. verify 命令一把梭
`"verify": "npm run lint && npm run format:check && npm run test:unit"` 串联三个质量门。
任何一步失败 → 整体非零退出 → CI/手工可立即定位。
不要只跑单个，组合跑能发现"lint 过了但 prettier 没格式化"的隐藏问题。

## 涉及文件清单

- 新增：`.editorconfig` `.prettierrc` `.prettierignore` `eslint.config.js`
- 移动：6 个 JS 从 `src/` 根 → `src/core|ui|infra/`
  - `logger.js` → `infra/logger.js`
  - `chat-history.js` `prompt-store.js` → `core/`
  - `state-ui.js` `notify.js` `prompt-ui.js` → `ui/`
- 删除：`icons.png`（根） `mock-ui-optimized.html`（被 sidepanel.html 替代）
- 归档：`test-*.mjs` → `tests/_archive/`；`提示词/自荐语.md` → `.notes/archive/`
- 文档：`.notes/foundation/system-map.md` 重写；`tech-context.md` 追加 1.5/1.6 节

## 踩过的坑（下次避雷）

- **no-case-declarations**：case 块里用 `const/let` 必须加 `{}` 包成块作用域
- **正则里多余的转义**：`\-` `\[` `\.` 在 `[ ]` 字符类里大多不需要转义，eslint 会报 `no-useless-escape`
- **全局变量未声明**：UMD 库（pdfjsLib / mammoth）通过 `/* global xxx */` 注释声明
- **build 后 grep 误报**：dist/ 里的 minified JS 包含 `提示词` 字符串（业务文字），不是文件引用，要排除 dist 路径
