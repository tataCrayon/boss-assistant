/**
 * chat-history.js - 聊天记录管理模块
 *
 * 功能：
 *   1. 基础数据结构管理
 *   2. AI 自动总结与分析
 *   3. 智能状态建议
 *   4. 进度跟踪与统计
 *
 * 数据结构：
 * {
 *   id: string,           // 唯一标识 (jobId)
 *   companyId: string,    // 公司ID
 *   companyName: string,  // 公司名称
 *   jobId: string,        // 岗位ID
 *   jobTitle: string,     // 岗位名称
 *   salary: string,       // 薪资
 *   url: string,          // 页面URL
 *   status: string,       // 状态: pending, chatting, interviewed, offered, rejected
 *   matchScore: number,   // 匹配度 (0-100)
 *   aiSummary: string,    // AI 自动总结
 *   aiNotes: string,      // AI 辅助生成的面试笔记
 *   keyPoints: string[],  // 关键点（AI 提取）
 *   nextAction: string,   // 下一步行动建议（AI 生成）
 *   notes: string,        // 用户备注
 *   createdAt: timestamp, // 创建时间
 *   updatedAt: timestamp, // 更新时间
 *   lastChatAt: timestamp,// 最后聊天时间
 * }
 */

// 状态枚举
const CHAT_STATUS = {
    PENDING: 'pending', // 待沟通
    CHATTING: 'chatting', // 沟通中
    INTERVIEWED: 'interviewed', // 已面试
    OFFERED: 'offered', // 已获offer
    REJECTED: 'rejected', // 已拒绝/不合适
};

// 状态显示文本
const STATUS_LABELS = {
    pending: '待沟通',
    chatting: '沟通中',
    interviewed: '已面试',
    offered: '已获Offer',
    rejected: '已结束',
};

// 状态颜色
const STATUS_COLORS = {
    pending: 'gray',
    chatting: 'blue',
    interviewed: 'yellow',
    offered: 'green',
    rejected: 'red',
};

// 状态进度（用于排序和显示）
const STATUS_PROGRESS = {
    pending: 0,
    chatting: 1,
    interviewed: 2,
    offered: 3,
    rejected: 4,
};

// ============================================================
//  基础数据管理
// ============================================================

/**
 * 获取所有聊天记录
 */
async function getAllChatHistory() {
    try {
        const result = await chrome.storage.local.get({ chatHistory: [] });
        return result.chatHistory || [];
    } catch (e) {
        console.error('获取聊天记录失败:', e);
        return [];
    }
}

/**
 * 保存聊天记录
 */
async function saveChatHistory(history) {
    try {
        await chrome.storage.local.set({ chatHistory: history });
        return true;
    } catch (e) {
        console.error('保存聊天记录失败:', e);
        return false;
    }
}

/**
 * 添加或更新聊天记录
 */
async function upsertChatRecord(record) {
    const history = await getAllChatHistory();
    const now = Date.now();

    const existingIndex = history.findIndex((h) => h.id === record.id);

    if (existingIndex >= 0) {
        // 更新现有记录
        history[existingIndex] = {
            ...history[existingIndex],
            ...record,
            updatedAt: now,
            lastChatAt: now,
        };
    } else {
        // 添加新记录
        history.unshift({
            ...record,
            status: record.status || CHAT_STATUS.PENDING,
            createdAt: now,
            updatedAt: now,
            lastChatAt: now,
        });
    }

    // 按最后聊天时间排序
    history.sort((a, b) => (b.lastChatAt || 0) - (a.lastChatAt || 0));

    return await saveChatHistory(history);
}

/**
 * 更新记录状态
 */
async function updateRecordStatus(id, status, notes = '') {
    const history = await getAllChatHistory();
    const index = history.findIndex((h) => h.id === id);

    if (index >= 0) {
        history[index].status = status;
        if (notes) history[index].notes = notes;
        history[index].updatedAt = Date.now();
        await saveChatHistory(history);
        return true;
    }
    return false;
}

/**
 * 更新匹配度
 */
async function updateMatchScore(id, score) {
    const history = await getAllChatHistory();
    const index = history.findIndex((h) => h.id === id);

    if (index >= 0) {
        history[index].matchScore = score;
        history[index].updatedAt = Date.now();
        await saveChatHistory(history);
        return true;
    }
    return false;
}

/**
 * 删除聊天记录
 */
async function deleteChatRecord(id) {
    const history = await getAllChatHistory();
    const filtered = history.filter((h) => h.id !== id);
    return await saveChatHistory(filtered);
}

/**
 * 清空所有记录
 */
async function clearAllChatHistory() {
    return await saveChatHistory([]);
}

/**
 * 获取统计信息
 */
