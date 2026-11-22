/**
 * company-research.js —— 小红书公司研究业务编排
 *
 * 职责：
 *   1. 读取 MCP 配置
 *   2. 初始化 MCP 客户端并检查登录状态
 *   3. 搜索目标公司相关笔记
 *   4. 并行获取 top N 笔记详情
 *   5. 构建 prompt 并调用 AI 总结
 *
 * 约束：
 *   - 不直接操作 DOM
 *   - 通过 chrome.runtime.sendMessage 走 background 转发 MCP 请求
 */

import { XhsMcpClient, MCP_ERROR_CODES } from './xhs-mcp-client.js';
import { promptStore } from './prompt-store.js';

const STORAGE_KEY = 'xhsMcpConfig';

const DEFAULT_KEYWORDS = [
    { id: 'interview', label: '面试经验', query: '面试' },
    { id: 'overtime', label: '加班', query: '加班' },
    { id: 'salary', label: '薪资爆料', query: '薪资' },
    { id: 'atmosphere', label: '部门氛围', query: '氛围 团队' },
];

/**
 * 读取 MCP 配置
 */
export async function getXhsMcpConfig() {
    try {
        const data = await chrome.storage.sync.get(STORAGE_KEY);
        return {
            enabled: true,
            endpoint: 'http://localhost:18060/mcp',
            transport: 'http',
            searchCount: 10,
            detailCount: 5,
            toolNames: {
                auth: 'check_login_status',
                search: 'search_feeds',
                detail: 'get_feed_detail',
            },
            ...(data[STORAGE_KEY] || {}),
        };
    } catch (e) {
        return {
            enabled: true,
            endpoint: 'http://localhost:18060/mcp',
            transport: 'http',
            searchCount: 10,
            detailCount: 5,
            toolNames: {
                auth: 'check_login_status',
                search: 'search_feeds',
                detail: 'get_feed_detail',
            },
        };
    }
}

/**
 * 保存 MCP 配置
 */
export async function setXhsMcpConfig(config) {
    await chrome.storage.sync.set({ [STORAGE_KEY]: config });
}

/**
 * 获取默认关键词列表
 */
export function getDefaultKeywords() {
    return DEFAULT_KEYWORDS.map((k) => ({ ...k }));
}

/**
 * 创建 MCP 客户端（仅用于直接连接模式；扩展默认走 background 转发）
 */
export function createMcpClient(config) {
    return new XhsMcpClient({
        endpoint: config.endpoint,
        timeout: 60_000,
        toolNames: config.toolNames,
    });
}

/**
 * 通过 background service worker 调用 MCP 工具。
 * 为什么要走 background：
 *   - sidepanel 作为 UI 层不直接发外部网络请求
 *   - background 可统一处理 CORS、超时、日志
 */
async function callMcpViaBackground(method, params = {}) {
    return new Promise((resolve, reject) => {
        chrome.runtime.sendMessage(
            { action: 'xhsResearch', payload: { method, params } },
            (response) => {
                if (chrome.runtime.lastError) {
                    reject(new Error(chrome.runtime.lastError.message));
                    return;
                }
                if (!response || !response.ok) {
                    const err = new Error(response?.error || 'MCP 请求失败');
                    err.code = response?.code || MCP_ERROR_CODES.UNKNOWN;
                    err.details = response?.details || {};
                    reject(err);
                    return;
                }
                resolve(response.result);
            }
        );
    });
}

/**
 * 检查登录状态
 */
export async function checkXhsAuth() {
    return callMcpViaBackground('checkAuth', {});
}

/**
 * 搜索笔记
 */
export async function searchXhsFeeds(keyword, count = 10) {
    return callMcpViaBackground('searchFeeds', { keyword, count });
}

/**
 * 获取笔记详情
 */
export async function getXhsFeedDetail(noteId, xsecToken) {
    return callMcpViaBackground('getFeedDetail', { noteId, xsecToken });
}

/**
 * 提取笔记列表（兼容不同 MCP Server 的字段命名）
 */
export function normalizeNote(note) {
    return {
        id: note.id || note.noteId || note.feedId || '',
        xsecToken: note.xsecToken || note.xsec_token || '',
        title: note.title || '',
        desc: note.desc || note.description || note.content || '',
        author: note.author?.nickname || note.author?.name || note.user?.nickname || '未知作者',
        authorId: note.author?.id || note.user?.id || '',
        likes: note.likes || note.likeCount || note.interactInfo?.likedCount || 0,
        collects: note.collects || note.collectCount || note.interactInfo?.collectedCount || 0,
        comments: note.comments || note.commentCount || note.interactInfo?.commentCount || 0,
        cover: note.cover || note.coverUrl || '',
        time: note.time || note.publishTime || '',
    };
}

