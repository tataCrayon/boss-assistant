# 知识资产路由规则

> 本文档定义如何根据任务类型路由到对应的 `.notes/` 知识资产。
> **行动前四问 Q2** 阶段加载本规则，决定查阅哪类知识资产。

---

## 一、知识资产分类

```
.notes/
├── foundation/   🏗️ 基座层 — 项目"身份证"，极少变化
├── patterns/     🔧 模式层 — 可复制范本（canonical/architecture/playbooks/troubleshooting/anti-patterns）
├── knowledge/     📚 知识层 — PRD/Spec 等项目知识
└── analysis/     📊 分析层 — 业务链路深度分析
```

---

## 二、场景路由（高频常驻）

以下场景**必须**加载对应知识资产：

| 场景 | 加载资产 | 优先级 |
|------|---------|--------|
| 新功能开发 | `foundation/system-map.md` + `patterns/architecture/chrome-extension-arch.md` + `patterns/canonical/` 对应范本 | 高 |
| UI/UX 优化 | `patterns/canonical/sidepanel-ui.md` + `skills/boss-extension-ui` | 高 |
| BOSS 抓取 | `patterns/canonical/boss-dom-scraping.md` + `foundation/decisions/003-selector-fallback-chain.md` | 高 |
| 卡片截图/复制 | `patterns/canonical/card-screenshot.md` + `foundation/decisions/002-card-screenshot-strategy.md` | 高 |
| 消息传递 | `patterns/canonical/message-passing.md` | 高 |
| AI 集成 | `patterns/canonical/ai-provider.md` | 高 |
| 存储策略 | `patterns/canonical/chrome-storage.md` | 高 |
| 错误处理 | `patterns/anti-patterns.md` 反模式部分 | 中 |
| 性能优化 | `patterns/anti-patterns.md` + `analysis/` | 中 |
| 架构调整 | `foundation/decisions/` | 高 |
| 需求分析 | `knowledge/prd-original.md` + `knowledge/spec-document.md` | 高 |
| 排查 Bug | `patterns/troubleshooting/` 对应手册 | 高 |
| 迭代回顾 | `analysis/iterations-log.md` | 中 |

---

## 三、Patterns 层细粒度路由

| 任务 | 加载范本 |
|------|---------|
| 新建 Side Panel UI | `patterns/canonical/sidepanel-ui.md` |
| 抓 BOSS 任意字段 | `patterns/canonical/boss-dom-scraping.md` + `troubleshooting/boss-selector-fail.md` |
| 实现卡片复制/下载 | `patterns/canonical/card-screenshot.md` + `troubleshooting/card-blank-screenshot.md` |
| 跨上下文消息 | `patterns/canonical/message-passing.md` |
| 接入 AI API | `patterns/canonical/ai-provider.md` |
| 存取用户配置 | `patterns/canonical/chrome-storage.md` |
| 架构设计 | `patterns/architecture/chrome-extension-arch.md` |
| 第一次跑项目 | `patterns/playbooks/dev-setup.md` |
| 写 E2E 测试 | `patterns/playbooks/test-e2e.md` |
| 发布版本/上架 Chrome Web Store | `patterns/playbooks/release.md` |
| 调整评分维度 | `analysis/match-scoring/scoring-model.md` |
| 重写自荐语 Prompt | `analysis/recommendation-text/business-flow.md` |
| 新增跨上下文 Action | `analysis/message-flow/architecture.md` |

---

## 四、关键词索引（按需加载）

### 4.1 Foundation 索引

| 关键词 | 资产 | 文件 |
|--------|------|------|
| 项目简介、目标、愿景 | Project Brief | `foundation/project-brief.md` |
| 模块依赖、系统地图、数据流 | System Map | `foundation/system-map.md` |
| 技术栈、版本、硬约束 | Tech Context | `foundation/tech-context.md` |
| 架构、模块、组件 | Architecture | `foundation/architecture.md` |
| 术语、词汇、定义 | Glossary | `foundation/glossary.md` |
| 卡片截图策略 | ADR-002 | `foundation/decisions/002-card-screenshot-strategy.md` |
| BOSS 选择器降级链 | ADR-003 | `foundation/decisions/003-selector-fallback-chain.md` |
| 锁版本决策 | ADR-001 | `foundation/decisions/001-manifest-v3.md` |

### 4.2 Patterns 索引