async function getChatStats() {
    const history = await getAllChatHistory();

    return {
        total: history.length,
        pending: history.filter((h) => h.status === CHAT_STATUS.PENDING).length,
        chatting: history.filter((h) => h.status === CHAT_STATUS.CHATTING).length,
        interviewed: history.filter((h) => h.status === CHAT_STATUS.INTERVIEWED).length,
        offered: history.filter((h) => h.status === CHAT_STATUS.OFFERED).length,
        rejected: history.filter((h) => h.status === CHAT_STATUS.REJECTED).length,
    };
}

// ============================================================
//  AI 规整功能
// ============================================================

/**
 * 获取用户配置
 */
async function getUserConfig() {
    const defaults = {
        resume: '',
        apiType: 'openai',
        apiKey: '',
        apiUrl: 'https://api.deepseek.com/chat/completions',
        modelName: 'deepseek-chat',
    };
    try {
        const result = await chrome.storage.sync.get(defaults);
        return { ...defaults, ...result };
    } catch (e) {
        return defaults;
    }
}

/**
 * 调用 AI API
 */
async function callAiApi(config, prompt) {
    if (config.apiType === 'anthropic') {
        return await callAnthropicApi(config, prompt);
    } else {
        return await callOpenAiApi(config, prompt);
    }
}

