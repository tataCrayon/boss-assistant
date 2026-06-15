# CONTEXT: V1.3 产品路线图 - 推理上下文

> **任务 ID**: V1.3-20260613-product-roadmap
> **类型**: 产品战略 + 路线图规划
> **执行时间**: 2026-06-13
> **执行状态**: 📋 PLANNING（调研完成）

---

## 一、起点分析

### 1.1 任务来源

用户原始诉求：
> 整理一下现有功能，为下一步的产品优化、功能升级提供参考基础，然后进行调研，看一下要怎么优化产品，怎么升级产品，还需要哪些功能，需要完善哪些功能，然后形成任务文件夹，持久化任务

**关键诉求拆解**：
| # | 诉求 | 交付物 |
|---|------|--------|
| 1 | 整理现有功能 | `research/01-existing-features-inventory.md` |
| 2 | 调研产品优化方向 | `research/02-market-research.md` |
| 3 | 调研需要的新功能 | `research/03-gap-analysis.md`（含 P0/P1/P2 排序） |
| 4 | 形成任务文件夹 | `V1.3-20260613-product-roadmap/` 整个目录 |
| 5 | 持久化任务 | 已落地到 `.aicoding/context/` |

### 1.2 前置依赖

| 依赖 | 状态 | 影响 |
|------|------|------|
| V1.1 三个 FEATURE | ✅ COMPLETED | 已纳入"现有功能清单" |
| V1.2 backlog (15 项) | 📋 BACKLOG | 已在 gap analysis 中识别"未完成项" |
| 项目 memory | ✅ 已对齐 | 硬约束（API Key 自配、CSP 友好等）已遵守 |
| `.agents/rules/` 规范 | ✅ 已对齐 | 编码规范 + 工作流规则 |

### 1.3 决策记录

| 决策点 | 方案 | 理由 |
|--------|------|------|
| V1.3 是否独立文件夹 | ✅ 独立 | 区别于功能 FEATURE 任务，本任务是**规划类** |
| 命名规范 | `V1.3-20260613-product-roadmap` | 与 V1.2 命名一致 |
| 调研方式 | 静态分析 + Web 搜索 | 静态分析覆盖内部，Web 覆盖外部 |
| 竞品选择 | 8 款（4 国内 + 4 海外） | 平衡国内外市场视角 |
| 优先级方法 | P0/P1/P2 三档 | 沿用 V1.2 既有标准 |
| 路线图范围 | V1.3 + V1.4 候选 | 既具体又有延展性 |

### 1.4 边界与不做的

- ❌ 不在本任务中**执行**任何功能开发
- ❌ 不重新生成 V1.1/V1.2 已完成项的代码
- ❌ 不预设 V1.3 启动日期（等用户确认方向）
- ❌ 不深入到每个 FEATURE 的 Spec 级别（启动后另开文件夹）
- ✅ 给出 5 个**待用户拍板**的关键决策点
- ✅ 给出**推荐执行顺序**，但不锁定实现细节

---

## 二、调研方法论

### 2.1 现有功能盘点

**方法**：代码静态分析 + UI 截图 + 现有文档交叉验证
**覆盖**：
- 4 个 Tab 模块（岗位匹配 / 便利贴 / 沟通统计 / 提示词）
- 7 个核心 JS 文件（sidepanel.js / options.js / content.js / background.js / prompt-store.js / prompt-ui.js / chat-history.js）
- 3 个 CSS 文件（tokens / base / components）
- 1 个 manifest.json
- V1.1 三个 FEATURE 文档
- V1.2 backlog 文档

**产出**：[01-existing-features-inventory.md](./research/01-existing-features-inventory.md)

### 2.2 市场调研

**方法**：Web 搜索 + 竞品官网 + 用户评价交叉验证
**覆盖 8 款产品**：

| 类别 | 产品 | 来源 |
|------|------|------|
| 国内 - Boss 类 | BOSS海投助手 | CSDN 教程 |
| 国内 - Boss 类 | Boss Show Time | CSDN 介绍 |
| 国内 - 跨平台 | Get Jobs（工作无忧） | CSDN 评测 |
| 国内 - AI 全流程 | AI简历姬（ResumeMakerOffer） | aiproducthub.cn |
| 国内 - AI 全流程 | 求职匠 Job Hunter | jiangren.com.au |
| 海外 - AI 全流程 | Eztrackr | eztrackr.app |
| 海外 - Autofill | AissenceAI | aissence.ai |
| 海外 - LinkedIn | JobLens AI | joblens-ai.com |
| 海外 - ATS | JobPilot AI | jobpilot.pt |
| 综合评测 | Tech Tools 2026 评测 | careerenlightenment.com |
| 行业报告 | AI 求职工具深度评测 | cnblogs.com |

