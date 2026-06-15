# 端到端测试（E2E）

> 对应 [CASE-VALIDATION.md](../../.aicoding/context/V2.0/CASE-VALIDATION.md) 12 个用户视角场景的自动化执行脚本。

## 一、跑测试

### 1.1 一次性安装

```bash
# 1. 安装 Playwright + 下载 Chromium（~150MB）
npm install
npm run test:install

# 2. 确保 dist/ 已构建
npm run build
```

### 1.2 跑全部 Case

```bash
npm run test:e2e
```

跑完会：
- 控制台输出每个 Case 的 PASS / FAIL
- 生成 `tests/e2e/reports/report.html`（可视化报告）
- 生成 `tests/e2e/reports/report.json`（结构化报告）
- 失败时自动截屏 + 录视频到 `tests/e2e/reports/screenshots/` 和 `test-results/`

### 1.3 跑单个 Case

```bash
npx playwright test -g "C2"        # 只跑 C2
npx playwright test -g "C6|C7"     # 跑 C6 + C7
```

### 1.4 UI 模式（推荐调试用）

```bash
npm run test:e2e:ui
```

打开 Playwright 自带 UI，可视化看每步操作 + 截屏 + 重跑。

## 二、文件结构

```
tests/e2e/
├── cases.spec.cjs           # 12 个 Case 主文件
├── helpers/
│   ├── extension.cjs        # 启动 / 拿 ID / 打开 sidepanel / 重置 storage
│   └── ai-mock.cjs          # 拦截 /v1/chat/completions 返回 mock
├── reporters/
│   └── html-reporter.cjs    # 把 JSON 结果转成可视化 HTML
└── reports/                 # 输出
    ├── report.html          # 浏览器打开这个看报告
    ├── report.json          # 结构化数据
    ├── screenshots/         # 截屏
    └── exported-prompts.json# 导入导出测试产物
```

## 三、Case 列表 → 测试方法对应

| ID | 场景 | 测试文件位置 | 备注 |
|----|------|------------|------|
| C1 | 首次安装引导 | `cases.spec.cjs` test('C1 首次安装引导') | 检查 `btn-quick-setup` 可见 |
| C2 | 抓取 JD + AI 分析 | test('C2 ...') | mock AI + 抓取 fake 岗位页 |
| C3 | 便利贴增删改 | test('C3 ...') | 直接操作 DOM + 验证 storage |
| C4 | 沟通记录自动写入 | test('C4 ...') | 抓取后检查 `stat-chatting` +1 |
| C5 | 沟通统计图表 | test('C5 ...') | 检查 4 个数据卡片 + 趋势图 |
| C6 | 匹配度卡片下载 | test('C6 ...') | 触发下载事件，验证文件名后缀 |
| C7 | 3 套卡片风格切换 | test('C7 ...') | 切换 pill + 验证 class + 持久化 |
| C8 | 提示词编辑 + 变量预览 | test('C8 ...') | 填模板 + 验证变量提取 |
| C9 | 提示词版本 + 回滚 | test('C9 ...') | 改 3 次 + 验证版本列表 |
| C10 | AI 优化 | test('C10 ...') | mock AI 优化 fixture |
| C11 | 导入导出 | test('C11 ...') | 触发 download + 保存文件 |
| C12 | 异常场景 | test('C12 ...') | 3 个子场景：API 无效 / 超时 / 未配置 |

## 四、Mock 说明

`helpers/ai-mock.cjs` 提供 3 个 fixture：

| Fixture | 用途 | 对应 Case |
|---------|------|----------|
| `MOCK_AI_SUCCESS` | 默认成功（3 技能点 / 自荐语 / 78%） | C2 / C4 / C6 / C7 |
| `MOCK_AI_OPTIMIZED_PROMPT` | 优化后的 prompt | C10 |
| `MOCK_AI_ERROR` | 401 错误 | C12（API Key 无效） |

`mockAI(page, { timeout: true })` 模拟网络永不响应（用于 C12 超时测试）。

## 五、常见问题

### Q1：跑测试时 Chrome 一直没起来？
- 检查 `dist/` 是否存在：跑一次 `npm run build`
- 确认 `headless: false`（扩展测试必须 headed）
- Windows 下确保有桌面会话（远程桌面/CI 可能需要额外配置）

### Q2：某个 Case 一直 timeout？
- 第一次跑会下载 Chromium + 启动 Chrome，可能需要 1-2 分钟
- 看 `test-results/` 下的 trace.zip 复盘：`npx playwright show-trace test-results/.../trace.zip`

### Q3：想加新 Case？
1. 在 `cases.spec.cjs` 加一个 `test('C13 你的场景', async () => { ... })`
2. 用 `await snapshot(page, 'C13', '状态')` 在关键节点截屏
3. 跑：`npx playwright test -g "C13"`

### Q4：如何 mock 更多接口？
在 `helpers/ai-mock.cjs` 加新 fixture，在 spec 里 `await page.route('**/xxx', ...)`。
