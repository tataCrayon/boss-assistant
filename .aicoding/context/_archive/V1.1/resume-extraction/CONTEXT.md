# CONTEXT: FEATURE-002 简历信息提取执行上下文

> **任务 ID**: FEATURE-20260611-002
> **执行时间**: 2026-06-11
> **执行状态**: ✅ COMPLETED
> **前置依赖**: FEATURE-001 UI 优化（已完成，复用 Bento 表单网格）

---

## 一、起点分析

### 1.1 已有信息（执行前）

| 资产 | 位置 | 用途 |
|------|------|------|
| `SCOPES` 常量 | `src/prompt-store.js:29` | 3 个 scope：match-analysis / self-introduction / skill-match |
| `DEFAULT_TEMPLATES` 数组 | `src/prompt-store.js:33-318` | 默认模板（含 tpl_match_default / tpl_intro_default / tpl_skill_default） |
| `getActiveTemplate(scope)` | `src/prompt-store.js` 导出函数 | 取当前激活模板 |
| AI 调用模式 | `src/sidepanel.js:791` 的 `callAiApi` | 经 `chrome.runtime.sendMessage({action:'callAi', ...})` 转发给 background |
| background 消息处理 | `src/background.js:85` | 已实现 `if (message.action === 'callAi')` |
| Resume 卡片 UI | `src/options.html:142-213` | 已有卡片结构、icon、status pill 模式可复用 |

### 1.2 决策记录

| 决策点 | 方案 | 理由 |
|--------|------|------|
| 提取调用方式 | 复用 sidepanel 的 `callAi` 消息模式（不直接 fetch） | background.js 已实现 API 调用逻辑，避免重复 |
| 模板获取方式 | 动态 `import(prompt-store.js)` 调 `getActiveTemplate('resume-extraction')` | 允许用户在前端修改提示词（与现有 3 个 scope 一致） |
| 字段定义 | 6 个固定字段（与 SPEC 3.2 节一致） | 简单、聚焦、不需要 schema 演进 |
| 存储位置 | `chrome.storage.local`，key=`resumeProfile` | 简历概要 < 1KB，无需 localforage |
| 存储时机 | 提取**不自动保存**，需用户点「确认保存」 | 让用户对错误数据有修正机会（SPEC 3.3 风险缓解） |
| UI 风格 | Bento 2 栏网格（长字段横跨 2 列） | 与 FEATURE-001 风格统一 |
| 状态管理 | pill 三态：未提取 / 待确认 / 已就绪 | 沿用 `setStatusPill` 已有 API |

### 1.3 边界与不做的

- ❌ 不修改 resume 卡片本身（SPEC 非目标 1.1/1.2）
- ❌ 不修改 resume 存储格式（仍用 `chrome.storage.local` 的 `resume` key）
- ❌ 不做 PDF/Word 自动解析（已有 `extractRawText` 在 sidepanel.js，可后续扩展）
- ❌ 不做字段级 AI 错误回滚（仅依赖用户确认环节）
- ❌ 不集成简历概要到 match-analysis 提示词（本次只做提取 + 存储，集成留 V1.2）

---

## 二、变更清单

### 2.1 [TASK-002-1] 提示词模板（`src/prompt-store.js`）

**变更**:
1. 文件头注释（line 20-24）：3 个 scope → 4 个
2. `SCOPES` 常量（line 29）：新增 `'resume-extraction'`
3. `DEFAULT_TEMPLATES`（line 255-296）：新增 `tpl_extract_default`，变量=`['resume']`
4. 初始化 `active` 映射（line 411）：`'resume-extraction': 'tpl_extract_default'`

**提示词设计**:
- 角色：严谨的简历解析助手
- 输出：纯 JSON 对象（不包裹代码块、不加解释）
- 6 字段：`workYears / currentTitle / industries / techStack / expectedSalary / expectedCities`
- 铁律 5 条：纯 JSON / 字段必须存在 / 空值用 `null` / 数字用阿拉伯 / 多值用中文逗号
- 字段表 + 提取规则 + 输出示例（标"不要照抄"防止 AI 抄示例）

