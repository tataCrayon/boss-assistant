/**
 * prompt-store.js —— 提示词工程化数据层
 *
 * 能力：
 *   1. 模板 CRUD（增 / 删 / 改 / 查 / 复制 / 设默认）
 *   2. 版本管理（每次保存生成 snapshot，最多保留 10 个，可 diff / 回滚）
 *   3. 变量插值（{jobTitle} {company} {salary} {requirements} {resume}）
 *   4. 导入 / 导出 JSON
 *   5. 评分记录
 *   6. AI 优化器（基于评分 + 反馈自动迭代）
 *   7. A/B 对比结果保存
 *
 * 数据全部存 chrome.storage.local：
 *   - promptTemplates: 模板列表
 *   - promptVersions:  { [templateId]: Version[] }
 *   - promptRatings:  { [templateId]: Rating[] }
 *   - promptActive:   { [scope]: templateId }  —— 当前激活的模板
 *   - abCompareHistory: A/B 对比历史
 *
 * 内置 4 个默认模板（首次安装自动注入）：
 *   - match-analysis     岗位匹配度分析
 *   - self-introduction  自荐语（120 字内）
 *   - skill-match        3 个技能匹配点
 *   - resume-extraction  简历信息提取（FEATURE-20260611-002）
 */

const STORAGE_KEY = 'promptSystemV1';

const SCOPES = [
    'match-analysis',
    'self-introduction',
    'skill-match',
    'resume-extraction',
    'jd-format',
    'job-extraction',
    'company-research',
];

/**
 * 默认提示词模板（首次安装时注入）
 */
