/**
 * xhs-mcp-client.js —— 通用 MCP over HTTP 客户端
 *
 * 职责：
 *   1. 与本地小红书 MCP Server 通过 JSON-RPC 2.0 over HTTP 通信
 *   2. 封装 initialize / tools/list / tools/call
 *   3. 统一错误码、超时、重试
 *
 * 约束：
 *   - 不依赖 UI，纯协议层
 *   - 不缓存小红书 cookie（由 MCP Server 自行管理）
 */

import { logger } from '../infra/logger.js';

const DEFAULT_TIMEOUT = 60_000;
const MAX_RETRIES = 1;

/**
 * MCP 客户端错误码
 */
export const MCP_ERROR_CODES = {
    CONNECTION_FAILED: 'MCP_CONNECTION_FAILED',
    NOT_INITIALIZED: 'MCP_NOT_INITIALIZED',
    AUTH_REQUIRED: 'MCP_AUTH_REQUIRED',
    TOOL_NOT_FOUND: 'MCP_TOOL_NOT_FOUND',
    RPC_ERROR: 'MCP_RPC_ERROR',
    TIMEOUT: 'MCP_TIMEOUT',
    UNKNOWN: 'MCP_UNKNOWN',
};

class McpError extends Error {
    constructor(code, message, details = {}) {
        super(message);
        this.code = code;
        this.details = details;
        this.name = 'McpError';
    }
}

function nextId() {
    return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

async function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * 发送原始 JSON-RPC 请求
 * @param {string} endpoint - MCP Server URL
 * @param {string} method - JSON-RPC method
 * @param {object} params - method params
 * @param {number} timeout - ms
 * @returns {Promise<object>} JSON-RPC result
 */
async function rpcCall(endpoint, method, params = {}, timeout = DEFAULT_TIMEOUT) {
    const id = nextId();
    const body = {
        jsonrpc: '2.0',
        method,
        params,
        id,
    };

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);

    try {
        const res = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
            signal: controller.signal,
            // 允许向本地 localhost 发送请求
            mode: 'cors',
        });

        clearTimeout(timer);

        if (!res.ok) {
            throw new McpError(MCP_ERROR_CODES.RPC_ERROR, `MCP Server 返回 HTTP ${res.status}`, {
                status: res.status,
            });
        }

        const data = await res.json().catch(() => null);
        if (!data) {
            throw new McpError(MCP_ERROR_CODES.RPC_ERROR, 'MCP Server 返回非 JSON 响应');
        }

        if (data.error) {
            // 把小红书未登录等常见错误映射为可读错误码
            const msg = String(data.error.message || data.error.data || '未知 RPC 错误');
            let code = MCP_ERROR_CODES.RPC_ERROR;
            if (/no active accounts|未登录|login|扫码|session/i.test(msg)) {
                code = MCP_ERROR_CODES.AUTH_REQUIRED;
            }
            throw new McpError(code, msg, { rpcError: data.error });
        }

        return data.result;
    } catch (e) {
        clearTimeout(timer);
        if (e.name === 'AbortError' || e.code === 20) {
            throw new McpError(MCP_ERROR_CODES.TIMEOUT, `MCP 请求超时（${timeout}ms）`, {
                method,
            });
        }
        if (e instanceof McpError) throw e;
        if (/Failed to fetch|NetworkError|ERR_CONNECTION_REFUSED/i.test(e.message)) {
            throw new McpError(
                MCP_ERROR_CODES.CONNECTION_FAILED,
                '无法连接到 MCP Server，请确认服务已启动',
                { originalError: e.message }
            );
        }
        throw new McpError(MCP_ERROR_CODES.UNKNOWN, e.message, { originalError: e.message });
    }
}

/**
 * 带重试的 JSON-RPC 调用
 */
async function rpcCallWithRetry(endpoint, method, params, timeout, retries = MAX_RETRIES) {
    let lastError;
    for (let i = 0; i <= retries; i++) {
        try {
            return await rpcCall(endpoint, method, params, timeout);
        } catch (e) {
            lastError = e;
            // 连接类错误重试；业务错误不重试
            if (
                e.code !== MCP_ERROR_CODES.CONNECTION_FAILED &&
                e.code !== MCP_ERROR_CODES.TIMEOUT
            ) {
                throw e;
            }
            if (i < retries) {
                logger.warn('xhsMcp', `MCP 请求失败，第 ${i + 1} 次重试`, {
                    method,
                    error: e.message,
                });
                await sleep(500 * (i + 1));
            }
        }
    }
    throw lastError;
}

