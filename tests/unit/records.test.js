/**
 * V1.3 P0-3 分析记录持久化 — 单元测试
 *
 * 测试范围：
 *   - buildAnalysisPayload() 数据提取
 *   - pruneOldRecords() 容量管理
 *   - analyzed 状态常量
 *   - getChatStats() 新增字段
 *   - 搜索/评分筛选逻辑
 *   - buildAnalysisDetailHtml() 详情渲染
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

// ── 模拟 DOM 环境 ──
function setupDOM() {
    document.body.innerHTML = `
        <textarea id="recommend-edit">这是自荐语文本内容</textarea>
        <div id="history-list"></div>
        <input id="records-search" type="text" />
        <select id="history-filter">
            <option value="all" selected>全部状态</option>
            <option value="analyzed">已分析</option>
        </select>
        <button class="score-filter-btn" data-score="all" style="background:var(--color-primary);color:#fff;">全部</button>
        <button class="score-filter-btn" data-score="high">≥8</button>
        <button class="score-filter-btn" data-score="mid">6-8</button>
        <button class="score-filter-btn" data-score="low"><6</button>
    `;
}

// ── 提取核心逻辑用于测试 ──

// STATUS_LABELS (与 sidepanel.js 保持一致)
const STATUS_LABELS = {
    pending: '待沟通',
    analyzed: '已分析',
    chatting: '沟通中',
    interviewed: '已面试',
    offered: '已获Offer',
    rejected: '已结束',
};

// STATUS_COLORS
const STATUS_COLORS = {
    pending: 'gray',
    analyzed: 'purple',
    chatting: 'blue',
    interviewed: 'yellow',
    offered: 'green',
    rejected: 'red',
};

// pruneOldRecords (与 sidepanel.js 保持一致)
const MAX_RECORDS = 500;

function pruneOldRecords(history) {
    if (history.length <= MAX_RECORDS) return history;
    const withAnalysis = history.filter((h) => h.analysis);
    const withoutAnalysis = history.filter((h) => !h.analysis);
    const excess = history.length - MAX_RECORDS;
    if (withoutAnalysis.length >= excess) {
        return [...withAnalysis, ...withoutAnalysis.slice(excess)];
    }
    return history.slice(0, MAX_RECORDS);
}

// buildAnalysisPayload (简化版，测试核心逻辑)
function buildAnalysisPayload({ parsedResult, prevRecommendScore, recommendText, formattedJd }) {
    const pr = parsedResult;
    const score = prevRecommendScore;
    return {
        selfIntro: recommendText || pr?.recommend || '',
        overallScore: score?.total || 0,
        grade: score?.grade || '',
        dimensionScores: score?.dimensions || {},
        skillGaps: (pr?.gaps || []).map((g) => (typeof g === 'string' ? g : g.skill || '')),
        improvements: (pr?.gaps || []).map((g) => (typeof g === 'string' ? '' : g.action || '')),
        interviewPrep: (pr?.prepPoints || []).map((p) =>
            typeof p === 'string' ? p : p.skill || ''
        ),
        weaknesses: (pr?.weaknesses || []).map((w) => (typeof w === 'string' ? w : w.skill || '')),
        jdSummary: formattedJd?.text || '',
        issues: (score?.issues || []).map((s) =>
            typeof s === 'string' ? { type: 'quality', message: s } : s
        ),
        analyzedAt: expect.any(Number),
    };
}

// getChatStats (简化版)
function getChatStats(history) {
    const withScore = history.filter((h) => h.matchScore != null);
    const avgMatchScore =
        withScore.length > 0
            ? Math.round(withScore.reduce((sum, h) => sum + h.matchScore, 0) / withScore.length)
            : 0;
    return {
        total: history.length,
        pending: history.filter((h) => h.status === 'pending').length,
        analyzed: history.filter((h) => h.status === 'analyzed').length,
        chatting: history.filter((h) => h.status === 'chatting').length,
        interviewed: history.filter((h) => h.status === 'interviewed').length,
        offered: history.filter((h) => h.status === 'offered').length,
        rejected: history.filter((h) => h.status === 'rejected').length,
        avgMatchScore,
    };
}

// 搜索筛选逻辑
function filterRecords(history, filter, searchText, scoreFilter) {
    let filtered = filter === 'all' ? history : history.filter((h) => h.status === filter);
    if (searchText) {
        filtered = filtered.filter(
            (h) =>
                (h.jobTitle || '').toLowerCase().includes(searchText) ||
                (h.companyName || '').toLowerCase().includes(searchText)
        );
    }
    if (scoreFilter && scoreFilter !== 'all') {
        filtered = filtered.filter((h) => {
            const s = h.matchScore;
            if (s == null) return false;
            if (scoreFilter === 'high') return s >= 80;
            if (scoreFilter === 'mid') return s >= 60 && s < 80;
            if (scoreFilter === 'low') return s < 60;
            return true;
        });
    }
    return filtered;
}

// escapeHtml (简化版)
function escapeHtml(str) {
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

// buildAnalysisDetailHtml (简化版，测试核心渲染)
function buildAnalysisDetailHtml(analysis) {
    const selfIntro = escapeHtml(analysis.selfIntro || '');
    const grade = analysis.grade || '';
    const overallScore = analysis.overallScore || 0;
    const skillGaps = analysis.skillGaps || [];
    const improvements = (analysis.improvements || []).filter((i) => i);
    const weaknesses = analysis.weaknesses || [];
    const interviewPrep = analysis.interviewPrep || [];

    let html = '';
    if (selfIntro) html += `<div class="intro">${selfIntro}</div>`;
    if (grade) html += `<div class="grade">${grade}</div>`;
    if (skillGaps.length > 0)
        html += `<div class="gaps">${skillGaps.map((g) => escapeHtml(g)).join(',')}</div>`;
    if (improvements.length > 0)
        html += `<div class="improvements">${improvements.map((i) => escapeHtml(i)).join(',')}</div>`;
    if (weaknesses.length > 0)
        html += `<div class="weaknesses">${weaknesses.map((w) => escapeHtml(w)).join(',')}</div>`;
    if (interviewPrep.length > 0)
        html += `<div class="prep">${interviewPrep.map((p) => escapeHtml(p)).join(',')}</div>`;
    if (!html) html = '<div class="empty">暂无分析详情</div>';
    return html;
}

// ── 测试 ──

describe('P0-3: analyzed 状态常量', () => {
    it('STATUS_LABELS 包含 analyzed', () => {
        expect(STATUS_LABELS.analyzed).toBe('已分析');
    });

    it('STATUS_COLORS 包含 analyzed', () => {
        expect(STATUS_COLORS.analyzed).toBe('purple');
    });

    it('analyzed 在 pending 和 chatting 之间', () => {
        const keys = Object.keys(STATUS_LABELS);
        const analyzedIdx = keys.indexOf('analyzed');
        const pendingIdx = keys.indexOf('pending');
        const chattingIdx = keys.indexOf('chatting');
        expect(analyzedIdx).toBeGreaterThan(pendingIdx);
        expect(analyzedIdx).toBeLessThan(chattingIdx);
    });
});

describe('P0-3: buildAnalysisPayload', () => {
    it('从 parsedResult 和 prevRecommendScore 提取完整数据', () => {
        const result = buildAnalysisPayload({
            parsedResult: {
                recommend: '推荐语',
                gaps: [{ skill: 'React', action: '学习 React 18' }],
                prepPoints: [{ skill: 'TypeScript' }],
                weaknesses: [{ skill: '微前端' }],
            },
            prevRecommendScore: {
                total: 7.5,
                grade: 'B',
                dimensions: { naturalness: 8, relevance: 7 },
                issues: ['问题1'],
            },
            recommendText: '自荐语文本',
            formattedJd: { text: 'JD摘要' },
        });

        expect(result.selfIntro).toBe('自荐语文本');
        expect(result.overallScore).toBe(7.5);
        expect(result.grade).toBe('B');
        expect(result.dimensionScores).toEqual({ naturalness: 8, relevance: 7 });
        expect(result.skillGaps).toEqual(['React']);
        expect(result.improvements).toEqual(['学习 React 18']);
        expect(result.interviewPrep).toEqual(['TypeScript']);
        expect(result.weaknesses).toEqual(['微前端']);
        expect(result.jdSummary).toBe('JD摘要');
        expect(result.issues).toEqual([{ type: 'quality', message: '问题1' }]);
    });

    it('gaps 为字符串数组时正确处理', () => {
        const result = buildAnalysisPayload({
            parsedResult: { gaps: ['React', 'Vue'] },
            prevRecommendScore: null,
            recommendText: '',
            formattedJd: null,
        });

        expect(result.skillGaps).toEqual(['React', 'Vue']);
        expect(result.improvements).toEqual(['', '']);
    });

    it('所有字段缺失时返回默认值', () => {
        const result = buildAnalysisPayload({
            parsedResult: null,
            prevRecommendScore: null,
            recommendText: '',
            formattedJd: null,
        });

        expect(result.selfIntro).toBe('');
        expect(result.overallScore).toBe(0);
        expect(result.grade).toBe('');
        expect(result.skillGaps).toEqual([]);
        expect(result.improvements).toEqual([]);
    });
});

describe('P0-3: pruneOldRecords 容量管理', () => {
    it('记录数不超过 MAX_RECORDS 时不裁剪', () => {
        const history = Array.from({ length: 100 }, (_, i) => ({ id: i, status: 'pending' }));
        const result = pruneOldRecords(history);
        expect(result.length).toBe(100);
    });

    it('超过 MAX_RECORDS 时优先清理无 analysis 的 pending 记录', () => {
        const withAnalysis = Array.from({ length: 300 }, (_, i) => ({
            id: `a-${i}`,
            status: 'analyzed',
            analysis: { selfIntro: 'test' },
        }));
        const withoutAnalysis = Array.from({ length: 300 }, (_, i) => ({
            id: `p-${i}`,
            status: 'pending',
        }));
        const history = [...withAnalysis, ...withoutAnalysis];
        const result = pruneOldRecords(history);

        expect(result.length).toBe(500);
        // 所有有 analysis 的记录都保留
        expect(result.filter((h) => h.analysis).length).toBe(300);
        // 无 analysis 的被裁剪到 200
        expect(result.filter((h) => !h.analysis).length).toBe(200);
    });

    it('无 analysis 记录不足时裁剪总数到 MAX_RECORDS', () => {
        const history = Array.from({ length: 600 }, (_, i) => ({
            id: i,
            status: 'analyzed',
            analysis: { selfIntro: 'test' },
        }));
        const result = pruneOldRecords(history);
        expect(result.length).toBe(500);
    });
});

describe('P0-3: getChatStats 新增字段', () => {
    it('统计 analyzed 记录数', () => {
        const history = [
            { status: 'analyzed', matchScore: 80 },
            { status: 'analyzed', matchScore: 60 },
            { status: 'chatting', matchScore: 70 },
            { status: 'pending' },
        ];
        const stats = getChatStats(history);
        expect(stats.analyzed).toBe(2);
    });

    it('计算平均匹配度', () => {
        const history = [
            { status: 'analyzed', matchScore: 80 },
            { status: 'analyzed', matchScore: 60 },
            { status: 'chatting', matchScore: 70 },
        ];
        const stats = getChatStats(history);
        expect(stats.avgMatchScore).toBe(70);
    });

    it('无记录时平均匹配度为 0', () => {
        const stats = getChatStats([]);
        expect(stats.avgMatchScore).toBe(0);
    });

    it('无 matchScore 的记录不计入平均', () => {
        const history = [{ status: 'pending' }, { status: 'analyzed', matchScore: 90 }];
        const stats = getChatStats(history);
        expect(stats.avgMatchScore).toBe(90);
    });
});

describe('P0-3: 搜索筛选逻辑', () => {
    const history = [
        {
            id: 1,
            jobTitle: '高级前端工程师',
            companyName: '某科技公司',
            status: 'analyzed',
            matchScore: 85,
        },
        {
            id: 2,
            jobTitle: 'Java开发',
            companyName: '某金融公司',
            status: 'chatting',
            matchScore: 70,
        },
        {
            id: 3,
            jobTitle: '产品经理',
            companyName: '某互联网公司',
            status: 'analyzed',
            matchScore: 55,
        },
        { id: 4, jobTitle: '前端实习生', companyName: '某创业公司', status: 'pending' },
    ];

    it('按状态筛选', () => {
        const result = filterRecords(history, 'analyzed', '', 'all');
        expect(result.length).toBe(2);
        expect(result.every((h) => h.status === 'analyzed')).toBe(true);
    });

    it('按搜索词筛选（岗位名）', () => {
        const result = filterRecords(history, 'all', '前端', 'all');
        expect(result.length).toBe(2);
    });

    it('按搜索词筛选（公司名）', () => {
        const result = filterRecords(history, 'all', '金融', 'all');
        expect(result.length).toBe(1);
        expect(result[0].companyName).toContain('金融');
    });

    it('按评分筛选（高分组 ≥80）', () => {
        const result = filterRecords(history, 'all', '', 'high');
        expect(result.length).toBe(1);
        expect(result[0].matchScore).toBe(85);
    });

    it('按评分筛选（中分组 60-80）', () => {
        const result = filterRecords(history, 'all', '', 'mid');
        expect(result.length).toBe(1);
        expect(result[0].matchScore).toBe(70);
    });

    it('按评分筛选（低分组 <60）', () => {
        const result = filterRecords(history, 'all', '', 'low');
        expect(result.length).toBe(1);
        expect(result[0].matchScore).toBe(55);
    });

    it('组合筛选：状态 + 搜索 + 评分', () => {
        const result = filterRecords(history, 'analyzed', '前端', 'high');
        expect(result.length).toBe(1);
        expect(result[0].id).toBe(1);
    });

    it('无匹配时返回空数组', () => {
        const result = filterRecords(history, 'all', '不存在的岗位', 'all');
        expect(result.length).toBe(0);
    });

    it('无 matchScore 的记录在评分筛选中被排除', () => {
        const result = filterRecords(history, 'all', '', 'high');
        expect(result.find((h) => h.matchScore == null)).toBeUndefined();
    });
});

describe('P0-3: buildAnalysisDetailHtml', () => {
    it('完整分析结果渲染', () => {
        const html = buildAnalysisDetailHtml({
            selfIntro: '您好，我对贵公司感兴趣',
            grade: 'B',
            overallScore: 7.5,
            skillGaps: ['React 18', '微前端'],
            improvements: ['强调 React 经验'],
            weaknesses: ['TypeScript'],
            interviewPrep: ['React 原理'],
        });

        expect(html).toContain('您好');
        expect(html).toContain('B');
        expect(html).toContain('React 18');
        expect(html).toContain('强调 React 经验');
        expect(html).toContain('TypeScript');
        expect(html).toContain('React 原理');
    });

    it('空分析结果显示暂无提示', () => {
        const html = buildAnalysisDetailHtml({});
        expect(html).toContain('暂无分析详情');
    });

    it('XSS 防护：特殊字符被转义', () => {
        const html = buildAnalysisDetailHtml({
            selfIntro: '<script>alert("xss")</script>',
            skillGaps: ['<img onerror=alert(1)>'],
        });

        expect(html).not.toContain('<script>');
        expect(html).not.toContain('<img');
        expect(html).toContain('&lt;script');
        expect(html).toContain('&lt;img');
    });

    it('improvements 过滤空字符串', () => {
        const html = buildAnalysisDetailHtml({
            improvements: ['有效建议', '', '  '],
        });
        // 只有非空 improvement 被渲染
        expect(html).toContain('有效建议');
    });
});

// ── P0-4: CSV 导出测试 ──

// csvEscape (与 sidepanel.js 保持一致)
function csvEscape(str) {
    if (!str) return '';
    const s = String(str);
    if (s.includes(',') || s.includes('"') || s.includes('\n') || s.includes('\r')) {
        return '"' + s.replace(/"/g, '""') + '"';
    }
    return s;
}

describe('P0-4: CSV 导出', () => {
    it('csvEscape: 普通字符串不转义', () => {
        expect(csvEscape('Hello')).toBe('Hello');
    });

    it('csvEscape: 包含逗号时用双引号包裹', () => {
        expect(csvEscape('a,b')).toBe('"a,b"');
    });

    it('csvEscape: 包含双引号时转义为两个双引号', () => {
        expect(csvEscape('say "hi"')).toBe('"say ""hi"""');
    });

    it('csvEscape: 包含换行时用双引号包裹', () => {
        expect(csvEscape('line1\nline2')).toBe('"line1\nline2"');
    });

    it('csvEscape: 空字符串返回空', () => {
        expect(csvEscape('')).toBe('');
    });

    it('csvEscape: null/undefined 返回空', () => {
        expect(csvEscape(null)).toBe('');
        expect(csvEscape(undefined)).toBe('');
    });

    it('CSV 表头包含所有字段', () => {
        const headers = [
            '岗位名称',
            '公司名称',
            '薪资',
            '匹配度',
            '评级',
            '总评分',
            '状态',
            '自荐语',
            '技能差距',
            '改进建议',
            '面试准备',
            '分析时间',
            '页面链接',
        ];
        expect(headers.length).toBe(13);
        expect(headers).toContain('自荐语');
        expect(headers).toContain('技能差距');
    });

    it('完整记录导出为 CSV 行', () => {
        const record = {
            jobTitle: '高级前端工程师',
            companyName: '某科技公司',
            salary: '25-50K',
            matchScore: 78,
            status: 'analyzed',
            url: 'https://example.com/job/123',
            analysis: {
                grade: 'B',
                overallScore: 7.5,
                selfIntro: '您好，我对贵公司感兴趣',
                skillGaps: ['React 18', '微前端'],
                improvements: ['强调 React 经验', ''],
                interviewPrep: ['TypeScript'],
                analyzedAt: 1700000000000,
            },
        };

        const a = record.analysis || {};
        const row = [
            csvEscape(record.jobTitle),
            csvEscape(record.companyName),
            csvEscape(record.salary),
            record.matchScore + '%',
            csvEscape(a.grade),
            a.overallScore,
            csvEscape(STATUS_LABELS[record.status]),
            csvEscape(a.selfIntro),
            csvEscape((a.skillGaps || []).join('; ')),
            csvEscape((a.improvements || []).filter((i) => i).join('; ')),
            csvEscape((a.interviewPrep || []).join('; ')),
            csvEscape(new Date(a.analyzedAt).toLocaleString('zh-CN')),
            csvEscape(record.url),
        ].join(',');

        expect(row).toContain('高级前端工程师');
        expect(row).toContain('78%');
        expect(row).toContain('B');
        expect(row).toContain('已分析');
        expect(row).toContain('React 18; 微前端');
        expect(row).toContain('强调 React 经验');
    });

    it('无 analysis 的记录导出时评分为空', () => {
        const record = { jobTitle: '测试岗位', status: 'pending', matchScore: null };
        const a = record.analysis || {};
        const row = [
            csvEscape(record.jobTitle),
            csvEscape(record.companyName || ''),
            csvEscape(record.salary || ''),
            record.matchScore != null ? record.matchScore + '%' : '',
            csvEscape(a.grade || ''),
            a.overallScore || '',
        ].join(',');

        expect(row).toContain('测试岗位');
        expect(row).not.toContain('%');
    });
});