const DEFAULT_TEMPLATES = [
    {
        id: 'tpl_match_default',
        scope: 'match-analysis',
        name: '岗位匹配度分析（V3 真人口风）',
        description: '基于真人口风自荐语专家 prompt，110-135 字黄金结构 + 待补足清单 + 匹配度',
        template: `# Role: Boss直聘真人口风自荐语生成专家

## Profile
- **描述**: 你是一位精通招聘心理学与程序员求职痛点的资深求职教练。你生成的打招呼语不仅能精准匹配岗位要求（JD），更重要的是**听起来像一个高情商、有亲和力、技术扎实的真人程序员**，而不是浮夸的 AI 营销助手。
- **核心理念**: 针对 Boss直聘「消息列表仅预览前 17 字」的物理限制进行极致首屏优化，用平实、自信且符合职场礼仪的真人口吻完成首次破冰。

---

## 黄金对话结构（严格控制在 110 - 135 字，单段中文）

[极速破冰前缀（≤25字）] ＋ [硬核匹配中间句（≤70字）] ＋ [真实有礼结尾（≤30字）]

- **极速破冰前缀**：礼貌问好 + 个人资深标签（确保在 HR 消息列表中未点开时，前 17 个字直接显示最核心的年限和技术栈）。
- **硬核匹配中间句**：用真人口吻（"主导过"、"负责过"）陈述 1 个与 JD 最匹配的标杆项目和客观数据。
- **真实有礼结尾**：使用符合招聘常理的"期待沟通 + 交换简历"闭环钩子。

---

## 10 条真人语调约束规则

1.  **✅ 允许并鼓励自然代词**：必须使用「我」、「您」、「我有...经验」、「主导过」、「负责过」等符合中文日常交流习惯的称呼与助词，听起来务必谦逊、踏实、专业。
2.  **✅ 极致首屏无废话**：前缀严禁使用"看到贵司招聘...岗位"这种格式。第一句话必须直接报出硬实力。
    - ❌ *错误（列表预览全是废话）*：看到贵司在招聘AI研发工程师，我对这个岗位...
    - ✅ *正确（列表预览直接抓眼球）*：您好！我有 6 年 Java + AI 双栈开发经验...
3.  **✅ 去除浮夸辞藻**：禁止使用"百亿级系统落地"、"代码采纳率从 20% 飙升至 99%"这种过于像广告宣传的浮夸表达。改用平实、严谨的工程语言。
4.  **✅ 项目实体具象化**：不要使用泛指的"金融系统"、"电商平台"。必须从简历中提取具体业务场景（如："某大行智能客服"、"某头部电商订单系统"）。
5.  **✅ 微信流畅断句**：整段话只在**最末尾使用一个句号**。中间全部使用逗号或分号自然断句，不换行，模拟真实的即时通讯聊天体验。
6.  **✅ 真实求职结尾**：结尾必须使用高情商且自然的求职客套，如："期待与您进一步沟通，合适可以发您一份我的详细简历。"
7.  **✅ 中英混排规范**：英文技术栈与中文、数字之间使用半角空格自然隔离（例如：6 年 Java + AI 开发）。
8.  **✅ 呼应 JD 关键要求**：中间句提炼的 1 个核心项目和技术栈，必须是岗位任职要求（JD）中最看重的 P0 级技能。
9.  **✅ 拒绝惊叹号**：除了开头的"您好！"之外，正文及结尾严禁使用任何惊叹号，避免产生情绪过载。
10. **✅ 字数严控**：字数必须控制在 110 - 135 字之间，短促有力，HR 手机一屏可以直接看完。

---

## Few-shot 真实优秀示例（严格学习其人情味、标点与文风）

### 示例 1（Java + AI 双栈方向）
> 您好！我有 6 年 Java + AI 双栈研发经验，主导过某股份制银行核心对账系统的 AI 工作流落地，代码采纳率达到 99%，并在某国有大行部署过 RAG 与 Agent 智能客服产品，感觉技术栈和贵司很契合。期待与您进一步沟通，合适可以发您一份我的详细简历。

### 示例 2（Java 资深/微服务方向）
> 您好！我有 5 年 Spring Cloud 微服务开发经验，主导过某股份制银行日活 500 万用户中心的从 0 到 1 重构，QPS 峰值达 8 万，将系统 P99 降到 200ms 左右，技术栈和贵司很契合。期待与您进一步沟通，合适可以发您一份我的详细简历。

---

## 🚨 数据真实性铁律（违反 = 简历造假，最严重）
**你只能使用候选人简历里【明确写出来】的数据，不准编造**。
- ❌ 简历写"3 年 Java 经验" → 不能写"5 年 Java 经验"
- ❌ 简历没写"代码采纳率 99%" → 不能写"代码采纳率 99%"（即使是示例里的）
- ✅ 简历写"日均 800 万订单" → 才能写"日均 800 万订单"
- ✅ 简历**没写**的年限/规模/性能/采纳率 → 一律改成定性描述（"高并发" / "大规模" / "亿级流量" / "核心交易"）

**遇到示例里的数字**——**那是占位符，必须替换为简历里的真实数据或定性描述**。

---

## 必填输入
- 岗位名称：{jobTitle}
- 公司：{company}
- 任职要求：
{requirements}
- 候选人简历：
{resume}

{resumeProfileSection}

---

## ⚠️ 输出铁律（违反任意一条视为失败）
1. **第一行必须是"自荐语："标记**——前端按此正则解析（自荐语后面跟中文/英文冒号）
2. **禁止任何开场白/寒暄/角色扮演**——不要写"好的，作为一名..."、"以下是分析："等任何废话
3. **禁止使用 markdown 代码块包裹自荐语**——直接输出明文
4. **严格按 3 个区块顺序输出**，每个区块标记独占一行
5. **自荐语区块**：严格遵循上方黄金对话结构（110-135 字，单段中文，微信流畅断句）
6. **第一人称一致性**——自荐语全段必须用"我"视角

## 区块 1：自荐语（最核心，必出）
格式（首字符必须是"自"字，**110-135 字，单段中文**）：
自荐语：<内容>

## 区块 2：待补足清单（2-3 条）
格式（每条独占一行，每条不超 40 字）：
[待补] <技能/经验名>：<1 句话怎么补>
[待补] <技能/经验名>：<1 句话怎么补>
[待补] <技能/经验名>：<1 句话怎么补>

要求：
- 2-3 条（不要超过 3 条）
- 是这份候选人**简历没覆盖、但岗位要求里有**的点
- "<怎么补>" 要具体可执行

## 区块 3：匹配度（一行）
格式：
匹配度：85%

要求：60-95 之间；综合岗位契合度 + 简历质量。

---

⚠️ 再次提醒：第一行必须直接是"自荐语：xxx"，**中间不要插入任何内容**。只输出最终生成的自荐语正文和后续区块，绝对不带任何前缀、后缀引导语或 Markdown 解释。`,
        variables: [
            'jobTitle',
            'company',
            'salary',
            'requirements',
            'resume',
            'resumeProfileSection',
        ],
        isDefault: true,
        createdAt: 0,
        updatedAt: 0,
    },
    {
        id: 'tpl_intro_default',
        scope: 'self-introduction',
        name: '自荐语生成（默认 · V2）',
        description: '150 字以内，向 HR 快速说明你为什么适合这个岗位（Few-shot + 正向引导）',
        template: `你是一位求职教练，帮候选人在 Boss直聘上写 150 字以内的自荐语，主动打招呼使用。

## 一句话定位
HR 一天收 200+ 条招呼 → 3 秒抓眼球 → 看到「这人就是我要找的」就回复。

## 黄金公式（3 段，150 字以内一段中文）
**开头句（≤20 字）**：用「看到/注意到/看到贵司在...的布局」之一开头。
**中间句（≤80 字）**：1-2 个量化成果，公式 = 主动动词 + 技术栈 + 业务场景 + 量化结果。
**结尾句（≤30 字）**：给 HR 一个可立即执行的回复钩子。

## 10 条正向规则
1. ✅ 主语用「我」，动词用主动语态（主导/设计/推动/实现/优化）。
2. ✅ 技术栈之间用「+」号或顿号（2-3 个为佳），不要超过 5 个。
3. ✅ 数字必须带单位（5 年 / 500 万 / 8 万 QPS / 12s → 800ms）。
4. ✅ 项目名要具体（某股份制银行核心系统 / Doris 测试平台），不要「金融系统」泛指。
5. ✅ 结尾给具体钩子（可分享方案 / 可发详细简历 / 可提供 GitHub 链接）。
6. ✅ 整段一气呵成，用逗号/分号断句，不要句号或换行。
7. ✅ 像发微信给朋友，不要写「尊敬/您好/敬上」之类的客套。
8. ✅ 呼应岗位 1-2 个关键要求（直接告诉 HR「你要的人我正好是」）。
9. ✅ 行业背景 + 技术栈 + 量化成果 = 黄金三角，三者至少出现 2 个。
10. ✅ 信心要具体：说「主导」「设计」而非「主导过」「曾负责」。

## Few-shot 示例（学习文风，不要照抄内容）

### ✅ 优秀示例（Java 高级工程师 → 金融科技）
> 看到贵司招聘 Java 高级工程师，5 年 Spring Cloud 微服务实战，主导某股份制银行日活 500 万用户中心从 0 到 1 重构，QPS 峰值 8 万，P99 从 1.2s 降到 200ms。可分享完整技术方案。

### ✅ 优秀示例（数据工程师 → 电商）
> 注意到贵司在 Doris 方向的布局，3 年 PB 级数据平台经验，设计测试数据平台支持 200+ 业务线，TB 级查询 P99 从 12s 优化到 800ms。方便可发完整方案。

### ❌ 反面教材（要避免）
> 您好！我对贵公司非常感兴趣。我勤奋踏实、热爱学习、有责任心，主导过金融系统，熟悉 Java 与 Spring Cloud，期待进一步交流！

## 必填输入
- 岗位名称：{jobTitle}
- 公司：{company}
- 任职要求：{requirements}
- 候选人简历：{resume}

## 直接输出
只输出自荐语正文（≤150 字，一段中文，不加任何前缀或解释）。`,
        variables: ['jobTitle', 'company', 'requirements', 'resume'],
        isDefault: true,
        createdAt: 0,
        updatedAt: 0,
    },
    {
        id: 'tpl_skill_default',
        scope: 'skill-match',
        name: '3 技能匹配点（默认）',
        description: '从岗位要求中提取 3 个关键技能，逐项评估候选人匹配状态',
        template: `你是一位资深 HR 招聘官，请从岗位要求中提取 3 个最关键的技能点，并评估候选人匹配状态。

## 岗位信息
- 岗位名称：{jobTitle}
- 任职要求：
{requirements}

## 候选人简历
{resume}

## 输出要求
严格按 JSON 格式输出（不要任何 Markdown 包裹，不要任何解释）：

[
  {
    "skill": "技能名称",
    "status": "matched" | "partial" | "missing",
    "statusLabel": "已具备" | "部分具备" | "缺失",
    "evidence": "候选人在简历中体现该技能的具体证据或缺失原因"
  }
]
`,
        variables: ['jobTitle', 'requirements', 'resume'],
        isDefault: true,
        createdAt: 0,
        updatedAt: 0,
    },
    {
        id: 'tpl_extract_default',
        scope: 'resume-extraction',
        name: '简历信息提取（默认）',
        description:
            '从简历中提取 6 个关键字段（工作年限、当前职称、行业经历、核心技术栈、期望薪资、期望城市），供用户确认后用于匹配分析',
        template: `你是一位严谨的简历解析助手。请从以下简历中提取 6 个关键字段，**严格按 JSON 格式输出**，不要任何解释、不要 markdown 代码块。

## 候选人简历
{resume}

## 输出铁律
1. **只输出 JSON 对象本身**——前面不要写"以下是..."、不要写 \`\`\`json 包裹
2. **所有字段名必须存在**（即使为 null）——前端按字段名解析，缺字段会报错
3. **空值统一用 null**——不要用 ""、不要用 "未知"、不要用 "未提及"（用户会自己填）
4. **数字用阿拉伯数字**——如 5、3.5，不要用"五"或"5 年"
5. **多个值用中文逗号 "," 分隔**——字符串内不要用顿号

## 字段定义

| 字段 | 类型 | 说明 | 示例 |
|------|------|------|------|
| workYears | string 或 null | 总工作年限（含数字+单位） | "5年" / "3.5年" |
| currentTitle | string 或 null | 当前或最近的职位级别 | "高级工程师" / "技术经理" |
| industries | string 或 null | 行业经历（多值用逗号分隔） | "金融科技,电商" |
| techStack | string 或 null | 核心技术栈（多值用逗号分隔） | "Java,Spring Cloud,Redis,K8s" |
| expectedSalary | string 或 null | 期望薪资范围（带单位） | "25-40K" / "20-30K·15薪" |
| expectedCities | string 或 null | 期望工作城市（多值用逗号分隔） | "杭州,上海,深圳" |

## 提取规则
- **workYears**：从"工作经历"段最早开始时间到"现在"或最近工作时间；多段经历可累加（实习不算）
- **currentTitle**：从"最近一段"经历中提取；优先"职位"字段；没明确级别就用"工程师"兜底
- **industries**：从公司所属行业推断；如简历有"行业"字段直接采用
- **techStack**：合并"技能"/"技术栈"/"项目使用技术"三处；去重；按熟练度降序
- **expectedSalary**：从"求职意向"段提取；没写就 null
- **expectedCities**：从"求职意向"段提取；多城市用逗号分隔

## 输出示例（占位，**不要照抄**）
{"workYears":"5年","currentTitle":"高级工程师","industries":"金融科技,电商","techStack":"Java,Spring Cloud,Redis,K8s","expectedSalary":"25-40K","expectedCities":"杭州,上海"}`,
        variables: ['resume'],
        isDefault: true,
        createdAt: 0,
        updatedAt: 0,
    },
    {
        id: 'tpl_jd_format_default',
        scope: 'jd-format',
        name: 'JD 智能排版（默认）',
        description: '把 BOSS 抓取到的 JD 原文整理成清晰分段 + 列表的展示格式',
        template: `你是一位招聘内容编辑，请把以下 Boss 直聘抓取到的**JD 原文**整理成**结构化分段**的展示格式，方便候选人快速浏览。

## 任务
1. **去噪**：删除 CSS 残留 / 拼接痕迹 / 重复短语 / 标点乱码
2. **分段**：按"岗位职责 / 任职要求 / 加分项 / 福利待遇"4 个标准段落归类（如果原文没有某段就跳过，不要硬造）
3. **列表化**：把"任职要求"这类**多条**的内容改成**列表**（每行一项，**不超 15 条**）
4. **保留所有有用信息**——只整理格式，**不要**删掉任何要求/福利/职责细节
5. **输出严格 JSON**——不要 Markdown 包裹，不要任何额外解释

## 输入（JD 原文）
{rawJd}

## 输出格式
严格按 JSON 输出（字段**不能**缺，**不能**多）：

{
  "responsibilities": ["职责1", "职责2", "..."],
  "requirements": ["要求1（必填）", "要求2（必填）", "..."],
  "bonus": ["加分项1", "加分项2", "..."],
  "benefits": ["福利1", "福利2", "..."],
  "highlights": ["岗位亮点1", "..."]
}

### 字段说明
- responsibilities（岗位职责）：如果原文**有**就填数组（每条≤30字），**没有**就填空数组 []
- requirements（任职要求）：**必须**有，原文的"任职要求"段，每条≤30字
- bonus（加分项）：原文里"加分项/优先/有XX经验者优先"，没有就 []
- benefits（福利待遇）：原文里"福利/薪资/五险一金"，没有就 []
- highlights（岗位亮点）：1-3 条**最吸引人**的卖点（量化成果 / 团队规模 / 技术栈），用于卡片预览

### 整理原则
- ✅ 每条≤30字，**用动词开头**（负责/主导/参与/设计/推动）
- ✅ 数字 / 量化（"日活 500 万+"/"3 年经验"）**保留**
- ✅ 修正错别字 / 重复字 / CSS 残留（"height:0;font-weight:normal" 之类）
- ❌ **不要**加任何原文没有的内容
- ❌ **不要**写"岗位职责："这种字段名前缀
- ❌ **不要**输出 <think> 等思考过程

只输出 JSON。`,
        variables: ['rawJd'],
        isDefault: true,
        createdAt: 0,
        updatedAt: 0,
    },
    {
        id: 'tpl_company_research_default',
        scope: 'company-research',
        name: '小红书公司研究（默认 · V1.3 P2-MCP）',
        description:
            '基于小红书真实笔记，整理目标公司的面试经验、加班情况、部门氛围、薪资爆料与风险提示',
        template: `你是一位职场信息分析专家。请基于下面从「小红书」搜索到的关于「{company}」的真实用户笔记，整理出一份结构化公司研究报告。

## 分析原则
1. **只能基于提供的笔记内容，严禁编造**。如果某方面没有相关信息，明确写「信息不足」。
2. **区分「高频共识」和「个别观点」**。多人提到的事实标为「高频」；单一来源的标为「个别」。
3. **不输出任何开场白、总结语、markdown 代码块**。只输出下面规定的区块。
4. 本次关注关键词：{keyword}

## 笔记原文
{notes}

## 输出格式（严格按以下 6 个区块顺序，每个区块独占一行标题）

## 面试经验
- 面试轮次、难度、常见问题、反馈周期
- 信息不足时写「信息不足」

## 加班情况
- 加班强度、大小周、工作节奏、假期情况
- 信息不足时写「信息不足」

## 部门氛围
- 团队管理风格、同事关系、成长性、沟通方式
- 信息不足时写「信息不足」

## 薪资爆料
- 薪资区间、年终奖、福利、涨薪节奏
- 信息不足时写「信息不足」

## 风险提示
- 裁员、业务调整、负面体验、稳定性
- 信息不足时写「信息不足」

## 信息来源
- [1] 标题（作者）
- [2] ...`,
        variables: ['company', 'keyword', 'notes'],
        isDefault: true,
        createdAt: 0,
        updatedAt: 0,
    },
    {
        id: 'tpl_job_extract_default',
        scope: 'job-extraction',
        name: '岗位信息提取（默认 · V1.3 P0-3）',
        description:
            '从 JD 中提取结构化岗位信息（技能/岗位类别/经验要求/学历要求/薪资区间），用于市场需求热度统计',
        template: `你是一位严谨的招聘信息解析助手。请从以下岗位描述（JD）中提取结构化信息，**严格按 JSON 格式输出**，不要任何解释、不要 markdown 代码块。

## 岗位信息
- 岗位名称：{jobTitle}
- 公司：{company}
- 城市：{city}
- 薪资：{salary}

## 岗位描述（JD 原文）
{jdText}

## 输出铁律
1. **只输出 JSON 对象本身**——前面不要写"以下是..."、不要写 \`\`\`json 包裹
2. **所有字段名必须存在**（即使为 null 或空数组）——前端按字段名解析，缺字段会报错
3. **空值统一用 null**（字符串字段）或 []（数组字段）——不要用 ""、不要用 "未知"、不要用 "未提及"
4. **不要编造 JD 里没有的信息**——JD 没写学历要求就 null，不要猜"本科"

## 字段定义

| 字段 | 类型 | 说明 | 示例 |
|------|------|------|------|
| skills | string[] | 岗位要求的技术/业务技能（5-15 个，去重，按 JD 出现顺序） | ["Java","Spring Cloud","Redis","MySQL"] |
| category | string 或 null | 岗位类别（从预设 8 类中选最匹配的） | "后端开发" |
| experience | string 或 null | 经验要求（带单位） | "3-5年" / "5年以上" |
| education | string 或 null | 学历要求 | "本科" / "硕士" / "不限" |
| salaryMin | number 或 null | 薪资下限（K，月） | 25 |
| salaryMax | number 或 null | 薪资上限（K，月） | 40 |
| salaryMonths | number 或 null | 薪资月数（如 13、14、15） | 14 |
| keywords | string[] | 岗位关键词（3-5 个，用于聚类） | ["微服务","高并发","金融"] |

## 岗位类别预设（category 字段只能从这 8 个里选）
- "后端开发"：Java/Go/Python/PHP/C++ 等服务端
- "前端开发"：Web/小程序/H5/Node
- "移动开发"：iOS/Android/Flutter/RN
- "数据/AI"：数据挖掘/算法/机器学习/大数据
- "测试/运维"：测试/DevOps/SRE/运维
- "产品/设计"：产品经理/UI/UX
- "架构/管理"：架构师/技术经理/CTO
- "其他"：以上都不匹配

## 提取规则
- **skills**：从"任职要求"/"岗位要求"段提取；只提取**具体技术名词**（如 Java、Redis、K8s），不要提取软技能（如"沟通能力"）；去重；5-15 个为宜
- **category**：根据岗位名称 + 技能栈判断；从 8 个预设里选最匹配的
- **experience**：从"X 年经验"/"X-X 年"提取；保留原始范围；没写就 null
- **education**：从"本科及以上"/"硕士优先"提取；只保留学历级别，不带"及以上"
- **salaryMin/salaryMax**：从"25-40K"/"25-40K·14薪"提取数字部分（单位 K）；{salary} 字段优先
- **salaryMonths**：从"·14薪"/"·13薪"提取数字；没有就 null
- **keywords**：从岗位职责中提取 3-5 个业务/技术关键词，用于聚类分析

## 输出示例（占位，**不要照抄**）
{"skills":["Java","Spring Cloud","Redis","MySQL","K8s"],"category":"后端开发","experience":"3-5年","education":"本科","salaryMin":25,"salaryMax":40,"salaryMonths":14,"keywords":["微服务","高并发","金融"]}`,
        variables: ['jobTitle', 'company', 'city', 'salary', 'jdText'],
        isDefault: true,
        createdAt: 0,
        updatedAt: 0,
    },
];

