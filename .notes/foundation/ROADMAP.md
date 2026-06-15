# 迭代路线

> 版本状态 / 优先级 / 未处理项台账 / 未来规划。
> **每季度 review 一次**，重大变更同步到本文件。

---

## 一、版本状态一览

| 版本 | 状态 | 交付时间 | 主要内容 |
|------|------|---------|---------|
| **V1.0** | ✅ 已发版 | 2026-06 之前 | 核心三件套：JD 分析 + 便利贴 + 沟通统计 |
| **V2.0** | ✅ 已发版 | 2026-06 之前 | Vite + CRXJS 重构 / Bento Grid / 玻璃拟态 / Prompt 工程化 |
| **V1.1** | ✅ READY FOR RELEASE | 2026-06-11 | UI 优化 + 简历提取 + 自荐语优化（3 个 FEATURE） |
| **V1.2** | 🚧 IN PROGRESS | 启动待定 | V1.1 收口的 15 项未处理项 |
| **V3.0** | 💭 计划中 | - | 反馈先行 + 7 States 完整接入 + token 统一重命名 |
| **V3.1** | 📋 计划中 | - | Dark Mode / 跨站支持（拉勾 / 猎聘）/ 公司背调 |
| **V4.0** | 💭 远期 | - | 求职进度看板 / AI 模拟面试 / 自动打招呼（可关闭） |

> **版本号说明**：V1.x 序列聚焦「求职体验打磨」（V1.0 核心功能 + V1.1 优化 + V1.2 收口），
> V2.x 序列是「工程化重构」（已在并行运行），V3.x 是「反馈与体验升级」。

---

## 二、V1.2 任务总览（IN PROGRESS）

来源：V1.1 三个 FEATURE 的「未处理项」汇总 → 已收口到 V1.2 单文件夹。

完整任务清单：[V1.2/FEATURE-20260611-004.md](../V1.2-20260611-residual-tasks/FEATURE-20260611-004.md)

### 2.1 P0 - 必做（3 项）

| # | 任务 | 来源 | 工作量 | 依赖 |
|---|------|------|--------|------|
| 1 | 评分 UI 集成 | FEATURE-003 §6.1 | M | `scoreIntro` 函数（已就绪） |
| 2 | 简历概要注入 match-analysis 提示词 | FEATURE-002 §7.1 | M | `resumeProfile`（已就绪） |
| 3 | PDF/Word 解析 → 自动填概要 | FEATURE-002 §7.3 | L | `mammoth.extractRawText` + `pdfjs`（已就绪） |

**建议启动顺序**（按「解锁已有能力」价值排序）：

```
Phase 1（解锁 V1.1 既有投资）：
  ① 评分 UI 集成     → 用户立刻感受到 V1.1 模板改进
  ② 简历概要注入     → 解锁 V1.1 提取流程的实际价值
  ③ PDF/Word 解析    → 覆盖更多候选人
```

### 2.2 P1 - 应做（4 项）

| # | 任务 | 来源 | 工作量 |
|---|------|------|--------|
| 4 | scoreIntro × A/B 测试联动（自动选优） | FEATURE-003 §6.2 | M |
| 5 | 评分阈值告警（< 3 分提示重生成） | FEATURE-003 §6.5 | S |
| 6 | 清理 `id="card-template"` 重复 | FEATURE-001 §3.1 | S |
| 7 | 6 个 AI touchpoint 在 JS 层的 7 States 状态机 | FEATURE-001 §3.4 | L |

**建议执行顺序**（P1 内）：

```
5（低风险，复用 #1 UI） → 4（依赖评分） → 6（低风险） → 7（重头戏，多 PR）
```

### 2.3 P2 - 可做（3 项）

| # | 任务 | 来源 | 工作量 |
|---|------|------|--------|
| 8 | 保存简历后自动触发提取（条件触发） | FEATURE-002 §7.2 | S |
| 9 | tpl_match / tpl_skill 模板优化（复用 V2 经验） | FEATURE-003 §6.4 | M |
| 10 | 评分历史持久化（V1.3 候选） | FEATURE-003 §6.3 | M |

### 2.4 P3 - 暂不做 / 长期（4 项）

| # | 任务 | 来源 | 工作量 |
|---|------|------|--------|
| 11 | 字段级 AI 错误回滚（「上一步」按钮） | FEATURE-002 §7.4 | XL |
| 12 | 概要数据导出（JSON） | FEATURE-002 §7.5 | S |
| 13 | 硬编码颜色值清理（建立 lint 规则） | FEATURE-001 §3.3 | L |
| 14 | 全量替换 V2.0 token 命名为 skill 标准（V3.0 配合） | FEATURE-001 §3.2 | XL |

> P3 除非用户明确要求，**默认不做**。每季度 review 一次是否调整优先级。

---

## 三、推荐季度规划（示例）

> 当前日期 2026-06-12，仅作规划参考。具体节奏看用户反馈。

### Q3 2026（6-8 月）— V1.2 完成

- ✅ V1.1 已发版（2026-06-11）
- 🎯 V1.2 P0 全部完成（约 4-6 周）
- 🎯 V1.2 P1 全部完成（约 4-6 周）
- 📅 V1.2 Release Notes 撰写

### Q4 2026（9-11 月）— V1.3 / V3.0 准备

- 💭 V1.3 立项（基于 P2/P3 选做 + 用户反馈）
- 💭 V3.0 立项（反馈先行 + 7 States 完整 + token 统一）
- 📅 跨站支持调研（拉勾 / 猎聘抓取适配成本评估）