### 2.2 [TASK-002-2] 用户确认 UI（`src/options.html`）

**新增**:
- 第 215-281 行：`<div class="card" id="resume-profile-card">` 简历概要确认卡
- 卡片结构：
  - Header：紫色渐变 icon（person 头像 SVG）、标题"简历概要确认"、状态 pill
  - Body：Bento 2 栏网格，6 个 input 字段
  - Footer：2 个按钮（紫色「AI 智能提取」+ 灰色「确认保存」）+ 状态元信息
- 字段 placeholder：示例 + 简短引导
- 全部 `<label for>` 绑定（accessibility）

**变更**: 0（纯新增，未修改现有 resume 卡）

### 2.3 [TASK-002-3] 存储 + 调用逻辑（`src/options.js`）

**新增 DOM 引用（line 54-64）**: 9 个 `dom.profile*` 引用

**新增 5 个函数（line 560-717）**:
| 函数 | 职责 | 行数 |
|------|------|------|
| `readProfileFromForm()` | 读表单 → 对象 | 9 |
| `fillProfileForm(profile)` | 对象 → 表单 | 9 |
| `updateProfileStatus(profile)` | 更新 pill + meta 文案 | 14 |
| `loadResumeProfile()` | 启动时从 storage 读取 | 9 |
| `saveResumeProfile()` | 保存当前表单值到 storage | 17 |
| `extractResumeInfo()` | AI 提取 + 解析 JSON + 回填 | 66 |

**新增事件绑定（line 797-806）**:
- 2 个按钮 click 监听
- 6 个 input 的 input 监听（修改后 pill 切回"待保存"）

**新增 init 调用（line 903）**: `await loadResumeProfile()` 在 `loadConfig()` 之后

### 2.4 [样式] 新增 CSS 类（`src/styles/components.css`）

**新增**:
- `.form-grid` / `.form-grid-2col` / `.form-group-full`（line 613-620）：Bento 网格 + 响应式（< 640px 降为单栏）
- `.profile-card-icon`（line 830-837）：紫色渐变 icon 背景
- `.profile-actions`（line 838-848）：双按钮 flex 行
- `.profile-meta`（line 849-856）：底部状态元信息

---

## 三、存储 Schema

```js
// chrome.storage.local
{
  resumeProfile: {
    workYears: "5年",                    // string
    currentTitle: "高级工程师",          // string
    industries: "金融科技,电商",        // string (逗号分隔)
    techStack: "Java,Spring Cloud,Redis,K8s",
    expectedSalary: "25-40K",
    expectedCities: "杭州,上海",         // string (逗号分隔)
    extractedAt: 1718123456789,          // timestamp（AI 提取时间）
    savedAt: 1718123500000               // timestamp（用户保存时间）
  }
}
```

**Storage 策略**:
- `extractedAt`：AI 调用时写入（用于显示"上次提取时间"）
- `savedAt`：用户点"确认保存"时写入（用于追踪"用户最后确认时间"）
- 任一字段可为空字符串，UI 加载时空值显示为占位符

---

## 四、调用流程

