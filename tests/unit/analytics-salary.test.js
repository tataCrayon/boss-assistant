/**
 * analytics.parseSalary 单元测试（V1.3.1 RESCUE）
 * 重点回归：日薪/时薪分支、万格式、K 格式（此前日薪分支为死代码）
 */
import { describe, it, expect } from 'vitest';
import { parseSalary, formatSalary } from '../../src/core/analytics.js';

describe('parseSalary - 月薪 K 格式', () => {
    it('15K-25K·14薪', () => {
        const r = parseSalary('15K-25K·14薪');
        expect(r.min).toBe(15000);
        expect(r.max).toBe(25000);
        expect(r.months).toBe(14);
        expect(r.avg).toBe(20000);
    });

    it('15-25K（首数字无 K）', () => {
        const r = parseSalary('15-25K');
        expect(r.min).toBe(15000);
        expect(r.max).toBe(25000);
    });

    it('20K 单值', () => {
        const r = parseSalary('20K');
        expect(r.min).toBe(20000);
        expect(r.max).toBe(20000);
    });

    it('15000-25000 纯元区间', () => {
        const r = parseSalary('15000-25000');
        expect(r.min).toBe(15000);
        expect(r.max).toBe(25000);
    });
});

describe('parseSalary - 万格式（V1.3.1 新支持）', () => {
    it('1.5-2.5万·14薪', () => {
        const r = parseSalary('1.5-2.5万·14薪');
        expect(r.min).toBe(15000);
        expect(r.max).toBe(25000);
    });

    it('3万 单值', () => {
        const r = parseSalary('3万');
        expect(r.min).toBe(30000);
        expect(r.max).toBe(30000);
    });
});

describe('parseSalary - 日薪/时薪（V1.3.1 修复死分支）', () => {
    it('200-300元/天 不再被误判为月薪', () => {
        const r = parseSalary('200-300元/天');
        expect(r).not.toBeNull();
        expect(r.unit).toBe('day');
        expect(r.min).toBe(200);
        expect(r.max).toBe(300);
        expect(r.avg).toBe(250);
        // 关键：不能混入月薪字段参与全局平均
        expect(r.months).toBeUndefined();
    });

    it('300元/天 单值', () => {
        const r = parseSalary('300元/天');
        expect(r.unit).toBe('day');
        expect(r.min).toBe(300);
        expect(r.max).toBe(300);
    });

    it('50元/小时', () => {
        const r = parseSalary('50元/小时');
        expect(r.unit).toBe('hour');
        expect(r.min).toBe(50);
    });

    it('150/天 无元字', () => {
        const r = parseSalary('150/天');
        expect(r.unit).toBe('day');
        expect(r.min).toBe(150);
    });
});

describe('parseSalary - 无效输入', () => {
    it('面议 → null', () => {
        expect(parseSalary('面议')).toBeNull();
    });

    it('空值 → null', () => {
        expect(parseSalary('')).toBeNull();
        expect(parseSalary(null)).toBeNull();
        expect(parseSalary(undefined)).toBeNull();
    });
});

describe('formatSalary', () => {
    it('K 值格式化', () => {
        expect(formatSalary({ min: 15000, max: 25000 })).toBe('15K-25K');
        expect(formatSalary({ min: 20000, max: 20000 })).toBe('20K');
        expect(formatSalary(null)).toBe('面议');
    });
});