### Q1 2027（12-2 月）— V3.0

- 💭 Dark Mode 上线
- 💭 跨站支持（如评估可行）
- 💭 公司背调卡片

---

## 四、关键决策与硬约束

> 来源：project_memory + .trae/rules/coding-standards.md

### 4.1 工程硬约束（务必遵守）

| # | 约束 | 来源 |
|---|------|------|
| 1 | API Key / 简历必填才能用核心功能 | 防止空跑 |
| 2 | 便利贴单页 ≤ 20 条 | UI 性能 |
| 3 | 锁定 Vite 5.4 + @crxjs/vite-plugin beta28 | 兼容性 |
| 4 | 不用前端框架 | 包体小、CSP 友好 |
| 5 | CSS 分 3 文件（tokens / base / components）无 PostCSS | 简单可控 |
| 6 | Old src 不动，新 Vite 并行 | 不破坏 V2.0 |
| 7 | API 请求走 background service worker | 绕 CORS |
| 8 | 简历存 local（5MB）非 sync（8KB） | 体积 + 余量 |
| 9 | `manifest.json` 声明 `web_accessible_resources: lib/*` | 库加载 |
| 10 | Card template 用 `position: fixed + z-index: -9999` | html-to-image 渲染 |
| 11 | Job 详情选择器必须排除 similar/recommend/related 容器 | 防误抓 |
| 12 | 自荐语 150 字硬上限（prompt / UI / 截断一致） | 防溢出 |
| 13 | background 消息白名单包含 `dumpListDom` | 调试 |
| 14 | parseAiResultForCard 不 fallback 首段 | 防误解析 |
| 15 | 旧 src 不破坏 | V2.0 仍 IN PROGRESS |

### 4.2 设计原则（不可妥协）

| 原则 | 体现 |
|------|------|
| **人机协同，安全第一** | AI 仅生成，发送由用户触发 |
| **本地优先** | 简历不上传、API Key 不外发 |
| **零远程代码** | CSP 严格，本地化所有第三方库 |
| **零 AI 痕迹 UI** | 默认紫色 + Inter 字体 + 白底，选有观点的设计 |
| **反馈先行** | 每步操作都要有反馈，每类失败都要告诉用户下一步 |
| **渐进式配置** | 未配 Key/简历 → 引导到设置页 |

### 4.3 UI/UX 强制要求

- 侧边栏宽度固定 **400px**
- Touch targets **≥ 44×44px**
- 文本对比度 **≥ 4.5:1**
- 优先使用 design tokens（**不写硬编码颜色值**）
- 7 States 完整覆盖（6 AI touchpoint × 7 states = 42 状态点）

### 4.4 AI Skills 体系（已建立）

**全局 Skills**（`c:\Users\25435\.trae\builtin\global\skills\`）：

- `design-system-tokens` — Token 化设计系统
- `ux-laws-states` — UX 法则 + 7 States 模式
- `accessibility-wcag` — WCAG 2.2 AA

**项目 Skills**（`f:\Projects\AIProjects\boss-assistant\.trae\skills\`）：

- `boss-extension-ui` — Chrome 侧边栏 UI 规范（400px / 紫色 / Bento / CSP / 抓取约束）
- `task-spawner` — 任务管理

**使用规范**：UI 工作**必须**先调用相关 skill；设计决策需在 CONTEXT.md 中标注遵循哪个 skill。

---

## 五、风险与缓解（路线图层面）

| 风险 | 概率 | 影响 | 缓解 |
|------|------|------|------|
| Boss 直聘改版，抓取失效 | 高 | 高 | 容器白名单 + 启发式查找双保险 + 调试 dumpListDom |
| BOSS 反爬加强 | 中 | 中 | 零自动化交互，AI 生成人工确认 |
| AI API 涨价 | 中 | 中 | 支持多 provider + 用户自配 |
| Chrome Manifest V4 升级 | 低 | 中 | 关注 Chrome 团队公告 |
| 竞争对手复制 | 中 | 低 | 持续 UX 打磨 + Skill 体系沉淀 |

---

## 六、变更日志

| 日期 | 版本 | 变更 |
|------|------|------|
| 2026-06-11 | V1.1 | ✅ UI 优化 + 简历提取 + 自荐语优化（3 FEATURE） |
| 2026-06-11 | V1.2 | 📋 15 项未处理项收口，V1.2 启动准备 |
| 2026-06-12 | - | 📋 整理项目级资产（README / TECH / PRODUCT / FEATURES / ROADMAP） |

---

## 七、相关资产

- [FEATURES.md](./FEATURES.md) — 每个功能详情
- [TECHNICAL-ARCHITECTURE.md](./TECHNICAL-ARCHITECTURE.md) — 架构
- [PRODUCT-OVERVIEW.md](./PRODUCT-OVERVIEW.md) — 产品定位
- [../V1.1/V1.1-RELEASE-NOTES.md](../V1.1/V1.1-RELEASE-NOTES.md) — V1.1 发布说明
- [../V1.2-20260611-residual-tasks/CONTEXT.md](../V1.2-20260611-residual-tasks/CONTEXT.md) — V1.2 启动上下文
- [../../.trae/rules/circuit-breaker.md](../../trae/rules/circuit-breaker.md) — 熔断协议（避免死循环）

---

**最后更新**：2026-06-12
**维护者**：Trae AI 助手