| 关键词 | 资产 | 文件 |
|--------|------|------|
| Side Panel, 400px, UI 范本 | Canonical | `patterns/canonical/sidepanel-ui.md` |
| BOSS 抓取、降级链、黑名单 | Canonical | `patterns/canonical/boss-dom-scraping.md` |
| 卡片截图、html-to-image | Canonical | `patterns/canonical/card-screenshot.md` |
| 消息传递、sendMessage、runtime | Canonical | `patterns/canonical/message-passing.md` |
| OpenAI、Anthropic、Provider | Canonical | `patterns/canonical/ai-provider.md` |
| 存储、sync、local、5MB | Canonical | `patterns/canonical/chrome-storage.md` |
| Chrome 扩展、MV3、Service Worker | Architecture | `patterns/architecture/chrome-extension-arch.md` |
| 开发环境、调试、加载扩展 | Playbook | `patterns/playbooks/dev-setup.md` |
| E2E、Playwright | Playbook | `patterns/playbooks/test-e2e.md` |
| 截图空白 | Troubleshooting | `patterns/troubleshooting/card-blank-screenshot.md` |
| 侧边栏挤压、溢出 | Troubleshooting | `patterns/troubleshooting/sidebar-overflow.md` |
| BOSS 抓取失败、相似职位 | Troubleshooting | `patterns/troubleshooting/boss-selector-fail.md` |
| CSP、unsafe-eval、html2canvas | Troubleshooting | `patterns/troubleshooting/csp-violation.md` |
| 反模式、禁止做法 | Anti-patterns | `patterns/anti-patterns.md` |

### 4.3 Knowledge 索引

| 关键词 | 资产 | 文件 |
|--------|------|------|
| 需求、PRD、原始需求 | PRD | `knowledge/prd-original.md` |
| 规格、Spec、设计 | Spec | `knowledge/spec-document.md` |

### 4.4 Analysis 索引

| 关键词 | 资产 | 文件 |
|--------|------|------|
| 产品复盘 | Product Review | `analysis/product-review.md` |
| Case 验证 | Case Validation | `analysis/case-validation.md` |
| 迭代、版本、发布 | Iterations | `analysis/iterations-log.md` |

---

## 五、路由决策流程

```
任务开始
  │
  ├─ 是否属于高频场景？
  │   ├─ 是 → 按场景路由表加载资产
  │   └─ 否 ↓
  │
  ├─ 扫描用户输入关键词
  │   ├─ 命中 Foundation 关键词 → 加载对应资产
  │   ├─ 命中 Patterns 关键词 → 加载对应资产
  │   ├─ 命中 Analysis 关键词 → 加载对应资产
  │   └─ 未命中 ↓
  │
  └─ 不加载知识资产，直接执行
```

---

## 六、加载优先级

```
Foundation > Patterns > Analysis
```

**原因**：
- Foundation 是项目基座，理解项目必须先了解架构和技术栈
- Patterns 是可复制范本，帮助快速实现
- Analysis 是深度分析，按需加载

---

## 七、项目特定路由（AI求职助手）

| 任务类型 | 加载资产 |
|---------|---------|
| 新增 BOSS 抓取字段 | `patterns/canonical/boss-dom-scraping.md` + `troubleshooting/boss-selector-fail.md` |
| 调整卡片样式 | `patterns/canonical/card-screenshot.md` + `skills/boss-extension-ui` |
| 新增 AI Provider | `patterns/canonical/ai-provider.md` |
| 新增存储字段 | `patterns/canonical/chrome-storage.md` + `foundation/tech-context.md`（硬约束） |
| 新增 Side Panel 模块 | `patterns/canonical/sidepanel-ui.md` + `skills/boss-extension-ui` |
| Bug 修复 | 对应 `patterns/troubleshooting/*.md` + `patterns/anti-patterns.md` |
| 性能优化 | `patterns/anti-patterns.md` + `analysis/` |
| 架构调整 | `foundation/decisions/` + 编写新 ADR |

---

## 八、知识资产更新

### 8.1 更新触发条件

- 新功能开发完成 → 更新 `foundation/system-map.md`
- 新模式发现 → 添加到 `patterns/canonical/` 或 `troubleshooting/`
- 重大架构决策 → 写入 `foundation/decisions/00X-{name}.md`
- 性能/业务分析完成 → 更新 `analysis/`

### 8.2 更新流程

```
发现新知识
  │
  ├─ 严重后果？ → Rule（rules/*.md）
  ├─ 每次都遵守？ → Knowledge Asset（.notes/*）
  └─ 跨会话复用？ → Memory（.ai/memories/*）
```

### 8.3 更新后必做

1. 同步更新 `knowledge-index.md`（关键词检索表）
2. 同步更新 `AGENTS.md` / `WORKFLOW.md` 文档导航（如适用）
3. 在文件末尾追加「更新日志」章节

---

## 九、模板参考

完整的脚手架模板见 [templates/.notes-scaffold.md](../../templates/.notes-scaffold.md)。

---

**最后更新**：2026-06-13
**维护者**：Trae AI 助手
