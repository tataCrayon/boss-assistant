/**
 * background.js - Service Worker
 *
 * 职责：
 *   1. 点击扩展图标时打开侧边栏
 *   2. relay：sidePanel → content script 的消息转发
 *   3. 跨域 fetch 代理：解决 options/sidepanel 调 API 的 CORS 限制
 *   4. content script 未注入时自动重注入
 *
 * V3.0 变更：
 *   - fetchJd 失败时自动 chrome.scripting.executeScript 重新注入，最多重试 2 次
 *   - 所有错误返回结构化 {ok:false, code, error, suggestion}
 *   - 所有调用记录 console 日志
 */

'use strict';

import { logger } from './infra/logger.js';
import { XhsMcpClient, MCP_ERROR_CODES } from './core/xhs-mcp-client.js';

const CONTENT_SCRIPT = 'content.js';

/**
 * 严格判断 URL 是否属于 Boss直聘。
 * 注意：这里不复用 sidepanel 的 isZhipinUrl —— service worker 与 sidepanel 模块独立，
 * 工具函数体积小（4 行核心逻辑），内联更稳。
 */
function isZhipinUrl(url) {
    if (!url || typeof url !== 'string') return false;
    try {
        const u = new URL(url);
        if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
        const h = u.hostname.toLowerCase();
        return h === 'zhipin.com' || h.endsWith('.zhipin.com');
    } catch {
        return false;
    }
}

// ============================================================
//  模块 A：图标点击
// ============================================================

chrome.action.onClicked.addListener((tab) => {
    if (isZhipinUrl(tab.url)) {
        chrome.sidePanel.open({ windowId: tab.windowId });
    }
});

// ============================================================
//  模块 B：消息分发
// ============================================================

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    console.log('[background] ← message:', message?.action, message?.payload);

    const reply = (payload) => {
        try {
            sendResponse(payload);
        } catch (_) {}
    };

    if (message?.action === 'ping') {
        reply({ ok: true, pong: true, ts: Date.now() });
        return false;
    }

    // ── 转发到当前活动标签页的 content script ──
    if (
        [
            'fetchJd',
            'fetchJobInfo',
            'insertText',
            'dumpListDom',
            'fetchJobList',
            'fetchChatContext', // V2.0 沟通助手
        ].includes(message.action)
    ) {
        relayToActiveTab(message)
            .then(reply)
            .catch((err) =>
                reply({
                    ok: false,
                    code: 'RELAY_FAILED',
                    error: err?.message || String(err),
                    suggestion: '请确认当前页面是 Boss直聘，并刷新页面后重试。',
                })
            );
        return true;
    }

    // ── V2.0 沟通助手：HR 来新消息时点亮扩展图标角标 ──
    if (message.action === 'chatActivity') {
        reply({ ok: true }); // 立即同步回包；角标操作异步执行即可
        chrome.action
            .setBadgeBackgroundColor({ color: '#ef4444' })
            .then(() => chrome.action.setBadgeText({ text: '…' }))
            .catch(() => {});
        return false;
    }

    if (message.action === 'clearChatBadge') {
        reply({ ok: true });
        chrome.action.setBadgeText({ text: '' }).catch(() => {});
        return false;
    }

    // ── 批量分析：按 URL 后台静默开 tab 抓 JD（不打断用户当前页面）──
    if (message.action === 'fetchJdByUrl') {
        handleFetchJdByUrl(message.payload)
            .then(reply)
            .catch((err) =>
                reply({
                    ok: false,
                    code: 'FETCH_BY_URL_FAILED',
                    error: err?.message || String(err),
                })
            );
        return true;
    }

    if (message.action === 'testApi') {
        handleTestApi(message.payload)
            .then((result) => reply({ ok: true, ...result }))
            .catch((err) => reply({ ok: false, error: err?.message || String(err) }));
        return true;
    }

    if (message.action === 'callAi') {
        handleCallAi(message.payload)
            .then((content) => reply({ ok: true, content }))
            .catch((err) =>
                reply({ ok: false, error: err?.message || String(err), code: err?.code })
            );
        return true;
    }

    if (message.action === 'checkHostPermission') {
        // 供设置页/侧边栏查询"该 API 地址是否已授权"
        checkHostPermission(message.payload?.url)
            .then((granted) => reply({ ok: true, granted }))
            .catch((err) => reply({ ok: false, error: err?.message || String(err) }));
        return true;
    }

    if (message.action === 'xhsResearch') {
        handleXhsResearch(message.payload)
            .then((result) => reply({ ok: true, result }))
            .catch((err) =>
                reply({
                    ok: false,
                    error: err?.message || String(err),
                    code: err?.code || MCP_ERROR_CODES.UNKNOWN,
                    details: err?.details || {},
                })
            );
        return true;
    }

    console.warn('[background] 未识别的 action:', message?.action);
    reply({
        ok: false,
        error: `未识别的 action: ${message?.action || '(空)'}. 请尝试在 chrome://extensions/ 重新加载本扩展。`,
    });
    return false;
});