**产出**：[02-market-research.md](./research/02-market-research.md)

### 2.3 差距分析

**方法**：将 8 款竞品的 30+ 功能 × 我们的 12 个模块 = 240 格对比矩阵
**排序标准**：
- **P0**：用户高频需求 + 我们缺失 + 实现可行
- **P1**：竞品标配 + 能形成差异化
- **P2**：长期价值 + 依赖前置功能

**产出**：[03-gap-analysis.md](./research/03-gap-analysis.md)

---

## 三、关键发现

### 3.1 战略层面

| 发现 | 启示 |
|------|------|
| 竞品正从「AI 单点工具」向「AI 全流程平台」演进 | 我们必须**横向扩展场景**（不只是 Boss），否则被淘汰 |
| 95后/00后付费意愿驱动 AI 求职 SaaS 市场 | 我们坚持**免费 + 隐私优先**反而是**差异化** |
| 7 款产品都做了「ATS 优化」，3 款做了「模拟面试」 | 这两个是**行业标配**，不做就掉队 |
| 8 款产品中 6 款支持多平台 | 「仅 Boss 直聘」是**单点缺陷** |
| 自动投递/AI 回复 HR 是**灰色地带** | 必须在「提升效率」与「账号安全」间取平衡 |

### 3.2 产品层面

| 发现 | 启示 |
|------|------|
| 我们是**唯一一个**不依赖任何云端的 Chrome 扩展 | 隐私安全 = 我们最强的护城河 |
| 我们的 4 维度自荐语评分竞品都没有 | 评分体系 = 我们的技术壁垒 |
| 卡片图分享是**国内独有** | 求职社交场景的差异化入口 |
| 便利贴/沟通统计已经是**国内同类最强** | 不要把资源浪费在补强这些模块 |
| 7 States AI 状态机是**行业领先** | 已经走完了 V3.0 "反馈先行"，可以对外宣传 |

### 3.3 风险层面

| 风险 | 应对 |
|------|------|
| Boss 直聘反爬升级（DOM 频繁变更）| 已有降级链 + dump 调试；持续监控 |
| 自动投递可能封号 | 默认半自动模式，加黑名单机制 |
| AI 调用成本（用户自费） | 复用 `chrome.storage.local` 缓存 + 评分去重 |
| 多平台适配工作量大 | 用 P0/P1/P2 渐进，先做拉勾（DOM 最简单）|
| 简历数据敏感 | 继续强化"零上传"承诺 |

---

## 四、给用户的 5 个关键决策点

详见 [TASK.md §五](./TASK.md#五关键决策点待用户拍板)

| # | 决策点 | 影响范围 |
|---|--------|---------|
| 1 | 多平台支持节奏 | 决定 V1.3 工作量 1.5-3x |
| 2 | 批量投递交互模式 | 决定是否触碰账号安全红线 |
| 3 | 模拟面试技术栈 | 决定是否引入新的后端依赖 |
| 4 | ATS 优化范围 | 决定 AI 调用量级 |
| 5 | 公司研究数据源 | 决定是否引入第三方 API 合规问题 |

---

## 五、待启动 V1.3 时

**触发条件**：用户确认 [TASK.md §五](./TASK.md#五关键决策点待用户拍板) 5 个决策点

**启动动作**：
1. 在本目录下创建 `features/` 子目录
2. 每个 P0/P1 创建一个 `FEATURE-{id}.md` 文件
3. 按 [roadmap-v1.3.md](./roadmap-v1.3.md) Phase 1 → Phase 2 → Phase 3 顺序执行
4. 每完成一个 FEATURE，状态从 `📋 TODO` → `🚧 IN PROGRESS` → `✅ COMPLETED`
5. V1.3 全部完成后，新建 `V1.3-RELEASE-NOTES.md` 归档

**不在 V1.3 启动时的动作**：
- ❌ 不修改本文件（TASK.md / CONTEXT.md / MAP.md）
- ❌ 不重写 research/ 下的调研文档（除非用户明确要求）

---

## 六、相关文件链接

- [TASK.md](./TASK.md) - 任务索引
- [MAP.md](./MAP.md) - 导航图
- [roadmap-v1.3.md](./roadmap-v1.3.md) - V1.3 路线图
- [research/01-existing-features-inventory.md](./research/01-existing-features-inventory.md)
- [research/02-market-research.md](./research/02-market-research.md)
- [research/03-gap-analysis.md](./research/03-gap-analysis.md)
- [../V1.1/](../V1.1/) - 已完成 V1.1（UI / 简历 / 提示词）
- [../V1.2-20260611-residual-tasks/](../V1.2-20260611-residual-tasks/) - V1.2 待办

---

**最后更新**：2026-06-13
