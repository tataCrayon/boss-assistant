/**
 * analytics.js 城市维度聚合 — 单元测试
 *
 * 测试范围：
 *   - aggregateByCity() 城市维度统计
 *   - filterByCity() 城市筛选
 *   - getCityList() 城市列表
 */

import { describe, it, expect } from 'vitest';
import { aggregateByCity, filterByCity, getCityList } from '../../src/core/analytics.js';

// ── 测试数据 ──
const mockHistory = [
    {
        id: '1',
        jobTitle: '前端工程师',
        companyName: '字节跳动',
        salary: '25-40K',
        city: '北京',
        matchScore: 85,
        analysis: { keyPoints: ['React', 'TypeScript', 'React'] },
        createdAt: Date.now() - 86400000 * 3,
    },
    {
        id: '2',
        jobTitle: '前端工程师',
        companyName: '美团',
        salary: '20-35K',
        city: '北京',
        matchScore: 75,
        analysis: { keyPoints: ['Vue', 'JavaScript'] },
        createdAt: Date.now() - 86400000 * 2,
    },
    {
        id: '3',
        jobTitle: '全栈工程师',
        companyName: '拼多多',
        salary: '30-50K',
        city: '上海',
        matchScore: 90,
        analysis: { keyPoints: ['Node.js', 'React'] },
        createdAt: Date.now() - 86400000,
    },
    {
        id: '4',
        jobTitle: '后端工程师',
        companyName: '腾讯',
        salary: '28-45K',
        city: '深圳',
        matchScore: 70,
        analysis: { keyPoints: ['Java', 'Spring'] },
        createdAt: Date.now(),
    },
    {
        id: '5',
        jobTitle: '测试岗位',
        companyName: '无城市公司',
        salary: '15-25K',
        city: '',
        matchScore: 60,
        analysis: { keyPoints: [] },
        createdAt: Date.now(),
    },
];

describe('aggregateByCity', () => {
    it('空数组返回空数组', () => {
        expect(aggregateByCity([])).toEqual([]);
    });

    it('非数组返回空数组', () => {
        expect(aggregateByCity(null)).toEqual([]);
        expect(aggregateByCity(undefined)).toEqual([]);
    });

    it('按城市聚合记录数', () => {
        const result = aggregateByCity(mockHistory);
        const beijing = result.find((r) => r.city === '北京');
        expect(beijing).toBeDefined();
        expect(beijing.count).toBe(2);
    });

    it('计算平均匹配度', () => {
        const result = aggregateByCity(mockHistory);
        const beijing = result.find((r) => r.city === '北京');
        // (85 + 75) / 2 = 80
        expect(beijing.avgMatch).toBe(80);
    });

    it('计算薪资中位数', () => {
        const result = aggregateByCity(mockHistory);
        const beijing = result.find((r) => r.city === '北京');
        // 北京: 25-40K → avg 32.5K, 20-35K → avg 27.5K
        // 中位数 = (32500 + 27500) / 2 = 30000
        expect(beijing.medianSalary).toBe(30000);
    });

    it('提取 TOP 技能', () => {
        const result = aggregateByCity(mockHistory);
        const beijing = result.find((r) => r.city === '北京');
        // 北京: React(2), TypeScript(1), Vue(1), JavaScript(1)
        expect(beijing.topSkill).toBe('React');
    });

    it('空城市归为"未知城市"', () => {
        const result = aggregateByCity(mockHistory);
        const unknown = result.find((r) => r.city === '未知城市');
        expect(unknown).toBeDefined();
        expect(unknown.count).toBe(1);
    });

    it('按记录数降序排列', () => {
        const result = aggregateByCity(mockHistory);
        expect(result[0].count).toBeGreaterThanOrEqual(result[1].count);
    });

    it('最多返回 10 个城市', () => {
        const bigHistory = Array.from({ length: 15 }, (_, i) => ({
            id: String(i),
            city: `城市${i}`,
            matchScore: 80,
            salary: '20-30K',
        }));
        const result = aggregateByCity(bigHistory);
        expect(result.length).toBe(10);
    });
});

describe('filterByCity', () => {
    it('空城市或 all 返回全部', () => {
        expect(filterByCity(mockHistory, '').length).toBe(5);
        expect(filterByCity(mockHistory, 'all').length).toBe(5);
        expect(filterByCity(mockHistory, '全部').length).toBe(5);
    });

    it('筛选指定城市', () => {
        const beijingRecords = filterByCity(mockHistory, '北京');
        expect(beijingRecords.length).toBe(2);
        expect(beijingRecords.every((r) => r.city === '北京')).toBe(true);
    });

    it('空城市记录归为"未知城市"', () => {
        const unknownRecords = filterByCity(mockHistory, '未知城市');
        expect(unknownRecords.length).toBe(1);
        expect(unknownRecords[0].city).toBe('');
    });

    it('不存在的城市返回空数组', () => {
        expect(filterByCity(mockHistory, '广州')).toEqual([]);
    });

    it('非数组输入返回空数组', () => {
        expect(filterByCity(null, '北京')).toEqual([]);
        expect(filterByCity(undefined, '北京')).toEqual([]);
    });
});

describe('getCityList', () => {
    it('空数组返回空数组', () => {
        expect(getCityList([])).toEqual([]);
    });

    it('返回城市列表及计数', () => {
        const result = getCityList(mockHistory);
        const beijing = result.find((r) => r.city === '北京');
        expect(beijing).toBeDefined();
        expect(beijing.count).toBe(2);
    });

    it('按记录数降序排列', () => {
        const result = getCityList(mockHistory);
        // 北京(2) 应该排在前面
        expect(result[0].city).toBe('北京');
        expect(result[0].count).toBe(2);
    });

    it('空城市归为"未知城市"', () => {
        const result = getCityList(mockHistory);
        const unknown = result.find((r) => r.city === '未知城市');
        expect(unknown).toBeDefined();
        expect(unknown.count).toBe(1);
    });
});