// ============================================================
//  模块 C：转发 + 自动重注入
// ============================================================

/**
 * 转发到当前活动标签页的 content script。
 * 如果 content script 未响应，自动重新注入并重试。
 * @returns {Promise<any>}
 */
async function relayToActiveTab(message) {
    const tab = await getActiveTab();
    if (!tab) {
        return {
            ok: false,
            code: 'NO_ACTIVE_TAB',
            error: '未找到活动标签页',
            suggestion: '请打开 Boss直聘 页面后再试。',
        };
    }

    if (!isZhipinUrl(tab.url)) {
        let hostname = '未知';
        try {
            hostname = new URL(tab.url).hostname;
        } catch {}
        return {
            ok: false,
            code: 'WRONG_PAGE',
            error: `当前页面不是 Boss直聘：${hostname}`,
            suggestion: '请打开 boss.zhipin.com 域名下的页面。',
        };
    }

    // 第一次尝试：直接转发
    // 注意：content script 返回的业务性失败（如"不在列表页"/"未找到 JD"）是**确定性结果**，
    // 重试无意义且会再次自动点击 list card（ensureDetailPanel），因此只在"完全没有响应"
    // （content script 未注入 / 抛异常）时才走重注入 + 重试。
    const firstTry = await sendToContentScript(tab.id, message).catch((e) => ({ __error: e }));
    if (!firstTry?.__error) {
        return firstTry;
    }

    // 第一次失败 → 重新注入 content script
    console.log('[background] content script 无响应，尝试重新注入...');
    const injected = await injectContentScript(tab.id).catch((e) => ({
        __error: e?.message || String(e),
    }));
    if (injected?.__error) {
        return {
            ok: false,
            code: 'INJECT_FAILED',
            error: `自动重新注入失败：${injected.__error}`,
            suggestion: '请刷新当前 Boss 页面后重试。',
        };
    }

    // 等待 200ms 让脚本初始化
    await sleep(200);

    // 第二次尝试
    const secondTry = await sendToContentScript(tab.id, message).catch((e) => ({ __error: e }));
    if (secondTry?.__error) {
        return {
            ok: false,
            code: 'NO_CONTENT_SCRIPT',
            error: `重新注入后仍无法连接：${secondTry.__error.message || secondTry.__error}`,
            suggestion: '请刷新当前 Boss 页面后重试，或重新加载扩展。',
        };
    }
    return secondTry;
}

function getActiveTab() {
    return new Promise((resolve) => {
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            resolve(tabs?.[0] || null);
        });
    });
}

function sendToContentScript(tabId, message) {
    return new Promise((resolve, reject) => {
        chrome.tabs.sendMessage(tabId, message, (response) => {
            if (chrome.runtime.lastError) {
                return reject(new Error(chrome.runtime.lastError.message));
            }
            resolve(response);
        });
    });
}

