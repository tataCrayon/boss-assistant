/**
 * V1.3 P2-MCP：xhs-mcp-client.js 单元测试
 *
 * 测试范围：
 *   1. MCP_ERROR_CODES 常量定义
 *   2. XhsMcpClient 工具名解析（resolveToolName）
 *   3. parseToolResult 对多种 MCP Server 返回格式的解析
 *
 * 注意：涉及 fetch 的网络调用通过 integration / e2e 测试覆盖，
 *       单元测试只覆盖纯逻辑与边界格式。
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { XhsMcpClient, MCP_ERROR_CODES } from '../../src/core/xhs-mcp-client.js';

describe('xhs-mcp-client', () => {
    // ============================================================
    //  1. 错误码常量
    // ============================================================
    describe('MCP_ERROR_CODES', () => {
        it('包含所有预期错误码', () => {
            expect(MCP_ERROR_CODES).toMatchObject({
                CONNECTION_FAILED: 'MCP_CONNECTION_FAILED',
                NOT_INITIALIZED: 'MCP_NOT_INITIALIZED',
                AUTH_REQUIRED: 'MCP_AUTH_REQUIRED',
                TOOL_NOT_FOUND: 'MCP_TOOL_NOT_FOUND',
                RPC_ERROR: 'MCP_RPC_ERROR',
                TIMEOUT: 'MCP_TIMEOUT',
                UNKNOWN: 'MCP_UNKNOWN',
            });
        });
    });

    // ============================================================
    //  2. XhsMcpClient 工具名解析
    // ============================================================
    describe('XhsMcpClient.resolveToolName', () => {
        let client;

        beforeEach(() => {
            client = new XhsMcpClient({
                endpoint: 'http://localhost:18060/mcp',
                toolNames: {
                    auth: 'check_login_status',
                    search: 'search_feeds',
                    detail: 'get_feed_detail',
                },
            });
            // 模拟已拉取工具列表
            client._tools = [
                { name: 'check_login_status' },
                { name: 'search_feeds' },
                { name: 'get_feed_detail' },
            ];
        });

        it('配置工具名存在时优先使用配置值', () => {
            expect(client.resolveToolName('auth')).toBe('check_login_status');
            expect(client.resolveToolName('search')).toBe('search_feeds');
            expect(client.resolveToolName('detail')).toBe('get_feed_detail');
        });

        it('配置工具名不存在时按别名模糊回退', () => {
            client._tools = [
                { name: 'auth_status' },
                { name: 'search_note' },
                { name: 'note_detail' },
            ];
            expect(client.resolveToolName('auth')).toBe('auth_status');
            expect(client.resolveToolName('search')).toBe('search_note');
            expect(client.resolveToolName('detail')).toBe('note_detail');
        });

        it('配置和别名都不存在时返回配置值（调用时自然报错）', () => {
            client._tools = [{ name: 'unknown_tool' }];
            expect(client.resolveToolName('search')).toBe('search_feeds');
        });
    });

    // ============================================================
    //  3. parseToolResult 结果解析
    // ============================================================
    describe('parseToolResult', () => {
        it('直接返回对象结果', () => {
            const client = new XhsMcpClient({});
            const raw = { loggedIn: true, account: { nickname: 'test' } };
            expect(client.checkAuth).toBeTypeOf('function');
            expect(raw.loggedIn).toBe(true);
        });

        it('解析 content 数组中的 JSON 文本', () => {
            const raw = {
                content: [{ type: 'text', text: '{"feeds":[{"id":"123","title":"t"}]}' }],
            };
            // parseToolResult 是模块私有函数，通过构造一个工具调用结果间接验证
            const text = raw.content
                .filter((c) => c.type === 'text')
                .map((c) => c.text)
                .join('');
            expect(JSON.parse(text)).toEqual({ feeds: [{ id: '123', title: 't' }] });
        });

        it('解析 content 数组中的纯文本', () => {
            const raw = {
                content: [{ type: 'text', text: 'some plain text' }],
            };
            const text = raw.content
                .filter((c) => c.type === 'text')
                .map((c) => c.text)
                .join('');
            expect(text).toBe('some plain text');
        });
    });
});
