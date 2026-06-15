/**
 * state-ui 单元测试（V1.3 P0-2 T1.15-S2.5）
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { setState, STATE_CONFIG } from '../../src/ui/state-ui.js';

describe('state-ui', () => {
    let el;

    beforeEach(() => {
        el = document.createElement('div');
        el.id = 'test-touchpoint';
        document.body.appendChild(el);
    });

    describe('setState 基础', () => {
        it('null 元素不抛错', () => {
            expect(() => setState(null, 'loading')).not.toThrow();
        });

        it('无效状态不抛错', () => {
            expect(() => setState(el, 'invalid_state')).not.toThrow();
            expect(el.className).toBe('');
        });

        it('设置 loading 状态', () => {
            setState(el, 'loading', { text: '生成中…' });
            expect(el.classList.contains('state-loading')).toBe(true);
            expect(el.getAttribute('aria-busy')).toBe('true');
            expect(el.getAttribute('role')).toBe('status');
            expect(el.getAttribute('aria-live')).toBe('polite');
        });

        it('设置 success 状态', () => {
            setState(el, 'success');
            expect(el.classList.contains('state-success')).toBe(true);
            expect(el.getAttribute('aria-busy')).toBe('false');
            expect(el.getAttribute('role')).toBe('region');
        });

        it('设置 error 状态（无 onRetry 时无重试按钮）', () => {
            setState(el, 'error', { message: 'AI 失败' });
            expect(el.classList.contains('state-error')).toBe(true);
            expect(el.getAttribute('role')).toBe('alert');
            expect(el.getAttribute('aria-live')).toBe('assertive');
            const retryBtn = el.querySelector('[data-state-action="retry"]');
            expect(retryBtn).toBeNull(); // 无 onRetry 不渲染按钮
        });

        it('设置 error 状态（有 onRetry 时渲染重试按钮）', () => {
            setState(el, 'error', { message: 'AI 失败', onRetry: vi.fn() });
            const retryBtn = el.querySelector('[data-state-action="retry"]');
            expect(retryBtn).not.toBeNull();
        });

        it('设置 empty 状态', () => {
            setState(el, 'empty', { text: '暂无数据', suggestions: ['先抓取 JD', '试试 Demo'] });
            expect(el.classList.contains('state-empty')).toBe(true);
            const btns = el.querySelectorAll('.state-suggestion-btn');
            expect(btns.length).toBe(2);
            expect(btns[0].textContent).toBe('先抓取 JD');
        });

        it('设置 disabled 状态', () => {
            setState(el, 'disabled');
            expect(el.classList.contains('state-disabled')).toBe(true);
            expect(el.getAttribute('aria-disabled')).toBe('true');
        });

        it('设置 streaming 状态', () => {
            setState(el, 'streaming', { text: '我有 5 年' });
            expect(el.classList.contains('state-streaming')).toBe(true);
            expect(el.getAttribute('aria-busy')).toBe('true');
            const cursor = el.querySelector('.streaming-cursor');
            expect(cursor).not.toBeNull();
        });

        it('设置 partial 状态（无 onContinue 时无继续按钮）', () => {
            setState(el, 'partial', { text: '回答被截断' });
            expect(el.classList.contains('state-partial')).toBe(true);
            const continueBtn = el.querySelector('[data-state-action="continue"]');
            expect(continueBtn).toBeNull(); // 无 onContinue 不渲染按钮
        });

        it('设置 partial 状态（有 onContinue 时渲染继续按钮）', () => {
            setState(el, 'partial', { text: '回答被截断', onContinue: vi.fn() });
            const continueBtn = el.querySelector('[data-state-action="continue"]');
            expect(continueBtn).not.toBeNull();
        });

        it('设置 uncertain 状态（无 onVerify 时无核验按钮）', () => {
            setState(el, 'uncertain', { text: '置信度较低' });
            expect(el.classList.contains('state-uncertain')).toBe(true);
            const verifyBtn = el.querySelector('[data-state-action="verify"]');
            expect(verifyBtn).toBeNull(); // 无 onVerify 不渲染按钮
        });

        it('设置 uncertain 状态（有 onVerify 时渲染核验按钮）', () => {
            setState(el, 'uncertain', { text: '置信度较低', onVerify: vi.fn() });
            const verifyBtn = el.querySelector('[data-state-action="verify"]');
            expect(verifyBtn).not.toBeNull();
        });

        it('设置 idle 状态', () => {
            setState(el, 'idle');
            expect(el.classList.contains('state-idle')).toBe(true);
            expect(el.getAttribute('aria-busy')).toBe('false');
        });
    });

    describe('状态切换', () => {
        it('从 loading 切换到 success 时清除旧状态 class', () => {
            setState(el, 'loading');
            expect(el.classList.contains('state-loading')).toBe(true);
            setState(el, 'success');
            expect(el.classList.contains('state-loading')).toBe(false);
            expect(el.classList.contains('state-success')).toBe(true);
        });

        it('状态切换时清除旧的状态内容', () => {
            setState(el, 'loading', { text: '加载中' });
            expect(el.querySelector('[data-state-content]')).not.toBeNull();
            setState(el, 'success');
            // success 不渲染 data-state-content
            expect(el.querySelector('[data-state-content="loading"]')).toBeNull();
        });

        it('从 error 切换到 loading 时 ARIA 属性正确', () => {
            setState(el, 'error', { message: '失败' });
            expect(el.getAttribute('aria-live')).toBe('assertive');
            setState(el, 'loading');
            expect(el.getAttribute('aria-live')).toBe('polite');
            expect(el.getAttribute('aria-busy')).toBe('true');
        });
    });

    describe('回调绑定', () => {
        it('error 状态的 onRetry 回调绑定到重试按钮', () => {
            const onRetry = vi.fn();
            setState(el, 'error', { message: '失败', onRetry });
            const retryBtn = el.querySelector('[data-state-action="retry"]');
            expect(retryBtn).not.toBeNull();
            retryBtn.click();
            expect(onRetry).toHaveBeenCalledTimes(1);
        });

        it('partial 状态的 onContinue 回调绑定到继续按钮', () => {
            const onContinue = vi.fn();
            setState(el, 'partial', { text: '截断', onContinue });
            const continueBtn = el.querySelector('[data-state-action="continue"]');
            expect(continueBtn).not.toBeNull();
            continueBtn.click();
            expect(onContinue).toHaveBeenCalledTimes(1);
        });

        it('uncertain 状态的 onVerify 回调绑定到核验按钮', () => {
            const onVerify = vi.fn();
            setState(el, 'uncertain', { text: '不确定', onVerify });
            const verifyBtn = el.querySelector('[data-state-action="verify"]');
            expect(verifyBtn).not.toBeNull();
            verifyBtn.click();
            expect(onVerify).toHaveBeenCalledTimes(1);
        });

        it('empty 状态的 onSuggestionClick 回调', () => {
            const onSuggestionClick = vi.fn();
            setState(el, 'empty', {
                suggestions: ['抓取 JD', '试试 Demo'],
                onSuggestionClick,
            });
            const btns = el.querySelectorAll('.state-suggestion-btn');
            btns[0].click();
            expect(onSuggestionClick).toHaveBeenCalledWith(0, '抓取 JD');
            btns[1].click();
            expect(onSuggestionClick).toHaveBeenCalledWith(1, '试试 Demo');
        });
    });

    describe('STATE_CONFIG 完整性', () => {
        it('包含 9 个状态', () => {
            expect(Object.keys(STATE_CONFIG).length).toBe(9);
        });

        it('每个状态都有 className', () => {
            Object.values(STATE_CONFIG).forEach((config) => {
                expect(config.className).toBeTruthy();
                expect(config.className).toMatch(/^state-/);
            });
        });
    });

    describe('XSS 防护', () => {
        it('error message 中的 HTML 被转义', () => {
            setState(el, 'error', { message: '<script>alert("xss")</script>' });
            const script = el.querySelector('script');
            expect(script).toBeNull();
            expect(el.innerHTML).toContain('&lt;script&gt;');
        });

        it('suggestions 中的 HTML 被转义', () => {
            setState(el, 'empty', { suggestions: ['<img onerror=alert(1)>'] });
            const img = el.querySelector('img');
            expect(img).toBeNull();
        });
    });
});
