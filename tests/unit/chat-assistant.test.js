/**
 * chat-assistant 单元测试（V2.0）
 * 覆盖：消息规范化、回复生成 prompt 构建、回复解析、面试准备解析
 */
import { describe, it, expect } from 'vitest';
import {
    normalizeChatMessages,
    buildChatReplyPrompt,
    parseChatReplies,
    buildInterviewPrepPrompt,
    parseInterviewPrep,
} from '../../src/core/chat-assistant.js';

describe('normalizeChatMessages', () => {
    it('过滤时间戳和系统噪声', () => {
        const out = normalizeChatMessages([
            { role: 'hr', text: '12:30' },
            { role: 'hr', text: '对方正在输入...' },
            { role: 'hr', text: '你好，看了你的简历想聊聊' },
            { role: 'me', text: '好的' },
        ]);
        expect(out).toHaveLength(2);
        expect(out[0].text).toContain('看了你的简历');
    });

    it('未知角色标记为 unknown', () => {
        const out = normalizeChatMessages([{ text: 'hello' }]);
        expect(out[0].role).toBe('unknown');
    });

    it('相邻重复消息去重（DOM 嵌套抓取）', () => {
        const out = normalizeChatMessages([
            { role: 'hr', text: '期望薪资多少' },
            { role: 'hr', text: '期望薪资多少' },
        ]);
        expect(out).toHaveLength(1);
    });

    it('只保留最近 limit 条', () => {
        const many = Array.from({ length: 30 }, (_, i) => ({ role: 'hr', text: `消息${i}` }));
        expect(normalizeChatMessages(many, 20)).toHaveLength(20);
    });

    it('空输入返回空数组', () => {
        expect(normalizeChatMessages(null)).toEqual([]);
        expect(normalizeChatMessages([])).toEqual([]);
    });
});

describe('buildChatReplyPrompt', () => {
    it('包含对话记录（区分我/HR）与简历', () => {
        const p = buildChatReplyPrompt({
            messages: [
                { role: 'hr', text: '为什么离职？' },
                { role: 'me', text: '寻求更大平台' },
            ],
            jobTitle: 'Java 后端',
            company: '字节',
            jdText: '负责核心系统',
            resumeText: '5 年 Java',
            analysisSummary: '匹配度 80%',
        });
        expect(p).toContain('HR：为什么离职？');
        expect(p).toContain('我：寻求更大平台');
        expect(p).toContain('Java 后端');
        expect(p).toContain('匹配度 80%');
    });

    it('输出格式声明与解析器对应（回复1/2/3）', () => {
        const p = buildChatReplyPrompt({ messages: [{ role: 'hr', text: 'x' }] });
        expect(p).toContain('回复1（专业稳重）：');
        expect(p).toContain('回复2（热情积极）：');
        expect(p).toContain('回复3（简短直接）：');
    });

    it('空对话也有兜底提示', () => {
        const p = buildChatReplyPrompt({ messages: [] });
        expect(p).toContain('暂无对话内容');
    });
});

describe('parseChatReplies', () => {
    it('解析标准 3 条格式', () => {
        const text = [
            '回复1（专业稳重）：',
            '您好，我目前在职，看机会很谨慎，贵司这个岗位方向和我经验很匹配。',
            '回复2（热情积极）：',
            '太好了！我对这个岗位特别感兴趣，随时可以详细聊聊！',
            '回复3（简短直接）：',
            '方便的话发个 JD 细节，我对下经验。',
        ].join('\n');
        const r = parseChatReplies(text);
        expect(r).toHaveLength(3);
        expect(r[0].tone).toBe('专业稳重');
        expect(r[0].text).toContain('看机会很谨慎');
        expect(r[1].text).toContain('特别感兴趣');
        expect(r[2].text).toContain('JD 细节');
    });

    it('单行格式（标记与内容同行）', () => {
        const r = parseChatReplies(
            '回复1（专业稳重）：第一条\n回复2（热情积极）：第二条\n回复3（简短直接）：第三条'
        );
        expect(r).toHaveLength(3);
        expect(r[1].text).toBe('第二条');
    });

    it('AI 不按格式输出时整段作为单候选', () => {
        const r = parseChatReplies('这是一段没有格式的回复文本。');
        expect(r).toHaveLength(1);
        expect(r[0].text).toContain('没有格式');
    });

    it('空文本返回空数组', () => {
        expect(parseChatReplies('')).toEqual([]);
    });
});

describe('buildInterviewPrepPrompt', () => {
    it('包含岗位与简历', () => {
        const p = buildInterviewPrepPrompt({
            jobTitle: '前端',
            company: '阿里',
            jdText: 'React',
            resumeText: '3 年经验',
        });
        expect(p).toContain('前端');
        expect(p).toContain('阿里');
        expect(p).toContain('问题1：');
    });
});

describe('parseInterviewPrep', () => {
    it('解析标准格式（问题 + 要点分号分隔）', () => {
        const text = [
            '问题1：为什么离开现在的公司？',
            '要点：说明寻求技术挑战；强调对该业务方向的认同；不贬低前东家',
            '问题2：讲一个你主导的项目？',
            '要点：用 STAR 结构讲银行客服 Agent；量化上线后指标',
        ].join('\n');
        const r = parseInterviewPrep(text);
        expect(r).toHaveLength(2);
        expect(r[0].question).toContain('为什么离开');
        expect(r[0].points).toHaveLength(3);
        expect(r[1].points[0]).toContain('STAR');
    });

    it('缺少要点行时返回空 points 不抛错', () => {
        const r = parseInterviewPrep('问题1：自我介绍？');
        expect(r).toHaveLength(1);
        expect(r[0].points).toEqual([]);
    });

    it('空文本返回空数组', () => {
        expect(parseInterviewPrep('')).toEqual([]);
    });
});
