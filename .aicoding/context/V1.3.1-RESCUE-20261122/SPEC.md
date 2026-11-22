# V1.3.1 RESCUE — 产品拯救计划 Spec

> **日期**: 2026-11-22
> **性质**: 全权委托交付（用户明确授权：PM/设计/开发一体，不中断确认）
> **目标**: 拯救现有版本 —— 修复致命缺陷 + 收敛权限 + 补齐核心体验，交付一个"好用的、权限干净的产品"

---

## 一、用户痛点回顾（PM 视角）

求职者在 Boss直聘的核心痛点与产品应对：

| 痛点 | 产品功能 | 现状 |
|------|---------|------|
| 信息过载，不知道哪个岗值得投 | 岗位分析（匹配度+自荐语+卡片） | ✅ 主流程完整可用 |
| 海投效率低 | 列表批量分析 | ❌ **完全坏掉**（见 A-3/A-4） |
| 投之前想了解公司口碑 | 公司研究（小红书 MCP） | ⚠️ 主链路通，反馈层崩溃（见 A-1） |
| 进度混乱 | 分析记录 + 仪表盘 | ✅ 基本可用，小修 |
| 面试话术焦虑 | 便利贴 | ✅ 可用 |
| 简历对不上 JD | 诊断中心 | ✅ 可用（9 状态机失效，见 A-2） |

**结论**：主流程（单岗分析）质量高，但 3 个增值功能中 2 个处于坏死状态。
用户下载插件 → 用主流程没问题 → 点"列表批量"永远失败 / 点"公司研究"反馈崩溃 → **差评级体验**。

## 二、已确认缺陷清单（事实核验过，含证据）

### A-1【P0·运行时崩溃】`notify is not a function`
- 证据：`src/sidepanel.js:5317,5324,5399,5454,5456,5474,5477,5486,5501,5503` 共 10 处
  以 `notify('...')` 直接调用；而 `src/ui/notify.js:387` 导出的 `notify` 是对象
  `{ toast, banner, progress, ... }`，不是函数。
- 影响：公司研究模块所有 toast 反馈 + 错误提示路径抛 TypeError，用户点"开始研究"
  不输公司名 → 无提示直接崩；复制/重新生成/错误反馈全部静默失败。
- 修复：全部改为 `notify.toast('...')`。

### A-2【P0·功能失效】9 状态机（state-ui）从未生效
- 证据链：
  1. `src/sidepanel.html:2714` 以 classic script 引用 `state-ui.js`，但文件在 `src/ui/state-ui.js` → 404；
  2. 即使路径正确，`src/ui/state-ui.js:305` 含 `export {...}`，classic script 解析必抛 SyntaxError；
  3. `sidepanel.js` 未 import 该模块，20+ 处 `window.stateUI?.setState(...)` 因可选链静默无效。
- 影响：V1.3 主打的 AI 触点 9 状态机（loading/error/empty/partial…）全部无效，
  用户看到的是无状态反馈的原始 DOM。
- 修复：`sidepanel.js` 顶部 `import './ui/state-ui.js'`（副作用 import，模块内部已挂 window.stateUI），
  删除 HTML 中坏 script 标签。

### A-3【P0·功能坏死】批量分析永远报"AI 分析失败"
- 证据：`src/sidepanel.js:5019` 判定 `aiResult.ok` / `aiResult.text`；
  但 `callAiApi`（`src/sidepanel.js:1533`）成功时**返回字符串**、失败时**抛异常**，
  永远不会返回 `{ok, text}` 结构 → 成功结果也被记为失败。
- 影响：批量分析 100% 显示失败，功能死亡。
- 修复：改为 try/catch 捕获字符串结果。

### A-4【P0·逻辑错误】批量分析抓错 JD
- 证据：`src/sidepanel.js:5007-5012` 对每个 job 循环发送 `{action:'fetchJd'}`，
  该 action 抓的是**当前活动标签页**的 JD（background.js relayToActiveTab），
  与 `job.url` 无关 → 所有岗位共用同一份（当前页）JD 分析。
