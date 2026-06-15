// tests/e2e/helpers/ai-mock.js
// 拦截 /v1/chat/completions，模拟 AI 返回 3 技能点 + 自荐语 + 匹配度
// 不同 case 用不同 fixture 即可

const MOCK_AI_SUCCESS = {
  id: 'chatcmpl-mock',
  object: 'chat.completion',
  created: Date.now(),
  model: 'gpt-4o-mini',
  choices: [
    {
      index: 0,
      message: {
        role: 'assistant',
        content: `# 匹配度分析

## 综合匹配度：**78%**（良好）

## 3 个关键技能匹配点

✓ **React / Vue 框架**：3 年前端经验，React 主导，熟悉组件化、状态管理
~ **TypeScript**：项目使用过但深度一般，已熟悉基础类型和泛型
✓ **Chrome 扩展开发**：亲手做过 manifest v3 扩展，熟悉 service worker 通信

## 详细分析

候选人技术栈与岗位 JD 高度匹配，主要差距在 TS 深度，可通过 1-2 个月提升到位。建议推进面试。`,
      },
      finish_reason: 'stop',
    },
  ],
  usage: { prompt_tokens: 100, completion_tokens: 200, total_tokens: 300 },
};

const MOCK_AI_OPTIMIZED_PROMPT = {
  id: 'chatcmpl-mock-opt',
  object: 'chat.completion',
  created: Date.now(),
  model: 'gpt-4o-mini',
  choices: [
    {
      index: 0,
      message: {
        role: 'assistant',
        content: `你是一个资深求职顾问。请基于以下信息，输出匹配度分析：

# 岗位信息
- 岗位：{jobTitle}
- 公司：{company}
- 薪资：{salary}
- 要求：{requirements}

# 候选人简历
{resume}

# 输出格式
请按以下结构输出：
1. 综合匹配度（百分比 + 评级）
2. 3 个关键技能匹配点（✓ 已具备 / ~ 部分 / ✗ 缺失）
3. 自荐语（100 字以内）
4. 风险与建议`,
      },
      finish_reason: 'stop',
    },
  ],
  usage: { prompt_tokens: 50, completion_tokens: 100, total_tokens: 150 },
};

const MOCK_AI_ERROR = {
  error: {
    message: 'Invalid API key. Please check your credentials and try again.',
    type: 'invalid_request_error',
    code: 'invalid_api_key',
  },
};

/**
 * 注册 mock：根据 URL 路径分发不同 fixture
 * @param {import('@playwright/test').Page} page
 * @param {object} options
 * @param {boolean} options.fail - 模拟 API Key 无效
 * @param {boolean} options.timeout - 模拟网络超时
 * @param {string} options.fixResponse - 用 'success' | 'optimized' 切换 fixture
 */
async function mockAI(page, options = {}) {
  const { fail = false, timeout = false, fixture = 'success' } = options;

  await page.route('**/v1/chat/completions', async (route) => {
    if (timeout) {
      // 永远不响应，触发扩展侧超时
      await new Promise(() => {});
      return;
    }
    if (fail) {
      return route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify(MOCK_AI_ERROR),
      });
    }
    const payload =
      fixture === 'optimized' ? MOCK_AI_OPTIMIZED_PROMPT : MOCK_AI_SUCCESS;
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(payload),
    });
  });
}

module.exports = {
  mockAI,
  MOCK_AI_SUCCESS,
  MOCK_AI_OPTIMIZED_PROMPT,
  MOCK_AI_ERROR,
};
