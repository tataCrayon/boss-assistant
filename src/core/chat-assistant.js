/**
 * chat-assistant.js - 沟通助手 + 面试准备卡的纯逻辑（V2.0，便于单元测试）
 *
 * 沟通助手：抓取 Boss 聊天页对话上下文 → AI 结合简历/JD 生成 3 条不同语气的候选回复
 * 面试准备：基于 JD + 简历生成 8 个最可能被问的问题 + 答题要点
 *
 * 合规铁律：只生成文本，绝不发送；「填入」仅写聊天输入框，用户自己检查后手动发送。
 */

// ============================================================
//  聊天消息规范化
// ============================================================

/**
 * 规范化从聊天页抓到的消息列表。
 * - 过滤空消息 / 系统消息（时间戳、"对方正在输入"等）
 * - role 允许 me / hr / unknown
 * - 按出现顺序保留，最多保留 limit 条（取最近的）
 *
 * @param {Array<{role?: string, text: string}>} raw
 * @param {number} limit
 * @returns {Array<{role: string, text: string}>}
 */
export function normalizeChatMessages(raw, limit = 20) {
    const SYSTEM_NOISE = [
        /^\d{1,2}:\d{2}(:\d{2})?$/, // 时间戳
        /对方正在输入|正在输入\.\.\.|消息已读|已送达/,
        /以下为新消息|———|———/,
    ];

    const cleaned = (Array.isArray(raw) ? raw : [])
        .map((m) => ({
            role: ['me', 'hr'].includes(m?.role) ? m.role : 'unknown',
            text: String(m?.text || '')
                .replace(/\s+/g, ' ')
                .trim(),
        }))
        .filter((m) => {
            if (!m.text || m.text.length < 1 || m.text.length > 800) return false;
            return !SYSTEM_NOISE.some((re) => re.test(m.text));
        });

    // 相邻重复去重（DOM 抓取常见：同一条消息被容器嵌套抓到两次）
    const deduped = cleaned.filter((m, i) => i === 0 || m.text !== cleaned[i - 1].text);

    return deduped.slice(-limit);
}

// ============================================================
//  回复生成 Prompt
// ============================================================

/**
 * 构建聊天回复生成 prompt。
 * 输出格式与 parseChatReplies 严格对应。
 *
 * @param {object} ctx
 * @param {Array<{role: string, text: string}>} ctx.messages - 规范化后的消息（最后一条通常是 HR 的问题）
 * @param {string} ctx.jobTitle
 * @param {string} ctx.company
 * @param {string} ctx.jdText
 * @param {string} ctx.resumeText
 * @param {string} ctx.analysisSummary - 该岗位历史分析摘要（匹配度/差距等，可为空）
 * @returns {string}
 */
export function buildChatReplyPrompt(ctx) {
    const msgs = Array.isArray(ctx?.messages) ? ctx.messages : [];
    const dialogue = msgs
        .map((m) => {
            const who =
                m.role === 'me' ? '我' : m.role === 'hr' ? 'HR' : '（身份不明，根据内容判断）';
            return `${who}：${m.text}`;
        })
        .join('\n');

    const parts = [
        '你是一位求职沟通教练。我正在 Boss直聘 和 HR 聊天，请根据以下对话，帮我生成 3 条候选回复。',
        '',
        '## 要求',
        '- 像真人发微信，口语自然，不要"您好，感谢您的回复"这种客服腔开头（除非首次打招呼）',
        '- 不要编造简历里没有的经历或数据',
        '- 涉及薪资时如果不清楚市场行情就表达开放态度，不乱报数',
        '- 每条 60-120 字',
        '',
        '## 对话记录（按时间顺序）',
        dialogue || '（暂无对话内容）',
    ];
    if (ctx?.jobTitle) parts.push('', `## 应聘岗位：${ctx.jobTitle}`);
    if (ctx?.company) parts.push(`## 公司：${ctx.company}`);
    if (ctx?.jdText) parts.push('', '## 岗位JD（节选）', String(ctx.jdText).slice(0, 1500));
    if (ctx?.resumeText)
        parts.push('', '## 我的简历（节选）', String(ctx.resumeText).slice(0, 1200));
    if (ctx?.analysisSummary) parts.push('', '## 此前岗位分析摘要', ctx.analysisSummary);

    parts.push(
        '',
        '## 输出格式（严格按此格式，每条前用标记行，不要 markdown 列表符号和加粗）',
        '回复1（专业稳重）：',
        '<第一条回复内容>',
        '回复2（热情积极）：',
        '<第二条回复内容>',
        '回复3（简短直接）：',
        '<第三条回复内容>'
    );
    return parts.join('\n');
}