- 影响：即使修好 A-3，批量结果也是错的（N 个岗位同一 JD）。
- 修复：新增 background `fetchJdByUrl` action —— 后台静默开 tab（active:false）→
  等待加载 → 注入抓取 → 关闭 tab。串行 + 3s 超时兜底，失败降级为
  "仅用标题/薪资/公司 + 简历"轻分析。遵守"零自动点击"铁律（只读不交互）。

### A-5【P1·数据丢失】批量分析结果无处安放
- 现状：结果只渲染在侧边栏临时 DOM，刷新即丢；无法导出、无法进分析记录。
- 修复：① 每条结果写入分析记录（status:'batch-analyzed'）；② 结果区支持逐条复制自荐语；
  ③ 保留导出 CSV。

### A-6【P1·权限过宽】manifest 权限不收敛（用户点名关注）
- 证据（`src/manifest.json`）：
  1. `host_permissions: ["*://*.zhipin.com/*", "<all_urls>"]` —— `<all_urls>` 唯一真实用途是
     background 代理用户自配的 AI endpoint（域名不可预知）。安装时弹"读取和更改您在所有网站上的数据"，
     信任成本极高。
  2. `web_accessible_resources: {resources:["lib/*"], matches:["<all_urls>"]}` ——
     lib/ 仅被 sidepanel.html（扩展页）使用，content/background 均未引用（grep 验证），
     完全可删。
- 修复方案：
  1. `host_permissions` 收窄为 `["*://*.zhipin.com/*"]`；
  2. 新增 `optional_host_permissions: ["https://*/*", "http://*/*"]`；
  3. options.js 保存 API 配置时 `chrome.permissions.request` 动态申请（有用户手势），
     侧边栏 AI 调用前 `chrome.permissions.contains` 检查，缺失时 banner 引导去设置授权；
  4. 删除 `web_accessible_resources`；
  5. background `callAi` 前置权限检查，返回结构化错误 `PERMISSION_REQUIRED`。
- 收益：安装警告从"所有网站"降为仅 Boss直聘 + 按需授权，隐私故事完整
  （README 已承诺"零上传"，权限层面要自洽）。

### A-7【P2·体验】同一岗位重复分析无缓存
- 现状：每次点分析都重新调 AI（花钱+耗时 5-30s）。路线图曾规划 24h 缓存未实现。
- 修复：以 `jobId + 简历指纹 + prompt版本` 为 key，chrome.storage.local 缓存 24h；
  命中时展示缓存结果并提示"24h 内已分析过，点击重新分析可强制刷新"。

### A-8【P2·引导】首次使用断点
- 现状：setup banner 提示去设置，但用户在 options 页配置完回来没有"下一步"引导。
- 修复：配置齐全后首次回到岗位分析 tab，toast+按钮态明确提示"现在可以分析了"；
  `checkSetupStatus` 已监听 storage 变化，补齐回来自动检测页面的动效反馈。

## 三、明确不做（本次边界）

- ❌ 大重构 sidepanel.js（5565 行）—— 风险大于收益，仅做增量修复
- ❌ AI 智能回复 HR / 模拟面试 —— 新功能，超出"拯救"范畴
- ❌ 暗色模式 / 多平台支持 —— V2.0 范围
- ❌ 流式输出 —— background SSE 代理改造风险高，放 V1.4

## 四、验收标准

- [ ] 公司研究：空公司名点击 → toast 提示（不再崩溃）；复制/重新生成反馈正常
- [ ] 9 状态机：分析中自荐语区出现 loading spinner；抓取失败出现 error 卡（带重试按钮）
- [ ] 列表批量：抓取 → 勾选 → 批量分析 → 全部成功显示匹配结果（不再是永远失败）
- [ ] 批量分析每条岗位使用各自 JD（后台静默抓取），结果可写入分析记录 + 逐条复制
- [ ] 权限：新装用户安装时不再请求 `<all_urls>`；配置 API 时动态授权；拒绝授权时有明确引导
- [ ] `npm run verify`（lint + format + 单测）通过；`npm run build` 成功
- [ ] 新增/更新的单元测试覆盖：批量结果判定、权限检查、缓存逻辑
