/**
 * EventBus 单元测试（V1.3 P0-2 T1.4）
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

// 从 sidepanel.js 提取的 EventBus 逻辑（独立测试，不依赖 DOM）
function createEventBus() {
    const _handlers = {};
    return {
        _handlers,
        on(event, handler) {
            if (!_handlers[event]) _handlers[event] = [];
            _handlers[event].push(handler);
        },
        off(event, handler) {
            if (!_handlers[event]) return;
            if (!handler) {
                _handlers[event] = [];
                return;
            }
            _handlers[event] = _handlers[event].filter((h) => h !== handler);
        },
        emit(event, data) {
            const handlers = _handlers[event];
            if (!handlers || handlers.length === 0) return;
            for (const h of handlers) {
                try {
                    h(data);
                } catch (e) {
                    /* 订阅者抛错不影响其他订阅者 */
                }
            }
        },
    };
}

describe('EventBus', () => {
    let bus;

    beforeEach(() => {
        bus = createEventBus();
    });

    describe('on / emit', () => {
        it('应能注册事件并触发回调', () => {
            const handler = vi.fn();
            bus.on('test', handler);
            bus.emit('test', { foo: 'bar' });
            expect(handler).toHaveBeenCalledTimes(1);
            expect(handler).toHaveBeenCalledWith({ foo: 'bar' });
        });

        it('同一事件支持多个订阅者', () => {
            const h1 = vi.fn();
            const h2 = vi.fn();
            bus.on('test', h1);
            bus.on('test', h2);
            bus.emit('test', 42);
            expect(h1).toHaveBeenCalledWith(42);
            expect(h2).toHaveBeenCalledWith(42);
        });

        it('emit 不存在的事件不报错', () => {
            expect(() => bus.emit('nonexistent', null)).not.toThrow();
        });

        it('emit 无数据时不传参', () => {
            const handler = vi.fn();
            bus.on('test', handler);
            bus.emit('test');
            expect(handler).toHaveBeenCalledWith(undefined);
        });
    });

    describe('off', () => {
        it('off 指定 handler 后不再触发', () => {
            const handler = vi.fn();
            bus.on('test', handler);
            bus.off('test', handler);
            bus.emit('test');
            expect(handler).not.toHaveBeenCalled();
        });

        it('off 不传 handler 时清除该事件所有订阅者', () => {
            const h1 = vi.fn();
            const h2 = vi.fn();
            bus.on('test', h1);
            bus.on('test', h2);
            bus.off('test');
            bus.emit('test');
            expect(h1).not.toHaveBeenCalled();
            expect(h2).not.toHaveBeenCalled();
        });

        it('off 不存在的事件不报错', () => {
            expect(() => bus.off('nonexistent', () => {})).not.toThrow();
        });

        it('off 只移除指定 handler，保留其他', () => {
            const h1 = vi.fn();
            const h2 = vi.fn();
            bus.on('test', h1);
            bus.on('test', h2);
            bus.off('test', h1);
            bus.emit('test', 'data');
            expect(h1).not.toHaveBeenCalled();
            expect(h2).toHaveBeenCalledWith('data');
        });
    });

    describe('订阅者抛错不影响其他订阅者', () => {
        it('前一个订阅者抛错，后一个仍能收到事件', () => {
            const badHandler = vi.fn(() => {
                throw new Error('boom');
            });
            const goodHandler = vi.fn();
            bus.on('test', badHandler);
            bus.on('test', goodHandler);
            bus.emit('test', 'data');
            expect(badHandler).toHaveBeenCalled();
            expect(goodHandler).toHaveBeenCalledWith('data');
        });
    });

    describe('业务场景', () => {
        it('analysis:complete 事件触发角标更新和诊断渲染', () => {
            const badgeHandler = vi.fn();
            const diagnosisHandler = vi.fn();
            bus.on('analysis:complete', badgeHandler);
            bus.on('analysis:complete', diagnosisHandler);

            const payload = { score: 85, jdHash: 'abc123', timestamp: Date.now() };
            bus.emit('analysis:complete', payload);

            expect(badgeHandler).toHaveBeenCalledWith(payload);
            expect(diagnosisHandler).toHaveBeenCalledWith(payload);
        });

        it('record:saved 事件触发记录角标', () => {
            const handler = vi.fn();
            bus.on('record:saved', handler);
            bus.emit('record:saved', { recordId: 'r1' });
            expect(handler).toHaveBeenCalledWith({ recordId: 'r1' });
        });
    });
});