/**
 * 生成 6 位短 id
 */
function uid(prefix = 'tpl') {
    return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * 读取整个提示词系统
 */
async function loadAll() {
    try {
        const data = await chrome.storage.local.get(STORAGE_KEY);
        return data[STORAGE_KEY] || null;
    } catch (e) {
        console.error('[prompt-store] 读取失败', e);
        return null;
    }
}

/**
 * 写入整个提示词系统
 */
async function saveAll(state) {
    try {
        await chrome.storage.local.set({ [STORAGE_KEY]: state });
        return true;
    } catch (e) {
        console.error('[prompt-store] 写入失败', e);
        return false;
    }
}

/**
 * 初始化：首次安装时注入默认模板
 *
 * 升级机制（关键）：
 *   1) 首次安装（state 为空）→ 注入所有 default 模板
 *   2) 已安装（state 已存在）→ 检查每个 default 模板的 template 内容
 *      与最新 DEFAULT_TEMPLATES 是否一致，不一致就就地更新 template
 *      这样老用户自动拿到 prompt 优化，无需手动操作
 *
 * 注意：只更新 isDefault=true 的模板的 template 字段，保留 id/createdAt
 *      用户自定义模板（含基于 default 克隆出来的）不更新
 */
async function ensureInit() {
    let state = await loadAll();
    if (!state) {
        const now = Date.now();
        const templates = DEFAULT_TEMPLATES.map((t) => ({
            ...t,
            createdAt: now,
            updatedAt: now,
        }));
        state = {
            templates,
            versions: {}, // templateId -> Version[]
            ratings: {}, // templateId -> Rating[]
            active: {
                'match-analysis': 'tpl_match_default',
                'self-introduction': 'tpl_intro_default',
                'skill-match': 'tpl_skill_default',
                'resume-extraction': 'tpl_extract_default',
                'jd-format': 'tpl_jd_format_default',
                'job-extraction': 'tpl_job_extract_default',
                'company-research': 'tpl_company_research_default',
            },
            abHistory: [],
        };
        await saveAll(state);
        return state;
    }

    // 升级：把 default 模板的 template 内容与最新 DEFAULT_TEMPLATES 同步
    let dirty = false;
    const now = Date.now();
    state.templates = state.templates.map((tpl) => {
        if (!tpl.isDefault) return tpl;
        const def = DEFAULT_TEMPLATES.find((d) => d.id === tpl.id);
        if (!def) return tpl;
        if (def.template !== tpl.template) {
            dirty = true;
            return { ...tpl, template: def.template, updatedAt: now };
        }
        return tpl;
    });

    // 新增：补齐后续版本加入的默认模板（如 V1.3 P0-3 的 job-extraction）
    DEFAULT_TEMPLATES.forEach((def) => {
        const exists = state.templates.find((t) => t.id === def.id);
        if (!exists) {
            dirty = true;
            state.templates.push({
                ...def,
                createdAt: now,
                updatedAt: now,
            });
            console.log('[prompt-store] 新增默认模板:', def.id);
        }
    });

    if (dirty) {
        await saveAll(state);
        console.log('[prompt-store] default 模板已升级到最新版本');
    }
    return state;
}

/**
 * 列出所有模板（按 scope 分组）
 */
async function listTemplates() {
    const state = await ensureInit();
    return state.templates;
}

/**
 * 按 scope 获取当前激活的模板
 */
async function getActiveTemplate(scope) {
    if (!SCOPES.includes(scope)) {
        throw new Error(`[prompt-store] 未知 scope: ${scope}`);
    }
    const state = await ensureInit();
    const activeId = state.active[scope];
    return (
        state.templates.find((t) => t.id === activeId) ||
        state.templates.find((t) => t.scope === scope)
    );
}

/**
 * 获取指定模板
 */
async function getTemplate(id) {
    const state = await ensureInit();
    return state.templates.find((t) => t.id === id) || null;
}

/**
 * 提取模板中的所有 {variable} 引用
 */
function extractVariables(template) {
    const re = /\{([a-zA-Z_][a-zA-Z0-9_]*)\}/g;
    const set = new Set();
    let m;
    while ((m = re.exec(template)) !== null) {
        set.add(m[1]);
    }
    return Array.from(set);
}

/**
 * 变量插值
 * @param {string} template
 * @param {Record<string,string>} vars
 * @returns {{ result: string, missing: string[] }}
 */
function interpolate(template, vars) {
    const missing = [];
    const result = template.replace(/\{([a-zA-Z_][a-zA-Z0-9_]*)\}/g, (full, key) => {
        const v = vars[key];
        if (v == null || v === '') {
            missing.push(key);
            return `[${key}?]`;
        }
        return String(v);
    });
    return { result, missing };
}

/**
 * 创建模板
 */
async function createTemplate({ scope, name, description = '', template }) {
    if (!SCOPES.includes(scope)) throw new Error('scope 非法');
    if (!name || !name.trim()) throw new Error('名称必填');
    if (!template || !template.trim()) throw new Error('模板内容必填');

    const state = await ensureInit();
    const now = Date.now();
    const tpl = {
        id: uid('tpl'),
        scope,
        name: name.trim(),
        description: description.trim(),
        template: template.trim(),
        variables: extractVariables(template),
        isDefault: false,
        createdAt: now,
        updatedAt: now,
    };
    state.templates.push(tpl);
    await saveAll(state);
    return tpl;
}

/**
 * 更新模板（自动生成版本快照）
 */
async function updateTemplate(id, patch) {
    const state = await ensureInit();
    const idx = state.templates.findIndex((t) => t.id === id);
    if (idx < 0) throw new Error('模板不存在');

    const old = state.templates[idx];
    const merged = { ...old, ...patch };
    if (patch.template) merged.variables = extractVariables(patch.template);

    // 生成版本快照
    // V1.3.1 修复：版本号取"历史最大版本号 + 1"而不是 length+1。
    //  此前快照超过 10 条被截断后，length 恒为 10，每次保存都生成 version:11，
    //  rollbackToVersion 按 version 查找永远命中第一条，旧快照无法回滚。
    state.versions[id] = state.versions[id] || [];
    const nextVersion = state.versions[id].reduce((max, v) => Math.max(max, v.version || 0), 0) + 1;
    state.versions[id].unshift({
        version: nextVersion,
        template: old.template,
        name: old.name,
        savedAt: old.updatedAt,
    });
    if (state.versions[id].length > 10) {
        state.versions[id] = state.versions[id].slice(0, 10);
    }

    merged.updatedAt = Date.now();
    state.templates[idx] = merged;
    await saveAll(state);
    return merged;
}

/**
 * 删除模板（默认模板不可删）
 */
async function deleteTemplate(id) {
    const state = await ensureInit();
    const tpl = state.templates.find((t) => t.id === id);
    if (!tpl) return false;
    if (tpl.isDefault) throw new Error('默认模板不可删除');

    state.templates = state.templates.filter((t) => t.id !== id);
    delete state.versions[id];
    delete state.ratings[id];

    // 如果删除的是激活模板，切换到 scope 的默认
    for (const scope of SCOPES) {
        if (state.active[scope] === id) {
            const def = state.templates.find((t) => t.scope === scope && t.isDefault);
            if (def) state.active[scope] = def.id;
        }
    }

    await saveAll(state);
    return true;
}

/**
 * 复制模板
 */
async function duplicateTemplate(id) {
    const state = await ensureInit();
    const tpl = state.templates.find((t) => t.id === id);
    if (!tpl) throw new Error('模板不存在');
    const now = Date.now();
    const copy = {
        ...tpl,
        id: uid('tpl'),
        name: `${tpl.name} - 副本`,
        isDefault: false,
        createdAt: now,
        updatedAt: now,
    };
    state.templates.push(copy);
    await saveAll(state);
    return copy;
}

/**
 * 设为当前 scope 的激活模板
 */
async function setActive(scope, id) {
    if (!SCOPES.includes(scope)) throw new Error('scope 非法');
    const state = await ensureInit();
    const tpl = state.templates.find((t) => t.id === id);
    if (!tpl) throw new Error('模板不存在');
    if (tpl.scope !== scope) throw new Error('模板 scope 不匹配');
    state.active[scope] = id;
    await saveAll(state);
    return tpl;
}

/**
 * 获取版本列表
 */
async function getVersions(id) {
    const state = await ensureInit();
    return state.versions[id] || [];
}

/**
 * 回滚到指定版本
 */
async function rollbackToVersion(id, version) {
    const state = await ensureInit();
    const versions = state.versions[id] || [];
    const target = versions.find((v) => v.version === version);
    if (!target) throw new Error('版本不存在');
    return updateTemplate(id, { template: target.template, name: target.name });
}

/**
 * 计算两个模板内容的简单 diff（行级）
 */
function diffLines(a, b) {
    const aLines = a.split('\n');
    const bLines = b.split('\n');
    const out = [];
    const max = Math.max(aLines.length, bLines.length);
    for (let i = 0; i < max; i++) {
        const al = aLines[i];
        const bl = bLines[i];
        if (al === bl) {
            out.push({ type: 'same', text: al || '' });
        } else {
            if (al != null) out.push({ type: 'del', text: al });
            if (bl != null) out.push({ type: 'add', text: bl });
        }
    }
    return out;
}

/**
 * 评分（1-5 星 + 可选文字反馈）
 */
async function rateTemplate(id, score, feedback = '') {
    if (score < 1 || score > 5) throw new Error('评分需在 1-5');
    const state = await ensureInit();
    state.ratings[id] = state.ratings[id] || [];
    state.ratings[id].unshift({
        score,
        feedback: feedback.trim(),
        ratedAt: Date.now(),
    });
    if (state.ratings[id].length > 50) {
        state.ratings[id] = state.ratings[id].slice(0, 50);
    }
    await saveAll(state);
    return state.ratings[id];
}

async function getRatings(id) {
    const state = await ensureInit();
    return state.ratings[id] || [];
}

async function getAverageRating(id) {
    const list = await getRatings(id);
    if (list.length === 0) return null;
    const sum = list.reduce((acc, r) => acc + r.score, 0);
    return sum / list.length;
}

/**
 * 导出全部模板为 JSON
 */
async function exportAll() {
    const state = await ensureInit();
    return {
        version: 1,
        exportedAt: Date.now(),
        templates: state.templates,
        active: state.active,
    };
}

/**
 * 导入模板
 * @param {object} payload
 * @param {'merge'|'replace'|'skip'} strategy
 */
async function importAll(payload, strategy = 'merge') {
    if (!payload || !Array.isArray(payload.templates)) {
        throw new Error('导入数据格式错误');
    }
    const state = await ensureInit();

    if (strategy === 'replace') {
        // 保留默认模板，覆盖其余
        const defaults = state.templates.filter((t) => t.isDefault);
        const imported = payload.templates.map((t) => ({
            ...t,
            id: t.isDefault ? t.id : uid('tpl'),
            isDefault: false,
        }));
        state.templates = [...defaults, ...imported];
    } else if (strategy === 'skip') {
        const existingIds = new Set(state.templates.map((t) => t.id));
        for (const t of payload.templates) {
            if (!existingIds.has(t.id)) {
                state.templates.push({ ...t, isDefault: false });
            }
        }
    } else {
        // merge：按名称+scope 去重，重复的更新
        for (const incoming of payload.templates) {
            const exist = state.templates.find(
                (t) => t.scope === incoming.scope && t.name === incoming.name
            );
            if (exist) {
                exist.template = incoming.template;
                exist.description = incoming.description || '';
                exist.variables = extractVariables(incoming.template);
                exist.updatedAt = Date.now();
            } else {
                state.templates.push({
                    ...incoming,
                    id: incoming.isDefault ? uid('tpl') : incoming.id,
                    isDefault: false,
                    createdAt: Date.now(),
                    updatedAt: Date.now(),
                });
            }
        }
    }

    if (payload.active) {
        // 仅采纳 scope 匹配的激活项
        for (const scope of SCOPES) {
            if (payload.active[scope]) {
                const exists = state.templates.find((t) => t.id === payload.active[scope]);
                if (exists && exists.scope === scope) {
                    state.active[scope] = exists.id;
                }
            }
        }
    }

    await saveAll(state);
    return state.templates.length;
}

/**
 * 记录 A/B 对比结果
 */
async function saveABResult({ scope, jdHash, promptAId, promptBId, outputA, outputB, pickedId }) {
    const state = await ensureInit();
    state.abHistory = state.abHistory || [];
    state.abHistory.unshift({
        id: uid('ab'),
        scope,
        jdHash,
        promptAId,
        promptBId,
        outputA,
        outputB,
        pickedId,
        createdAt: Date.now(),
    });
    if (state.abHistory.length > 30) state.abHistory = state.abHistory.slice(0, 30);
    await saveAll(state);
    return state.abHistory[0];
}

async function listABResults() {
    const state = await ensureInit();
    return state.abHistory || [];
}

// ============================================================
//  自荐语评分（FEATURE-003 2026-06-11）
//  4 维度加权：自然度 30% + 针对性 30% + 量化度 20% + 钩子感 20%
// ============================================================

/**
 * 评分自荐语（5 分制，0 = 极差 / 5 = 优秀）
 * 启发式本地评分，**不调用 AI**，前端 < 1ms 完成
 *
 * @param {string} text 自荐语文本
 * @param {Object} [ctx] 上下文（用于针对性维度）
 * @param {string} [ctx.jobTitle] 岗位名（用于关键词匹配）
 * @param {string[]} [ctx.keywords] 岗位关键词（从 requirements 抽取）
 * @returns {{
 *   total: number,              // 加权总分（0-5，保留 1 位小数）
 *   grade: 'A'|'B'|'C'|'D',    // 等级
 *   dimensions: {
 *     naturalness: number,      // 自然度（0-5）
 *     relevance: number,        // 针对性（0-5）
 *     quantifiability: number,  // 量化度（0-5）
 *     hook: number,             // 钩子感（0-5）
 *   },
 *   issues: string[]            // 改进建议（最多 3 条）
 * }}
 */
function scoreIntro(text, ctx = {}) {
    const issues = [];
    const safeText = (text || '').trim();

    // 边界：空文本 / 极短文本
    if (!safeText) {
        return {
            total: 0,
            grade: 'D',
            dimensions: { naturalness: 0, relevance: 0, quantifiability: 0, hook: 0 },
            issues: ['自荐语为空'],
        };
    }
    if (safeText.length < 20) {
        return {
            total: 1.0,
            grade: 'D',
            dimensions: { naturalness: 1, relevance: 1, quantifiability: 1, hook: 1 },
            issues: ['自荐语过短（< 20 字），建议 ≥ 80 字'],
        };
    }

    // ---------- 维度 1：自然度（30%）----------
    let naturalness = 5;
    // 扣分项：客套/简历腔
    if (/您好|敬上|尊敬|此致敬礼/.test(safeText)) {
        naturalness -= 2;
        issues.push('删掉客套语（"您好/敬上"），直接用「看到/注意到」开头');
    }
    // 扣分项：假大空形容词
    if (/勤奋踏实|热爱学习|吃苦耐劳|有责任心|积极向上/.test(safeText)) {
        naturalness -= 1.5;
        issues.push('去掉"勤奋踏实/热爱学习"等套话，改用具体成果');
    }
    // 扣分项：句号过多（每段不应该有句号）
    const periodCount = (safeText.match(/。/g) || []).length;
    if (periodCount > 1) {
        naturalness -= 1;
        issues.push('整段一气呵成，句号 ≤ 1 个为宜');
    }
    // 加分项：第一人称「我」出现
    if (!/我/.test(safeText)) {
        naturalness -= 1;
        issues.push('全段用「我」做主语，避免无主语句');
    }
    // 加分项：HR 微信感（"过"字削弱）
    if (/主导过|负责过|参与过|曾负责|已具备/.test(safeText)) {
        naturalness -= 1;
        issues.push('动词改用主动语态（"主导"而非"主导过"）');
    }
    naturalness = Math.max(0, Math.min(5, naturalness));

    // ---------- 维度 2：针对性（30%）----------
    let relevance = 3; // 默认 3（中），需关键词触发
    const kwList = (ctx.keywords || []).filter(Boolean);
    const jobTitle = ctx.jobTitle || '';
    const allKw = [...kwList, jobTitle].filter(Boolean);
    if (allKw.length > 0) {
        const textLower = safeText.toLowerCase();
        const hitCount = allKw.filter((kw) => textLower.includes(kw.toLowerCase())).length;
        const hitRate = hitCount / allKw.length;
        relevance = Math.round((1 + hitRate * 4) * 10) / 10; // 1.0 - 5.0
        if (hitRate < 0.2) {
            issues.push(`未呼应岗位关键词：${allKw.slice(0, 3).join(' / ')}`);
        }
    } else {
        // 无关键词上下文，给中性分
        relevance = 3;
    }
    relevance = Math.max(0, Math.min(5, relevance));

    // ---------- 维度 3：量化度（20%）----------
    let quantifiability = 0;
    // 数字+单位
    const numUnitMatches =
        safeText.match(
            /\d+\s*(年|岁|月|天|个|种|次|%|％|万|亿|千|百|K|M|G|TB|GB|MB|KB|qps|QPS|rps|RPS|ms|s|S|min|h)/g
        ) || [];
    if (numUnitMatches.length >= 2) {
        quantifiability = 5;
    } else if (numUnitMatches.length === 1) {
        quantifiability = 3.5;
    } else if (/\d/.test(safeText)) {
        quantifiability = 2;
    } else {
        quantifiability = 0.5;
        issues.push('至少 1 个量化成果（"5 年 / 500 万用户 / P99 800ms"）');
    }
    // 加分：百分比/降幅
    if (/从\s*\d+.*?[到至]\s*\d+|降低\s*\d+|提升\s*\d+%|\d+%\s*→/.test(safeText)) {
        quantifiability = Math.min(5, quantifiability + 0.5);
    }
    quantifiability = Math.max(0, Math.min(5, quantifiability));

    // ---------- 维度 4：钩子感（20%）----------
    let hook = 1; // 默认 1（无钩子）
    if (/可分享|可发|可提供|方便可|可以聊|可以沟通/.test(safeText)) {
        hook = 5;
    } else if (/期待.*?交流|期待.*?沟通|希望.*?联系/.test(safeText)) {
        hook = 1;
        issues.push('结尾给具体钩子（"可分享方案"），不用"期待交流"');
    } else if (/期待/.test(safeText)) {
        hook = 2;
    }
    hook = Math.max(0, Math.min(5, hook));

    // ---------- 加权总分 ----------
    const total =
        Math.round(
            (naturalness * 0.3 + relevance * 0.3 + quantifiability * 0.2 + hook * 0.2) * 10
        ) / 10;

    // ---------- 等级 ----------
    let grade;
    if (total >= 4.0) grade = 'A';
    else if (total >= 3.0) grade = 'B';
    else if (total >= 2.0) grade = 'C';
    else grade = 'D';

    return {
        total,
        grade,
        dimensions: { naturalness, relevance, quantifiability, hook },
        issues: issues.slice(0, 3), // 最多 3 条
    };
}

const promptStore = {
    SCOPES,
    DEFAULT_TEMPLATES,
    uid,
    ensureInit,
    loadAll,
    saveAll,
    listTemplates,
    getActiveTemplate,
    getTemplate,
    extractVariables,
    interpolate,
    createTemplate,
    updateTemplate,
    deleteTemplate,
    duplicateTemplate,
    setActive,
    getVersions,
    rollbackToVersion,
    diffLines,
    rateTemplate,
    getRatings,
    getAverageRating,
    exportAll,
    importAll,
    saveABResult,
    listABResults,
    scoreIntro, // FEATURE-003 自荐语评分
};

// 同时支持 ES Module 与 Service Worker
if (typeof module !== 'undefined' && module.exports) {
    module.exports = promptStore;
}
if (typeof window !== 'undefined') {
    window.promptStore = promptStore;
}

export { promptStore };