async function injectContentScript(tabId) {
    // 优先用 chrome.scripting 注入
    if (chrome.scripting?.executeScript) {
        await chrome.scripting.executeScript({
            target: { tabId },
            files: [CONTENT_SCRIPT],
        });
        return true;
    }
    throw new Error('chrome.scripting 不可用（需要 manifest V3）');
}

function sleep(ms) {
    return new Promise((r) => setTimeout(r, ms));
}

// ============================================================
//  模块 C2：批量分析 - 按 URL 后台静默抓 JD
// ============================================================

/**
 * 在后台标签页打开岗位详情页 → 抓取 JD → 关闭标签页。
 *
 * 设计要点：
 *  - active:false 不打断用户当前页面；仅读取内容，零自动点击（合规铁律）
 *  - content script 由 manifest 声明自动注入，无需手动 executeScript（重复注入会双实例化）
 *  - 失败返回结构化错误，调用方（批量分析）降级为"仅用岗位元信息"继续
 */
async function handleFetchJdByUrl(payload) {
    const { url } = payload || {};
    if (!isZhipinUrl(url)) {
        return {
            ok: false,
            code: 'WRONG_PAGE',
            error: `不是有效的 Boss直聘岗位链接`,
            suggestion: '该岗位将跳过 JD 抓取，使用岗位基本信息分析。',
        };
    }

    let tabId = null;
    try {
        const tab = await chrome.tabs.create({ url, active: false });
        tabId = tab.id;
        await waitForTabComplete(tabId, 15_000);
        // 等 DOM 渲染稳定（Boss 详情页有异步渲染区块）
        await sleep(800);

        // 第一次尝试
        let res = await sendToContentScript(tabId, { action: 'fetchJd' }).catch(() => null);
        // content script 可能尚未就绪，稍候重试一次
        if (!res) {
            await sleep(500);
            res = await sendToContentScript(tabId, { action: 'fetchJd' }).catch((e) => ({
                ok: false,
                error: e?.message || String(e),
            }));
        }
        return res || { ok: false, error: '岗位页无响应' };
    } catch (e) {
        return {
            ok: false,
            code: 'FETCH_BY_URL_FAILED',
            error: e?.message || String(e),
            suggestion: '该岗位将跳过 JD 抓取，使用岗位基本信息分析。',
        };
    } finally {
        if (tabId !== null) {
            chrome.tabs.remove(tabId).catch(() => {});
        }
    }
}

/**
 * 轮询等待标签页加载完成（避免 onUpdated 监听器的"已错过 complete"竞态）。
 */
async function waitForTabComplete(tabId, timeoutMs = 15_000) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
        const t = await chrome.tabs.get(tabId).catch(() => null);
        if (!t) throw new Error('标签页被关闭');
        if (t.status === 'complete') return;
        await sleep(200);
    }
    throw new Error('页面加载超时，已跳过该岗位');
}

// ============================================================
//  模块 D：跨域 API 代理
// ============================================================

