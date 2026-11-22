/**
 * V1.3 P2-MCP：company-research.js 单元测试
 *
 * 测试范围：
 *   1. 配置读取/保存（chrome.storage.sync mock）
 *   2. 笔记标准化、去重、关键词构建、prompt 格式化
 *   3. MCP 背景调用封装（chrome.runtime.sendMessage mock）
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
    getXhsMcpConfig,
    setXhsMcpConfig,
    getDefaultKeywords,
    normalizeNote,
    deduplicateNotes,
    buildSearchKeyword,
    formatNotesForPrompt,
    checkXhsAuth,
    searchXhsFeeds,
    getXhsFeedDetail,
} from '../../src/core/company-research.js';

// ============================================================
//  Mock chrome APIs
// ============================================================
const syncStorage = {};

global.chrome = {
    storage: {
        sync: {
            get: vi.fn((keys) => {
                const result = {};
                const keyList = Array.isArray(keys) ? keys : [keys];
                keyList.forEach((k) => {
                    result[k] = syncStorage[k];
                });
                return Promise.resolve(result);
            }),
            set: vi.fn((items) => {
                Object.assign(syncStorage, items);
                return Promise.resolve();
            }),
        },
    },
    runtime: {
        sendMessage: vi.fn(),
        lastError: null,
    },
};

describe('company-research', () => {
    beforeEach(() => {
        Object.keys(syncStorage).forEach((k) => delete syncStorage[k]);
        vi.clearAllMocks();
    });

    // ============================================================
    //  1. 配置读取/保存
    // ============================================================
    describe('getXhsMcpConfig / setXhsMcpConfig', () => {
        it('无保存配置时返回默认值', async () => {
            const cfg = await getXhsMcpConfig();
            expect(cfg.endpoint).toBe('http://localhost:18060/mcp');
            expect(cfg.searchCount).toBe(10);
            expect(cfg.detailCount).toBe(5);
            expect(cfg.enabled).toBe(true);
            expect(cfg.toolNames.search).toBe('search_feeds');
        });

        it('保存后读取应合并默认值', async () => {
            await setXhsMcpConfig({ endpoint: 'http://127.0.0.1:18060/mcp', searchCount: 20 });
            const cfg = await getXhsMcpConfig();
            expect(cfg.endpoint).toBe('http://127.0.0.1:18060/mcp');
            expect(cfg.searchCount).toBe(20);
            expect(cfg.detailCount).toBe(5); // 默认值保留
        });
    });

    // ============================================================
    //  2. 关键词与搜索
    // ============================================================
    describe('getDefaultKeywords / buildSearchKeyword', () => {
        it('默认关键词包含 4 个方向', () => {
            const kws = getDefaultKeywords();
            expect(kws).toHaveLength(4);
            expect(kws.map((k) => k.id)).toEqual(['interview', 'overtime', 'salary', 'atmosphere']);
        });

        it('buildSearchKeyword 拼接公司与查询词', () => {
            const kw = { id: 'interview', label: '面试经验', query: '面试' };
            expect(buildSearchKeyword('字节跳动', kw)).toBe('字节跳动 面试');
            expect(buildSearchKeyword('字节跳动', '加班')).toBe('字节跳动 加班');
        });
    });

    // ============================================================
    //  3. 笔记标准化与去重
    // ============================================================
    describe('normalizeNote', () => {
        it('兼容多种字段命名', () => {
            const note = {
                noteId: 'abc',
                xsec_token: 'token',
                description: '正文内容',
                user: { nickname: '小王', id: 'u1' },
                interactInfo: { likedCount: 100, collectedCount: 20, commentCount: 5 },
            };
            const n = normalizeNote(note);
            expect(n.id).toBe('abc');
            expect(n.xsecToken).toBe('token');
            expect(n.desc).toBe('正文内容');
            expect(n.author).toBe('小王');
            expect(n.likes).toBe(100);
            expect(n.comments).toBe(5);
        });
    });

    describe('deduplicateNotes', () => {
        it('按 id 去重并保留互动数最高的一条', () => {
            const notes = [
                { id: 'a', title: 't1', likes: 10 },
                { id: 'a', title: 't2', likes: 50 },
                { id: 'b', title: 't3', likes: 20 },
            ];
            const result = deduplicateNotes(notes);
            expect(result).toHaveLength(2);
            expect(result.find((n) => n.id === 'a').likes).toBe(50);
        });

        it('忽略无 id 的笔记', () => {
            const notes = [{ title: 'no id' }, { id: 'x', title: 'has id' }];
            expect(deduplicateNotes(notes)).toHaveLength(1);
        });
    });

    // ============================================================
    //  4. Prompt 格式化
    // ============================================================
    describe('formatNotesForPrompt', () => {
        it('把笔记数组拼接为带来源索引的文本', () => {
            const notes = [
                { id: 'n1', title: '面试经验', author: 'A', desc: '面试很难' },
                { id: 'n2', title: '薪资爆料', author: 'B', desc: '薪资很高' },
            ];
            const text = formatNotesForPrompt(notes);
            expect(text).toContain('来源 [1]');
            expect(text).toContain('面试经验');
            expect(text).toContain('来源 [2]');
            expect(text).toContain('薪资爆料');
        });
    });

    // ============================================================
    //  5. 背景调用封装
    // ============================================================
    describe('callMcpViaBackground wrappers', () => {
        it('checkXhsAuth 发送正确 action 和 method', async () => {
            chrome.runtime.sendMessage.mockImplementation((msg, cb) => {
                expect(msg.action).toBe('xhsResearch');
                expect(msg.payload.method).toBe('checkAuth');
                cb({ ok: true, result: { loggedIn: true } });
            });
            const result = await checkXhsAuth();
            expect(result.loggedIn).toBe(true);
        });

        it('searchXhsFeeds 转发 keyword 和 count', async () => {
            chrome.runtime.sendMessage.mockImplementation((msg, cb) => {
                expect(msg.payload.method).toBe('searchFeeds');
                expect(msg.payload.params).toEqual({ keyword: '字节跳动 面试', count: 8 });
                cb({ ok: true, result: [{ id: '1', title: 't' }] });
            });
            const result = await searchXhsFeeds('字节跳动 面试', 8);
            expect(result).toHaveLength(1);
        });

        it('getXhsFeedDetail 转发 noteId 和 xsecToken', async () => {
            chrome.runtime.sendMessage.mockImplementation((msg, cb) => {
                expect(msg.payload.method).toBe('getFeedDetail');
                expect(msg.payload.params).toEqual({ noteId: 'n1', xsecToken: 'tok' });
                cb({ ok: true, result: { id: 'n1', desc: 'detail' } });
            });
            const result = await getXhsFeedDetail('n1', 'tok');
            expect(result.desc).toBe('detail');
        });

        it('background 返回错误时应抛出带 code 的错误', async () => {
            chrome.runtime.sendMessage.mockImplementation((msg, cb) => {
                cb({ ok: false, error: 'MCP_CONNECTION_FAILED', code: 'MCP_CONNECTION_FAILED' });
            });
            await expect(checkXhsAuth()).rejects.toThrow('MCP_CONNECTION_FAILED');
        });
    });
});