async function callOpenAiApi(config, prompt) {
    const response = await fetch(config.apiUrl, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${config.apiKey}`,
        },
        body: JSON.stringify({
            model: config.modelName,
            messages: [
                { role: 'system', content: '你是一位专业的求职顾问，擅长总结和分析求职进度。' },
                { role: 'user', content: prompt },
            ],
            temperature: 0.7,
            max_tokens: 2048,
        }),
    });

    if (!response.ok) {
        const errorBody = await response.text();
        throw new Error(`API 请求失败 (${response.status}): ${errorBody}`);
    }

    const data = await response.json();
    return data.choices[0].message.content;
}

async function callAnthropicApi(config, prompt) {
    const response = await fetch(config.apiUrl, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'x-api-key': config.apiKey,
            'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
            model: config.modelName || 'claude-3-5-sonnet-20241022',
            messages: [{ role: 'user', content: prompt }],
            system: '你是一位专业的求职顾问，擅长总结和分析求职进度。',
            max_tokens: 2048,
        }),
    });

    if (!response.ok) {
        const errorBody = await response.text();
        throw new Error(`Anthropic API 请求失败 (${response.status}): ${errorBody}`);
    }

    const data = await response.json();
    return data.content[0].text;
}

/**
 * AI 自动总结岗位信息
 */
async function generateAiSummary(jobTitle, companyName, salary, matchScore, jdText = '') {
    const config = await getUserConfig();

    if (!config.apiKey) {
        return null;
    }

    const prompt = `请为以下求职信息生成简洁的总结：

岗位：${jobTitle}
公司：${companyName}
薪资：${salary}
匹配度：${matchScore}%

${jdText ? '岗位描述：' + jdText.slice(0, 500) : ''}

请按以下格式输出（每项20字以内）：
1. 总结：一句话概括这个岗位机会
2. 关键点：提取3个最重要的技能或要求点（用逗号分隔）
3. 建议：下一步应该做什么（一个具体可执行的行动）

请直接输出，不要有多余的解释。`;

    try {
        const result = await callAiApi(config, prompt);
        return parseAiSummaryResponse(result);
    } catch (error) {
        console.error('AI 总结生成失败:', error);
        return null;
    }
}

/**
 * 解析 AI 总结响应
 */
function parseAiSummaryResponse(text) {
    const result = {
        summary: '',
        keyPoints: [],
        nextAction: '',
    };

    // 解析总结
    const summaryMatch = text.match(/总结[：:]\s*(.+?)(?=关键点|$)/s);
    if (summaryMatch) {
        result.summary = summaryMatch[1].trim();
    }

    // 解析关键点
    const keyPointsMatch = text.match(/关键点[：:]\s*(.+?)(?=建议|$)/s);
    if (keyPointsMatch) {
        const points = keyPointsMatch[1]
            .split(/[,，]/)
            .map((p) => p.trim())
            .filter((p) => p);
        result.keyPoints = points.slice(0, 3);
    }

    // 解析建议
    const suggestMatch = text.match(/建议[：:]\s*(.+?)$/s);
    if (suggestMatch) {
        result.nextAction = suggestMatch[1].trim();
    }

    return result;
}

/**
 * AI 生成面试笔记
 */
async function generateInterviewNotes(jobTitle, companyName, matchScore, resume) {
    const config = await getUserConfig();

    if (!config.apiKey) {
        return null;
    }

    const prompt = `作为一位求职顾问，请为以下面试准备生成简短的笔记：

岗位：${jobTitle}
公司：${companyName}
匹配度：${matchScore}%

我的简历背景：${resume.slice(0, 800)}

请生成一段面试准备笔记，包括：
1. 可能被问到的3个问题及回答要点
2. 我应该反问面试官的2个问题
3. 一个亮点陈述（30字以内，展示我的优势）

请直接输出笔记内容，不要有多余的解释。`;

    try {
        const result = await callAiApi(config, prompt);
        return result;
    } catch (error) {
        console.error('AI 面试笔记生成失败:', error);
        return null;
    }
}

/**
 * AI 智能状态建议
 */
async function getAiStatusSuggestion(record) {
    const config = await getUserConfig();

    if (!config.apiKey) {
        return null;
    }

    const prompt = `作为一位求职顾问，请分析以下情况并给出状态更新建议：

当前状态：${STATUS_LABELS[record.status] || record.status}
岗位：${record.jobTitle}
公司：${record.companyName}
匹配度：${record.matchScore}%
备注：${record.notes || '无'}

请根据以下标准判断：
- 如果是初次分析后：建议"沟通中"
- 如果已沟通一段时间：建议"沟通中"或"已面试"
- 如果已有明确面试安排：建议"已面试"
- 如果已收到录用通知：建议"已获Offer"
- 如果明确不合适或被拒：建议"已结束"

请只输出建议的状态（待沟通/沟通中/已面试/已获Offer/已结束），不要有其他内容。`;

    try {
        const result = await callAiApi(config, prompt);
        const statusMap = {
            待沟通: 'pending',
            沟通中: 'chatting',
            已面试: 'interviewed',
            已获offer: 'offered',
            已获Offer: 'offered',
            已结束: 'rejected',
        };

        for (const [label, status] of Object.entries(statusMap)) {
            if (result.includes(label)) {
                return status;
            }
        }
        return null;
    } catch (error) {
        console.error('AI 状态建议生成失败:', error);
        return null;
    }
}

/**
 * AI 生成求职进度报告
 */
async function generateProgressReport() {
    const history = await getAllChatHistory();
    const stats = await getChatStats();
    const config = await getUserConfig();

    if (!config.apiKey || history.length === 0) {
        return null;
    }

    // 构建进度数据
    const activeJobs = history.filter(
        (h) => h.status === CHAT_STATUS.CHATTING || h.status === CHAT_STATUS.INTERVIEWED
    );

    const recentJobs = history.slice(0, 5).map((h) => ({
        title: h.jobTitle,
        company: h.companyName,
        status: STATUS_LABELS[h.status],
        matchScore: h.matchScore,
    }));

    const prompt = `作为一位求职顾问，请分析以下求职进度数据并生成报告：

## 求职统计
- 总投递数：${stats.total}
- 沟通中：${stats.chatting}
- 已面试：${stats.interviewed}
- 已获Offer：${stats.offered}

## 近期动态
${recentJobs.map((j, i) => `${i + 1}. ${j.title} @ ${j.company} - ${j.status} (匹配度${j.matchScore}%)`).join('\n')}

请生成一份简短的求职进度报告，包括：
1. 当前求职状态的整体评估（1-2句话）
2. 成功率分析（基于已结束岗位计算）
3. 具体建议（2-3条可执行的行动建议）

请直接输出报告内容。`;

    try {
        const result = await callAiApi(config, prompt);
        return {
            stats,
            report: result,
            generatedAt: Date.now(),
        };
    } catch (error) {
        console.error('AI 进度报告生成失败:', error);
        return null;
    }
}

/**
 * 更新记录的 AI 总结
 */
async function updateRecordAiSummary(id, summary, keyPoints, nextAction) {
    const history = await getAllChatHistory();
    const index = history.findIndex((h) => h.id === id);

    if (index >= 0) {
        history[index].aiSummary = summary;
        history[index].keyPoints = keyPoints;
        history[index].nextAction = nextAction;
        history[index].updatedAt = Date.now();
        await saveChatHistory(history);
        return true;
    }
    return false;
}

/**
 * 更新记录的 AI 笔记
 */
async function updateRecordAiNotes(id, notes) {
    const history = await getAllChatHistory();
    const index = history.findIndex((h) => h.id === id);

    if (index >= 0) {
        history[index].aiNotes = notes;
        history[index].updatedAt = Date.now();
        await saveChatHistory(history);
        return true;
    }
    return false;
}

// ============================================================
//  导出函数（供 sidepanel.js 调用）
// ============================================================

// 如果是在 sidepanel 环境，则挂载到 window
if (typeof window !== 'undefined') {
    window.ChatHistoryModule = {
        // 基础 CRUD
        getAllChatHistory,
        saveChatHistory,
        upsertChatRecord,
        updateRecordStatus,
        updateMatchScore,
        deleteChatRecord,
        clearAllChatHistory,
        getChatStats,

        // AI 规整功能
        generateAiSummary,
        generateInterviewNotes,
        getAiStatusSuggestion,
        generateProgressReport,
        updateRecordAiSummary,
        updateRecordAiNotes,

        // 状态常量
        STATUS: CHAT_STATUS,
        STATUS_LABELS,
        STATUS_COLORS,
        STATUS_PROGRESS,
    };
}