async function handleTestApi(payload) {
    const { apiType, apiUrl, apiKey, modelName } = payload || {};
    if (!apiUrl) throw new Error('请先填写 API Base URL');
    if (!apiKey) throw new Error('请先填写 API Key');
    await assertHostPermission(apiUrl);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15_000);

    try {
        let res;
        if (apiType === 'anthropic') {
            res = await fetch(apiUrl, {
                method: 'POST',
                signal: controller.signal,
                headers: {
                    'Content-Type': 'application/json',
                    'x-api-key': apiKey,
                    'anthropic-version': '2023-06-01',
                    'anthropic-dangerous-direct-browser-access': 'true',
                },
                body: JSON.stringify({
                    model: modelName || 'claude-3-5-sonnet-20241022',
                    max_tokens: 8,
                    messages: [{ role: 'user', content: 'hi' }],
                }),
            });
        } else {
            res = await fetch(apiUrl, {
                method: 'POST',
                signal: controller.signal,
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${apiKey}`,
                },
                body: JSON.stringify({
                    model: modelName || 'gpt-4o-mini',
                    max_tokens: 8,
                    messages: [{ role: 'user', content: 'hi' }],
                }),
            });
        }

        clearTimeout(timeoutId);

        if (res.ok) return { status: res.status, model: modelName || 'default' };

        let errMsg = `HTTP ${res.status}`;
        try {
            const errBody = await res.json();
            errMsg =
                errBody?.error?.message ||
                errBody?.message ||
                JSON.stringify(errBody).slice(0, 200);
        } catch (_) {
            try {
                errMsg = (await res.text()).slice(0, 200);
            } catch (__) {}
        }
        throw new Error(errMsg);
    } catch (e) {
        clearTimeout(timeoutId);
        if (e.name === 'AbortError') throw new Error('连接超时（15s）');
        throw e;
    }
}

async function handleCallAi(payload) {
    const { apiType, apiUrl, apiKey, modelName, prompt, systemPrompt } = payload || {};
    if (!apiUrl) throw new Error('请先填写 API Base URL');
    if (!apiKey) throw new Error('请先填写 API Key');
    if (!prompt) throw new Error('prompt 不能为空');
    await assertHostPermission(apiUrl);

    // ── URL 清洗 ──────────────────────────────────────
    // 粘贴 URL 时容易把反引号、空格、换行一起带进来，统一去掉
    let cleanUrl = String(apiUrl)
        .trim()
        .replace(/^[`"'“”‘’]+|[`"'“”‘’]+$/g, '') // 去掉首尾的引号/反引号
        .replace(/\s+/g, '') // 去掉所有空白
        .replace(/\/+$/, ''); // 去掉尾部斜杠（后面会按需补）
    if (cleanUrl !== apiUrl) {
        logger.warn('background', `URL 已自动清洗：${apiUrl} → ${cleanUrl}`, {
            original: apiUrl,
            cleaned: cleanUrl,
        });
    }

    // 轻微 URL 形态提示：仅给出"你的 URL 长这样"的可读日志，不再硬拦截
    // （七牛云等代理服务可能用自定义路由，强制 /v1/chat/completions 会误伤）
    if (/\/models(\?|$)/.test(cleanUrl)) {
        logger.warn(
            'background',
            `API URL 含 /models，疑似列表端点：${cleanUrl}。如果 404，请改为该服务的 chat 端点。`,
            { apiUrl: cleanUrl }
        );
    }

    // ── 智能识别"基础域名 + 服务商" ───────────────────────
    // 1) 已知"自带协议特征"的代理域名：直接锁定协议族
    //    · anthropic.qnaigc.com（七牛云 Anthropic 兼容代理）→ Anthropic
    //    · *.qnaigc.com / openai.qnaigc.com / generativelanguage.qnaigc.com 也同理
    // 2) 通用规则：若 URL 不含 chat/messages/responses 等具体端点，
    //    按 apiType 自动补全路径
    const providerHint = detectProviderFromUrl(cleanUrl);
    let effectiveApiType = providerHint || apiType;

    // 基础域名（无具体端点）→ 补全路径
    if (
        !/\/(chat\/completions|messages|responses|generateContent|completions)(\?|$)/.test(cleanUrl)
    ) {
        if (effectiveApiType === 'anthropic') {
            cleanUrl = `${cleanUrl}/v1/messages`;
            logger.info(
                'background',
                `检测到 Anthropic 格式但 URL 是基础域名，已自动补全为 ${cleanUrl}`
            );
        } else {
            cleanUrl = `${cleanUrl}/v1/chat/completions`;
            logger.info('background', `已自动补全 OpenAI 格式 URL 为 ${cleanUrl}`);
        }
    }

    logger.info('background', `AI 请求开始: ${effectiveApiType} ${modelName} ${cleanUrl}`, {
        url: cleanUrl,
        originalApiType: apiType,
        effectiveApiType,
        providerHint,
        promptLen: prompt.length,
        systemLen: (systemPrompt || '').length,
    });

    // ── 主请求 + 智能 fallback ─────────────────────────
    const result = await tryCallWithFallback({
        apiType: effectiveApiType,
        apiUrl: cleanUrl,
        apiKey,
        modelName,
        prompt,
        systemPrompt,
        originalApiType: apiType,
    });
    return result;
}

// ============================================================
//  模块 D：小红书 MCP 研究（V1.3 P2-MCP）
// ============================================================

/**
 * 处理小红书 MCP 请求。
 * sidepanel → background → 本地 MCP Server（localhost:18060/mcp）
 * 客户端按 endpoint 缓存复用（此前每次调用都重新 initialize，多 2 次 RPC）。
 */
let _xhsClientCache = { endpoint: null, client: null };

async function handleXhsResearch(payload) {
    const { method, params = {} } = payload || {};
    if (!method) throw new Error('缺少 MCP method');

    const config = await getXhsMcpConfig();
    await assertHostPermission(config.endpoint);

    let client = _xhsClientCache.client;
    if (!client || _xhsClientCache.endpoint !== config.endpoint) {
        client = new XhsMcpClient({
            endpoint: config.endpoint,
            timeout: 60_000,
            toolNames: config.toolNames,
        });
        _xhsClientCache = { endpoint: config.endpoint, client };
    }

    // 未初始化时自动 initialize 并拉取工具列表
    if (!client._tools) {
        await client.initialize();
    }

    switch (method) {
        case 'checkAuth':
            return client.checkAuth();
        case 'searchFeeds': {
            const { keyword, count } = params;
            return client.searchFeeds(keyword, count);
        }
        case 'getFeedDetail': {
            const { noteId, xsecToken } = params;
            return client.getFeedDetail(noteId, xsecToken);
        }
        default:
            throw new Error(`不支持的 MCP method: ${method}`);
    }
}

async function getXhsMcpConfig() {
    const defaults = {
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
    try {
        const data = await chrome.storage.sync.get('xhsMcpConfig');
        return { ...defaults, ...(data.xhsMcpConfig || {}) };
    } catch (e) {
        return defaults;
    }
}

// ============================================================
//  模块：可选宿主权限（V1.3.1 权限收敛）
//  manifest 不再申请 <all_urls>；用户自配的 API / 本地 MCP 端点
//  通过 optional_host_permissions 在设置页保存时动态授权。
// ============================================================

/** 从 URL 提取需要授权的 origin pattern，如 https://api.deepseek.com/* */
function originPatternOf(url) {
    try {
        const u = new URL(url);
        if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
        return `${u.protocol}//${u.host}/*`;
    } catch {
        return null;
    }
}

/**
 * 校验目标地址的宿主权限，未授权时抛出带 code 的结构化错误。
 * 调用方：handleCallAi / handleTestApi / handleXhsResearch
 */
async function assertHostPermission(apiUrl) {
    const pattern = originPatternOf(apiUrl);
    if (!pattern) return; // URL 异常时放行，交给后续请求逻辑报错
    try {
        const granted = await chrome.permissions.contains({ origins: [pattern] });
        if (granted) return;
        const err = new Error(
            `尚未授权访问 ${new URL(apiUrl).host}。请到「设置」页重新点击"保存 API 配置"，并在弹窗中允许访问。`
        );
        err.code = 'PERMISSION_REQUIRED';
        throw err;
    } catch (e) {
        if (e?.code === 'PERMISSION_REQUIRED') throw e;
        // chrome.permissions 不可用等环境异常：放行，避免误伤
    }
}

/** 查询某 URL 是否已授权（供设置页/侧边栏展示状态） */
async function checkHostPermission(url) {
    const pattern = originPatternOf(url);
    if (!pattern) return false;
    return chrome.permissions.contains({ origins: [pattern] });
}

/**
 * 根据 URL 域名 / 路径特征，识别 API 提供商。
 * 返回 'openai' | 'anthropic' | null（无法识别时）
 *
 * 注意（V1.3.1 修复）：
 *  - 只看 hostname，不看 path/query —— 此前 URL 路径里带 "claude-3-5" 之类模型名
 *    会被误判成 Anthropic 协议
 *  - 移除 'gemini' 判定：doRequest 只支持 openai/anthropic 两种请求体，
 *    把 openai 格式发往 Gemini 端点只会失败；协议族仍由用户选择的 apiType 决定
 */
function detectProviderFromUrl(url) {
    let hostname = '';
    try {
        hostname = new URL(String(url || '')).hostname.toLowerCase();
    } catch {
        return null;
    }

    // ── 域名特征 ──
    if (hostname.includes('anthropic') || hostname.includes('claude')) return 'anthropic';
    if (hostname.includes('openai.qnaigc.com')) return 'openai';
    if (
        hostname.includes('api.deepseek.com') ||
        hostname.includes('api.moonshot.cn') ||
        hostname.includes('dashscope.')
    )
        return 'openai';

    // ── 路径特征（仅精确端点形态）──
    const path = String(url || '').toLowerCase();
    if (/\/v1\/messages(\?|$|\/)/.test(path)) return 'anthropic';
    if (/\/v1\/chat\/completions(\?|$|\/)/.test(path)) return 'openai';

    return null;
}

/**
 * 尝试用指定 apiType 请求一次；
 * 如果响应是 metadata 形态（说明这个代理其实不认这个格式），
 * 自动改用另一套协议重试一次，最大限度"插上就能用"。
 *
 * 失败诊断优先级：
 *  1) HTTP 500 + body 里出现 "Use .../v1/messages" → 切到该端点重试
 *  2) metadata 形态（status=ok / models[] / 没 choices 也没 content）→ 换协议
 *  3) 其他：保留原始错误抛出
 */
async function tryCallWithFallback(opts) {
    const { apiType, apiUrl, apiKey, modelName, prompt, systemPrompt, originalApiType } = opts;

    // 第 1 次：按用户选定的格式
    let data;
    let firstError = null;
    try {
        data = await doRequest({ ...opts, apiType });
    } catch (e) {
        firstError = e;
        // 抓出 500 错误里的"Use /v1/messages instead"提示
        const msg = String(e?.message || '');
        // 直接抓 "Use /v1/..." 直到第一个空白/标点
        const useMatch = msg.match(/Use (\/\S+?)(?=[\s.,;]|$)/);
        if (useMatch) {
            const altPath = useMatch[1];
            const altType = altPath.endsWith('/v1/messages') ? 'anthropic' : 'openai';
            const baseUrl = apiUrl.replace(/\/v\d+\/(chat\/completions|messages).*$/i, '');
            const altUrl = baseUrl + altPath;
            logger.warn(
                'background',
                `服务端提示改用 ${altType} 端点，自动切换 URL 重试：${altUrl}`,
                { originalMsg: msg }
            );
            data = await doRequest({ ...opts, apiType: altType, apiUrl: altUrl });
            const altText = extractAiText(data);
            if (altText) {
                logger.info(
                    'background',
                    `按服务端提示切换 ${altType} 端点后成功 (${altText.length} 字)`,
                    { model: data?.model }
                );
                return altText;
            }
        }
        // 走不到 fallback：直接把第一次的错抛出去
        if (!data) throw firstError;
    }

    let text = extractAiText(data);
    const firstData = data; // 保存首次响应，便于和 fallback 响应对比

    if (text) {
        logger.info('background', `AI 响应成功 (${text.length} 字)`, {
            model: data?.model,
            hasChoices: !!data?.choices,
            hasContent: !!data?.content,
        });
        return text;
    }

    // 失败诊断
    const keys = data && typeof data === 'object' ? Object.keys(data) : [];
    const looksLikeMetadata =
        keys.includes('models') ||
        keys.includes('model_list') ||
        (data?.status === 'ok' && !data?.choices && !data?.content && !data?.candidates);

    // 智能 fallback：换协议族
    const triedTypes = new Set([apiType]);
    if (looksLikeMetadata || (data && !text && keys.length > 0)) {
        // 按 URL 路径推断目标协议
        const urlLower = (opts.apiUrl || '').toLowerCase();
        const altType = (() => {
            if (urlLower.includes('/v1/messages')) return 'openai';
            if (urlLower.includes('/v1/chat/completions')) return 'anthropic';
            return apiType === 'openai' ? 'anthropic' : 'openai';
        })();

        // 目标 URL：把 /v1/messages 换成 /v1/chat/completions，反之亦然
        const altUrl = (() => {
            if (urlLower.includes('/v1/messages')) {
                return apiUrl.replace(/\/v1\/messages.*$/i, '/v1/chat/completions');
            }
            if (urlLower.includes('/v1/chat/completions')) {
                return apiUrl.replace(/\/v1\/chat\/completions.*$/i, '/v1/messages');
            }
            // URL 没具体端点：按 altType 拼
            const base = apiUrl.replace(/\/+$/, '');
            return altType === 'anthropic' ? `${base}/v1/messages` : `${base}/v1/chat/completions`;
        })();

        if (altType && altUrl && !triedTypes.has(altType)) {
            triedTypes.add(altType);
            logger.warn('background', `检测到响应异常，自动改用 ${altType} 格式重试：${altUrl}`, {
                keys,
                firstApiType: apiType,
            });
            try {
                const altData = await doRequest({ ...opts, apiType: altType, apiUrl: altUrl });
                const altText = extractAiText(altData);
                if (altText) {
                    logger.info(
                        'background',
                        `Fallback 成功，${altType} 格式拿到 ${altText.length} 字`,
                        { model: altData?.model }
                    );
                    return altText;
                }
            } catch (e) {
                logger.error('background', `Fallback 也失败: ${e?.message}`, {
                    stack: e?.stack?.slice(0, 400),
                });
            }
        }
    }

    // 走到这里说明完全没拿到文本
    const dump = JSON.stringify(data || {}).slice(0, 600);
    let hint = '';
    if (looksLikeMetadata) {
        // 关键诊断：两次请求拿到完全相同的响应 → 格式没问题，是 URL 本身就指向了元信息端点
        const sameAsBefore = firstData && JSON.stringify(firstData) === JSON.stringify(data);
        if (sameAsBefore) {
            hint = `\n\n🔍 两次请求（${apiType} 格式 + fallback）拿到了**完全相同**的响应。说明：
  ❌ 你的 API URL 本身就是元信息/健康检查端点（GET 请求会返回模型列表）
  ✅ 真实 chat 端点需要在 URL 后追加路径，常见的有：
     · ${apiUrl}/v1/chat/completions   （OpenAI 兼容）
     · ${apiUrl}/v1/messages           （Anthropic 兼容）
     · ${apiUrl}/chat/completions
  💡 在「设置 → API 配置」把 URL 改为以上之一后再试。`;
        } else {
            hint = `\n\n💡 可能原因：
  1) 你的 API URL 指向元信息/健康检查端点（不是 chat 端点）
  2) 模型名拼写错误（用该代理不支持的模型名时，部分服务会静默返回元信息）
  3) 鉴权失败但被代理转换成 200 + 默认响应`;
        }
    }
    if (firstError && !hint) {
        hint = `\n\n💡 错误细节：${firstError.message}`;
    }
    logger.error(
        'background',
        `无法解析 AI 返回结构${looksLikeMetadata ? '（疑似 metadata 端点）' : ''}`,
        {
            apiUrl,
            model: data?.model,
            keys,
            raw: dump,
            sameResponse:
                looksLikeMetadata &&
                firstData &&
                JSON.stringify(firstData) === JSON.stringify(data),
            firstError: firstError?.message,
        }
    );
    throw new Error(
        `无法解析 AI 返回结构（model=${data?.model || '?'}，keys=${keys.join(',') || 'null'}）${hint}`
    );
}

async function doRequest(opts) {
    const { apiType, apiUrl, apiKey, modelName, prompt, systemPrompt } = opts;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 60_000);

    try {
        let res;
        if (apiType === 'anthropic') {
            res = await fetch(apiUrl, {
                method: 'POST',
                signal: controller.signal,
                headers: {
                    'Content-Type': 'application/json',
                    'x-api-key': apiKey,
                    'anthropic-version': '2023-06-01',
                },
                body: JSON.stringify({
                    model: modelName || 'claude-3-5-sonnet-20241022',
                    system: systemPrompt || '你是一位专业的简历匹配顾问，输出格式为 Markdown。',
                    messages: [{ role: 'user', content: prompt }],
                    max_tokens: 4096,
                }),
            });
        } else {
            res = await fetch(apiUrl, {
                method: 'POST',
                signal: controller.signal,
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${apiKey}`,
                },
                body: JSON.stringify({
                    model: modelName || 'gpt-4o-mini',
                    messages: [
                        ...(systemPrompt
                            ? [{ role: 'system', content: systemPrompt }]
                            : [
                                  {
                                      role: 'system',
                                      content: '你是一位专业的简历匹配顾问，输出格式为 Markdown。',
                                  },
                              ]),
                        { role: 'user', content: prompt },
                    ],
                    temperature: 0.7,
                    max_tokens: 4096,
                }),
            });
        }

        if (!res.ok) {
            let errMsg = `HTTP ${res.status}`;
            try {
                const errBody = await res.json();
                errMsg =
                    errBody?.error?.message ||
                    errBody?.message ||
                    JSON.stringify(errBody).slice(0, 300);
            } catch (_) {
                try {
                    errMsg = (await res.text()).slice(0, 300);
                } catch (__) {}
            }
            throw new Error(`AI 请求失败 (${res.status}): ${errMsg}`);
        }

        return await res.json();
    } finally {
        clearTimeout(timeoutId);
    }
}

/**
 * 从各家 API 的响应里把文本抠出来。
 * 兼容：OpenAI / Anthropic / Gemini / OpenAI-compatible 代理 / 国产大模型 / SSE 流
 */
function extractAiText(data) {
    if (!data || typeof data !== 'object') return '';

    // 1. OpenAI Chat 标准
    const c = data.choices?.[0];
    if (c) {
        if (c.message?.content) return String(c.message.content);
        if (typeof c.text === 'string') return c.text; // legacy completion
        if (c.delta?.content) return String(c.delta.content); // 流式（如果后台没包装）
        if (c.message?.reasoning_content) return String(c.message.reasoning_content); // 深度思考
    }

    // 2. Anthropic Messages
    if (Array.isArray(data.content) && data.content[0]) {
        if (typeof data.content[0].text === 'string') return data.content[0].text;
        if (data.content[0].type === 'text' && data.content[0].text) return data.content[0].text;
    }

    // 3. Gemini generateContent
    if (Array.isArray(data.candidates) && data.candidates[0]) {
        const parts = data.candidates[0].content?.parts;
        if (Array.isArray(parts) && parts[0]?.text) return String(parts[0].text);
    }

    // 4. 国产/OpenAI 兼容代理常见嵌套：{ data: { choices: [...] } }
    if (data.data?.choices?.[0]?.message?.content) {
        return String(data.data.choices[0].message.content);
    }

    // 5. 直接给文本字段
    for (const key of ['output', 'result', 'response', 'answer', 'text', 'content', 'message']) {
        if (typeof data[key] === 'string' && data[key].length > 10) return data[key];
        if (data[key]?.text) return String(data[key].text);
        if (data[key]?.content && typeof data[key].content === 'string') return data[key].content;
    }

    return '';
}

// ============================================================
//  安装时输出（便于在 chrome://extensions/ 的 SW 控制台排查）
// ============================================================

console.log('[background] Service Worker 已加载');
