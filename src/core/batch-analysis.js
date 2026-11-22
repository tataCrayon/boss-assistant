/**
 * batch-analysis.js - 列表页批量分析的纯逻辑（V1.3.1 RESCUE 拆出，便于单元测试）
 *
 * 背景：此前批量分析有 4 个致命问题：
 *   1. callAiApi 返回字符串却被按 {ok,text} 判定 → 永远显示失败
 *   2. JD 抓取复用 fetchJd（抓的是当前活动页）→ 所有岗位共用同一份 JD
 *   3. resumeSummary 引用了不存在的 DOM → 简历上下文从未注入，匹配度全靠 AI 猜
 *   4. AI 输出解析的正则与 prompt 约定的格式不匹配 → 匹配度/自荐语经常解析为空
 * 本模块收敛 prompt 构建与结果解析，保证两者格式严格对应。
 */

// ============================================================
//  Prompt 构建
// ============================================================

/**
 * 构建批量分析 prompt。
 * 输出格式与 parseBatchAiResult 严格对应（"字段：值" 行式格式，不用 markdown）。
 *
 * @param {object} job  - { title, company, salary }
 * @param {string} jdText - 岗位 JD（可能为空：后台抓取失败时降级为元信息分析）
 * @param {string} resumeText - 用户简历全文（storage.local.resume）
 * @returns {string}
 */
export function buildBatchAnalysisPrompt(job, jdText, resumeText) {
    const parts = [
        '请分析以下岗位与我的匹配度，并生成自荐语。',
        '',
        `岗位：${job?.title || '未知'}`,
        `公司：${job?.company || '未知'}`,
        `薪资：${job?.salary || '未知'}`,
    ];
    if (jdText) {
        parts.push('', '岗位描述：', String(jdText).slice(0, 2000));
    } else {
        parts.push(
            '',
            '（注意：未能获取到该岗位的详细 JD，请仅基于岗位名称/公司/薪资给出保守评估，并在评级中体现不确定性）'
        );
    }
    if (resumeText) {
        parts.push('', '我的简历摘要：', String(resumeText).slice(0, 1500));
    }
    parts.push(
        '',
        '请严格按以下格式输出（每行一个字段，冒号用中文冒号或英文冒号均可，不要使用 markdown 列表符号和加粗）：',
        '匹配度：85',
        '评级：A',
        '自荐语：您好，我是……（150 字以内，像真人给 HR 发的微信消息）',
        '技能差距：React hooks、微前端（没有则写"无明显差距"）'
    );
    return parts.join('\n');
}

// ============================================================
//  结果解析
// ============================================================

/**
 * 解析批量分析的 AI 输出。
 * 容错策略：
 *   - 冒号兼容中英文
 *   - 匹配度兼容 "85" / "85%" / "匹配度：85分"
 *   - 评级兼容大小写
 *   - 自荐语默认延伸到"技能差距"行或文本结尾（容忍换行）
 *   - 各字段独立解析，互不影响
 *
 * @param {string} text - AI 返回的原始文本
 * @returns {{ matchScore: number|null, grade: string, intro: string, gaps: string }}
 */
export function parseBatchAiResult(text) {
    const raw = String(text || '');

    // ── 匹配度 ──
    const scoreMatch = raw.match(/匹配度\s*[：:]\s*(\d{1,3})/);
    let matchScore = scoreMatch ? parseInt(scoreMatch[1], 10) : null;
    if (matchScore !== null && (matchScore < 0 || matchScore > 100)) {
        // AI 偶尔输出 5 分制或乱写，超界视为解析失败而不是展示错误数字
        matchScore = null;
    }

    // ── 评级 ──
    const gradeMatch = raw.match(/评级\s*[：:]\s*([A-Fa-f])/);
    const grade = gradeMatch ? gradeMatch[1].toUpperCase() : '';

    // ── 自荐语（到"技能差距"行或结尾为止）──
    const introMatch = raw.match(/自荐语\s*[：:]\s*([\s\S]+?)(?=\n\s*技能差距|$)/);
    let intro = introMatch ? introMatch[1].trim() : '';
    // 去掉自荐语内部残留的字段标记行（AI 偶尔会把后面的字段并进来）
    intro = intro.replace(/\n\s*(技能差距|匹配度|评级)\s*[：:][\s\S]*$/, '').trim();

    // ── 技能差距 ──
    const gapMatch = raw.match(/技能差距\s*[：:]\s*([\s\S]+?)(?=\n\s*\S+[：:]|\n\s*\d[.、]|$)/);
    const gaps = gapMatch ? gapMatch[1].trim() : '';

    return { matchScore, grade, intro, gaps };
}
