/**
 * batch-analysis 单元测试（V1.3.1 RESCUE）
 * 覆盖：批量分析的 prompt 构建与 AI 结果解析
 */
import { describe, it, expect } from 'vitest';
import { buildBatchAnalysisPrompt, parseBatchAiResult } from '../../src/core/batch-analysis.js';

describe('buildBatchAnalysisPrompt', () => {
    it('包含岗位元信息与简历摘要', () => {
        const prompt = buildBatchAnalysisPrompt(
            { title: '前端工程师', company: '字节跳动', salary: '25-45K' },
            '负责 React 项目开发，熟悉 hooks',
            '5 年前端经验，精通 React/Vue'
        );
        expect(prompt).toContain('岗位：前端工程师');
        expect(prompt).toContain('公司：字节跳动');
        expect(prompt).toContain('薪资：25-45K');
        expect(prompt).toContain('岗位描述：');
        expect(prompt).toContain('负责 React 项目开发');
        expect(prompt).toContain('我的简历摘要：');
        expect(prompt).toContain('5 年前端经验');
    });

    it('JD 为空时给出保守评估提示（降级分析）', () => {
        const prompt = buildBatchAnalysisPrompt({ title: '后端' }, '', '简历');
        expect(prompt).toContain('未能获取到该岗位的详细 JD');
    });

    it('简历为空时不注入简历区块', () => {
        const prompt = buildBatchAnalysisPrompt({ title: '后端' }, 'JD 内容', '');
        expect(prompt).not.toContain('我的简历摘要');
    });

    it('约定输出格式与解析器对应（字段行格式）', () => {
        const prompt = buildBatchAnalysisPrompt({ title: 'x' }, 'jd', 'r');
        expect(prompt).toContain('匹配度：');
        expect(prompt).toContain('评级：');
        expect(prompt).toContain('自荐语：');
        expect(prompt).toContain('技能差距：');
    });
});

describe('parseBatchAiResult', () => {
    it('解析标准格式输出', () => {
        const text = [
            '匹配度：85',
            '评级：A',
            '自荐语：您好，我有 5 年前端经验，与贵司岗位高度契合，期待沟通。',
            '技能差距：React hooks、微前端',
        ].join('\n');
        const r = parseBatchAiResult(text);
        expect(r.matchScore).toBe(85);
        expect(r.grade).toBe('A');
        expect(r.intro).toContain('5 年前端经验');
        expect(r.intro).not.toContain('技能差距');
        expect(r.gaps).toContain('React hooks');
    });

    it('兼容英文冒号与百分号', () => {
        const text = '匹配度: 72%\n评级: B\n自荐语: 您好。\n技能差距: Docker';
        const r = parseBatchAiResult(text);
        expect(r.matchScore).toBe(72);
        expect(r.grade).toBe('B');
        expect(r.gaps).toBe('Docker');
    });

    it('自荐语跨行时仍能解析（延伸到技能差距行之前）', () => {
        const text =
            '匹配度：60\n评级：C\n自荐语：您好！\n我有三年 Java 经验。\n期待进一步沟通。\n技能差距：K8s';
        const r = parseBatchAiResult(text);
        expect(r.intro).toContain('三年 Java 经验');
        expect(r.intro).toContain('期待进一步沟通');
        expect(r.intro).not.toContain('K8s');
        expect(r.gaps).toBe('K8s');
    });

    it('缺技能差距行时自荐语延伸到结尾', () => {
        const text = '匹配度：90\n评级：A\n自荐语：完整的一段话。';
        const r = parseBatchAiResult(text);
        expect(r.intro).toBe('完整的一段话。');
        expect(r.gaps).toBe('');
    });

    it('超界分数视为解析失败（返回 null 而不是展示错误数字）', () => {
        const r = parseBatchAiResult('匹配度：250\n评级：A\n自荐语：x');
        expect(r.matchScore).toBeNull();
    });

    it('空文本返回全空结构而不抛错', () => {
        const r = parseBatchAiResult('');
        expect(r.matchScore).toBeNull();
        expect(r.grade).toBe('');
        expect(r.intro).toBe('');
        expect(r.gaps).toBe('');
    });

    it('AI 加了 markdown 加粗也能解析', () => {
        const text = '**匹配度：88**\n**评级：A**\n**自荐语：**您好。\n**技能差距：**无';
        const r = parseBatchAiResult(text);
        expect(r.matchScore).toBe(88);
        expect(r.grade).toBe('A');
    });
});