/**
 * MCP 客户端
 */
export class XhsMcpClient {
    constructor(config) {
        this.endpoint = config.endpoint || 'http://localhost:18060/mcp';
        this.timeout = config.timeout || DEFAULT_TIMEOUT;
        this.toolNames = config.toolNames || {
            auth: 'check_login_status',
            search: 'search_feeds',
            detail: 'get_feed_detail',
        };
        this._tools = null;
    }

    /**
     * 初始化并拉取工具列表
     */
    async initialize() {
        const result = await rpcCallWithRetry(
            this.endpoint,
            'initialize',
            {
                protocolVersion: '2024-11-05',
                capabilities: {},
                clientInfo: { name: 'boss-assistant', version: '1.3.0' },
            },
            this.timeout
        );

        logger.info('xhsMcp', 'MCP initialize 成功', { serverInfo: result?.serverInfo });

        // 拉取工具列表，用于模糊匹配
        const toolsResult = await rpcCallWithRetry(this.endpoint, 'tools/list', {}, this.timeout);
        this._tools = Array.isArray(toolsResult?.tools) ? toolsResult.tools : [];
        return this._tools;
    }

    /**
     * 确认工具名（支持配置优先 + 模糊回退）
     * @param {string} key - 'auth' | 'search' | 'detail'
     */
    resolveToolName(key) {
        const configured = this.toolNames[key];
        if (configured && this._hasTool(configured)) return configured;

        // 模糊回退：按关键字找最接近的工具
        const aliases = {
            auth: ['login_status', 'auth_status', 'check_login'],
            search: ['search_feed', 'search_note', 'search'],
            detail: ['feed_detail', 'note_detail', 'get_note'],
        };

        const candidates = aliases[key] || [];
        for (const name of candidates) {
            const found = this._tools.find((t) => t.name.toLowerCase().includes(name));
            if (found) return found.name;
        }

        // 都没有就返回配置值，调用时会自然报错
        return configured;
    }

    _hasTool(name) {
        return this._tools.some((t) => t.name === name);
    }

    /**
     * 检查登录状态
     * @returns {Promise<{loggedIn: boolean, account?: object, error?: string}>}
     */
    async checkAuth() {
        const tool = this.resolveToolName('auth');
        const result = await rpcCallWithRetry(
            this.endpoint,
            'tools/call',
            { name: tool, arguments: {} },
            this.timeout
        );

        // 不同 MCP Server 返回格式可能不同：直接对象或在 content 数组里
        const parsed = parseToolResult(result);
        return {
            loggedIn: !!parsed?.loggedIn || !!parsed?.isLogin || !!parsed?.success,
            account: parsed?.account || parsed?.user || null,
            raw: parsed,
        };
    }

    /**
     * 搜索笔记
     * @param {string} keyword
     * @param {number} count
     * @returns {Promise<Array<object>>}
     */
    async searchFeeds(keyword, count = 10) {
        const tool = this.resolveToolName('search');
        const result = await rpcCallWithRetry(
            this.endpoint,
            'tools/call',
            {
                name: tool,
                arguments: { keyword, count },
            },
            this.timeout
        );

        const parsed = parseToolResult(result);
        const list = parsed?.feeds || parsed?.notes || parsed?.items || parsed?.list || parsed;
        return Array.isArray(list) ? list : [];
    }

    /**
     * 获取笔记详情
     * @param {string} noteId
     * @param {string} xsecToken
     * @returns {Promise<object>}
     */
    async getFeedDetail(noteId, xsecToken) {
        const tool = this.resolveToolName('detail');
        const result = await rpcCallWithRetry(
            this.endpoint,
            'tools/call',
            {
                name: tool,
                arguments: { noteId, xsecToken },
            },
            this.timeout
        );

        return parseToolResult(result);
    }
}

/**
 * 解析 tools/call 结果。
 * 不同 MCP Server 可能直接返回对象，或返回 { content: [{ type:'text', text:'{"a":1}' }] }
 */
function parseToolResult(result) {
    if (!result) return null;
    if (result.content && Array.isArray(result.content)) {
        const text = result.content.map((c) => (c.type === 'text' ? c.text : '')).join('');
        if (!text) return result;
        try {
            return JSON.parse(text);
        } catch (_) {
            return { text };
        }
    }
    return result;
}

export { McpError };