/**
 * 解析 AI 生成的 3 条候选回复。
 * 容错：中文/英文冒号、带不带括号说明、多行正文（到下一个"回复N"标记或结尾）。
 *
 * @param {string} text
 * @returns {Array<{tone: string, text: string}>} 长度 0-3
 */
export function parseChatReplies(text) {
    const raw = String(text || '');
    const replies = [];
    // 兼容 "回复1（专业稳重）：" 与 "回复1：" 两种标记形态
    const markerRe = /回复\s*([123])\s*(?:（\s*([^）]*)\s*）)?\s*[：:]/g;

    const marks = [];
    let m;
    while ((m = markerRe.exec(raw)) !== null) {
        marks.push({ index: m.index, tone: (m[2] || '').trim(), after: markerRe.lastIndex });
    }

    for (let i = 0; i < marks.length; i++) {
        const start = marks[i].after;
        const end = i + 1 < marks.length ? marks[i + 1].index : raw.length;
        const body = raw
            .slice(start, end)
            .replace(/\n\s*(回复\s*[123])[\s\S]*$/, '') // 兜底：截掉误吞的下一个标记
            .trim();
        if (body) replies.push({ tone: marks[i].tone || `候选${i + 1}`, text: body });
    }

    // 容错：AI 没按格式输出 → 整段文本作为单条候选
    if (replies.length === 0 && raw.trim()) {
        replies.push({ tone: 'AI 原文', text: raw.trim() });
    }
    return replies.slice(0, 3);
}

// ============================================================
//  面试准备卡
// ============================================================

/**
 * 构建面试准备 prompt。输出格式与 parseInterviewPrep 严格对应。
 */
export function buildInterviewPrepPrompt(ctx) {
    const parts = [
        '你是一位资深面试教练。基于下面的岗位 JD 和我的简历，',
        '预测面试中最可能被问的 8 个问题，并给出答题要点。',
        '',
        '## 要求',
        '- 覆盖：项目深挖 2-3 题、技术基础 2-3 题、场景/设计 1-2 题、动机与稳定性 1-2 题',
        '- 要点要**结合我的简历内容**给出具体答案方向，不写"准备一个例子"这种空话',
        '- 每题要点 2-4 条，每条一句话',
        '',
    ];
    if (ctx?.jobTitle) parts.push(`## 应聘岗位：${ctx.jobTitle}`);
    if (ctx?.company) parts.push(`## 公司：${ctx.company}`);
    if (ctx?.jdText) parts.push('', '## 岗位JD（节选）', String(ctx.jdText).slice(0, 2000));
    if (ctx?.resumeText)
        parts.push('', '## 我的简历（节选）', String(ctx.resumeText).slice(0, 1500));
    parts.push(
        '',
        '## 输出格式（严格按此格式，不要 markdown 列表符号和加粗）',
        '问题1：为什么离职？',
        '要点：一句话方向；一句话方向；一句话方向',
        '问题2：……',
        '要点：……'
    );
    return parts.join('\n');
}

/**
 * 解析面试准备结果。
 * @returns {Array<{question: string, points: string[]}>}
 */
export function parseInterviewPrep(text) {
    const raw = String(text || '');
    const lines = raw.split('\n');
    const items = [];
    let current = null;

    for (const line of lines) {
        const qMatch = line.match(/问题\s*(\d+)?\s*[：:]\s*(.+)/);
        if (qMatch) {
            if (current) items.push(current);
            current = { question: qMatch[2].trim(), points: [] };
            continue;
        }
        const pMatch = line.match(/要点\s*[：:]\s*(.+)/);
        if (pMatch && current) {
            current.points = pMatch[1]
                .split(/[；;]|(?<=[^。！？])。/)
                .map((s) => s.trim())
                .filter(Boolean);
            continue;
        }
        // 要点行的续行（AI 偶尔换行写要点）
        if (current && current.points.length > 0 && line.trim() && !/问题\s*\d/.test(line)) {
            const last = current.points.length - 1;
            current.points[last] += line.trim();
        }
    }
    if (current) items.push(current);

    return items
        .filter((it) => it.question)
        .map((it) => ({
            question: it.question,
            points: it.points.filter((p) => p && p.length > 1),
        }))
        .slice(0, 10);
}
