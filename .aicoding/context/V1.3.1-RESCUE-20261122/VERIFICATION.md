# V1.3.1 RESCUE — 验收报告

> **日期**: 2026-11-22
> **状态**: ✅ 全部完成
> **验证**: `npm run verify` 全绿（ESLint 0 error / Prettier 全过 / Vitest 188/188）+ `npm run build` 成功

---

## 一、修复清单（19 项缺陷，全部带证据）

### 拯救坏死功能（P0）

| # | 缺陷 | 修复 | 位置 |
|---|------|------|------|
| 1 | `notify is not a function`（公司研究 10 处调用崩溃） | 全部改为 `notify.toast(...)` | sidepanel.js 公司研究模块 |
| 2 | 9 状态机从未生效（classic script 404 + 含 export 语法错误） | sidepanel.js ESM import + 删除坏 script 标签 | sidepanel.js / sidepanel.html |
| 3 | 批量分析永远显示失败（callAiApi 返回字符串却按 {ok,text} 判定） | try/catch 捕获字符串 + 新 parseBatchAiResult 容错解析 | sidepanel.js + core/batch-analysis.js |
| 4 | 批量分析抓错 JD（循环里 fetchJd 抓的是当前活动页） | 新 background `fetchJdByUrl`：后台静默开 tab 抓取+关闭 | background.js / sidepanel.js |
| 5 | 批量分析无简历上下文（dom.resumeSummary 不存在 → 恒空串） | 直接用 config.resume 注入 prompt | core/batch-analysis.js |
| 6 | 批量结果刷新即丢、无法复用 | 每条写入分析记录（batch-analyzed 状态）+ 逐条复制按钮 + CSV 增加技能差距列 | sidepanel.js / records-page |
| 7 | AI 简历提取消息格式错误（缺 payload 包装）→ 永远报"请先填写 API Base URL" | 补 payload 包装 | options.js |

### 数据破坏（P0）

| # | 缺陷 | 修复 | 位置 |
|---|------|------|------|
| 8 | records 页点一下自荐语单元格，完整文本被 80 字截断版覆盖（blur 无条件写回） | data-full 展开编辑 + 仅值变化时保存 | records-page.js |
| 9 | 无 analysis 记录的编辑被静默丢弃但仍提示"已保存" | 初始化 analysis 对象，真正写入 | records-page.js |
| 10 | 分析记录保存失败静默丢数据 | 配额超限时自动裁剪重试 + 明确告警 toast | sidepanel.js saveChatHistory |

### 权限收敛（P0，用户点名关注）

| # | 缺陷 | 修复 | 位置 |
|---|------|------|------|
| 11 | `host_permissions` 含 `<all_urls>`（安装警告"读取所有网站数据"） | 收窄为仅 zhipin.com + `optional_host_permissions` 动态授权 | manifest.json |
| 12 | `web_accessible_resources` 暴露 lib/ 给所有网站（扩展安装指纹探测） | 整块删除 | manifest.json |
| 13 | AI 调用无权限校验（收敛后需检查） | background `assertHostPermission` + `checkHostPermission` action + sidepanel PERMISSION_REQUIRED 针对性引导 | background.js / sidepanel.js |
| 14 | 设置页保存配置时不申请权限 | saveApiConfig / saveXhsMcpConfig 调 `chrome.permissions.request`（有用户手势），拒绝时说明后果 | options.js |

### 逻辑错误（P1/P2）

| # | 缺陷 | 修复 | 位置 |
|---|------|------|------|
| 15 | relay 对业务性失败也重注入+重试（列表页会再次自动点击卡片） | 仅"完全无响应"才重试 | background.js |
| 16 | parseSalary 日薪分支死代码（200-300元/天 被当月薪 200-300） | 日/时薪前置判断；顺带支持 Boss 常见"万"格式（1.5-2.5万 此前解析为 1.5 元） | core/analytics.js |
| 17 | fetchJobList 过滤条件空操作（岗位 0 vs 岗位 N） | 正则过滤占位标题 | content.js |
| 18 | options updateStepCards(fresh) 传参错误（保存简历后步骤卡永远回退"未配置"） | 传两个布尔值 | options.js |
| 19 | 简历/JD 内容含 `$&` `$'` `$$` 序列污染 prompt（两处） | 函数替换器 | options.js / sidepanel.js |

### 附带修复

- detectProviderFromUrl 只看 hostname（路径含 claude-3-5 不再误判协议；移除不支持的 gemini 分支）
- background MCP 客户端按 endpoint 缓存复用（每次调用省 2 次 RPC）
- prompt-store 版本快照超 10 条后版本号重复 → 取历史最大值+1
- options.js init：SW 冷启动 >2s 不再整页空白（loadConfig 不依赖 SW，照常执行）
- showToast 三处签名不齐（options duration 参数、records error 样式）
- records 页 storage.onChanged 自动刷新（编辑中不打断）

## 二、新增能力

1. **24h 分析缓存**：同岗位+同简历+同模型 24h 内复用结果（省时省钱），「重新生成」绕过缓存
2. **批量分析闭环**：抓取 → 勾选 → 后台逐个抓 JD → AI 分析（带简历）→ 逐条复制 → 自动入记录 → CSV 导出
3. **首次配置完成引导**：配置从未就绪→就绪瞬间，明确告知"可以开始了"
4. **批量面板使用说明**：预告后台 tab 行为，避免用户困惑

## 三、死代码清理

- 删除 `src/core/chat-history.js`（558 行，零引用；sidepanel.js 自有实现，且无 ESM export）

## 四、验证结果

```
✓ ESLint:   0 errors（53 warnings，均为存量 unused-vars 风格提示）
✓ Prettier: All matched files use Prettier code style!
✓ Vitest:   10 files / 188 tests passed（新增 24 个：batch-analysis 11 + analytics-salary 13）
✓ Build:    dist/ 产出成功，manifest 校验通过
```

产物核验：
- dist/manifest.json → version 1.3.1 / host_permissions 仅 zhipin / optional 已声明 / WAR 已删
- dist/sidepanel.html → 无 `src="state-ui"` classic 引用（0 处）

## 五、已知遗留（本次明确不做，见 SPEC 三）

- sidepanel.js 巨石（5565 行）未拆分 —— 风险大于收益
- e2e（Playwright）未跑 —— 需 headed 浏览器环境，单测已覆盖核心纯逻辑
- options.js Ctrl+S 焦点歧义、extractResumeInfo 防重入 —— 低频，列入 V1.4
- "万/年"年薪格式、单值"2万"已支持，"X-X万/年"年薪区间仍按月薪处理（Boss 卡片极少出现）