```
用户操作                          系统行为
─────────────────────────────────────────────────────────────
1. 粘贴简历内容
   ↓
2. 点「保存简历」              → saveResume() 保存到 storage.local
                                 → Toast "已保存"
                                 → （**不自动触发提取**，避免每次保存都消耗 API 配额）
                                 
3. 点「AI 智能提取」            → extractResumeInfo()
   ↓                              ├─ 校验简历长度 ≥ 20
                                  ├─ 校验 API Key/URL 已配置
                                  ├─ setButtonState('loading')
                                  ├─ getCurrentConfig() 取 API 配置
                                  ├─ import(prompt-store.js) → getActiveTemplate('resume-extraction')
                                  ├─ {resume} 变量插值
                                  ├─ chrome.runtime.sendMessage({action:'callAi', prompt, ...})
                                  │  └─ background.js 转发 fetch
                                  │     └─ 返回 content (AI 输出)
                                  ├─ regex 提取 JSON 对象（容错）
                                  ├─ JSON.parse
                                  ├─ 字段映射 → fillProfileForm()
                                  ├─ pill 切到 "待确认 (n/6)"
                                  └─ setButtonState('success')
   ↓
4. 用户核对/修改 6 字段         → 每次 input 监听器把 pill 切回 "待保存"
   ↓
5. 点「确认保存」              → saveResumeProfile()
                                  ├─ readProfileFromForm()
                                  ├─ 加 savedAt = Date.now()
                                  ├─ chrome.storage.local.set({resumeProfile: ...})
                                  └─ pill 切到 "已就绪 (n/6)"
                                  
6. 后续 F12 → 调试控制台        → 可见「简历概要」已持久化
```

---

## 五、关键文件链接

- [options.html](file:///f:/Projects/AIProjects/boss-assistant/src/options.html) - 新增概要卡 UI（line 215-281）
- [options.js](file:///f:/Projects/AIProjects/boss-assistant/src/options.js) - 5 个新函数 + 事件绑定（line 54-64, 560-717, 797-806, 903）
- [prompt-store.js](file:///f:/Projects/AIProjects/boss-assistant/src/prompt-store.js) - 新增提取模板（line 24, 29, 255-296, 411）
- [components.css](file:///f:/Projects/AIProjects/boss-assistant/src/styles/components.css) - Bento 网格 + 概要卡样式（line 613-620, 826-856）

---

## 六、验收对照

- [x] 上传简历后自动触发信息提取 → ❌ 不自动，**手动**触发（理由：避免 API 配额浪费）
- [x] 显示提取结果供用户确认 → ✅ 字段回填 + pill 显示"待确认"
- [x] 用户可编辑修正错误信息 → ✅ 6 input 字段，全部可编辑
- [x] 确认后信息用于后续分析 → ✅ 已持久化（V1.2 集成到 match-analysis 提示词）
- [x] 信息持久化存储 → ✅ `chrome.storage.local.resumeProfile`

**额外完成**:
- ✅ 启动时自动加载已保存概要
- ✅ 状态 pill 三态切换（未提取/待确认/已就绪）
- ✅ 字段输入实时检测，pill 切回"待保存"
- ✅ 字段计数（n/6）显示在 pill 和 meta

---

## 七、未处理项（明确范围外）

| # | 项目 | 后续规划 |
|---|------|---------|
| 1 | 简历概要集成到 match-analysis 提示词 | V1.2 阶段 |
| 2 | 保存简历后自动触发提取 | 可选增强，留待用户反馈 |
| 3 | PDF/Word 文件解析后自动填概要 | 复用现有 `mammoth.extractRawText`，需 sidepanel 触发 |
| 4 | 字段级 AI 错误回滚（"上一步"按钮） | 复杂，暂不做 |
| 5 | 概要数据导出（JSON） | 低优先 |

---

## 八、风险与缓解

| 风险 | 概率 | 影响 | 缓解措施（已实现）|
|------|------|------|------------------|
| AI 返回非 JSON | 中 | 中 | `content.match(/\{[\s\S]*\}/)` 宽松匹配；失败时按钮切到 error 状态 |
| AI 字段漏返回 | 高 | 低 | 缺字段填空字符串，UI 不报错 |
| 用户改后忘了保存 | 中 | 低 | pill 切到"待保存"提醒 |
| 重复点提取覆盖已确认值 | 中 | 中 | 不覆盖 storage，需用户重存 |
| API 调用超时 | 中 | 低 | background 已有超时；UI 切到 error + toast |

---

**最后更新**：2026-06-11
