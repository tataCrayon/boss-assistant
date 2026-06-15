# 市场调研报告（Market Research）

> **生成时间**: 2026-06-13
> **目的**: 系统化分析 8 款 AI 求职类产品，建立外部视野
> **方法**: Web 搜索 + 官网调研 + 用户评测交叉验证

---

## 一、行业全景

### 1.1 市场阶段

根据 [Gartner 2026 报告（via 简历姬评测）](https://www.resumemakeroffer.com/blog/post/91889)：
- **全球求职类 SaaS 市场规模**：47 亿美元
- **年复合增长率（CAGR）**：38%
- **中国市场规模**：12 亿美元（占全球 ~25%）
- **付费意愿驱动群体**：95 后、00 后

### 1.2 行业演进路径

```
1.0 时代：简历模板 + 招聘网站
   ↓
2.0 时代：AI 简历优化 + 职位匹配
   ↓
3.0 时代：AI 全流程求职助手（2026 主流）
   ↓
4.0 时代：AI Agent 自主求职（2027 趋势）
```

**我们的位置**：V1.1 已进入 2.0 时代，部分触及 3.0（如 4 维度评分 + 提示词工程化）。

---

## 二、8 款竞品/同行产品分析

### 2.1 国内 - Boss 直聘类

#### 🇨🇳 A. BOSS海投助手（CSDN 教程）

**来源**: [csdn.net - BOSS海投助手使用教程](https://blog.csdn.net/Yang_shengzhou/article/details/158283520)

**核心功能**:
| 功能 | 描述 |
|------|------|
| 自动批量投递 | 设定条件 → 自动扫描 → 点击「立即沟通」+ 发送自荐语 |
| 精准筛选岗位 | 关键词/地点/薪资/HR在线时间多维过滤 |
| 防重复机制 | 自动记录已投递，跳过重复 |
| AI 智能回复 | HR 回复时 AI 结合简历生成回复 |
| 可视化控制面板 | 实时显示处理进度 + 成功/失败日志 |

**价格**: 免费 + 增值服务

**亮点**: 「AI 智能回复 HR 消息」是国内创新点
**风险**: 自动投递可能封号；建议半自动模式

**对我们的启示**:
- ✅ 列表页批量投递是**用户刚需**
- ✅ AI 智能回复 HR 是**效率倍增器**
- ⚠️ 必须做**半自动 + 黑白名单**机制

---

#### 🇨🇳 B. Boss Show Time

**来源**: [csdn.net - 智能求职助手Boss Show Time](https://blog.csdn.net/gitblog_01058/article/details/157929093)

**核心功能**:
| 功能 | 描述 |
|------|------|
| 发布时间展示 | 自动识别并显示职位发布时间 |
| 多平台支持 | Boss直聘/智联/前程无忧/拉勾 4 平台 |
| 本地数据追踪 | 记录浏览历史，追踪求职进度 |
| 时间色彩渐变 | 绿色最新 → 红色过期 |

**价格**: 开源

**亮点**: 「时间色彩标识」直观高效
**对我们的启示**:
- ✅ 「过滤过期岗位」是**未满足的细分需求**
- ✅ 「HR 在线状态标识」可借鉴
- ⚠️ 多平台适配工作量需评估

---

#### 🇨🇳 C. Get Jobs（工作无忧，GitHub 2.5K+ star）

**来源**: [csdn.net - 2.5k 程序员都在用这个 AI 投简历神器](https://blog.csdn.net/m0_74837192/article/details/151261642)

**核心功能**:
| 功能 | 描述 |
|------|------|
| 5 大平台支持 | Boss直聘/前程无忧/猎聘/拉勾/智联 |
| AI 智能匹配 | 针对性打招呼语 |
| 一键批量投递 | 定时投递功能 |
| 智能过滤 | 过滤不活跃 HR / 猎头岗位 |
| 图片简历自动发送 | 提高回复率 |
| 企业微信通知 | 投递结果实时推送 |

**价格**: 开源

**亮点**: 「图片简历 + 企业微信通知」是国内首创
**对我们的启示**:
- ✅ 5 平台是**国内标配**
- ✅ 定时投递可作为**未来功能**
- ⚠️ 自动投递的合规性需谨慎

---

### 2.2 国内 - AI 全流程类

#### 🇨🇳 D. AI简历姬（ResumeMakerOffer）

**来源**: [aiproducthub.cn - AI简历姬](https://aiproducthub.cn/sites/ai-resume-maker-tool-ats-optimization-features.html)

**核心功能**:
| 功能 | 描述 |
|------|------|
| 3 分钟生成可投递初稿 | 输入 JD + 个人经历，输出 PDF/Word |
| 旧简历一键解析 | 结构化提取，修复缺失 |
| JD 关键词映射 + ATS 校验 | 自动解析关键词，生成匹配度报告 |
| 一岗一版批量适配 | 多版本管理 + 模板切换 |
| 投递追踪与提醒 | 自动记录 + 状态标记 |
| 模拟面试 | 压力面/案例面/HR 面 3 种模式 |
| 薪资谈判助手 | 整合 Levels.fyi / 薪智 / 看准网 |

**价格**: 免费基础版 + 49.9 元终身会员

**亮点**:
- **多模型 + 多温度生成 + 事实核验流水线**
- **自动薪资提取 + 验证**
- **24h 本地缓存**（避免重复请求）

**对我们的启示**:
- ✅ ATS 校验是**简历优化**的硬需求
- ✅ 模拟面试是**杀手锏**
- ⚠️ 薪资数据接入需考虑合规

---

#### 🇨🇳 E. 求职匠 Job Hunter

**来源**: [jiangren.com.au - 求职匠 Job Hunter](https://jiangren.com.au/tools/job-hunter)

**核心功能（9 大模块）**:
| 模块 | 描述 |
|------|------|
| JD Analysis | 75% 匹配度 + 三色标注（具备/部分/缺失）|
| Interview Prep | 根据岗位自动匹配面试真题 |
| LinkedIn Profile SEO | 7-8 维度逐项打分 |
| Company Research | 公司行业/规模/融资/近期新闻 |
| Cold Outreach | AI 起草 connection request |
| Feed & Post | 动态分析 + 帖子生成 |
| ... | 还有 3 个模块 |

**价格**: 免费

**亮点**:
- **LinkedIn Profile SEO** 是创新点
- **Cold Outreach 起草** 利用对方背景个性化
- **9 模块闭环** 覆盖求职全流程

**对我们的启示**:
- ✅ 公司研究卡是**面试前 3 分钟必看**
- ✅ Cold Outreach 可作为**延展场景**（暂不做）
- ✅ 9 模块布局可参考（V1.3 先做 7 个）

---

### 2.3 海外 - AI 全流程类

#### 🇺🇸 F. Eztrackr

**来源**: [eztrackr.app - Top 12 AI Tools for Job Searching](https://www.eztrackr.app/blog/ai-tools-for-job-searching)

**核心功能**:
| 功能 | 描述 |
|------|------|
| Integrated GPT-4 Suite | 求职信生成器 + 简历生成器 + 技能匹配评分 |
| Data-Driven Job Search | 数据分析面板，可视化求职过程 |
| Kanban Board | 看板视图，8 阶段管理 |
| Timeline View | 时间线视图 |

**价格**: 免费 + Pro 高级功能

**亮点**: **数据驱动** + **可视化** 是核心卖点
**对我们的启示**:
- ✅ 数据洞察 dashboard 值得**深度做**
- ✅ Kanban 看板是**沟通统计的升级版**
- ⚠️ 海外 SaaS 收费模式国内不适用

---

#### 🇺🇸 G. AissenceAI

**来源**: [aissence.ai - Autofill Every Job Application](https://www.aissence.ai/chrome-extension)

**核心功能（12 工具）**:
| 功能 | 描述 |
|------|------|
| 1-Click Autofill | 自动填写申请表单（Workday/Greenhouse 等）|
| AI Answer Generator | GPT-4 回答开放性问题 |
| ATS Match Score | ATS 兼容性实时评分 |
| Cover Letter Generator | 3 段式求职信 |
| Job Tracker | 自动记录所有申请 |
| Auto-Apply Mode | 自动投递（可设置）|
| Resume Tailor | 自动重写简历匹配关键词 |
| Skills Gap Analysis | 技能差距分析 |
| Profile Vault | 个人信息加密保险库 |

**价格**: 免费安装 + Pro 订阅

**亮点**: **Autofill 跨 100+ ATS** 是核心壁垒
**对我们的启示**:
- ✅ Resume Tailor（关键词匹配）= ATS 优化
- ✅ Skills Gap Analysis = 我们已有的「技能不足诊断」可强化
- ⚠️ Auto-Apply 模式**有合规风险**

---

#### 🇺🇸 H. JobLens AI（LinkedIn 专属）

**来源**: [joblens-ai.com - LinkedIn JobLens AI](https://www.joblens-ai.com/)

**核心功能**:
| 功能 | 描述 |
|------|------|
| Smart Job Filtering | 自动隐藏已看/已申请/被推广的岗位 |
| Dismiss Tracking | 关闭后 90 天内不再显示 |
| AI-Powered Job Summaries | 多模型 + 多温度 + 事实核验 |
| 24h Local Cache | 重复访问 0 重新请求 |
| Privacy First | 仅发送 JD 文本到 AI |

**价格**: 免费 + Pro ($6.99 周 / $29 季 / $49 终身)

**亮点**:
- **「事实核验流水线」** 是技术差异化
- **24h 本地缓存** = 性能 + 隐私双赢
- **BYOK 终身** 模式 = 用户成本可控

**对我们的启示**:
- ✅ 24h 本地缓存可借鉴（减少 API 调用）
- ✅ 「事实核验」可作为**自荐语评分的强化方向**
- ⚠️ LinkedIn 专属场景不一定适用

---

#### 🇺🇸 I. JobPilot AI

**来源**: [jobpilot.pt - JobPilot AI](https://jobpilot.pt/)

**核心功能**:
| 功能 | 描述 |
|------|------|
| One-Click Autofill | 50+ ATS 平台自动填充 |
| AI Cover Letters | PDF 下载 / 复制 / 直接粘贴 |
| Smart AI Chatbox | 智能问答（8 语言）|
| AI Job Discovery | 500+ 顶级公司推荐 |
| Application Tracker | 8 阶段管道 |
| Privacy First | chrome.storage.sync 本地存储 |

**价格**: 免费 + Pro $4.99/月

**亮点**:
- **BYO API key = 用户控制 AI 成本**（核心商业策略）
- **多语言** 是国际化关键
- **chrome.storage.sync** 跨设备同步

**对我们的启示**:
- ✅ 跨设备同步可作为**未来 V1.4+ 功能**
- ✅ BYO API key 模式验证可行
- ⚠️ 海外 ATS 平台我们不适用

---

### 2.4 行业评测参考

#### 📊 Tech Tools 2026 评测

**来源**: [careerenlightenment.com - Tech Tools 2026](https://careerenlightenment.com/tech-tools-job-search-2026)

**8 大类别最佳工具**:
| 类别 | 推荐 | 我们的对应 |
|------|------|----------|
| 求职管理 | Teal | 沟通统计（可升级）|
| AI 简历 | Rezi / ChatGPT | 简历提取（无 ATS）|
| ATS 优化 | Jobscan | ❌ 无 |
| 自动化 | Simplify.jobs | ❌ 无 |
| 面试准备 | Big Interview + Yoodli | ❌ 无 |
| 人脉拓展 | LinkedIn AI | ❌ 无 |
| 文案润色 | Grammarly | ❌ 无 |
| 个人品牌 | Canva | 卡片图（差异化）|

#### 📊 2026 AI 求职工具评测

**来源**: [cnblogs.com - 2026年5款AI求职利器深度评测](https://www.cnblogs.com/nut-king/p/20431146)

**5 款产品解析**:
| 产品 | 杀手锏 | 技术栈 |
|------|--------|--------|
| 鹅来面 OfferGoose | AI 模拟面试 + 实时提词器 | LLM + CV + RL + Edge AI |
| AI简历姬 | 3 分钟生成可投递初稿 | 双引擎架构 |
| 简历优化师 | HR 10 秒筛选视角诊断 | NLP 评分 |
| 面试通 | 8-10 轮真实追问 | 多轮对话 LLM |
| 求职百科 | 行业/公司/岗位知识库 | RAG |

**关键技术趋势**:
- **NLP for Resume Parsing & Matching**（简历解析匹配）
- **CV for Interview Behavior Analysis**（面试行为分析）
- **LLMs for Content Generation**（内容生成）
- **Reinforcement Learning for Adaptive Interviewing**（RL 自适应面试）

---

## 三、竞品功能对比矩阵

| 功能 | 我们的 | 海投 | ShowTime | GetJobs | 简历姬 | 求职匠 | Eztrackr | Aissence | JobLens | JobPilot |
|------|--------|------|----------|---------|--------|--------|----------|----------|---------|----------|
| **JD 抓取分析** | ✅ 强 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| **4 维度评分** | ✅ 独家 | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ 1维 | ✅ 1维 | ❌ | ❌ |
| **自荐语生成** | ✅ 强 | ✅ | ❌ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| **卡片图分享** | ✅ 独家 | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| **多平台** | ❌ 1 | ❌ 1 | ✅ 4 | ✅ 5 | ❌ 1 | ✅ 4 | ✅ 30+ | ✅ 100+ | ✅ 1 (LinkedIn) | ✅ 50+ |
| **批量投递** | ❌ | ✅ | ❌ | ✅ | ❌ | ❌ | ❌ | ✅ 自动 | ❌ | ✅ 自动 |
| **AI 回复 HR** | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| **模拟面试** | ❌ | ❌ | ❌ | ❌ | ✅ 3模 | ✅ | ❌ | ❌ | ❌ | ❌ |
| **公司研究** | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ |
| **ATS 优化** | ❌ | ❌ | ❌ | ❌ | ✅ 强 | ❌ | ✅ | ✅ | ❌ | ✅ |
| **数据洞察** | ⚠️ 弱 | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ✅ 强 | ✅ | ❌ | ✅ |
| **Kanban 看板** | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ | ✅ | ✅ |
| **薪资谈判** | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| **Cold Outreach** | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ |
| **事实核验** | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ | ✅ 独家 | ❌ |
| **24h 缓存** | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ | ✅ 独家 | ❌ |
| **BYO API Key** | ✅ | ❌ | - | - | ❌ | - | ❌ | ❌ | ✅ | ✅ |
| **本地优先** | ✅ 独家 | ❌ | - | - | ❌ | - | ❌ | ❌ | ✅ | ✅ |
| **零上传隐私** | ✅ 独家 | ❌ | - | - | ❌ | - | ❌ | ❌ | ⚠️ | ⚠️ |
| **免费** | ✅ 完整 | ✅ | ✅ | ✅ | ⚠️ 限制 | ✅ | ⚠️ 限制 | ⚠️ 限制 | ⚠️ 限制 | ⚠️ 限制 |

**统计**:
- 我们的**独家项**: 4 维度评分、卡片图分享、零上传隐私、本地优先（4 项）
- 我们的**主要缺口**: 多平台、批量投递、AI 回复 HR、模拟面试、公司研究、ATS 优化（6 项）
- 我们的**弱项**: 数据洞察、Kanban 看板、薪资谈判（3 项）

---

## 四、定价模式对比

| 产品 | 免费 | 付费 | 我们的策略 |
|------|------|------|----------|
| 我们 | ✅ 完整功能 | - | **完全免费 + 隐私优先**（差异化）|
| 简历姬 | 基础 | 49.9 终身 | - |
| 求职匠 | ✅ 全部 | - | - |
| Eztrackr | 50 jobs | Pro 不公开 | - |
| Aissence | 安装 | Pro 订阅 | - |
| JobLens | 基础过滤 | $6.99/$29/$49 | - |
| JobPilot | 基础 + 3/月 | $4.99/月 | - |
| BOSS海投 | ✅ | 增值 | - |
| Get Jobs | ✅ | - | - |

**启示**: **免费 + 完整功能** 是国内同类工具的共识，付费主要针对**增值服务**（多平台、批量、企业功能）。

**我们的护城河**: 不收费 + 不上传数据 + 不收集统计，**与所有 SaaS 形成差异化**。

---

## 五、技术趋势（来自 2026 评测）

| 趋势 | 采用方 | 我们是否要做 |
|------|--------|------------|
| **NLP 简历解析匹配** | Rezi/简历姬 | ✅ V1.3 P1-2 ATS |
| **CV 面试行为分析** | 鹅来面 | ⚠️ 长期（需视频）|
| **LLM 内容生成** | 8/8 竞品 | ✅ 已在用 |
| **RL 自适应面试** | 鹅来面 | ⚠️ 长期 |
| **Edge AI 实时提词** | 鹅来面 | ⚠️ 长期（需 ASR）|
| **多模型 + 多温度生成** | JobLens | ⚠️ 评估成本 |
| **事实核验流水线** | JobLens/简历姬 | ✅ V1.4 候选 |
| **24h 本地缓存** | JobLens/简历姬 | ✅ 立即可做（性能优化）|
| **RAG 知识库** | 求职百科 | ⚠️ V1.4+（需向量库）|
| **Skill / MCP 协议** | 阶跃星辰 Skill | ⚠️ 观望 |

---

## 六、用户痛点（来自用户评测）

### 6.1 Boss海投助手评论区

- ✅ "AI 生成的打招呼语确实更有针对性"
- ✅ "图片简历让 HR 能够快速了解候选人"
- ✅ "过滤机制保证了投递的精准性"
- ❌ "投递频率有限制"（平台限制）
- ❌ "BOSS 每天只能发起 100 次新聊天"（硬约束）

### 6.2 Get Jobs 使用体验

- ✅ "不到 2 小时投递 50 份简历"
- ✅ "回复率比预想高"
- ❌ "Java 21 + Maven 环境配置麻烦"
- ❌ "BOSS 直聘功能最完整"

### 6.3 AI简历姬

- ✅ "面试邀请概率提升 41%"
- ✅ "HR 回复率 10% → 70%"
- ❌ "需要付费才能解锁高级功能"

### 6.4 求职匠

- ✅ "覆盖 2000+ 中国本土岗位"
- ✅ "中文岗位语义理解"
- ❌ "LinkedIn SEO 评分要 LinkedIn 账号"

---

## 七、关键发现

### 7.1 行业现状

1. **AI 全流程化是主流**：8 款产品都在向「分析 + 生成 + 跟踪 + 优化」全链路演进
2. **多平台是标配**：8 款中 6 款支持 2+ 平台
3. **ATS 优化是硬需求**：5 款做了 ATS 校验
4. **模拟面试是差异化**：仅 2 款做（鹅来面/简历姬/面试通）
5. **公司研究是新增趋势**：仅求职匠做了
6. **数据洞察是高级功能**：3 款做到（Eztrackr/Aissence/JobPilot）

### 7.2 用户痛点（未充分满足）

| 痛点 | 现有方案 | 我们的机会 |
|------|---------|----------|
| **列表页批量处理** | 海投助手等 | ✅ V1.3 P0-1 |
| **HR 消息回复慢** | 海投助手 | ✅ V1.3 P0-2 |
| **简历过 ATS** | 简历姬/Rezi | ✅ V1.3 P1-2 |
| **面试不知道会问什么** | 鹅来面/求职匠 | ✅ V1.3 P1-1 |
| **面试前不熟悉公司** | 求职匠 | ✅ V1.3 P1-3 |
| **不知道自己转化率** | Eztrackr | ✅ V1.3 P1-4 |
| **数据不安全感** | 多数竞品 | ✅ 我们的护城河 |

### 7.3 我们的护城河（差异化）

| 护城河 | 价值 |
|--------|------|
| **零上传 + 零 CDN + 零统计** | 数据主权，用户 100% 控制 |
| **BYO API Key** | 用户控制 AI 成本 |
| **4 维度评分** | 国内独创 |
| **卡片图分享** | 国内独创（社交裂变入口）|
| **提示词工程化** | 国内独创（高级用户可定制）|
| **7 States 状态机** | 国内领先 |
| **完全免费 + 完整功能** | 国内外罕见 |

---

## 八、给产品策略的建议

### 8.1 V1.3 必做（覆盖行业标配）

1. **P0-1 列表页批量投递**（行业标配）
2. **P0-2 AI 智能回复 HR**（行业创新点）
3. **P0-3 V1.2 backlog 收口**（技术债）

### 8.2 V1.3 强烈建议（形成差异化）

4. **P1-1 模拟面试**（杀手锏 + 行业领先）
5. **P1-2 ATS 简历优化**（行业标配 + 我们护城河）
6. **P1-3 公司研究**（求职匠已验证）
7. **P1-4 数据洞察**（行业趋势）

### 8.3 长期观望（技术不成熟）

- 实时面试提词器（需 ASR + Edge AI）
- 视频面试分析（需 CV 模型）
- Cold Outreach（合规风险）
- 多端同步（chrome.storage.sync quota 限制）

---

## 九、参考链接

### 9.1 竞品官网

- [BOSS海投助手 - CSDN 教程](https://blog.csdn.net/Yang_shengzhou/article/details/158283520)
- [Boss Show Time - CSDN 介绍](https://blog.csdn.net/gitblog_01058/article/details/157929093)
- [Get Jobs（工作无忧）- CSDN 评测](https://blog.csdn.net/m0_74837192/article/details/151261642)
- [AI简历姬（ResumeMakerOffer）](https://aiproducthub.cn/sites/ai-resume-maker-tool-ats-optimization-features.html)
- [求职匠 Job Hunter](https://jiangren.com.au/tools/job-hunter)

### 9.2 海外产品

- [Eztrackr](https://www.eztrackr.app/)
- [AissenceAI](https://www.aissence.ai/chrome-extension)
- [JobLens AI](https://www.joblens-ai.com/)
- [JobPilot AI](https://jobpilot.pt/)

### 9.3 行业评测

- [Tech Tools to Take Your Job Search 2026](https://careerenlightenment.com/tech-tools-job-search-2026)
- [2026年5款AI求职利器深度评测](https://www.cnblogs.com/nut-king/p/20431146)
- [2026年求职软件大横评](https://www.resumemakeroffer.com/blog/post/91889)
- [大学生求职 skill 盘点](https://juejin.cn/post/7642208723860946998)

---

**最后更新**: 2026-06-13