/**
 * 去重：按 id 去重，保留互动数最高的一条
 */
export function deduplicateNotes(notes) {
    const map = new Map();
    for (const n of notes) {
        const norm = normalizeNote(n);
        if (!norm.id) continue;
        const exist = map.get(norm.id);
        if (!exist || norm.likes > exist.likes) {
            map.set(norm.id, norm);
        }
    }
    return Array.from(map.values());
}

/**
 * 构建搜索关键词
 */
export function buildSearchKeyword(company, keywordItem) {
    const q = typeof keywordItem === 'string' ? keywordItem : keywordItem?.query || '';
    return `${company} ${q}`.trim();
}

/**
 * 把原始笔记数据格式化为 prompt 输入
 */
export function formatNotesForPrompt(notes, details = []) {
    const detailMap = new Map();
    for (const d of details) {
        const id = d.id || d.noteId || d.feedId || '';
        if (id) detailMap.set(id, d);
    }

    return notes
        .map((n, idx) => {
            const detail = detailMap.get(n.id);
            const comments = extractTopComments(detail, 3);
            const parts = [
                `来源 [${idx + 1}]`,
                `标题：${n.title || '（无标题）'}`,
                `作者：${n.author}`,
                `正文：${n.desc || detail?.desc || ''}`.slice(0, 500),
            ];
            if (comments.length) {
                parts.push(`高赞评论：\n${comments.join('\n')}`);
            }
            return parts.join('\n');
        })
        .join('\n\n---\n\n');
}

function extractTopComments(detail, max = 3) {
    if (!detail || !Array.isArray(detail.comments)) return [];
    return detail.comments
        .slice(0, max)
        .map((c) => `- ${c.user?.nickname || '匿名'}：${c.content || ''}`)
        .filter(Boolean);
}

/**
 * 构建公司研究 prompt
 */
export async function buildCompanyResearchPrompt(company, keywordItem, notes, details = []) {
    const ctx = {
        company: company || '未知公司',
        keyword: typeof keywordItem === 'string' ? keywordItem : keywordItem?.label || '',
        notes: formatNotesForPrompt(notes, details),
    };

    try {
        const tpl = await promptStore.getActiveTemplate('company-research');
        if (tpl) {
            const { result } = promptStore.interpolate(tpl.template, ctx);
            return result;
        }
    } catch (e) {
        console.warn('[buildCompanyResearchPrompt] 加载自定义 prompt 失败，回退到默认', e);
    }

    return buildFallbackPrompt(ctx);
}

function buildFallbackPrompt(ctx) {
    return `你是一位职场信息分析专家。请基于下面从「小红书」搜索到的关于「${ctx.company}」的真实用户笔记，整理出一份结构化公司研究报告。

## 分析原则
1. 只能基于提供的笔记内容，严禁编造。
2. 不确定的内容标注「信息不足」。
3. 区分「高频共识」和「个别观点」。
4. 关注关键词：${ctx.keyword || '综合'}

## 笔记原文
${ctx.notes}

## 输出格式（严格按以下区块，不要额外解释）

## 面试经验
- 面试流程、难度、常见问题

## 加班情况
- 加班强度、大小周、工作节奏

## 部门氛围
- 团队管理、同事关系、成长性

## 薪资爆料
- 薪资区间、年终奖、福利

## 风险提示
- 裁员、业务调整、负面信息

## 信息来源
- [1] 标题（作者）
- [2] ...`;
}

/**
 * 执行完整的公司研究流程（用于测试或未来直接调用）
 */
export async function runCompanyResearch(company, keywordItem) {
    const config = await getXhsMcpConfig();
    if (!config.enabled) {
        throw Object.assign(new Error('小红书 MCP 未启用'), { code: 'DISABLED' });
    }

    const keyword = buildSearchKeyword(company, keywordItem);
    const rawNotes = await searchXhsFeeds(keyword, config.searchCount || 10);
    const notes = deduplicateNotes(rawNotes).slice(0, config.detailCount || 5);

    const detailPromises = notes.map((n) =>
        getXhsFeedDetail(n.id, n.xsecToken).catch((e) => {
            console.warn(`[runCompanyResearch] 获取详情失败: ${n.id}`, e);
            return null;
        })
    );
    const details = (await Promise.all(detailPromises)).filter(Boolean);

    const prompt = await buildCompanyResearchPrompt(company, keywordItem, notes, details);

    return {
        company,
        keyword,
        notes,
        details,
        prompt,
    };
}
