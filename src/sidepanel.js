/**
 * sidepanel.js - 侧边栏核心逻辑
 *
 * 负责：
 *   1. Tab 切换（岗位匹配 / 便利贴 / 沟通统计 / 提示词）
 *   2. 调用 content script 抓取 JD
 *   3. 调用 AI API 分析匹配度
 *   4. 渲染 Markdown 结果
 *   5. 生成匹配度卡片图并复制到剪贴板
 *   6. 便利贴面板管理
 *   7. 沟通记录管理
 *   8. 提示词工程化（委托给 prompt-ui.js）
 */

import { promptStore } from './core/prompt-store.js';
import { initPromptUI, setContextVars } from './ui/prompt-ui.js';
import { notify, banner as showBanner } from './ui/notify.js';
import { logger } from './infra/logger.js';

// ============================================================
//  V3.5 调试用：dump DOM 函数（注入到 active tab MAIN world）
//  为什么在 sidepanel 端**再**复制一份：
//    sidepanel 的 dump 按钮**直接**用 chrome.scripting.executeScript 注入此函数到 active tab，
//    **完全绕开** background + content script，**不**依赖 content script 加载状态
//    （修复"未识别的 action: dumpListDom"——content script 未注入时也能 dump）
//  注意：与 content.js 中的 dumpListDom **保持同步**
// ============================================================
function dumpListDomForSidepanel() {
    const out = {
        url: location.href,
        title: document.title,
        isDetailPage: /\/job_detail\//.test(location.href),
        isListPage: /\/web\/geek\//.test(location.href),
        listCardsBySelector: {},
        heuristicCandidates: [],
        recommendContainers: [],
        detailPanelExists: !!document.querySelector('.job-detail, [class*="job-detail-box"]'),
    };

    const cardSelectors = [
        '.job-card-wrapper',
        '.job-card',
        '.job-primary-box',
        '.job-card-box',
        '[class*="job-card"]',
        '[class*="jobCard"]',
        'li[data-jobid]',
        'li[data-jid]',
    ];
    for (const sel of cardSelectors) {
        try {
            const els = document.querySelectorAll(sel);
            out.listCardsBySelector[sel] = els.length;
        } catch (e) {
            out.listCardsBySelector[sel] = 'ERROR';
        }
    }

    const candidates = document.querySelectorAll('li, [class*="list"] > *');
    let count = 0;
    for (const el of candidates) {
        if (el.closest('footer, .footer, [class*="sidebar"], [class*="recommend"]')) continue;
        const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
        if (text.length < 8 || text.length > 500) continue;
        if (!/\d+\s*[-~到至]\s*\d+\s*K|面议/i.test(text)) continue;
        out.heuristicCandidates.push({
            tag: el.tagName,
            className: String(el.className || '').slice(0, 80),
            childCount: el.children.length,
            textPreview: text.slice(0, 80),
            parents: (() => {
                const ps = [];
                let p = el.parentElement;
                while (p && ps.length < 3) {
                    ps.push(`${p.tagName}.${String(p.className || '').slice(0, 40)}`);
                    p = p.parentElement;
                }
                return ps;
            })(),
        });
        if (++count >= 5) break;
    }

    ['similar', 'recommend', 'related', 'more-jobs', 'also-viewed'].forEach((kw) => {
        try {
            const els = document.querySelectorAll(`[class*="${kw}"]`);
            els.forEach((el) => {
                out.recommendContainers.push({
                    keyword: kw,
                    className: String(el.className || '').slice(0, 80),
                    childCount: el.children.length,
                });
            });
        } catch (e) {}
    });

    return out;
}

// 暴露到 globalThis，方便侧边栏其他模块引用 + 避免 IDE "unused" 警告
globalThis.__dumpListDomForSidepanel = dumpListDomForSidepanel;

// ============================================================
//  EventBus — 跨 tab 状态广播（V1.3 P0-2 T1.4）
//  on / off / emit 三个方法，订阅者抛错不影响其他订阅者
// ============================================================
const EventBus = {
    _handlers: {},
    on(event, handler) {
        if (!this._handlers[event]) this._handlers[event] = [];
        this._handlers[event].push(handler);
    },
    off(event, handler) {
        if (!this._handlers[event]) return;
        if (!handler) {
            this._handlers[event] = [];
            return;
        }
        this._handlers[event] = this._handlers[event].filter((h) => h !== handler);
    },
    emit(event, data) {
        const handlers = this._handlers[event];
        if (!handlers || handlers.length === 0) return;
        for (const h of handlers) {
            try {
                h(data);
            } catch (e) {
                logger.error('EventBus', `订阅者 [${event}] 抛错:`, e);
            }
        }
    },
};
globalThis.EventBus = EventBus;

// ============================================================
//  Tab 角标管理（V1.3 P0-2 T1.4）
// ============================================================
function setTabBadge(tabId, count) {
    const tabBtn = document.getElementById(`tab-${tabId}`);
    if (!tabBtn) return;
    let badge = tabBtn.querySelector('.tab-btn-badge');
    if (!badge) {
        badge = document.createElement('span');
        badge.className = 'tab-btn-badge';
        tabBtn.style.position = 'relative';
        tabBtn.appendChild(badge);
    }
    badge.textContent = count > 99 ? '99+' : String(count);
    badge.dataset.count = String(count);
}
globalThis.setTabBadge = setTabBadge;

// ============================================================
//  全局状态
// ============================================================

/**
 * 确保 html-to-image 可用。
 *
 * 为什么不用 html2canvas：
 *   html2canvas 1.x 内部大量使用 `new Function()` 动态创建闭包（性能优化），
 *   Manifest V3 的 CSP `script-src 'self'` 严禁 unsafe-eval，
 *   Chrome 在 V3 后期版本**直接拒绝** manifest 中含 'unsafe-eval' 的扩展加载。
 *   html-to-image 基于 SVG <foreignObject>，**零 eval**，V3 原生兼容。
 *
 * 加载策略：
 *   1) window.htmlToImage 已存在（sidepanel.html 头部 <script> 加载成功）—— 直接返回
 *   2) 动态注入 <script> 标签（URL 走 chrome.runtime.getURL）—— 等 onload
 *
 * 失败根因排查（罕见，因为 html-to-image 不需要 unsafe-eval）：
 *   - manifest.json 缺 web_accessible_resources（lib/* 未声明），Chrome 拒绝 serve
 *   - dist/lib/html-to-image.min.js 没复制（build 失败）—— 文件不存在
 */
let _h2cLoadingPromise = null;
async function ensureHtmlToImage() {
    if (
        typeof window !== 'undefined' &&
        window.htmlToImage &&
        typeof window.htmlToImage.toBlob === 'function'
    ) {
        logger.debug('sidepanel', '[html-to-image] 已存在，直接返回');
        return window.htmlToImage;
    }
    if (_h2cLoadingPromise) return _h2cLoadingPromise;

    _h2cLoadingPromise = (async () => {
        const url =
            typeof chrome !== 'undefined' && chrome.runtime?.getURL
                ? chrome.runtime.getURL('lib/html-to-image.min.js')
                : '/lib/html-to-image.min.js';
        logger.warn('sidepanel', `[html-to-image] 缺失，尝试注入：${url}`);

        try {
            await loadScript(url);
            if (window.htmlToImage && typeof window.htmlToImage.toBlob === 'function') {
                logger.info('sidepanel', '[html-to-image] 注入成功');
                return window.htmlToImage;
            }
            throw new Error('脚本加载完成但 window.htmlToImage 未注册');
        } catch (e) {
            throw new Error(
                `html-to-image 加载失败：${e.message}\n` +
                    `\n` +
                    `URL: ${url}\n` +
                    `\n` +
                    `排查清单：\n` +
                    `  1) manifest.json 含 web_accessible_resources → ["lib/*"]\n` +
                    `  2) dist/lib/html-to-image.min.js 文件存在（看 dist/lib 目录）\n` +
                    `  3) 在 F12 console 跑：fetch('${url}').then(r => r.status)`
            );
        }
    })();

    try {
        return await _h2cLoadingPromise;
    } catch (e) {
        _h2cLoadingPromise = null; // 失败允许下次重试
        throw e;
    }
}

/**
 * 动态注入 <script>，返回 Promise（onload / onerror）
 */
function loadScript(src) {
    return new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = src;
        s.async = false;
        s.onload = () => resolve();
        s.onerror = () => reject(new Error(`script onerror: ${src}`));
        (document.head || document.documentElement).appendChild(s);
    });
}

const state = {
    currentTab: 'analysis', // V1.3 P0-1：'analysis' | 'diagnosis' | 'research' | 'records' | 'batch' | 'settings'
    jdText: '', // 抓取到的 JD 原文
    jobTitle: '', // 岗位标题
    jobSalary: '', // 薪资
    aiResult: '', // AI 返回的 Markdown 结果
    parsedResult: null, // 解析后的结构化结果（用于卡片图生成）
    currentJobInfo: null, // 当前岗位信息（用于聊天记录）
    formattedJd: null, // V3.5：AI 整理后的 JD（分段）
    // V1.2 P1-#4 A/B 联动：保存上一版自荐语 + 分数，重新生成后对比
    prevRecommend: null, // 上版自荐语文本
    prevRecommendScore: null, // 上版分数 { total, grade }
};

// ============================================================
//  DOM 引用
// ============================================================

const $ = (id) => document.getElementById(id);

const dom = {
    // V1.3 P0-1：6 个 tab/panel 引用全部由 TABS 注册表（见 switchTab 上方）$() 动态获取，
    // 不再硬编码 4 tab 旧 id（tab-match / panel-match / tab-quick / panel-quick / ...）。
    // 这里只保留非 tab 体系的 dom 引用。
    tabNav: $('tab-nav'), // 事件委托根容器
    tabMore: $('tab-more'), // V1.4：更多菜单按钮
    moreMenu: $('more-menu'), // V1.4：更多下拉面板
    btnGoDiagnosis: $('btn-go-diagnosis'), // V1.3 P0-1：分析 Tab 跳转诊断中心按钮
    pageStatus: $('page-status'),
    jdPreview: $('jd-preview'),
    jdTitle: $('jd-title'),
    jdMeta: $('jd-meta'),
    jdContent: $('jd-content'),
    jdContentDetails: $('jd-content-details'),
    jdSourceSelector: $('jd-source-selector'),
    btnAnalyze: $('btn-analyze'),
    loading: $('loading'),
    loadingText: $('loading-text'),
    resultArea: $('result-area'),
    mdRender: $('md-render'),
    btnCopyText: $('btn-copy-text'),
    btnCopyCard: $('btn-copy-card'),
    emptyState: $('empty-state'),
    quickList: $('quick-list'),
    noteCount: $('note-count'),
    noteEmpty: $('note-empty'),
    btnAddNote: $('btn-add-note'),
    btnAddNoteEmpty: $('btn-add-note-empty'),
    btnOpenSettings: $('btn-open-settings'),
    toast: $('toast'),
    // 配置提示
    setupBanner: $('setup-banner'),
    setupText: $('setup-text'),
    btnQuickSetup: $('btn-quick-setup'),
    // 聊天记录
    historyList: $('history-list'),
    historyFilter: $('history-filter'),
    recordsSearch: $('records-search'), // V1.3 P0-3: 搜索框
    btnClearHistory: $('btn-clear-history'),
    statTotal: $('stat-total'),
    statAnalyzed: $('stat-analyzed'), // V1.3 P0-3
    statChatting: $('stat-chatting'),
    statOffered: $('stat-offered'),
    statInterviewed: $('stat-interviewed'),
    statAvgMatch: $('stat-avg-match'), // V1.3 P0-3
    trendChart: $('trend-chart'),
    trendLabels: $('trend-labels'),
    trendTotal: $('trend-total'),
    statusDistribution: $('status-distribution'),
    // 卡片模板
    cardTemplate: $('card-template'),
    cardJobTitle: $('card-job-title'),
    cardJobMeta: $('card-job-meta'),
    cardTableBody: $('card-table-body'),
    cardRecommend: $('card-recommend'),
    cardFooter: $('card-footer'),
    gapList: $('gap-list'),
    weaknessList: $('weakness-list'), // V3.5
    prepList: $('prep-list'), // V3.5
    recommendEdit: $('recommend-edit'),
    recommendBlock: $('recommend-block'), // V1.3 P0-2: 自荐语触点容器（7 状态机）
    recommendCount: $('recommend-count'),
    // V1.2 P0-#3 评分 UI
    recommendScoreBadge: $('recommend-score-badge'),
    recommendScoreCard: $('recommend-score-card'),
    recommendScoreIssues: $('recommend-score-issues'),
    // V1.3 P0-2: 诊断中心 4 维度评分卡
    diagnosisScoreCard: $('diagnosis-score-card'),
    diagnosisScoreIssues: $('diagnosis-score-issues'),
    btnCopyRecommend: $('btn-copy-recommend'),
    btnDownloadCard: $('btn-download-card'),
    btnAnalyzeAgain: $('btn-analyze-again'),
    btnRegenerate: $('btn-regenerate'),
    btnRatePrompt: $('btn-rate-prompt'),
    // V3.4 调试按钮
    btnDumpDom: $('btn-dump-dom'),
    btnDumpCopy: $('btn-dump-copy'),
    btnReloadExt: $('btn-reload-ext'), // V3.5 新增
    dumpOutput: $('dump-output'),
    // V3.5 AI 智能排版
    btnAiFormatJd: $('btn-ai-format-jd'),
    btnToggleFormattedJd: $('btn-toggle-formatted-jd'),
    btnCloseFormattedJd: $('btn-close-formatted-jd'),
    jdFormatted: $('jd-formatted'),
    jdHighlights: $('jd-highlights'),
    jdSections: $('jd-sections'),
};

// ============================================================
//  Toast 提示
// ============================================================

let toastTimer = null;

function showToast(message, type = 'success', opts = {}) {
    const toast = dom.toast;
    toast.textContent = message;
    toast.className = 'toast-show';
    if (type === 'success') {
        toast.classList.add('toast-success');
        toast.classList.remove('toast-error', 'toast-warning');
    } else if (type === 'warning') {
        toast.classList.add('toast-warning');
        toast.classList.remove('toast-success', 'toast-error');
    } else {
        toast.classList.add('toast-error');
        toast.classList.remove('toast-success', 'toast-warning');
    }

    if (toastTimer) clearTimeout(toastTimer);
    // V1.2 P1-#5：支持 opts.duration 自定义显示时长，默认 2s
    const duration = opts.duration || 2000;
    toastTimer = setTimeout(() => {
        toast.classList.remove('toast-show');
    }, duration);
}

// 暴露给独立模块（如 prompt-ui.js）使用
window.showToast = showToast;
window.setButtonState = setButtonState; // V1.2 P1-#6：暴露 7 状态机

// ============================================================
//  按钮三态：idle / loading / success / error
// ============================================================

/**
 * 切换按钮状态。
 * btn 必须包含 .btn-text 子元素；loading 态会隐藏 .btn-content、显示 .btn-spinner。
 *
 * V1.2 P1-#6 7 States 扩展：在 idle/loading/success/error 基础上新增
 *   - streaming：AI 流式输出中（按 token 增量更新）
 *   - partial：AI 返回被截断（如 max_tokens 超限、连接中断）
 *   - uncertain：AI 返回格式无法解析（如非 JSON、非预期 Markdown 结构）
 * 状态可由 data-state 属性查询，CSS 通过 .btn-primary[data-state="partial"] 等选择器定制外观
 *
 * @param {HTMLButtonElement} btn
 * @param {'idle'|'loading'|'streaming'|'partial'|'uncertain'|'success'|'error'} state
 * @param {string} [text]  状态切换后 .btn-text 显示的文字
 */
function setButtonState(btn, state, text) {
    if (!btn) return;
    btn.dataset.state = state;
    // loading / streaming 时禁用按钮（防止连点）；partial / uncertain 允许用户重试
    btn.disabled = state === 'loading' || state === 'streaming';
    const textEl = btn.querySelector('.btn-text');
    if (textEl && text) textEl.textContent = text;
}

// ============================================================
//  JD 抓取结果标准化（兼容新旧两种返回结构）
// ============================================================

/**
 * 把 background/content 返回的抓取结果标准化成 {ok, text, title, salary, company, jobId, ...}
 * 旧代码用 {success, error}，新代码用 {ok, code, error, suggestion}
 * @param {any} raw
 */
function normalizeJdResult(raw) {
    if (!raw) return { ok: false, code: 'EMPTY', error: '后台未返回任何内容' };
    if (raw.ok === false || raw.success === false) {
        return {
            ok: false,
            code: raw.code || 'UNKNOWN',
            error: raw.error || raw.message || '抓取失败',
            suggestion: raw.suggestion || '请刷新 Boss 页面后重试。',
        };
    }
    if (raw.text) {
        return {
            ok: true,
            text: raw.text,
            title: raw.title || '',
            salary: raw.salary || '',
            company: raw.company || '',
            jobId: raw.jobId || '',
            requirements: raw.requirements || raw.text,
            url: raw.url || '',
            selector: raw.selector || '',
        };
    }
    return { ok: false, code: 'EMPTY', error: '抓取结果为空' };
}

// ============================================================
//  Tab 切换（V1.3 P0-1：TABS 注册表 + 事件委托 + 键盘导航）
// ============================================================

// 7 个 tab 的注册表（事件委托 + 数据驱动的核心）
const TABS = [
    {
        id: 'analysis',
        btnId: 'tab-analysis',
        panelId: 'panel-analysis',
        label: '岗位分析',
        onEnter: () => checkCurrentPage(),
    },
    {
        id: 'sticky-notes',
        btnId: 'tab-sticky-notes',
        panelId: 'panel-sticky-notes',
        label: '便利贴',
        onEnter: () => renderStickyNotes(),
    },
    {
        id: 'diagnosis',
        btnId: 'tab-diagnosis',
        panelId: 'panel-diagnosis',
        label: '诊断中心',
        onEnter: () => renderDiagnosisCenter(),
    },
    {
        id: 'research',
        btnId: 'tab-research',
        panelId: 'panel-research',
        label: '公司研究',
        onEnter: () => {
            /* T1.8 占位，P2-MCP 阶段填充 */
        },
    },
    {
        id: 'records',
        btnId: 'tab-records',
        panelId: 'panel-records',
        label: '分析记录',
        onEnter: () => loadStatistics(),
    },
    {
        id: 'batch',
        btnId: 'tab-batch',
        panelId: 'panel-batch',
        label: '列表批量',
        onEnter: () => {
            /* V1.3 P0-2: 已实现 */
        },
    },
    {
        id: 'settings',
        btnId: 'tab-settings',
        panelId: 'panel-settings',
        label: '设置',
        onEnter: () => window.promptUI && window.promptUI.renderPrompts(),
    },
];

// 旧 tab id 兼容映射（V1.3 P0-1：4 tab → 7 tab，外部传入的旧值自动重定向）
// 旧 quick（便利贴）→ sticky-notes（独立为单独 Tab）
// 旧 prompts → settings（直接对应）
const TAB_ID_LEGACY = {
    match: 'analysis',
    quick: 'sticky-notes',
    history: 'records',
    prompts: 'settings',
};

function switchTab(tab) {
    // 1. 旧 tab id 兼容
    const newTab = TAB_ID_LEGACY[tab] || tab;

    // 2. 查找目标 tab 配置
    const target = TABS.find((t) => t.id === newTab);
    if (!target) {
        console.warn(`[switchTab] unknown tab: ${tab}`);
        return;
    }

    state.currentTab = newTab;

    // 3. forEach 重置所有 tab / panel 状态（替换原 4 个硬编码分支）
    TABS.forEach((t) => {
        const btn = $(t.btnId);
        const panel = $(t.panelId);
        if (!btn || !panel) return; // 容错：DOM 不存在时跳过
        const isActive = t.id === newTab;
        btn.classList.toggle('active', isActive);
        btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
        btn.setAttribute('tabindex', isActive ? '0' : '-1');
        panel.classList.toggle('hidden', !isActive);
    });

    // V1.4：更多菜单状态同步
    const moreTabs = ['research', 'settings'];
    const isMoreTab = moreTabs.includes(newTab);
    if (dom.tabMore) {
        dom.tabMore.classList.toggle('active', isMoreTab);
        dom.tabMore.setAttribute('aria-expanded', isMoreTab ? 'true' : 'false');
    }
    // 同步下拉面板内 item 高亮
    if (dom.moreMenu) {
        dom.moreMenu.querySelectorAll('.more-menu-item').forEach((item) => {
            item.classList.toggle('active', item.dataset.tab === newTab);
        });
        // 收起面板（如果打开）
        dom.moreMenu.classList.add('hidden');
    }

    // 4. 触发 onEnter（容错：单个 tab 失败不影响其它）
    try {
        target.onEnter && target.onEnter();
    } catch (e) {
        console.error(`[switchTab] onEnter 失败: ${newTab}`, e);
    }

    // 5. V1.3 P0-2 T1.4: 切换到该 tab 时清除角标
    setTabBadge(newTab, 0);
}

// 事件委托：tab-nav 容器监听 click，根据 [role="tab"] + data-tab 识别目标
if (dom.tabNav) {
    dom.tabNav.addEventListener('click', (e) => {
        const btn = e.target.closest('[role="tab"]');
        if (!btn || !dom.tabNav.contains(btn)) return;
        const tabId = btn.dataset.tab || btn.id.replace(/^tab-/, '');
        if (tabId) switchTab(tabId);
    });

    // 键盘导航（WCAG 2.2 AA：arrow left/right + Home/End）
    dom.tabNav.addEventListener('keydown', (e) => {
        const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End'];
        if (!keys.includes(e.key)) return;
        e.preventDefault();
        const currentIndex = TABS.findIndex((t) => t.id === state.currentTab);
        let nextIndex;
        if (e.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + TABS.length) % TABS.length;
        else if (e.key === 'ArrowRight') nextIndex = (currentIndex + 1) % TABS.length;
        else if (e.key === 'Home') nextIndex = 0;
        else if (e.key === 'End') nextIndex = TABS.length - 1;
        const nextTab = TABS[nextIndex];
        if (!nextTab) return;
        const nextBtn = $(nextTab.btnId);
        nextBtn && nextBtn.focus();
        switchTab(nextTab.id);
    });
}

// V1.4：更多菜单交互
if (dom.tabMore && dom.moreMenu) {
    // 更多按钮点击：展开 / 收起下拉面板
    dom.tabMore.addEventListener('click', (e) => {
        e.stopPropagation();
        const isHidden = dom.moreMenu.classList.contains('hidden');
        dom.moreMenu.classList.toggle('hidden', !isHidden);
        dom.tabMore.setAttribute('aria-expanded', isHidden ? 'true' : 'false');
    });

    // 下拉面板项点击：切换 tab 并收起面板
    dom.moreMenu.addEventListener('click', (e) => {
        const item = e.target.closest('.more-menu-item');
        if (!item) return;
        const tabId = item.dataset.tab;
        if (tabId) switchTab(tabId);
    });

    // 点击外部收起面板
    document.addEventListener('click', (e) => {
        if (
            !dom.moreMenu.classList.contains('hidden') &&
            !dom.moreMenu.contains(e.target) &&
            !dom.tabMore.contains(e.target)
        ) {
            dom.moreMenu.classList.add('hidden');
            dom.tabMore.setAttribute('aria-expanded', 'false');
        }
    });
}

// V1.3 P0-1 新增：分析 Tab 操作区的「查看详细诊断」按钮 → 跳转到诊断 Tab
if (dom.btnGoDiagnosis) {
    dom.btnGoDiagnosis.addEventListener('click', () => switchTab('diagnosis'));
}

// V1.3 P0-2 T1.3: 诊断中心渲染
function renderDiagnosisCenter(eventData) {
    const pr = state.parsedResult;
    if (!pr) return;

    // 1. 4 维度评分卡
    if (pr.dimensions && dom.diagnosisScoreCard) {
        const dims = pr.dimensions;
        const dimEls = dom.diagnosisScoreCard.querySelectorAll('.recommend-score-dim');
        dimEls.forEach((el) => {
            const key = el.dataset.dim;
            const val = dims[key];
            const valEl = el.querySelector('.dim-value');
            if (valEl && typeof val === 'number') {
                valEl.textContent = val.toFixed(1);
                // 颜色分级
                valEl.style.color =
                    val >= 4
                        ? 'var(--color-success)'
                        : val >= 3
                          ? 'var(--color-warning)'
                          : 'var(--color-error)';
            }
        });
        // 改进建议
        if (dom.diagnosisScoreIssues) {
            const issues = [];
            if (dims.naturalness < 3.5) issues.push('自荐语语气偏生硬，尝试用更自然的对话口吻');
            if (dims.relevance < 3.5) issues.push('针对性不足，多引用 JD 中的关键词和技能要求');
            if (dims.quantifiability < 3.5)
                issues.push('缺少量化数据，补充具体数字（如"提升 30%"、"服务 10w+用户"）');
            if (dims.hook < 3.5) issues.push('缺少钩子句，结尾加一句引发 HR 好奇心的表达');
            dom.diagnosisScoreIssues.innerHTML = issues.map((i) => `<li>${i}</li>`).join('');
        }
    }

    // 2. 4 维度改进建议（improvement-tips）
    const tipsEl = document.getElementById('improvement-tips');
    if (tipsEl && pr.dimensions) {
        const dims = pr.dimensions;
        const tips = [];
        if (dims.naturalness < 4)
            tips.push({
                label: '自然度',
                tip: '避免堆砌术语，用"我有/主导过/符合岗位要求"等口语化表达',
            });
        if (dims.relevance < 4)
            tips.push({
                label: '针对性',
                tip: '从 JD 中提取 2-3 个核心关键词，在自荐语中直接呼应',
            });
        if (dims.quantifiability < 4)
            tips.push({
                label: '量化',
                tip: '用具体数字替代模糊描述（"大量"→"10w+"，"显著提升"→"提升 35%"）',
            });
        if (dims.hook < 4)
            tips.push({ label: '钩子', tip: '结尾加"期待进一步沟通"或一个开放性问题引导 HR 回复' });
        tipsEl.innerHTML =
            tips.length === 0
                ? '<p class="text-xs" style="color:var(--color-text-muted);">4 维度均 ≥ 4 分，表现优秀！</p>'
                : tips
                      .map(
                          (t) => `
                <div class="flex items-start gap-2 p-2 rounded-lg" style="background:rgba(139,92,246,0.06);border:1px solid rgba(139,92,246,0.12);">
                    <span class="text-xs font-bold shrink-0 px-2 py-0.5 rounded-full" style="background:var(--gradient-violet-soft);color:var(--color-primary);">${t.label}</span>
                    <span class="text-xs" style="color:var(--color-text-secondary);line-height:1.5;">${t.tip}</span>
                </div>
            `
                      )
                      .join('');
    }

    // 3. 待补足清单、技能不足、面试准备已在 runAiAnalysisWithJd 中渲染

    // 4. V1.3 P1-3: ATS 友好度评分
    renderAtsScore(pr);
}

/**
 * V1.3 P1-3: ATS 友好度评分
 *  - 对比 JD 关键词和简历关键词，计算匹配率
 *  - 检查常见 ATS 不友好因素
 *  - 给出改进建议
 */
function renderAtsScore(pr) {
    const atsResult = document.getElementById('ats-result');
    const atsBadge = document.getElementById('ats-score-badge');
    if (!atsResult || !atsBadge) return;

    const jdText = state.jdText || '';
    const resumeText = (dom.resumeSummary?.textContent || '') + ' ' + (dom.resumeEdit?.value || '');

    if (!jdText || !resumeText.trim()) {
        atsBadge.textContent = '—';
        atsResult.innerHTML =
            '<p class="text-xs" style="color:var(--text-muted);">需要 JD 和简历数据才能评估 ATS 友好度</p>';
        return;
    }

    // 提取 JD 关键词（技术栈 + 技能）
    const jdKeywords = extractKeywords(jdText);
    const resumeKeywords = extractKeywords(resumeText);

    // 计算匹配率
    const matched = jdKeywords.filter((k) => resumeKeywords.includes(k));
    const missing = jdKeywords.filter((k) => !resumeKeywords.includes(k));
    const matchRate =
        jdKeywords.length > 0 ? Math.round((matched.length / jdKeywords.length) * 100) : 0;

    // ATS 不友好因素检查
    const issues = [];
    if (resumeText.length < 200)
        issues.push({ type: 'warn', msg: '简历内容过短，ATS 可能无法提取足够信息' });
    if (!/[0-9]+/.test(resumeText))
        issues.push({ type: 'warn', msg: '缺少量化数据（数字），ATS 评分可能偏低' });
    if (missing.length > 5)
        issues.push({ type: 'error', msg: `${missing.length} 个 JD 关键词未在简历中出现` });
    if (matchRate < 50) issues.push({ type: 'error', msg: '关键词匹配率低于 50%，建议针对性补充' });

    // 改进建议
    const suggestions = [];
    if (missing.length > 0) {
        suggestions.push(`补充关键词：${missing.slice(0, 8).join('、')}`);
    }
    if (!/[0-9]+/.test(resumeText)) {
        suggestions.push('添加量化成果（如"提升 30%"、"服务 10w+用户"）');
    }
    if (resumeText.length < 200) {
        suggestions.push('扩充简历内容，确保每个岗位有详细描述');
    }

    // 评级
    let grade = 'A';
    if (matchRate < 40) grade = 'D';
    else if (matchRate < 60) grade = 'C';
    else if (matchRate < 80) grade = 'B';

    // 渲染
    atsBadge.textContent = `${grade} · ${matchRate}%`;
    atsBadge.style.background =
        grade === 'A'
            ? 'var(--gradient-emerald-soft)'
            : grade === 'B'
              ? 'var(--gradient-blue-soft)'
              : grade === 'C'
                ? 'var(--gradient-yellow-pill)'
                : 'var(--gradient-red-pill)';
    atsBadge.style.color =
        grade === 'A'
            ? 'var(--color-success)'
            : grade === 'B'
              ? 'var(--color-info)'
              : grade === 'C'
                ? 'var(--color-warning)'
                : 'var(--color-error)';

    let html = `
        <div class="flex items-center gap-3 mb-2">
            <div class="flex-1 h-2 rounded-full overflow-hidden" style="background:var(--color-bg-elevated);">
                <div class="h-full rounded-full" style="width:${matchRate}%;background:${grade === 'A' ? 'var(--color-success)' : grade === 'B' ? 'var(--color-info)' : grade === 'C' ? 'var(--color-warning)' : 'var(--color-error)'};"></div>
            </div>
            <span class="text-xs font-bold" style="color:var(--text-primary);">${matchRate}%</span>
        </div>
        <div class="text-[10px]" style="color:var(--text-muted);">JD 关键词 ${jdKeywords.length} 个 · 匹配 ${matched.length} 个 · 缺失 ${missing.length} 个</div>
    `;

    if (issues.length > 0) {
        html += `<div class="mt-2 space-y-1">${issues
            .map(
                (i) =>
                    `<div class="flex items-start gap-1.5 text-[11px]"><span style="color:${i.type === 'error' ? 'var(--color-error)' : 'var(--color-warning)'};">${i.type === 'error' ? '●' : '○'}</span><span style="color:var(--text-secondary);">${i.msg}</span></div>`
            )
            .join('')}</div>`;
    }

    if (suggestions.length > 0) {
        html += `<div class="mt-2 p-2 rounded-lg" style="background:rgba(139,92,246,0.06);border:1px solid rgba(139,92,246,0.12);">
            <div class="text-[10px] font-semibold mb-1" style="color:var(--color-primary);">改进建议</div>
            ${suggestions.map((s) => `<div class="text-[11px]" style="color:var(--text-secondary);">· ${s}</div>`).join('')}
        </div>`;
    }

    if (missing.length > 0) {
        html += `<div class="mt-2"><div class="text-[10px] font-semibold mb-1" style="color:var(--text-muted);">缺失关键词</div>
            <div class="flex flex-wrap gap-1">${missing
                .slice(0, 12)
                .map(
                    (k) =>
                        `<span class="text-[10px] px-1.5 py-0.5 rounded" style="background:rgba(239,68,68,0.1);color:var(--color-error);">${escapeHtml(k)}</span>`
                )
                .join(
                    ''
                )}${missing.length > 12 ? `<span class="text-[10px]" style="color:var(--text-muted);">+${missing.length - 12}</span>` : ''}</div></div>`;
    }

    atsResult.innerHTML = html;
}

/**
 * V1.3 P1-3: 从文本中提取关键词
 *  - 提取英文技术词（2+ 字母）和中文技能词
 *  - 去重 + 排序
 */
function extractKeywords(text) {
    if (!text) return [];
    const lower = text.toLowerCase();

    // 英文技术词：连续字母/数字/./-/#/+ 组合
    const enWords = lower.match(/[a-z][a-z0-9.#+-]{1,}/g) || [];

    // 中文技能词：2-6 字的中文词组（简单分词）
    const cnWords = lower.match(/[\u4e00-\u9fa5]{2,6}/g) || [];

    // 过滤停用词
    const stopWords = new Set([
        'the',
        'and',
        'for',
        'with',
        'from',
        'that',
        'this',
        'are',
        'was',
        'were',
        'been',
        'have',
        'has',
        'had',
        'will',
        'would',
        'could',
        'should',
        'may',
        'might',
        'shall',
        'can',
        'need',
        'must',
        'should',
        'into',
        'over',
        'after',
        'before',
        'between',
        'under',
        'above',
        'about',
        'below',
        'during',
        'without',
        'within',
        'along',
        'following',
        'across',
        'behind',
        'beyond',
        'plus',
        'except',
        'but',
        'yet',
        'nor',
        'not',
        'also',
        'than',
        'too',
        'very',
        'just',
        'only',
        'still',
        'already',
        'always',
        'often',
        'never',
        'sometimes',
        'usually',
        'really',
        'quite',
        'rather',
        'enough',
        'such',
        'each',
        'every',
        'both',
        'few',
        'more',
        'most',
        'other',
        'some',
        'any',
        'all',
        'many',
        'much',
        'several',
        'able',
        'using',
        'used',
        'based',
        'like',
        'work',
        'working',
        'good',
        'great',
        'well',
        'make',
        'made',
        'take',
        'get',
        'got',
        'know',
        'see',
        'come',
        'think',
        'look',
        'want',
        'give',
        'use',
        'find',
        'tell',
        'ask',
        'seem',
        'feel',
        'try',
        'leave',
        'call',
        'keep',
        'let',
        'begin',
        'show',
        'hear',
        'play',
        'run',
        'move',
        'live',
        'believe',
        'bring',
        'happen',
        'write',
        'provide',
        'include',
        'related',
        'required',
        'preferred',
        'experience',
        'ability',
        'strong',
        'excellent',
        'understanding',
        'knowledge',
        'skills',
        'years',
        'year',
        'team',
        'development',
        'develop',
        'developer',
        'developing',
        'environment',
        'platform',
        'system',
        'systems',
        'project',
        'projects',
        'management',
        'manager',
        'design',
        'designer',
        'support',
        'responsible',
        'looking',
        'join',
        'opportunity',
        'position',
        'role',
        'company',
        'candidate',
        'ideal',
        'plus',
        'etc',
        'e.g',
        'i.e',
        '的',
        '了',
        '在',
        '是',
        '我',
        '有',
        '和',
        '就',
        '不',
        '人',
        '都',
        '一',
        '一个',
        '上',
        '也',
        '很',
        '到',
        '说',
        '要',
        '去',
        '你',
        '会',
        '着',
        '没有',
        '看',
        '好',
        '自己',
        '这',
        '他',
        '她',
        '它',
        '们',
        '那',
        '些',
        '什么',
        '怎么',
        '如何',
        '可以',
        '因为',
        '所以',
        '但是',
        '如果',
        '或者',
        '以及',
        '通过',
        '进行',
        '实现',
        '包括',
        '需要',
        '要求',
        '负责',
        '参与',
        '完成',
        '具备',
        '熟悉',
        '掌握',
        '了解',
        '优先',
        '以上',
        '以下',
        '相关',
        '工作',
        '经验',
        '能力',
        '岗位',
        '职责',
        '描述',
        '任职',
        '资格',
    ]);

    const allWords = [...enWords, ...cnWords];
    const unique = [...new Set(allWords.filter((w) => !stopWords.has(w) && w.length >= 2))];

    return unique.sort();
}

// ============================================================
//  页面检测与 JD 抓取
// ============================================================

/**
 * 检查用户配置状态并显示提示
 */
async function checkSetupStatus() {
    const config = await getUserConfig();
    let needsSetup = false;
    let setupMessage = '';

    if (!config.apiKey) {
        needsSetup = true;
        setupMessage = '① 配置 API Key（你的 AI 服务密钥）<br>② 上传或填写简历，让 AI 更懂你';
    } else if (!config.resume) {
        needsSetup = true;
        setupMessage = '✅ API Key 已配置<br>② 再上传或填写一份简历，即可开始分析岗位';
    }

    if (needsSetup) {
        dom.setupBanner.classList.remove('hidden');
        dom.setupText.innerHTML = setupMessage;
    } else {
        dom.setupBanner.classList.add('hidden');
    }
}

/**
 * 判断一个 URL 是否属于 Boss直聘。
 *
 * 严格 hostname 匹配，避免以下误判：
 *   - https://www.baidu.com/s?wd=zhipin.com  （参数含 zhipin.com）
 *   - https://github.com/foo/zhipin.com.md   （路径含 zhipin.com）
 *   - https://attacker.com/?host=zhipin.com  （任意子串）
 *   - https://fake-zhipin.com.attacker.com/  （形似但非真域名）
 *
 * 合法 hostname 形如：
 *   - zhipin.com
 *   - www.zhipin.com
 *   - boss.zhipin.com
 *   - m.zhipin.com
 *   - 其他 *.zhipin.com
 */
function isZhipinUrl(url) {
    if (!url || typeof url !== 'string') return false;
    try {
        const u = new URL(url);
        // 仅 http/https
        if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
        const h = u.hostname.toLowerCase();
        return h === 'zhipin.com' || h.endsWith('.zhipin.com');
    } catch {
        return false;
    }
}

/**
 * 检测当前活动标签页是否为 zhipin.com
 */
async function checkCurrentPage() {
    // 先检查配置
    await checkSetupStatus();

    try {
        const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
        if (tabs.length === 0 || !tabs[0].url) {
            dom.pageStatus.innerHTML = `
                <div class="flex items-center gap-2 text-sm text-gray-500">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <circle cx="12" cy="12" r="10"></circle>
                        <path d="M12 16v-4"></path>
                        <path d="M12 8h.01"></path>
                    </svg>
                    无法获取页面信息
                </div>
            `;
            setButtonState(dom.btnAnalyze, 'idle', '无法获取当前页面');
            dom.btnAnalyze.disabled = true;
            return false;
        }

        if (!isZhipinUrl(tabs[0].url)) {
            dom.pageStatus.innerHTML = `
                <div class="flex items-center gap-2 text-sm text-gray-500">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M18 6L6 18"></path>
                        <path d="M6 6l12 12"></path>
                    </svg>
                    请在 Boss直聘岗位页面使用
                </div>
            `;
            setButtonState(dom.btnAnalyze, 'idle', '请先打开 Boss直聘岗位页面');
            dom.btnAnalyze.disabled = true;
            return false;
        }

        dom.pageStatus.innerHTML = `
            <div class="flex items-center gap-2 text-sm text-green-600">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="10"></circle>
                    <path d="M9 12l2 2 4-4"></path>
                </svg>
                已检测到 Boss直聘页面
            </div>
        `;
        setButtonState(dom.btnAnalyze, 'idle', '抓取 JD 并分析匹配度');
        dom.btnAnalyze.disabled = false;
        return true;
    } catch (e) {
        dom.pageStatus.innerHTML = `
            <div class="w-16 h-16 mx-auto mb-4 rounded-full bg-red-50 flex items-center justify-center">
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="1.5">
                    <circle cx="12" cy="12" r="10"></circle>
                    <line x1="12" y1="8" x2="12" y2="12"></line>
                    <line x1="12" y1="16" x2="12.01" y2="16"></line>
                </svg>
            </div>
            <p class="text-sm font-medium text-red-600 mb-1">⚠️ 检测页面失败</p>
            <p class="text-xs text-gray-400">请刷新页面重试</p>
        `;
        setButtonState(dom.btnAnalyze, 'idle', '抓取 JD 并分析匹配度');
        dom.btnAnalyze.disabled = true;
        return false;
    }
}

/**
 * 通过 background.js 向 content script 发送 JD 抓取请求
 * 自动走新的 ok/code/suggestion 协议。
 */
async function fetchJdFromPage() {
    return new Promise((resolve) => {
        chrome.runtime.sendMessage({ action: 'fetchJd' }, (response) => {
            if (chrome.runtime.lastError) {
                resolve({
                    ok: false,
                    code: 'RELAY_FAILED',
                    error: chrome.runtime.lastError.message,
                    suggestion: '请刷新 Boss 页面后重试。',
                });
                return;
            }
            resolve(normalizeJdResult(response));
        });
    });
}

/**
 * 抓取岗位元信息（用于聊天记录）
 */
async function fetchJobInfoFromPage() {
    return new Promise((resolve) => {
        chrome.runtime.sendMessage({ action: 'fetchJobInfo' }, (response) => {
            if (chrome.runtime.lastError) {
                resolve({ ok: false, error: chrome.runtime.lastError.message });
                return;
            }
            resolve(response || { ok: false });
        });
    });
}

// ============================================================
//  AI API 调用
// ============================================================

/**
 * 从 storage 获取用户配置
 * - API 类配置：chrome.storage.sync（< 8KB，可跨设备同步）
 * - 简历：chrome.storage.local（可能 > 8KB，单项 5MB 上限）
 */
async function getUserConfig() {
    const apiDefaults = {
        apiType: 'openai',
        apiKey: '',
        apiUrl: 'https://api.deepseek.com/chat/completions',
        modelName: 'deepseek-chat',
    };
    const localDefaults = { resume: '' };
    try {
        const [apiCfg, localCfg] = await Promise.all([
            chrome.storage.sync.get(apiDefaults),
            chrome.storage.local.get(localDefaults),
        ]);
        return { ...apiDefaults, ...apiCfg, ...localDefaults, ...localCfg };
    } catch (e) {
        return { ...apiDefaults, ...localDefaults };
    }
}

// 暴露给独立模块（如 prompt-ui.js）使用
window.getUserConfig = getUserConfig;

/**
 * 构造简历概要区块（V1.2 P0-#1）
 *  - 读 chrome.storage.local.resumeProfile
 *  - 有字段 → 输出紧凑的 6 字段块（让 AI 在自荐语中引用具体年限/技术栈等）
 *  - 无数据 → 返回空串（模板里 {resumeProfileSection} 占位符自然消失）
 *
 * @returns {Promise<string>}
 */
async function buildResumeProfileSection() {
    try {
        const { resumeProfile } = await chrome.storage.local.get('resumeProfile');
        if (!resumeProfile) return '';
        const p = resumeProfile;
        const lines = [];
        if (p.workYears) lines.push(`- 工作年限：${p.workYears}`);
        if (p.currentTitle) lines.push(`- 当前职位：${p.currentTitle}`);
        if (p.industries) lines.push(`- 行业经验：${p.industries}`);
        if (p.techStack) lines.push(`- 技术栈：${p.techStack}`);
        if (p.expectedSalary) lines.push(`- 期望薪资：${p.expectedSalary}`);
        if (p.expectedCities) lines.push(`- 期望城市：${p.expectedCities}`);
        if (lines.length === 0) return '';
        return `## 候选人概要（AI 提取，请在自荐语中**自然引用**对应字段，例如"我有 5 年 Spring Cloud 经验"）\n${lines.join('\n')}`;
    } catch (e) {
        console.warn('[buildResumeProfileSection] 读取失败', e);
        return '';
    }
}

/**
 * 构建发送给 AI 的 Prompt
 * 优先使用用户在「提示词中心」自定义的模板；找不到则用内置默认。
 *
 * V1.2 P0-#1 简历概要注入：把 options 页面提取的 resumeProfile 注入模板
 *  - 有概要 → 生成 6 字段结构化文本，让 AI 在自荐语中引用具体年限/技术栈/期望城市
 *  - 无概要 → 传空串，模板里的 {resumeProfileSection} 占位符消失
 */
async function buildPrompt(resume, jdText, jobTitle) {
    const ctx = {
        jobTitle: jobTitle || '未知',
        company: state.jobCompany || '未知',
        salary: state.jobSalary || '面议',
        requirements: jdText || '（未能获取到 JD）',
        resume: resume || '（未填写简历，请前往设置页配置）',
        resumeProfileSection: await buildResumeProfileSection(),
    };

    try {
        const tpl = await promptStore.getActiveTemplate('match-analysis');
        if (tpl) {
            const { result } = promptStore.interpolate(tpl.template, ctx);
            return result;
        }
    } catch (e) {
        console.warn('[buildPrompt] 加载自定义 prompt 失败，回退到默认', e);
    }

    // 回退：内置默认 prompt（与 prompt-store 的 tpl_match_default 保持一致）
    return `## 🎭 角色定位（最优先）
**你是这份简历的候选人本人**（不是求职教练、不是 HR、不是旁观者）——你正在主动给 Boss 直聘上的 HR 发打招呼消息，**用"我"的口吻**输出。

**自检问题**：你写出的每一句话，能不能换成"我"主语说出来？不能 → 重写。

## 🚨 数据真实性铁律（违反 = 简历造假，最严重）
**你只能使用候选人简历里【明确写出来】的数据，不准编造**。
- ❌ 简历写"3 年 Java 经验" → 不能写"5 年 Java 经验"
- ❌ 简历没写"代码采纳率 99%" → 不能写"代码采纳率 99%"（即使是示例里的）
- ❌ 简历没写"百亿级" → 不能写"百亿级"（改成"大规模"或"高并发"等定性描述）
- ✅ 简历**没写**的年限/规模/性能/采纳率 → 一律改成定性描述（"高并发" / "大规模" / "亿级流量" / "核心交易"）

**遇到示例里的数字**（"百亿级"/"500 万+"）——**那是占位符，必须替换为简历里的真实数据或定性描述**。

---

你是一位资深求职教练。请基于以下信息，输出一份**能直接拿去用**的分析。

【岗位信息】
- 岗位名称：${ctx.jobTitle}
- 公司：${ctx.company}
- 薪资：${ctx.salary}
- 任职要求：${ctx.requirements}

请按以下结构输出（严格按区块顺序，不要任何额外解释）：

## 区块 1：自荐语（最核心，必出）
格式（必须严格使用 "自荐语：" 开头，前端会按这个标记解析）：
\`自荐语：<60-120 字，3 个完整句子>\`

### 风格定位（关键）
**你扮演的是"一个有 X 年经验的求职者"主动给 HR 发微信打招呼**——不是产品说明书。

**硬性风格要求**：
- ✅ 推荐用"我"做主语（"我有 / 我主导"）——**没有"我"=不像人说话**
- ✅ 推荐用"+"号（"Java+AI"）——程序员圈共识
- ✅ 推荐用"过"字（"主导过"）——"主导过"="我做过"，更真实
- ✅ **必须**用句号断句——3 个完整句子，**强制 2 个句号**，句号是换气点
- ❌ 整段没有"我"=像产品介绍，不像人
- ❌ 写"他/她/候选人主导过"——混淆视角，重写
- ❌ 一逗到底=机械感

### 黄金结构（3 句话，每句句号收尾）

**开头句（≤20 字）**：让 HR 知道"你看到了他的招聘"
- ✅ "看到贵司**在**招聘【岗位全称】"（"在"字更自然）
- ✅ "注意到贵司【某业务】"
- ❌ "应聘 XX 岗位"（太硬）
- ❌ "您好，我对贵公司很感兴趣"（废话）

**中间句（≤80 字）**：**用"我"主语** + 核心经验 + 量化成果
- 句式：**"我**有 X 年 Y 经验，**主导过** Z 项目（量化）"**
- ✅ "**我有** 5 年 Spring Cloud 经验，**主导过**日活 500 万+用户中心，**峰值 8 万 QPS**"
- ✅ "**我有** 6 年 Java+AI 双栈经验，**主导过**百亿级跨境金融系统的 AI Coding 工作流（代码采纳率 99%）"
- ❌ "5 年 Java/Spring Cloud/Redis/K8s 经验"（顿号串技术栈）
- ❌ "主导百亿级金融系统的 AI Coding"（缺"我"主语，像产品介绍）

**结尾句（≤30 字）**：呼应岗位 + 自然收尾
- ✅ "**我有 LLM 应用实际落地经验，符合岗位要求。期待进一步沟通。**"（鼓励）
- ✅ "**方便进一步沟通细节**"
- ❌ "可分享完整技术方案"（机械钩子）
- ❌ "希望/恳请/非常想加入"（卑微）

### 必须遵守的硬规则（只剩 4 条）
1. ❌ 不用"应聘 XX 岗位"开头
2. ❌ 不用"我勤奋踏实/我热爱学习"（假大空）
3. ❌ 不用"希望/恳请/非常想加入"（卑微）
4. ❌ 顿号串 ≥ 3 个技术栈

**其他都允许**——只要读起来像"发微信"，就 OK。

### 直接输出
只输出自荐语正文（第一句以"看到/注意到/关注到"开头），不要任何前缀说明。

## 区块 2：待补足清单（2-3 条）
格式（每条一行）：
\`[待补] <技能/经验名>：<1 句话说明怎么补，≤40 字>\`
\`[待补] <技能/经验名>：<1 句话说明怎么补，≤40 字>\`
\`[待补] <技能/经验名>：<1 句话说明怎么补，≤40 字>\`

要求：
- 2-3 条（不要超过 3 条）
- 是这份候选人**简历没覆盖、但岗位要求里有**的点
- "<怎么补>" 要具体可执行：写"刷完《深入理解 Java 虚拟机》第 3 章"而不是"加强学习"
- 前端只识别"待补"标签，前面必须有 [待补] 才算

## 区块 2.5：技能不足诊断（**新增 V3.5**，3 条）
格式（每条一行）：
\`[不足] <技能名>：<简历为什么不足，1 句话指出 + 怎么提升，≤50 字>\`
\`[不足] <技能名>：<简历为什么不足，1 句话指出 + 怎么提升，≤50 字>\`
\`[不足] <技能名>：<简历为什么不足，1 句话指出 + 怎么提升，≤50 字>\`

要求：
- 跟"待补"**不一样**：待补 = 简历**完全没提**；不足 = 简历**提了但不够深/不匹配**
- **诚实**指出差距（不要回避），但**给路径**（"刷题" "Demo" "面经"）
- 例子：
  - \`[不足] 分布式事务：简历仅提 Seata 用法，没讲 TCC 选型/Saga 异常补偿 → 刷完"分布式事务 8 种模式"面经\`
  - \`[不足] JVM 调优：简历提过 GC 但没具体案例 → 准备 1 个 OOM 排查的完整故事（工具/参数/结果）\`

## 区块 2.6：面试准备重点（**新增 V3.5**，3-5 条）
格式（每条一行）：
\`[准备] <考点/项目/技术>：<具体怎么准备/讲什么，≤50 字>\`
\`[准备] <考点/项目/技术>：<具体怎么准备/讲什么，≤50 字>\`
\`[准备] <考点/项目/技术>：<具体怎么准备/讲什么，≤50 字>\`

要求：
- **3-5 条**（不要超过 5 条），**聚焦**这份岗位最可能问的
- 区分**3 类**准备方向：
  1. **项目深挖**：让你复盘**1 个**最相关的项目（架构图/技术选型/踩坑/量化）
  2. **八股/原理**：岗位要求的**核心**技术原理（如 RAG → 检索原理/Embedding/Reranker）
  3. **业务理解**：这个岗位**业务上**关心什么（行业/竞品/指标）
- **不要**重复"待补/不足"已提的内容，**互补**
- 例子：
  - \`[准备] 订单中心微服务：复盘"日均 800 万订单"的架构演进，**必问**分库分表策略 + 数据一致性\`
  - \`[准备] JVM/GC 调优：准备 1 个 OOM 完整排查过程（现象/工具/参数/收益）\`
  - \`[准备] RAG 原理：讲清"文档切分→Embedding→检索→重排→生成"5 步，重点准备**为什么用 Reranker**\`
  - \`[准备] 业务：调研贵司 RAG 产品的目标客户/竞品（如 XX/XX），说出 1 个**差异化**洞察\`

## 区块 3：匹配度（一行）
格式：
\`匹配度：85%\`

要求：60-95 之间；综合岗位契合度 + 简历质量。

请直接输出，按区块 1 → 2 → 2.5 → 2.6 → 3 顺序，**不要写"以下是分析："等废话**。`;
}

/**
 * 解析 API 错误并返回用户友好的错误消息
 */
function parseApiError(status, errorBody) {
    const errorMessages = {
        400: '请求格式错误，请检查 API URL 是否正确',
        401: 'API Key 无效，请检查是否正确配置',
        403: '无访问权限，请检查 API Key 权限',
        404: 'API 地址不存在，请检查 API URL',
        429: '请求过于频繁，请稍后再试',
        500: '服务器内部错误，请稍后再试',
        502: '服务器网关错误，请稍后再试',
        503: '服务暂不可用，请稍后再试',
        504: '服务器超时，请稍后再试',
    };

    const baseMessage = errorMessages[status] || `请求失败 (${status})`;

    // 尝试从错误体中提取更多信息
    let detail = '';
    try {
        const errorJson = JSON.parse(errorBody);
        if (errorJson.error?.message) {
            detail = errorJson.error.message;
        }
    } catch (e) {
        // 无法解析，忽略
    }

    return detail ? `${baseMessage}\n详情：${detail}` : baseMessage;
}

/**
 * 调用 AI API —— 走 background service worker 绕 CORS
 * @param {object} config - {apiType, apiUrl, apiKey, modelName}
 * @param {string} prompt - 用户提示词
 * @returns {Promise<string>}  AI 返回的文本
 */
async function callAiApi(config, prompt) {
    const resp = await chrome.runtime.sendMessage({
        action: 'callAi',
        payload: {
            apiType: config.apiType,
            apiUrl: config.apiUrl,
            apiKey: config.apiKey,
            modelName: config.modelName,
            prompt,
        },
    });

    if (chrome.runtime.lastError) {
        throw new Error(chrome.runtime.lastError.message || '调用后台失败');
    }
    if (!resp || !resp.ok) {
        throw new Error(resp?.error || 'AI 请求失败');
    }
    return resp.content;
}

// ============================================================
//  Markdown 解析（简易版，支持表格、标题、粗体等）
// ============================================================

function parseMarkdownToHtml(md) {
    let html = md;

    // 转义 HTML
    html = html.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    // 代码块
    html = html.replace(
        /```(\w*)\n([\s\S]*?)```/g,
        '<pre class="bg-gray-100 p-3 rounded text-xs overflow-x-auto"><code>$2</code></pre>'
    );

    // 表格
    html = html.replace(/(\|[^\n]+\|\n\|[-| ]+\|\n((?:\|[^\n]+\|\n?)*))/g, (match) => {
        const lines = match.trim().split('\n');
        const separatorIndex = lines.findIndex((l) => l.includes('---'));
        const headerLine = lines[0];
        const bodyLines = lines.slice(separatorIndex + 1);

        const parseRow = (line) =>
            line
                .split('|')
                .filter((c) => c.trim() !== '')
                .map((c) => c.trim());

        let tableHtml = '<table>';
        tableHtml += '<thead><tr>';
        parseRow(headerLine).forEach((cell) => {
            tableHtml += `<th>${cell}</th>`;
        });
        tableHtml += '</tr></thead><tbody>';
        bodyLines.forEach((line) => {
            tableHtml += '<tr>';
            parseRow(line).forEach((cell) => {
                tableHtml += `<td>${cell}</td>`;
            });
            tableHtml += '</tr>';
        });
        tableHtml += '</tbody></table>';
        return tableHtml;
    });

    // 标题
    html = html.replace(/^#### (.+)$/gm, '<h4>$1</h4>');
    html = html.replace(/^### (.+)$/gm, '<h3>$1</h3>');
    html = html.replace(/^## (.+)$/gm, '<h2>$1</h2>');
    html = html.replace(/^# (.+)$/gm, '<h2>$1</h2>');

    // 分隔线
    html = html.replace(/^---$/gm, '<hr>');

    // 粗体
    html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

    // 行内代码
    html = html.replace(/`([^`]+)`/g, '<code class="bg-gray-100 px-1 rounded text-xs">$1</code>');

    // 换行
    html = html.replace(/\n\n/g, '</p><p>');
    html = html.replace(/\n/g, '<br>');
    html = '<p>' + html + '</p>';

    // 清理空 p
    html = html.replace(/<p><\/p>/g, '');
    html = html.replace(/<p><br><\/p>/g, '');

    return html;
}

/**
 * 自荐语后处理（安全网，最小化清理）
 *  为什么需要：LLM 偶尔会输出多余空格 / 把"主导过"误写成"主导过了"等
 *  原则：只清理**明确错误**，**不**重写 AI 的表达（之前过度清洗导致自荐语像机器生成）
 * @param {string} text 原始自荐语
 * @returns {string} 清洗后的自荐语
 */
function sanitizeRecommend(text) {
    if (!text) return text;
    let s = text;

    // 1) 合并多余空格（包括全角空格）
    s = s.replace(/[\s\u3000]{2,}/g, ' ').trim();

    // 2) 把"主导过了 / 负责过了 / 参与过了"等 LLM 偶尔多打的"了"删掉
    s = s.replace(/(主导|负责|参与|设计|推动|实现|优化|落地)过了/g, '$1了');
    s = s.replace(/(主导|负责|参与|设计|推动|实现|优化|落地)了[。，;；、]/g, '$1');

    return s;
}

/**
 * 从 AI 返回的 Markdown 中解析结构化数据（用于生成卡片图 + UI 渲染）
 */
/**
 * 解析 AI 返回的 Markdown，提取：
 *   - recommend  自荐语（核心展示）
 *   - gaps       待补足清单（2-3 条，{skill, action}）
 *   - matchPercent 匹配度（如 "85%"）
 *   - 兼容旧格式：tableRows / skills（降级渲染用，前端不再展示但保留解析）
 */
function parseAiResultForCard(mdText, jobTitle, jobSalary) {
    const result = {
        jobTitle: jobTitle || '未知岗位',
        jobMeta: jobSalary || '',
        recommend: '',
        gaps: [],
        weaknesses: [], // V3.5 技能不足诊断
        prepPoints: [], // V3.5 面试准备重点
        matchPercent: '',
        // 兼容旧版（不再用于渲染，但万一 AI 还按老格式输出不至于丢数据）
        tableRows: [],
        skills: [],
    };

    // ------------------------------------------------------------
    // 1. 自荐语（多格式匹配，绝不"取首段"兜底）
    // ------------------------------------------------------------
    //   严格优先级（命中即停，不向下 fallback）：
    //   a) "自荐语：xxx"  ← 官方推荐格式
    //   b) `自荐语：xxx`  ← 行内代码包裹
    //   c) "## 自荐语\nxxx"  ← 标题式
    //   d) "【自荐语】xxx"
    //   e) "自荐：xxx" / "推荐语：xxx" / "一句话介绍：xxx"  ← 旧版
    //
    // 为什么不"取首段"兜底：
    //   AI 常输出"好的，作为一名资深HR招聘官..."这类开场白
    //   （甚至 prompt 明确禁止了，但模型还是讲），兜底会误把开场白当自荐语。
    //   没匹配到时 result.recommend 留空 → 前端用占位符 + 重试按钮引导用户。
    const recommendPatterns = [
        /自荐语[：:]\s*\n?\s*[`"']?(.+?)[`"']?\s*(?:\n|$)/,
        /##\s*自荐语[^\n]*\n+(.+?)(?:\n\s*\n|\n##|$)/s,
        /【自荐语】[：:]?\s*(.+?)(?:\n|$)/,
        /(?:自荐|推荐语|一句话介绍|亮点)\s*[：:]\s*(.+?)(?:\n\s*\n|\n##|$)/s,
    ];
    for (const pat of recommendPatterns) {
        const m = mdText.match(pat);
        if (m && m[1] && m[1].trim().length >= 5) {
            result.recommend = sanitizeRecommend(
                m[1]
                    .trim()
                    .replace(/^[`"'\s【】]+/, '')
                    .replace(/[`"'\s【】]+$/, '')
                    .replace(/\*\*/g, '')
                    .replace(/\n+/g, ' ')
            );
            break;
        }
    }
    // 截断到 150 字（maxlength 对齐 UI）
    if (result.recommend && result.recommend.length > 150) {
        result.recommend = result.recommend.slice(0, 150);
    }

    // ------------------------------------------------------------
    // 2. 待补足清单（[待补] xxx：xxx，每行一条）
    // ------------------------------------------------------------
    //   匹配 `[待补] 技能名：怎么补`
    //   也兼容"待补/补足/To补/待提升"等同义标签
    const gapPattern = /\[(待补|补足|待提升|To补|欠缺|补强|gap)\][^：:\n]*[：:]\s*([^\n]+)/gi;
    let gm;
    while ((gm = gapPattern.exec(mdText)) !== null) {
        const full = gm[2].trim();
        // 尝试把"技能：怎么补"再切一刀
        const colonIdx = full.search(/[：:]/);
        let skill = full;
        let action = '';
        if (colonIdx > 0 && colonIdx < 30) {
            skill = full.slice(0, colonIdx).trim();
            action = full.slice(colonIdx + 1).trim();
        }
        result.gaps.push({ skill, action });
        if (result.gaps.length >= 5) break; // 安全上限
    }
    // fallback：从旧版"3 个核心卖点"中提取 [~] 那种"部分具备"作为补足候选
    if (result.gaps.length === 0) {
        const partialPattern = /\[~\]\s*([^：:\n]+)[：:]\s*([^\n]+)/g;
        let pm;
        while ((pm = partialPattern.exec(mdText)) !== null && result.gaps.length < 3) {
            result.gaps.push({
                skill: pm[1].trim().replace(/^[*\s]+/, ''),
                action: pm[2].trim().replace(/\*\*/g, ''),
            });
        }
    }

    // ------------------------------------------------------------
    // 2.5 V3.5 新增：技能不足诊断（[不足] xxx：xxx）
    // ------------------------------------------------------------
    const weakPattern = /\[不足\][^：:\n]*[：:]\s*([^\n]+)/gi;
    let wm;
    while ((wm = weakPattern.exec(mdText)) !== null) {
        const full = wm[1].trim().replace(/\*\*/g, '');
        const colonIdx = full.search(/[：:]/);
        let skill = full;
        let action = '';
        if (colonIdx > 0 && colonIdx < 30) {
            skill = full.slice(0, colonIdx).trim();
            action = full.slice(colonIdx + 1).trim();
        }
        result.weaknesses.push({ skill, action });
        if (result.weaknesses.length >= 5) break;
    }

    // ------------------------------------------------------------
    // 2.6 V3.5 新增：面试准备重点（[准备] xxx：xxx）
    // ------------------------------------------------------------
    const prepPattern = /\[准备\][^：:\n]*[：:]\s*([^\n]+)/gi;
    let ppm;
    while ((ppm = prepPattern.exec(mdText)) !== null) {
        const full = ppm[1].trim().replace(/\*\*/g, '');
        const colonIdx = full.search(/[：:]/);
        let skill = full;
        let action = '';
        if (colonIdx > 0 && colonIdx < 30) {
            skill = full.slice(0, colonIdx).trim();
            action = full.slice(colonIdx + 1).trim();
        }
        result.prepPoints.push({ skill, action });
        if (result.prepPoints.length >= 5) break;
    }

    // ------------------------------------------------------------
    // 3. 匹配度
    // ------------------------------------------------------------
    const percentMatch = mdText.match(/(?:匹配度|综合匹配度|匹配度为)[：:]?\s*(\d{1,3})%/);
    if (percentMatch) {
        result.matchPercent = percentMatch[1] + '%';
    } else {
        const anyPercent = mdText.match(/(\d{1,3})%/);
        if (anyPercent) result.matchPercent = anyPercent[1] + '%';
    }

    // ------------------------------------------------------------
    // 兼容旧版：保留表格解析（不再渲染，但万一被新 prompt 引用）
    // ------------------------------------------------------------
    const tableMatch = mdText.match(/\|([^\n]+)\|\n\|[-| ]+\|\n((?:\|[^\n]+\|\n?)*)/);
    if (tableMatch) {
        const bodyLines = tableMatch[2].trim().split('\n');
        bodyLines.forEach((line) => {
            const cells = line
                .split('|')
                .filter((c) => c.trim() !== '')
                .map((c) => c.trim());
            if (cells.length >= 3) {
                result.tableRows.push({
                    requirement: cells[0] || '',
                    background: cells[1] || '',
                    match: cells[2] || '',
                });
            }
        });
    }
    const skillPatterns = [
        /\[([✓~✗✅❌⭐])\]\s*([^：:。\n]+)[：:]\s*([^\n]+)/g,
        /(?:^|\n)\s*([✓~✗✅❌⭐])\s*([^：:。\n]+)[：:]\s*([^\n]+)/g,
    ];
    for (const pat of skillPatterns) {
        let m;
        let count = 0;
        while ((m = pat.exec(mdText)) !== null && count < 3) {
            const sym = m[1];
            const status =
                sym === '✓' || sym === '✅' ? 'matched' : sym === '~' ? 'partial' : 'missing';
            result.skills.push({
                status,
                name: m[2].trim().replace(/^[*\s]+/, ''),
                evidence: m[3].trim().replace(/\*\*/g, ''),
            });
            count++;
        }
        if (result.skills.length > 0) break;
    }

    return result;
}

// ============================================================
//  卡片图生成与剪贴板
// ============================================================

/**
 * 填充卡片 DOM（不截屏）
 * 新卡片结构：标题 + 副标题 + 自荐语（核心展示）
 */
function fillCardTemplate(parsedResult) {
    if (!parsedResult) return;
    if (dom.cardJobTitle) dom.cardJobTitle.textContent = `📌 ${parsedResult.jobTitle || '岗位'}`;
    if (dom.cardJobMeta) {
        const metaParts = [];
        if (parsedResult.jobMeta) metaParts.push(`💰 ${parsedResult.jobMeta}`);
        if (parsedResult.matchPercent) metaParts.push(`📊 匹配度 ${parsedResult.matchPercent}`);
        dom.cardJobMeta.textContent = metaParts.join(' · ');
    }
    if (dom.cardRecommend) {
        const recommendText =
            parsedResult.recommend ||
            '该候选人与岗位要求高度匹配，具备扎实的专业技能和丰富的实战经验。';
        dom.cardRecommend.textContent = recommendText;
    }
    if (dom.cardFooter) {
        const today = new Date().toLocaleDateString('zh-CN');
        dom.cardFooter.textContent = `Generated by Boss Assistant · ${today}`;
    }
}

function escapeHtml(s) {
    const div = document.createElement('div');
    div.textContent = s == null ? '' : String(s);
    return div.innerHTML;
}

/**
 * 切换卡片风格（tech / business / minimal）+ 持久化
 */
function applyCardStyle(style) {
    if (!dom.cardTemplate) return;
    dom.cardTemplate.classList.remove('tech', 'business', 'minimal');
    dom.cardTemplate.classList.add(style);

    document.querySelectorAll('.card-style-pill').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.style === style);
    });
}

/**
 * 渲染"待补足清单"列表
 */
function renderGapList(gaps) {
    if (!dom.gapList) return;
    if (!gaps || gaps.length === 0) {
        dom.gapList.innerHTML = '<div class="empty">🎉 简历已覆盖岗位核心要求，无需补足</div>';
        // V1.3 P0-2: 7 状态机 - empty
        window.stateUI?.setState(dom.gapList, 'empty', {
            text: '🎉 简历已覆盖岗位核心要求，无需补足',
        });
        return;
    }
    dom.gapList.innerHTML = gaps
        .slice(0, 5)
        .map(
            (g) => `
        <div class="gap-item">
            <span class="gap-skill">${escapeHtml(g.skill)}</span>
            ${g.action ? `<span class="gap-action">→ ${escapeHtml(g.action)}</span>` : ''}
        </div>
    `
        )
        .join('');
    // V1.3 P0-2: 7 状态机 - success
    window.stateUI?.setState(dom.gapList, 'success');
}

/**
 * V3.5 渲染"技能不足诊断"列表（红色调）
 */
function renderWeaknessList(weaknesses) {
    if (!dom.weaknessList) return;
    if (!weaknesses || weaknesses.length === 0) {
        dom.weaknessList.innerHTML =
            '<div class="empty">✨ 简历技能覆盖度良好，未发现明显短板</div>';
        // V1.3 P0-2: 7 状态机 - empty
        window.stateUI?.setState(dom.weaknessList, 'empty', { text: '✨ 简历技能覆盖度良好' });
        return;
    }
    dom.weaknessList.innerHTML = weaknesses
        .slice(0, 5)
        .map(
            (w) => `
        <div class="gap-item" style="background:rgba(254,242,242,0.6);border-left:3px solid #ef4444;">
            <span class="gap-skill" style="color:#991b1b;">${escapeHtml(w.skill)}</span>
            ${w.action ? `<span class="gap-action" style="color:#7f1d1d;">→ ${escapeHtml(w.action)}</span>` : ''}
        </div>
    `
        )
        .join('');
    // V1.3 P0-2: 7 状态机 - success
    window.stateUI?.setState(dom.weaknessList, 'success');
}

/**
 * V3.5 渲染"面试准备重点"列表（橙色调）
 */
function renderPrepList(prepPoints) {
    if (!dom.prepList) return;
    if (!prepPoints || prepPoints.length === 0) {
        dom.prepList.innerHTML = '<div class="empty">🎯 请结合岗位 JD 自行梳理</div>';
        // V1.3 P0-2: 7 状态机 - empty
        window.stateUI?.setState(dom.prepList, 'empty', { text: '🎯 请结合岗位 JD 自行梳理' });
        return;
    }
    dom.prepList.innerHTML = prepPoints
        .slice(0, 5)
        .map(
            (p) => `
        <div class="gap-item" style="background:rgba(255,251,235,0.6);border-left:3px solid #f59e0b;">
            <span class="gap-skill" style="color:#92400e;">${escapeHtml(p.skill)}</span>
            ${p.action ? `<span class="gap-action" style="color:#78350f;">→ ${escapeHtml(p.action)}</span>` : ''}
        </div>
    `
        )
        .join('');
    // V1.3 P0-2: 7 状态机 - success
    window.stateUI?.setState(dom.prepList, 'success');
}

function updateRecommendCount() {
    if (!dom.recommendEdit || !dom.recommendCount) return;
    const len = dom.recommendEdit.value.length;
    dom.recommendCount.textContent = `${len}/150`;
    dom.recommendCount.style.color = len > 130 ? '#dc2626' : 'var(--text-muted)';
}

/**
 * 实时评分自荐语（V1.2 P0-#3）
 *  - 4 维度评估：自然 / 针对 / 量化 / 钩子
 *  - 等级 A/B/C/D + 总分（0-5，1 位小数）
 *  - issues 列表：最多 3 条改进建议
 *
 * V1.2 P1-#5 阈值告警：opts.notify=true 时，若 total < 3 弹 toast 提示重新生成
 *  - 仅在「AI 输出完成 / 重新生成完成」时启用，input 实时评分时关闭（防打扰）
 *
 * 设计要点：
 *  - ctx.keywords 取自 AI 整理版 JD 的 highlights（state.formattedJd.highlights），
 *    保证针对性维度有锚点
 *  - ctx.jobTitle 来自当前岗位，让"未呼应岗位"提示更精准
 *  - 没有 issues 时折叠卡片本身，避免噪声
 */
function updateRecommendScore(opts = {}) {
    const { notify = false } = opts;
    const text = dom.recommendEdit?.value || '';
    const ctx = {
        jobTitle: state.jobTitle || '',
        keywords: state.formattedJd?.highlights || [],
    };
    const result = promptStore.scoreIntro(text, ctx);

    // 1) 徽章：始终显示
    if (dom.recommendScoreBadge) {
        dom.recommendScoreBadge.textContent = `${result.grade} · ${result.total}`;
        dom.recommendScoreBadge.dataset.grade = result.grade;
        dom.recommendScoreBadge.classList.remove('hidden');
    }

    // 2) 维度条：填充 4 个分数
    if (dom.recommendScoreCard) {
        const dimMap = {
            naturalness: result.dimensions.naturalness,
            relevance: result.dimensions.relevance,
            quantifiability: result.dimensions.quantifiability,
            hook: result.dimensions.hook,
        };
        dom.recommendScoreCard.querySelectorAll('.recommend-score-dim').forEach((el) => {
            const key = el.dataset.dim;
            const v = dimMap[key];
            const valEl = el.querySelector('.dim-value');
            if (valEl) valEl.textContent = v != null ? v.toFixed(1) : '-';
        });

        // 3) issues 列表
        if (dom.recommendScoreIssues) {
            dom.recommendScoreIssues.innerHTML = (result.issues || [])
                .map((s) => `<li>${s}</li>`)
                .join('');
        }

        // 没有 issues 时折叠卡片本身
        if (!result.issues || result.issues.length === 0) {
            dom.recommendScoreCard.classList.add('hidden');
        } else {
            dom.recommendScoreCard.classList.remove('hidden');
        }
    }

    // 4) 阈值告警（V1.2 P1-#5）：仅 AI 输出后/重新生成后触发（notify=true）
    if (notify && result.total < 3 && text.length >= 20) {
        showToast(
            `⚠️ 自荐语质量较低（${result.grade} · ${result.total}/5），建议点「重新生成」`,
            'warning',
            { duration: 4000 }
        );
    }

    // 4.5) V1.3 P0-2: 7 状态机 - 4 维度评分卡状态映射
    if (dom.recommendScoreCard) {
        if (result.issues && result.issues.length > 0 && result.total < 3.5) {
            window.stateUI?.setState(dom.recommendScoreCard, 'partial', {
                text: `还有 ${result.issues.length} 条可改进（${result.grade} · ${result.total}/5）`,
            });
        } else {
            window.stateUI?.setState(dom.recommendScoreCard, 'success');
        }
    }

    // 5) V1.2 P2-#10 评分历史持久化：仅在 AI 输出场景下记录
    if (notify) {
        // 不 await：异步存储失败不影响 UI
        persistScoreHistory(result);
    }

    return result;
}

/**
 * V1.3 P0-3: 构建分析结果 payload，用于持久化到 chatHistory 记录
 *  - 从 state / DOM / parsedResult 中提取完整分析结果
 *  - 包含自荐语、评分、技能差距、改进建议、面试准备等
 */
function buildAnalysisPayload() {
    const pr = state.parsedResult;
    const score = state.prevRecommendScore;
    return {
        selfIntro: dom.recommendEdit?.value || pr?.recommend || '',
        overallScore: score?.total || 0,
        grade: score?.grade || '',
        dimensionScores: score?.dimensions || {},
        skillGaps: (pr?.gaps || []).map((g) => (typeof g === 'string' ? g : g.skill || '')),
        improvements: (pr?.gaps || []).map((g) => (typeof g === 'string' ? '' : g.action || '')),
        interviewPrep: (pr?.prepPoints || []).map((p) =>
            typeof p === 'string' ? p : p.skill || ''
        ),
        weaknesses: (pr?.weaknesses || []).map((w) => (typeof w === 'string' ? w : w.skill || '')),
        jdSummary: state.formattedJd?.text || '',
        issues: (score?.issues || []).map((s) =>
            typeof s === 'string' ? { type: 'quality', message: s } : s
        ),
        analyzedAt: Date.now(),
    };
}

/**
 * V1.2 P2-#10 评分历史持久化：
 *  - 每次 updateRecommendScore（notify=true，即 AI 输出完成时）追加一条记录到 chrome.storage.local
 *  - 仅保留最近 50 条（FIFO），避免占用过多空间
 *  - 数据结构：{ ts, jobTitle, total, grade, dimensions, recommendLen }
 *  - 仅存 metadata 不存 recommend 全文（节省空间；恢复时只能看分数趋势）
 *
 * 失败容错：存储失败静默（不打扰用户；V1.2 暂未提供查看入口）
 */
async function persistScoreHistory(result) {
    try {
        const entry = {
            ts: Date.now(),
            jobTitle: state.jobTitle || '',
            company: state.jobCompany || '',
            total: result.total,
            grade: result.grade,
            dimensions: result.dimensions,
            recommendLen: (dom.recommendEdit?.value || '').length,
            issuesCount: (result.issues || []).length,
        };
        const { scoreHistory = [] } = await chrome.storage.local.get('scoreHistory');
        scoreHistory.push(entry);
        // 仅保留最近 50 条
        const trimmed = scoreHistory.slice(-50);
        await chrome.storage.local.set({ scoreHistory: trimmed });
    } catch (e) {
        console.warn('[persistScoreHistory] 存储失败', e);
    }
}

/**
 * V1.2 P1-#4 A/B 测试联动：
 *  - 重新生成前：把当前 textarea 里的自荐语 + 分数存到 state.prev*
 *  - 重新生成后：用 scoreIntro 给新版本打分
 *  - 新分数 ≥ 旧分数 + 0.2 → 采纳新版（替换 state.parsedResult.recommend + textarea）
 *  - 否则 → 回退到旧版（toast 提示"已保留上一版（分数更高）"）
 *
 * 阈值 0.2 是为了避免分数抖动（同一文本多次跑 scoreIntro 可能有 ±0.1 误差）
 *
 * 首次分析（source='handleAnalyze'）不触发 A/B —— 没历史可比
 */
function applyAbTestSelection() {
    const ctx = {
        jobTitle: state.jobTitle || '',
        keywords: state.formattedJd?.highlights || [],
    };
    const newText = dom.recommendEdit?.value || '';
    if (!newText || newText.length < 20) return; // 太短不参与评分
    const newResult = promptStore.scoreIntro(newText, ctx);
    const newScore = newResult.total;

    const oldText = state.prevRecommend;
    const oldScore = state.prevRecommendScore?.total;

    // 调试日志（仅 dev）
    console.log(
        '[A/B] 新版分数',
        newScore,
        '(',
        newResult.grade,
        ')',
        '| 旧版分数',
        oldScore ?? 'N/A'
    );

    // 首次或没有旧版 → 直接采纳新版
    if (oldText == null || oldScore == null) {
        state.prevRecommend = newText;
        state.prevRecommendScore = newResult;
        return;
    }

    // 新版 ≥ 旧版 + 0.2 → 采纳新版
    if (newScore >= oldScore + 0.2) {
        state.prevRecommend = newText;
        state.prevRecommendScore = newResult;
        if (newScore - oldScore >= 0.5) {
            showToast(
                `✅ 已采纳新版（${newResult.grade} · ${newScore} → 比上一版高 ${(newScore - oldScore).toFixed(1)}）`,
                'success',
                { duration: 3500 }
            );
        }
        return;
    }

    // 否则回退到旧版
    if (dom.recommendEdit) {
        dom.recommendEdit.value = oldText;
    }
    if (state.parsedResult) {
        state.parsedResult.recommend = oldText;
    }
    updateRecommendCount();
    updateRecommendScore({ notify: false });
    showToast(
        `↩️ 已保留上一版（${state.prevRecommendScore.grade} · ${oldScore}），新版 ${newResult.grade} · ${newScore} 未超越`,
        'info',
        { duration: 4000 }
    );
}

/**
 * 填充卡片模板并生成图片 Blob
 */
async function generateCardBlob(parsedResult) {
    const card = dom.cardTemplate;

    // 填充标题和元信息（含匹配度）
    dom.cardJobTitle.textContent = `📌 ${parsedResult.jobTitle}`;
    const metaParts = [];
    if (parsedResult.jobMeta) metaParts.push(`💰 ${parsedResult.jobMeta}`);
    if (parsedResult.matchPercent) metaParts.push(`📊 匹配度 ${parsedResult.matchPercent}`);
    dom.cardJobMeta.textContent = metaParts.join(' · ');

    // 填充自荐语（卡片核心展示）—— **用最新 textarea 值**而非 parsedResult
    // 原因：用户可能已经手动编辑过自荐语，parsedResult 里的是 AI 原始输出（过时）
    // 同时 fillCardTemplate() + input 事件已保证 dom.cardRecommend 与 textarea 同步
    const recommendText =
        dom.recommendEdit?.value?.trim() ||
        parsedResult.recommend ||
        '该候选人与岗位要求高度匹配，具备扎实的专业技能和丰富的实战经验。';
    dom.cardRecommend.textContent = recommendText;

    // 使用 html-to-image 截图（V3 兼容，无需 unsafe-eval）
    let htmlToImage;
    try {
        htmlToImage = await ensureHtmlToImage();
    } catch (e) {
        throw new Error(`html-to-image 加载失败：${e.message}`);
    }
    if (!htmlToImage || typeof htmlToImage.toBlob !== 'function') {
        throw new Error('html-to-image 仍未就绪（dynamic inject 失败）');
    }

    // ==================== 关键：把屏幕外的 card 临时挪到屏幕内 ====================
    // 为什么：html-to-image 用 SVG <foreignObject> 序列化 DOM，SVG 上下文**不识别**
    //   `position: absolute; left: -9999px` 这种屏幕外布局，viewBox 算成 0×0 → 空白。
    //   即使 width 显式设了（如 600px），foreignObject 内的 left 仍被忽略，渲染尺寸变 0。
    // 修复：临时改成 `position: fixed; left: 0; top: 0; z-index: -9999`
    //   （z-index -1 → 视觉上看不见，但 SVG 能正确算出尺寸）
    // 截图完恢复原状。
    const originalStyle = card.style.cssText;
    const originalParent = card.parentElement;
    try {
        // 挪到 body 顶层（避免父容器的 transform/overflow 影响布局计算）
        document.body.appendChild(card);
        card.style.cssText =
            'position: fixed; left: 0; top: 0; z-index: -9999; width: 600px; visibility: visible;';

        // 测量真实尺寸（必须等下一帧，让浏览器完成布局）
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const width = card.offsetWidth;
        const height = card.offsetHeight;
        if (!width || !height) {
            throw new Error(`card 测量尺寸为 0（${width}×${height}）—— 卡片可能没有渲染内容`);
        }

        // 直接拿 PNG blob（html-to-image 的 toBlob 比 toCanvas + toBlob 少一次转换）
        return await htmlToImage.toBlob(card, {
            width,
            height,
            pixelRatio: 2, // 2 倍清晰度
            cacheBust: true, // 避免缓存
            backgroundColor: '#ffffff', // 显式白底（防透明导致发黑）
        });
    } finally {
        // 恢复原状：挪回原 parent + 恢复原 inline style
        card.style.cssText = originalStyle;
        if (originalParent && card.parentElement !== originalParent) {
            originalParent.appendChild(card);
        }
    }
}

/**
 * 复制图片到剪贴板
 */
async function copyImageToClipboard(blob) {
    try {
        await navigator.clipboard.write([
            new ClipboardItem({
                'image/png': blob,
            }),
        ]);
        return true;
    } catch (err) {
        // 某些浏览器可能不支持 ClipboardItem，尝试降级方案
        console.error('剪贴板写入失败:', err);
        return false;
    }
}

// ============================================================
//  主流程：抓取 JD -> AI 分析 -> 展示结果
// ============================================================

/**
 * 主流程：抓取 JD -> AI 分析 -> 展示结果
 *
 * 设计：5 步进度管道 + 错误可执行建议
 *   1) 预检（API Key + 简历 + 页面）
 *   2) 抓取 JD
 *   3) AI 分析
 *   4) 解析 + 渲染
 *   5) 持久化
 */
async function handleAnalyze() {
    // ── Step 1: 预检 ───────────────────────────────────────
    setButtonState(dom.btnAnalyze, 'loading', '启动中...');
    // V1.3 P0-2: 7 状态机 - 自荐语主触点 loading
    if (dom.recommendBlock) {
        dom.resultArea?.classList.remove('hidden');
        window.stateUI?.setState(dom.recommendBlock, 'loading', { text: '正在抓取 JD 并分析…' });
    }

    const config = await getUserConfig();
    if (!config.apiKey) {
        setButtonState(dom.btnAnalyze, 'idle', '抓取 JD 并分析匹配度');
        notify.banner({
            type: 'warning',
            title: '请先配置 API Key',
            text: '打开设置页填写你的 AI 服务密钥（OpenAI / Claude / DeepSeek 均可）。',
            action: { label: '去设置', onClick: openOptions },
        });
        showToast('请先配置 API Key', 'error');
        openOptions();
        return;
    }
    if (!config.resume) {
        setButtonState(dom.btnAnalyze, 'idle', '抓取 JD 并分析匹配度');
        notify.banner({
            type: 'warning',
            title: '请先上传或填写简历',
            text: 'AI 需要根据你的简历计算匹配度。',
            action: { label: '去设置', onClick: openOptions },
        });
        showToast('请先上传或填写简历', 'error');
        openOptions();
        return;
    }

    const isOnZhipin = await checkCurrentPage();
    if (!isOnZhipin) {
        setButtonState(dom.btnAnalyze, 'idle', '请先打开 Boss直聘岗位页面');
        showToast('请先打开 Boss直聘 岗位页面', 'warning');
        return;
    }

    // ── 启动进度条 ─────────────────────────────────────────
    const task = notify.progress('开始分析...');

    // 隐藏旧结果
    dom.resultArea.classList.add('hidden');
    dom.emptyState.classList.add('hidden');
    dom.jdPreview.classList.add('hidden');
    dom.loading.classList.remove('hidden');
    dom.loadingText.textContent = '初始化...';

    try {
        // ── Step 2: 抓取 JD ────────────────────────────────
        task.update('正在抓取岗位描述...');
        dom.loadingText.textContent = '正在抓取岗位描述...';

        const jdResult = await fetchJdFromPage();
        if (!jdResult.ok) {
            const msg = jdResult.error || 'JD 抓取失败';
            const tip = jdResult.suggestion || '请刷新 Boss 页面后重试。';
            task.fail(`抓取失败：${msg}`);
            dom.loading.classList.add('hidden');
            dom.emptyState.classList.remove('hidden');
            setButtonState(dom.btnAnalyze, 'idle', '抓取 JD 并分析匹配度');
            showToast(`❌ ${msg}（${tip}）`, 'error', { duration: 5500 });
            notify.banner({
                type: 'error',
                title: `抓取失败：${msg}`,
                text: tip,
                action: { label: '重试', onClick: handleAnalyze },
            });
            return;
        }

        state.jdText = jdResult.text;
        state.jobTitle = jdResult.title || '未知岗位';
        state.jobSalary = jdResult.salary || '';
        state.jobCompany = jdResult.company || '';

        // 通知提示词中心更新上下文
        setContextVars({
            jobTitle: state.jobTitle,
            company: state.jobCompany,
            salary: state.jobSalary,
            requirements: state.jdText,
            resume: config.resume,
        });

        // 抓取岗位元信息（用于聊天记录）
        const jobInfoResult = await fetchJobInfoFromPage();
        if (jobInfoResult?.ok) {
            state.currentJobInfo = jobInfoResult;
        }

        // 显示 JD 预览（让用户看到抓取了什么）
        dom.jdPreview.classList.remove('hidden');
        if (dom.jdTitle) {
            const displayTitle = state.jobTitle + (state.jobSalary ? ` · ${state.jobSalary}` : '');
            dom.jdTitle.textContent = displayTitle;
        }
        if (dom.jdMeta) {
            const company = state.jobCompany ? `${state.jobCompany} · ` : '';
            dom.jdMeta.textContent = `${company}约 ${state.jdText.length} 字 · 准备进入 AI 分析`;
        }
        if (dom.jdContent) dom.jdContent.textContent = state.jdText;
        if (dom.jdSourceSelector) dom.jdSourceSelector.textContent = jdResult.selector || '(未知)';
        // 默认展开前 200 字预览，让用户立刻看到抓对了没
        if (dom.jdContentDetails) dom.jdContentDetails.open = state.jdText.length <= 800;
        // 把预览区滚到可视范围内
        dom.jdPreview.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

        // 短暂停顿，让用户感知"抓取完成 → 进入分析"的节奏（不阻塞流程）
        task.update(`✅ 抓取完成（${state.jdText.length} 字）— 即将 AI 分析`);
        dom.loadingText.textContent = `✅ 抓取完成（${state.jdText.length} 字）— 即将 AI 分析`;
        await new Promise((r) => setTimeout(r, 400));

        // ── Step 3+4+5: AI 分析 + 渲染 + 持久化 ─────────
        await runAiAnalysisWithJd({ config, task, jdResult, source: 'handleAnalyze' });

        // ── 收尾 ───────────────────────────────────────────
        task.finish('✅ 分析完成');
        showToast('✅ 分析完成！已自动保存到沟通记录');
        setButtonState(dom.btnAnalyze, 'success', '✓ 分析完成');
        setTimeout(() => setButtonState(dom.btnAnalyze, 'idle', '抓取 JD 并分析匹配度'), 2000);
    } catch (error) {
        console.error('[handleAnalyze] 失败:', error);
        const msg = error?.message || String(error);
        logger.error('sidepanel', `handleAnalyze 失败: ${msg}`, {
            stack: error?.stack?.slice(0, 800),
            jobTitle: state.jobTitle,
            jdLen: state.jdText?.length,
            apiKey: config.apiKey ? `${config.apiKey.slice(0, 6)}…` : '(empty)',
            apiUrl: config.apiUrl,
        });
        task.fail(`失败：${msg}`);
        dom.loading.classList.add('hidden');
        dom.emptyState.classList.remove('hidden');
        setButtonState(dom.btnAnalyze, 'idle', '抓取 JD 并分析匹配度');
        showToast(`❌ 分析失败：${msg}`, 'error', { duration: 5500 });

        // ── 针对性诊断：根据错误信息给出可执行的修复建议 ──
        let bannerTitle = `分析失败：${msg}`;
        let bannerText =
            '已自动重试注入 content script。如再次失败，请打开「设置 → 调试控制台 → 下载日志」把 .log 文件发给我们。';
        let actionLabel = '重试';
        let onAction = handleAnalyze;

        // 七牛云代理（qnaigc.com）特殊提示：URL 拼写错位
        if (config.apiUrl && /qnaigc\.com/i.test(config.apiUrl)) {
            bannerText = `检测到你正在使用七牛云代理（${config.apiUrl}）。\n\n该代理的 chat 端点是 ${config.apiUrl.replace(/\/v\d+\/.+$/, '')}/v1/messages（Anthropic 协议）。\n\n修复方法（任选其一）：\n1) 在「设置」里把 API URL 改为：${config.apiUrl.replace(/\/v\d+\/.+$/, '')}/v1/messages\n2) 把「API 类型」切到 Anthropic\n3) 保留默认 URL，让插件自动识别（V3.1+ 已支持）`;
        }
        // 抓取失败
        else if (/未找到 JD|JD 区域|抓取/.test(msg)) {
            bannerText =
                '请确认当前页面是 Boss直聘岗位详情页（URL 含 /job_detail/），然后刷新页面重试。';
        }
        // API Key / URL 不对
        else if (/401|403|API Key|invalid|unauthorized/i.test(msg)) {
            bannerText = 'API Key 似乎不对。请到「设置」里检查 Key 是否正确，注意区分大小写。';
            actionLabel = '打开设置';
            onAction = openOptions;
        }
        // 模型不存在
        else if (/404|model|not found/i.test(msg)) {
            bannerText = `模型名 "${config.modelName}" 在当前 API 服务上不存在。请到「设置」里改为服务支持的模型名（如 deepseek-chat、gpt-4o-mini 等）。`;
            actionLabel = '打开设置';
            onAction = openOptions;
        }

        notify.banner({
            type: 'error',
            title: bannerTitle,
            text: bannerText,
            action: { label: actionLabel, onClick: onAction },
        });
        // V1.3 P0-2: 7 状态机 - 自荐语主触点 error（带重试）
        if (dom.recommendBlock) {
            window.stateUI?.setState(dom.recommendBlock, 'error', {
                message: `分析失败：${msg}`,
                onRetry: handleAnalyze,
            });
        }
    } finally {
        dom.loading.classList.add('hidden');
        // 防止 success 态被前面覆盖
        if (dom.btnAnalyze.dataset.state === 'loading') {
            setButtonState(dom.btnAnalyze, 'idle', '抓取 JD 并分析匹配度');
        }
    }
}

/**
 * 复用已抓取的 JD（state.jdText / state.jobTitle / state.jobSalary / state.jobCompany），
 * 直接重新调用 AI 生成匹配度分析。
 *
 * 设计目的：
 *   - 用户调整了「提示词中心」的 Prompt 后，不希望再走一遍抓取 JD 流程
 *   - AI 输出有随机性，同一 Prompt 多次调用结果可能不同，"重新生成"是一种探索
 *   - 比"重新分析"快很多（跳过抓取 + 预览 + 400ms 停顿）
 *
 * 前置条件：state.jdText / state.jobTitle 已经被 handleAnalyze 填充过
 *
 * @param {object} params
 * @param {object} params.config    - { apiKey, apiUrl, apiType, modelName, resume, ... }
 * @param {object} params.task      - notify.progress 创建的进度对象
 * @param {object|null} params.jdResult - 抓取 JD 的原始结果（首次分析时传，"重新生成"可传 null）
 * @param {string} params.source    - 调用来源：'handleAnalyze' | 'regenerate'
 */
async function runAiAnalysisWithJd({ config, task, jdResult, source }) {
    const jdMeta = {
        title: state.jobTitle,
        company: state.jobCompany,
        salary: state.jobSalary,
        text: state.jdText,
        url: jdResult?.url || state.currentJobInfo?.url || '',
    };

    // ── Step 3: AI 分析 ───────────────────────────────
    task.update('AI 正在分析匹配度（5-30s）...');
    dom.loadingText.textContent = 'AI 正在分析匹配度（5-30s）...';

    const prompt = await buildPrompt(config.resume, jdMeta.text, jdMeta.title);
    const aiResult = await callAiApi(config, prompt);
    state.aiResult = aiResult;

    // ── Step 4: 解析 + 渲染 ──────────────────────────
    task.update('正在生成匹配度卡片...');
    dom.loadingText.textContent = '正在生成匹配度卡片...';

    const htmlContent = parseMarkdownToHtml(aiResult);
    dom.mdRender.innerHTML = htmlContent;
    state.parsedResult = parseAiResultForCard(aiResult, jdMeta.title, jdMeta.salary);

    // 高亮显示匹配度
    if (state.parsedResult?.matchPercent) {
        const percent = parseInt(state.parsedResult.matchPercent, 10);
        let colorClass = 'text-gray-600 bg-gray-50';
        let emoji = '📊';
        if (percent >= 80) {
            colorClass = 'text-green-600 bg-green-50';
            emoji = '🎉';
        } else if (percent >= 60) {
            colorClass = 'text-blue-600 bg-blue-50';
            emoji = '👍';
        } else if (percent >= 40) {
            colorClass = 'text-yellow-600 bg-yellow-50';
            emoji = '💪';
        } else {
            colorClass = 'text-red-600 bg-red-50';
            emoji = '📈';
        }

        const matchCard = document.createElement('div');
        matchCard.className = `match-score-card ${colorClass} rounded-lg p-4 mb-4 flex items-center justify-between`;
        matchCard.innerHTML = `
            <div class="flex items-center gap-2">
                <span class="text-2xl">${emoji}</span>
                <span class="font-medium">综合匹配度</span>
            </div>
            <div class="text-3xl font-bold">${percent}%</div>
        `;
        dom.mdRender.insertBefore(matchCard, dom.mdRender.firstChild);
    }

    dom.resultArea.classList.remove('hidden');
    dom.emptyState.classList.add('hidden');

    // V1.2 P1-#6 7 States：AI 输出后识别成功 / 部分 / 异常 状态
    //  - success：解析到 matchPercent + recommend + 至少 2 个 gaps
    //  - partial：matchPercent 有但 recommend 太短 或 gaps 太少
    //  - uncertain：关键字段全空
    //  - error：解析彻底失败
    const pr = state.parsedResult || {};
    const hasCore = !!(pr.matchPercent || pr.recommend);
    const hasEnoughGaps = Array.isArray(pr.gaps) && pr.gaps.length >= 2;
    const recommendLen = (pr.recommend || '').length;
    const state7 = !hasCore
        ? 'uncertain'
        : recommendLen < 30 || !hasEnoughGaps
          ? 'partial'
          : 'success';
    const analyzeBtn = source === 'regenerate' ? dom.btnRegenerate : dom.btnAnalyze;
    if (analyzeBtn) {
        if (state7 === 'success') {
            setButtonState(
                analyzeBtn,
                'success',
                source === 'regenerate' ? '✓ 已重新生成' : '✓ 分析完成'
            );
        } else if (state7 === 'partial') {
            setButtonState(
                analyzeBtn,
                'partial',
                source === 'regenerate' ? '⚠️ 信息不全（重试）' : '⚠️ 信息不全（重试）'
            );
        } else {
            setButtonState(
                analyzeBtn,
                'uncertain',
                source === 'regenerate' ? '❓ 异常（手动）' : '❓ 异常（手动）'
            );
        }
        setTimeout(() => setButtonState(analyzeBtn, 'idle'), 2500);
    }

    // 渲染待补足清单 + 技能不足诊断 + 面试准备重点 + 自荐语 + 卡片预览
    renderGapList(state.parsedResult.gaps || []);
    renderWeaknessList(state.parsedResult.weaknesses || []); // V3.5
    renderPrepList(state.parsedResult.prepPoints || []); // V3.5
    if (dom.recommendEdit) {
        dom.recommendEdit.value = state.parsedResult.recommend || '';
        updateRecommendCount();
        updateRecommendScore({ notify: true }); // V1.2 P0-#3 + P1-#5：AI 输出后立即评分，低分时 toast 提示
        // V1.3 P0-2: 7 状态机 - 自荐语主触点
        if (dom.recommendBlock) {
            const recText = dom.recommendEdit.value.trim();
            if (!recText) {
                window.stateUI?.setState(dom.recommendBlock, 'empty', {
                    text: '尚未生成自荐语',
                    suggestions: ['点「抓取 JD 并分析匹配度」', '或点「重新生成」试试'],
                });
            } else if (recText.length < 30) {
                window.stateUI?.setState(dom.recommendBlock, 'partial', {
                    text: `自荐语偏短（${recText.length}/150 字符）`,
                });
            } else {
                window.stateUI?.setState(dom.recommendBlock, 'success');
            }
        }
    }
    // V1.3 P0-2: 7 状态机 - 4 维度评分卡（诊断中心）+ 自荐语评分卡
    if (dom.diagnosisScoreCard) {
        if (state.parsedResult.dimensions) {
            const dims = state.parsedResult.dimensions;
            const totalAvg =
                (dims.naturalness + dims.relevance + dims.quantifiability + dims.hook) / 4;
            if (totalAvg < 3) {
                window.stateUI?.setState(dom.diagnosisScoreCard, 'partial', {
                    text: `4 维度平均 ${totalAvg.toFixed(1)}/5，可继续优化`,
                });
            } else {
                window.stateUI?.setState(dom.diagnosisScoreCard, 'success');
            }
        } else {
            window.stateUI?.setState(dom.diagnosisScoreCard, 'idle');
        }
    }
    // V1.2 P1-#4 A/B 联动：重新生成场景下，对比新旧自荐语分数，自动采纳高分
    if (source === 'regenerate' && dom.recommendEdit) {
        applyAbTestSelection();
    }
    chrome.storage.sync.get({ cardStyle: 'tech' }, (cfg) => {
        applyCardStyle(cfg.cardStyle || 'tech');
        fillCardTemplate(state.parsedResult);
    });

    // ── Step 5: 持久化（仅首次分析时保存沟通记录，"重新生成"不重复保存） ──
    if (source === 'handleAnalyze' && state.currentJobInfo) {
        task.update('正在保存沟通记录...');
        dom.loadingText.textContent = '正在保存沟通记录...';
        const matchScore = state.parsedResult?.matchPercent
            ? parseInt(state.parsedResult.matchPercent, 10)
            : null;
        await upsertChatRecord({
            id: state.currentJobInfo.id,
            jobId: state.currentJobInfo.jobId,
            jobTitle: state.currentJobInfo.jobTitle || jdMeta.title,
            salary: state.currentJobInfo.salary || jdMeta.salary,
            companyName: state.currentJobInfo.companyName || '',
            companyId: state.currentJobInfo.companyId || '',
            url: state.currentJobInfo.url || jdMeta.url,
            matchScore: matchScore,
            status: 'analyzed', // V1.3 P0-3: 有完整分析结果
            analysis: buildAnalysisPayload(), // V1.3 P0-3: 完整分析结果
        });
        EventBus.emit('record:saved', { recordId: state.currentJobInfo.id, matchScore });
        loadStatistics();
    }

    // V1.3 P0-2 T1.4: 分析完成后广播事件
    EventBus.emit('analysis:complete', {
        score: state.parsedResult?.matchPercent || null,
        jdHash: state.jdText?.slice(0, 50) || '',
        timestamp: Date.now(),
    });
}

/**
 * 「重新生成」按钮的处理函数：
 *   - 复用 state.jdText / state.jobTitle（要求已经跑过至少一次 handleAnalyze）
 *   - 重新调用 AI（适用于：调整了 Prompt、或对当前结果不满意想再抽一次）
 *   - 不会重新抓取 JD（如果页面已变化，请点"重新分析"）
 */
async function handleRegenerate() {
    if (!state.jdText || !state.jobTitle) {
        showToast('请先点「抓取 JD 并分析匹配度」完成一次完整分析', 'warning');
        return;
    }
    const config = await getUserConfig();
    if (!config.apiKey) {
        showToast('请先配置 API Key', 'error');
        openOptions();
        return;
    }
    if (!config.resume) {
        showToast('请先上传或填写简历', 'error');
        openOptions();
        return;
    }

    // 按钮态切换：避免误连点
    setButtonState(dom.btnRegenerate, 'loading', '重新生成中...');
    dom.btnRegenerate.disabled = true;
    // V1.3 P0-2: 7 状态机 - 自荐语主触点 loading
    if (dom.recommendBlock) {
        dom.resultArea?.classList.remove('hidden');
        window.stateUI?.setState(dom.recommendBlock, 'loading', { text: '正在重新生成自荐语…' });
    }

    // V1.2 P1-#4 A/B 联动：在重新生成前，把当前 textarea 里的自荐语存为 prev*
    //   applyAbTestSelection() 完成后会用 scoreIntro 对比新旧分数
    if (dom.recommendEdit?.value) {
        const prevText = dom.recommendEdit.value;
        if (prevText.length >= 20) {
            state.prevRecommend = prevText;
            state.prevRecommendScore = promptStore.scoreIntro(prevText, {
                jobTitle: state.jobTitle || '',
                keywords: state.formattedJd?.highlights || [],
            });
        }
    }

    const task = notify.progress('🔄 重新生成中...');

    // 隐藏旧结果 + loading
    dom.resultArea.classList.add('hidden');
    dom.emptyState.classList.add('hidden');
    dom.loading.classList.remove('hidden');
    dom.loadingText.textContent = '🔄 重新生成中（不重新抓取 JD）...';

    try {
        await runAiAnalysisWithJd({ config, task, jdResult: null, source: 'regenerate' });
        task.finish('✅ 已重新生成');
        showToast('✅ 已重新生成（提示词变更已生效）');
    } catch (error) {
        const msg = error?.message || String(error);
        task.fail(`重新生成失败：${msg}`);
        showToast(`❌ 重新生成失败：${msg}`, 'error', { duration: 5000 });
        // V1.3 P0-2: 7 状态机 - 自荐语主触点 error（带重试）
        if (dom.recommendBlock) {
            window.stateUI?.setState(dom.recommendBlock, 'error', {
                message: `重新生成失败：${msg}`,
                onRetry: handleRegenerate,
            });
        }

        // 诊断：定位是 Prompt 模板问题还是 API 问题
        let bannerText = `重新生成失败：${msg}\n\n如果之前「抓取 JD 并分析匹配度」能成功，问题大概率出在当前提示词模板（去「设置 → 提示词中心」检查）。`;
        if (config.apiUrl && /qnaigc\.com/i.test(config.apiUrl)) {
            bannerText += `\n\n注意：你正在使用七牛云代理，URL 应为 ${config.apiUrl.replace(/\/v\d+\/.+$/, '')}/v1/messages`;
        }
        notify.banner({
            type: 'error',
            title: '重新生成失败',
            text: bannerText,
            action: { label: '再试一次', onClick: handleRegenerate },
        });
    } finally {
        dom.loading.classList.add('hidden');
        setButtonState(dom.btnRegenerate, 'idle', '🔄 重新生成');
        dom.btnRegenerate.disabled = false;
    }
}

// ============================================================
//  按钮事件
// ============================================================

// 分析按钮
dom.btnAnalyze.addEventListener('click', handleAnalyze);

// 复制文字
dom.btnCopyText.addEventListener('click', async () => {
    if (!state.aiResult) return;
    try {
        await navigator.clipboard.writeText(state.aiResult);
        showToast('文字已复制到剪贴板');
    } catch (err) {
        showToast('复制失败，请重试', 'error');
    }
});

// 复制卡片图
dom.btnCopyCard.addEventListener('click', async () => {
    if (!state.parsedResult) return;

    setButtonState(dom.btnCopyCard, 'loading', '生成中...');

    try {
        fillCardTemplate(state.parsedResult);
        const blob = await generateCardBlob(state.parsedResult);
        const success = await copyImageToClipboard(blob);

        if (success) {
            showToast('卡片图已复制！去聊天框 Ctrl+V 粘贴吧');
        } else {
            // 降级：下载图片
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `匹配度分析-${(state.jobTitle || '岗位').replace(/[\\/:*?"<>|]/g, '_')}.png`;
            a.click();
            URL.revokeObjectURL(url);
            showToast('已下载卡片图，请手动粘贴到聊天框');
        }
    } catch (err) {
        console.error('卡片图生成失败:', err);
        showToast('卡片图生成失败: ' + err.message, 'error');
    } finally {
        dom.btnCopyCard.disabled = false;
        setButtonState(dom.btnCopyCard, 'idle', '复制卡片图');
    }
});

// 下载 PNG
dom.btnDownloadCard?.addEventListener('click', async () => {
    if (!state.parsedResult) return;
    setButtonState(dom.btnDownloadCard, 'loading', '生成中...');
    try {
        fillCardTemplate(state.parsedResult);
        const blob = await generateCardBlob(state.parsedResult);
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `匹配度分析-${(state.jobTitle || '岗位').replace(/[\\/:*?"<>|]/g, '_')}.png`;
        a.click();
        URL.revokeObjectURL(url);
        showToast('已下载 PNG');
        setButtonState(dom.btnDownloadCard, 'success', '✓ 已下载');
        setTimeout(() => setButtonState(dom.btnDownloadCard, 'idle', '下载 PNG'), 1500);
    } catch (err) {
        showToast('下载失败：' + err.message, 'error');
        setButtonState(dom.btnDownloadCard, 'error', '✗ 下载失败');
        setTimeout(() => setButtonState(dom.btnDownloadCard, 'idle', '下载 PNG'), 2000);
    }
});

// 卡片风格切换
document.querySelectorAll('.card-style-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
        const style = btn.dataset.style;
        applyCardStyle(style);
        chrome.storage.sync.set({ cardStyle: style });
        // 重新填充内容（确保切换后内容正确）
        if (state.parsedResult) fillCardTemplate(state.parsedResult);
    });
});

// 重新分析（重新抓取 JD + 重新调用 AI）
dom.btnAnalyzeAgain?.addEventListener('click', () => {
    if (!state.jdText) {
        showToast('请先抓取 JD', 'warning');
        return;
    }
    handleAnalyze();
});

// 重新生成（只重新调用 AI，复用已抓取的 JD）
dom.btnRegenerate?.addEventListener('click', () => {
    handleRegenerate();
});

// V1.3 修复：自荐语工具栏的"重新生成"按钮也需要绑定
const btnRegenerateRecommend = document.getElementById('btn-regenerate-recommend');
if (btnRegenerateRecommend) {
    btnRegenerateRecommend.addEventListener('click', () => {
        handleRegenerate();
    });
}

// 复制自荐语
dom.btnCopyRecommend?.addEventListener('click', async () => {
    const text = dom.recommendEdit?.value || '';
    if (!text.trim()) {
        showToast('自荐语为空', 'warning');
        return;
    }
    try {
        await navigator.clipboard.writeText(text);
        showToast('自荐语已复制');
    } catch (e) {
        showToast('复制失败', 'error');
    }
});

// 自荐语字数统计 + 实时同步卡片预览 + 实时评分
//   1) 字数统计（0/150，超过 130 字变红）
//   2) 同步更新 #card-recommend 元素，让"复制卡片图"截图包含用户最新编辑
//   3) 实时评分（V1.2 P0-#3）：4 维度 + 等级徽章 + 改进建议
dom.recommendEdit?.addEventListener('input', () => {
    updateRecommendCount();
    if (dom.cardRecommend) {
        dom.cardRecommend.textContent = dom.recommendEdit.value || ' ';
    }
    updateRecommendScore();
});

// 评分当前 prompt
dom.btnRatePrompt?.addEventListener('click', async () => {
    const tpl = await promptStore.getActiveTemplate('match-analysis');
    if (!tpl) {
        showToast('请先在「提示词中心」配置 prompt 模板', 'warning');
        return;
    }
    const score = parseInt(prompt('为当前 Prompt 评分（1-5 星）', '5'), 10);
    if (!score || score < 1 || score > 5) {
        if (score !== 0) showToast('请输入 1-5', 'warning');
        return;
    }
    const feedback = prompt('可选：写下你的反馈（AI 优化时使用）', '') || '';
    try {
        await promptStore.rateTemplate(tpl.id, score, feedback);
        showToast(`已评分：${score} 星 ⭐`, 'success');
    } catch (e) {
        showToast('评分失败：' + e.message, 'error');
    }
});

// V3.4 dump DOM（替代 F12 console，避开 BOSS 反爬）
let _lastDump = '';
dom.btnDumpDom?.addEventListener('click', async () => {
    if (!dom.dumpOutput) return;
    dom.dumpOutput.classList.remove('hidden');
    dom.dumpOutput.textContent = '🔄 正在 dump 当前页面 DOM...';
    dom.btnDumpCopy?.classList.add('hidden');

    try {
        // V3.5 改造：**直接**用 chrome.scripting.executeScript 注入 dump 函数到 active tab MAIN world
        //   **完全绕开** background + content script，**不**依赖 content script 加载状态
        //   修复"未识别的 action: dumpListDom"问题
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (!tab || !tab.id) {
            dom.dumpOutput.textContent = '❌ dump 失败：未找到活动标签页';
            return;
        }
        if (!tab.url || !/zhipin\.com/.test(tab.url)) {
            dom.dumpOutput.textContent =
                '❌ dump 失败：当前页面不是 Boss直聘\n当前 URL: ' + (tab.url || '空');
            return;
        }

        const result = await chrome.scripting
            .executeScript({
                target: { tabId: tab.id },
                world: 'MAIN',
                func: dumpListDomForSidepanel,
            })
            .catch((e) => {
                throw new Error('executeScript 失败：' + (e?.message || String(e)));
            });

        const dump = result?.[0]?.result;
        if (!dump) {
            dom.dumpOutput.textContent = '❌ dump 失败：注入函数未返回结果（页面可能还没加载完）';
            return;
        }
        _lastDump = JSON.stringify(dump, null, 2);
        renderDumpSummary(dump);
        dom.btnDumpCopy?.classList.remove('hidden');
    } catch (e) {
        dom.dumpOutput.textContent =
            '❌ dump 失败：' +
            (e?.message || String(e)) +
            '\n\n请尝试：\n1. 刷新 Boss直聘 页面\n2. 点击 "🔄 重载扩展" 按钮\n3. 在 chrome://extensions/ 重新加载本扩展';
    }
});

/**
 * 渲染 dump 结果摘要
 */
function renderDumpSummary(dump) {
    const lines = [];
    lines.push(`URL: ${dump.url}`);
    lines.push(`类型: ${dump.isDetailPage ? '详情页' : dump.isListPage ? '列表页' : '其他'}`);
    lines.push(`详情面板: ${dump.detailPanelExists ? '✅ 已存在' : '❌ 不存在'}`);
    lines.push('');
    lines.push('--- 各选择器命中数 ---');
    for (const [sel, cnt] of Object.entries(dump.listCardsBySelector)) {
        lines.push(`  ${sel}: ${cnt}`);
    }
    lines.push('');
    lines.push(`--- 启发式候选 (${dump.heuristicCandidates.length}) ---`);
    if (dump.heuristicCandidates.length === 0) {
        lines.push('  ⚠️ 启发式也找不到！');
    }
    for (const c of dump.heuristicCandidates) {
        lines.push(`  [${c.tag}] class="${c.className}"`);
        lines.push(`    children=${c.childCount} text="${c.textPreview}"`);
        lines.push(`    parents: ${c.parents.join(' > ')}`);
    }
    lines.push('');
    lines.push(`--- 推荐位容器 (${dump.recommendContainers.length}) ---`);
    for (const c of dump.recommendContainers.slice(0, 8)) {
        lines.push(`  [${c.keyword}] class="${c.className}" children=${c.childCount}`);
    }
    dom.dumpOutput.textContent = lines.join('\n');
}

/**
 * V3.5 新增：重载扩展按钮
 *   用于修复"未识别的 action: dumpListDom"等 background 缓存问题
 *   相当于 chrome://extensions/ 的"重新加载"
 */
dom.btnReloadExt?.addEventListener('click', () => {
    if (
        !confirm(
            '确认要重载扩展吗？\n\n重载会：\n- 刷新 background service worker\n- 下次打开 Boss直聘页面时会重新注入 content script\n- 不会丢失你的简历/API Key 等配置（存在 chrome.storage.sync）'
        )
    ) {
        return;
    }
    try {
        chrome.runtime.reload();
        if (dom.dumpOutput) {
            dom.dumpOutput.classList.remove('hidden');
            dom.dumpOutput.textContent = '✅ 已触发重载，请在 1-2 秒后重新打开侧边栏';
        }
        showToast('已触发重载', 'success');
    } catch (e) {
        if (dom.dumpOutput) {
            dom.dumpOutput.classList.remove('hidden');
            dom.dumpOutput.textContent =
                '❌ 重载失败：' +
                (e?.message || String(e)) +
                '\n\n请手动到 chrome://extensions/ 重新加载';
        }
        showToast('重载失败，请手动重载', 'error');
    }
});

dom.btnDumpCopy?.addEventListener('click', async () => {
    if (!_lastDump) return;
    try {
        await navigator.clipboard.writeText(_lastDump);
        showToast('已复制到剪贴板', 'success');
    } catch (e) {
        showToast('复制失败：' + e.message, 'error');
    }
});

// ============================================================
//  V3.5 AI 智能排版 JD
// ============================================================

/**
 * 把 BOSS 抓取到的原始 JD 调 AI 重新排版
 * @param {string} rawJd 抓取到的 JD 原文
 * @returns {Promise<{responsibilities: string[], requirements: string[], bonus: string[], benefits: string[], highlights: string[]}>}
 */
async function formatJdWithAi(rawJd) {
    const config = await getUserConfig();
    if (!config.apiKey) {
        throw new Error('请先在「设置」中配置 API Key');
    }
    const tpl = await promptStore.getActiveTemplate('jd-format');
    if (!tpl || !tpl.template) {
        throw new Error('请先在「提示词中心」配置 jd-format 模板');
    }
    // 截断 rawJd 防止 prompt 过大（一般 JD 不会超 4000 字）
    const safeRaw = (rawJd || '').slice(0, 6000);
    const prompt = tpl.template.replace(/\{rawJd\}/g, safeRaw);
    const response = await callAiApi(config, prompt);

    // 解析 JSON（容错：可能 AI 包了 ```json ``` 或带 <think>）
    const cleaned = String(response || '')
        .replace(/<think>[\s\S]*?<\/think>/g, '')
        .replace(/```json\s*/gi, '')
        .replace(/```\s*/g, '')
        .trim();
    const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
        throw new Error('AI 返回格式异常（未找到 JSON）');
    }
    const parsed = JSON.parse(jsonMatch[0]);

    // 兜底：所有字段都兜底成数组
    return {
        responsibilities: Array.isArray(parsed.responsibilities) ? parsed.responsibilities : [],
        requirements: Array.isArray(parsed.requirements) ? parsed.requirements : [],
        bonus: Array.isArray(parsed.bonus) ? parsed.bonus : [],
        benefits: Array.isArray(parsed.benefits) ? parsed.benefits : [],
        highlights: Array.isArray(parsed.highlights) ? parsed.highlights : [],
    };
}

/**
 * 把 AI 整理结果渲染成"分段 + 列表"卡片
 */
function renderFormattedJd(formatted) {
    if (!dom.jdFormatted || !dom.jdSections) return;
    const sections = [
        {
            key: 'responsibilities',
            icon: '🎯',
            title: '岗位职责',
            color: '#0e7490',
            bg: 'rgba(207,250,254,.4)',
            items: formatted.responsibilities,
        },
        {
            key: 'requirements',
            icon: '📋',
            title: '任职要求',
            color: '#9d174d',
            bg: 'rgba(252,231,243,.4)',
            items: formatted.requirements,
        },
        {
            key: 'bonus',
            icon: '⭐',
            title: '加分项',
            color: '#a16207',
            bg: 'rgba(254,243,199,.4)',
            items: formatted.bonus,
        },
        {
            key: 'benefits',
            icon: '🎁',
            title: '福利待遇',
            color: '#15803d',
            bg: 'rgba(220,252,231,.4)',
            items: formatted.benefits,
        },
    ];

    // 1) 分段
    let html = '';
    for (const sec of sections) {
        if (!sec.items || sec.items.length === 0) continue;
        const itemsHtml = sec.items
            .slice(0, 15)
            .map(
                (it) => `
            <li class="flex items-start gap-1.5 py-1" style="font-size:12.5px;line-height:1.6;color:#374151;">
                <span style="color:${sec.color};font-weight:bold;flex-shrink:0;margin-top:1px;">·</span>
                <span>${escapeHtmlText(String(it))}</span>
            </li>
        `
            )
            .join('');
        html += `
            <div class="rounded-lg p-2.5" style="background:${sec.bg};">
                <h4 class="text-xs font-bold flex items-center gap-1 mb-1.5" style="color:${sec.color};">
                    <span>${sec.icon}</span>
                    <span>${sec.title}</span>
                    <span class="text-[10px] font-normal opacity-70">(${sec.items.length})</span>
                </h4>
                <ul class="space-y-0.5 list-none m-0 p-0">${itemsHtml}</ul>
            </div>
        `;
    }
    dom.jdSections.innerHTML =
        html || '<p class="text-xs text-center py-3" style="color:#94a3b8;">AI 未返回有效内容</p>';

    // 2) 岗位亮点（徽章）
    if (formatted.highlights && formatted.highlights.length > 0) {
        const badges = formatted.highlights
            .slice(0, 5)
            .map(
                (h) => `
            <span style="display:inline-flex;align-items:center;gap:3px;padding:3px 8px;border-radius:999px;font-size:11px;font-weight:500;background:linear-gradient(135deg,#fef3c7 0%,#fde68a 100%);color:#92400e;border:1px solid #fbbf24;">
                ✨ ${escapeHtmlText(String(h))}
            </span>
        `
            )
            .join('');
        dom.jdHighlights.innerHTML = badges;
        dom.jdHighlights.classList.remove('hidden');
        dom.jdHighlights.style.display = 'flex';
    } else {
        dom.jdHighlights.classList.add('hidden');
    }

    // 3) 显示卡片
    dom.jdFormatted.classList.remove('hidden');
    dom.btnToggleFormattedJd?.classList.remove('hidden');
    dom.btnToggleFormattedJd.textContent = '📋 收起整理版';

    // V1.3 P0-2: 7 状态机 - JD 摘要 success（容器=jdfmt-block 用 jd-formatted）
    window.stateUI?.setState(dom.jdFormatted, 'success');
}

/**
 * HTML 转义（V3.5：防止 XSS + 防 AI 返回的字符串破坏布局）
 */
function escapeHtmlText(text) {
    return String(text)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// 触发 AI 智能排版
dom.btnAiFormatJd?.addEventListener('click', async () => {
    const rawJd = state.jdText || state.currentJobInfo?.jdText || '';
    if (!rawJd || rawJd.length < 20) {
        showToast('请先抓取岗位信息', 'warning');
        return;
    }

    // V1.2 P1-#6 7 States：loading → (success | partial | uncertain | error)
    setButtonState(dom.btnAiFormatJd, 'loading', '⏳ AI 排版中...');
    // V1.3 P0-2: 7 状态机 - JD 摘要 loading（容器 jd-formatted）
    dom.jdFormatted?.classList.remove('hidden');
    window.stateUI?.setState(dom.jdFormatted, 'loading', { text: 'AI 正在排版 JD…' });

    try {
        const formatted = await formatJdWithAi(rawJd);
        // 检查是否被截断（partial）：text 未结束或没有 highlights/responsibilities 等关键字段
        const isPartial =
            !formatted || (!formatted.highlights?.length && !formatted.responsibilities?.length);
        // 检查是否解析失败（uncertain）：返回了内容但无法识别结构
        const isUncertain =
            formatted &&
            typeof formatted === 'object' &&
            !formatted.highlights &&
            !formatted.responsibilities &&
            !formatted.requirements &&
            !formatted.qualifications;

        if (isPartial) {
            setButtonState(dom.btnAiFormatJd, 'partial', '⚠️ 排版不完整（重试）');
        } else if (isUncertain) {
            setButtonState(dom.btnAiFormatJd, 'uncertain', '❓ 格式未知（手动查看）');
        } else {
            state.formattedJd = formatted;
            renderFormattedJd(formatted);
            // 滚动到整理版
            dom.jdFormatted?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            setButtonState(dom.btnAiFormatJd, 'success', '✅ 已排版');
            showToast('✅ 排版完成', 'success');
            // 2.5s 后回到 idle
            setTimeout(() => setButtonState(dom.btnAiFormatJd, 'idle'), 2500);
            return;
        }
    } catch (e) {
        console.error('[AI 排版] 失败:', e);
        setButtonState(dom.btnAiFormatJd, 'error', '✗ 排版失败（重试）');
        // V1.3 P0-2: 7 状态机 - JD 摘要 error
        window.stateUI?.setState(dom.jdFormatted, 'error', {
            message: `AI 排版失败：${e?.message || e}`,
            onRetry: () => dom.btnAiFormatJd?.click(),
        });
        showToast('AI 排版失败：' + (e?.message || e), 'error');
        setTimeout(() => setButtonState(dom.btnAiFormatJd, 'idle'), 3000);
        return;
    }
    // partial / uncertain 也走 2.5s 后回到 idle（保留最后一次状态提示）
    setTimeout(() => setButtonState(dom.btnAiFormatJd, 'idle'), 4000);
});

// 收起/展开整理版
dom.btnToggleFormattedJd?.addEventListener('click', () => {
    if (!dom.jdFormatted) return;
    const isHidden = dom.jdFormatted.classList.contains('hidden');
    if (isHidden) {
        dom.jdFormatted.classList.remove('hidden');
        dom.btnToggleFormattedJd.textContent = '📋 收起整理版';
    } else {
        dom.jdFormatted.classList.add('hidden');
        dom.btnToggleFormattedJd.textContent = '📋 显示整理版';
    }
});

dom.btnCloseFormattedJd?.addEventListener('click', () => {
    dom.jdFormatted?.classList.add('hidden');
    dom.btnToggleFormattedJd && (dom.btnToggleFormattedJd.textContent = '📋 显示整理版');
});

// ============================================================
//  便利贴模块（Q&A便签）
// ============================================================

const MAX_NOTES = 20;
const STORAGE_KEY_NOTES = 'stickyNotes';

/**
 * 读取便利贴
 */
async function getStickyNotes() {
    try {
        const result = await chrome.storage.local.get({ [STORAGE_KEY_NOTES]: [] });
        return result[STORAGE_KEY_NOTES] || [];
    } catch (e) {
        console.error('读取便利贴失败:', e);
        return [];
    }
}

/**
 * 保存便利贴
 */
async function saveStickyNotes(notes) {
    try {
        await chrome.storage.local.set({ [STORAGE_KEY_NOTES]: notes });
    } catch (e) {
        console.error('保存便利贴失败:', e);
    }
}

/**
 * 自动调整 textarea 高度
 */
function autoResize(el) {
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = el.scrollHeight + 'px';
}

/**
 * 保存单个便利贴字段
 */
async function saveNoteField(id, field, value) {
    const notes = await getStickyNotes();
    const note = notes.find((n) => n.id === id);
    if (!note) return;
    if (field === 'q') note.question = value;
    if (field === 'a') note.answer = value;
    note.updatedAt = Date.now();
    await saveStickyNotes(notes);
}

/**
 * 渲染便利贴列表
 */
async function renderStickyNotes() {
    const notes = await getStickyNotes();
    const list = dom.quickList;
    const countEl = dom.noteCount;

    if (countEl) countEl.textContent = notes.length;

    // 顶部新增按钮在达到上限时禁用
    if (dom.btnAddNote) {
        const reachedMax = notes.length >= MAX_NOTES;
        dom.btnAddNote.disabled = reachedMax;
        dom.btnAddNote.style.opacity = reachedMax ? '0.5' : '1';
        dom.btnAddNote.style.cursor = reachedMax ? 'not-allowed' : 'pointer';
    }

    // 清理现有便利贴卡片（保留空状态节点）
    list.querySelectorAll('.sticky-note').forEach((el) => el.remove());

    if (notes.length === 0) {
        if (dom.noteEmpty) dom.noteEmpty.style.display = '';
        // V1.3 P0-2: 7 状态机 - 便利贴 empty
        window.stateUI?.setState(list, 'empty', {
            text: '还没有便利贴',
            suggestions: ['点「新增」创建 Q&A', '填好 Q + A 面试时直接念'],
        });
        return;
    }
    if (dom.noteEmpty) dom.noteEmpty.style.display = 'none';
    // V1.3 P0-2: 7 状态机 - 便利贴 success
    window.stateUI?.setState(list, 'success');

    notes.forEach((note) => {
        const card = document.createElement('div');
        card.className = 'sticky-note';
        card.dataset.id = note.id;
        card.innerHTML = `
            <textarea class="note-field note-q" data-field="q" rows="1" placeholder="Q：例 自我介绍 / 你的优势 / 为什么离开上家 / 未来 3 年规划">${escapeHtml(note.question || '')}</textarea>
            <textarea class="note-field note-a" data-field="a" rows="2" placeholder="A：用 2-3 句话写精炼回答，面试时直接念">${escapeHtml(note.answer || '')}</textarea>
            <div class="note-actions">
                <button class="note-action-btn btn-copy-note" title="复制答案">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                    复制
                </button>
                <button class="note-action-btn danger btn-delete-note" title="删除">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>
                    删除
                </button>
            </div>
        `;
        list.appendChild(card);

        const qField = card.querySelector('.note-q');
        const aField = card.querySelector('.note-a');
        autoResize(qField);
        autoResize(aField);

        [qField, aField].forEach((field) => {
            field.addEventListener('input', () => {
                autoResize(field);
                saveNoteField(card.dataset.id, field.dataset.field, field.value);
            });
        });

        card.querySelector('.btn-copy-note').addEventListener('click', async () => {
            const text = (note.answer || '').trim();
            if (!text) {
                showToast('答案为空，无法复制', 'warning');
                return;
            }
            try {
                await navigator.clipboard.writeText(text);
                showToast('已复制到剪贴板');
            } catch (err) {
                showToast('复制失败，请重试', 'error');
            }
        });

        card.querySelector('.btn-delete-note').addEventListener('click', async () => {
            if (!confirm('确认删除这条便利贴？')) return;
            const newNotes = (await getStickyNotes()).filter((n) => n.id !== note.id);
            await saveStickyNotes(newNotes);
            await renderStickyNotes();
            showToast('已删除');
        });
    });
}

/**
 * 新增便利贴
 */
async function addStickyNote() {
    const notes = await getStickyNotes();
    if (notes.length >= MAX_NOTES) {
        showToast(`最多支持 ${MAX_NOTES} 个便利贴`, 'warning');
        return;
    }
    const newNote = {
        id: `note_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        question: '',
        answer: '',
        createdAt: Date.now(),
        updatedAt: Date.now(),
    };
    notes.unshift(newNote);
    await saveStickyNotes(notes);
    await renderStickyNotes();
    setTimeout(() => {
        const firstCard = dom.quickList.querySelector('.sticky-note');
        if (firstCard) {
            const qField = firstCard.querySelector('.note-q');
            if (qField) qField.focus();
        }
    }, 50);
}

// 绑定新增按钮
if (dom.btnAddNote) {
    dom.btnAddNote.addEventListener('click', addStickyNote);
}
if (dom.btnAddNoteEmpty) {
    dom.btnAddNoteEmpty.addEventListener('click', addStickyNote);
}

// 统一封装：打开设置页（防御性 try-catch，避免在某些上下文 API 不可用导致整段脚本中断）
function openOptions() {
    try {
        if (chrome.runtime && typeof chrome.runtime.openOptionsPage === 'function') {
            chrome.runtime.openOptionsPage();
            return;
        }
    } catch (e) {
        console.warn('openOptionsPage 失败，尝试备用方案', e);
    }
    // 备用：通过 background 打开
    try {
        chrome.runtime.sendMessage({ type: 'OPEN_OPTIONS_PAGE' });
    } catch (e) {
        showToast('无法打开设置页', 'error');
    }
}

// 设置按钮
[dom.btnOpenSettings, dom.btnQuickSetup].forEach((btn) => {
    if (btn) btn.addEventListener('click', openOptions);
});

// ============================================================
//  聊天记录模块
// ============================================================

const STATUS_LABELS = {
    pending: '待沟通',
    analyzed: '已分析', // V1.3 P0-3: 有完整分析结果
    chatting: '沟通中',
    interviewed: '已面试',
    offered: '已获Offer',
    rejected: '已结束',
};

const STATUS_COLORS = {
    pending: 'gray',
    analyzed: 'purple', // V1.3 P0-3
    chatting: 'blue',
    interviewed: 'yellow',
    offered: 'green',
    rejected: 'red',
};

/**
 * 获取所有聊天记录
 */
async function getAllChatHistory() {
    try {
        const result = await chrome.storage.local.get({ chatHistory: [] });
        return result.chatHistory || [];
    } catch (e) {
        console.error('获取聊天记录失败:', e);
        return [];
    }
}

/**
 * 保存聊天记录（V1.3 P0-3: 增加容量管理）
 */
const MAX_RECORDS = 500;

function pruneOldRecords(history) {
    if (history.length <= MAX_RECORDS) return history;
    // 优先保留有 analysis 的记录，清理最旧的 pending 记录
    const withAnalysis = history.filter((h) => h.analysis);
    const withoutAnalysis = history.filter((h) => !h.analysis);
    const excess = history.length - MAX_RECORDS;
    if (withoutAnalysis.length >= excess) {
        return [...withAnalysis, ...withoutAnalysis.slice(excess)];
    }
    return history.slice(0, MAX_RECORDS);
}

async function saveChatHistory(history) {
    try {
        const trimmed = pruneOldRecords(history);
        await chrome.storage.local.set({ chatHistory: trimmed });
        return true;
    } catch (e) {
        console.error('保存聊天记录失败:', e);
        return false;
    }
}

/**
 * 添加或更新聊天记录
 */
async function upsertChatRecord(record) {
    const history = await getAllChatHistory();
    const now = Date.now();

    const existingIndex = history.findIndex((h) => h.id === record.id);

    if (existingIndex >= 0) {
        history[existingIndex] = {
            ...history[existingIndex],
            ...record,
            updatedAt: now,
            lastChatAt: now,
        };
    } else {
        history.unshift({
            ...record,
            status: record.status || 'pending',
            createdAt: now,
            updatedAt: now,
            lastChatAt: now,
        });
    }

    history.sort((a, b) => (b.lastChatAt || 0) - (a.lastChatAt || 0));
    return await saveChatHistory(history);
}

/**
 * 更新记录状态
 */
async function updateRecordStatus(id, status) {
    const history = await getAllChatHistory();
    const index = history.findIndex((h) => h.id === id);

    if (index >= 0) {
        history[index].status = status;
        history[index].updatedAt = Date.now();
        await saveChatHistory(history);
        return true;
    }
    return false;
}

/**
 * 删除聊天记录
 */
async function deleteChatRecord(id) {
    const history = await getAllChatHistory();
    const filtered = history.filter((h) => h.id !== id);
    return await saveChatHistory(filtered);
}

/**
 * 获取统计信息（V1.3 P0-3: 新增 analyzed + avgMatchScore）
 */
async function getChatStats() {
    const history = await getAllChatHistory();
    const withScore = history.filter((h) => h.matchScore != null);
    const avgMatchScore =
        withScore.length > 0
            ? Math.round(withScore.reduce((sum, h) => sum + h.matchScore, 0) / withScore.length)
            : 0;
    return {
        total: history.length,
        pending: history.filter((h) => h.status === 'pending').length,
        analyzed: history.filter((h) => h.status === 'analyzed').length, // V1.3 P0-3
        chatting: history.filter((h) => h.status === 'chatting').length,
        interviewed: history.filter((h) => h.status === 'interviewed').length,
        offered: history.filter((h) => h.status === 'offered').length,
        rejected: history.filter((h) => h.status === 'rejected').length,
        avgMatchScore, // V1.3 P0-3
    };
}

/**
 * 格式化时间
 */
function formatTime(timestamp) {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now - date;

    if (diff < 60000) return '刚刚';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时前`;
    if (diff < 604800000) return `${Math.floor(diff / 86400000)}天前`;

    return `${date.getMonth() + 1}/${date.getDate()}`;
}

/**
 * 加载并渲染沟通统计 + 最近记录（V1.3 P0-3: 增强搜索/筛选/统计）
 */
async function loadStatistics() {
    const filter = dom.historyFilter ? dom.historyFilter.value : 'all';
    const history = await getAllChatHistory();
    const stats = await getChatStats();

    // 更新顶部数字
    if (dom.statTotal) dom.statTotal.textContent = stats.total;
    if (dom.statAnalyzed) dom.statAnalyzed.textContent = stats.analyzed; // V1.3 P0-3
    if (dom.statChatting) dom.statChatting.textContent = stats.chatting;
    if (dom.statInterviewed) dom.statInterviewed.textContent = stats.interviewed;
    if (dom.statOffered) dom.statOffered.textContent = stats.offered;
    if (dom.statAvgMatch) dom.statAvgMatch.textContent = stats.avgMatchScore + '%'; // V1.3 P0-3

    // 渲染 7 天趋势图
    renderTrendChart(history);

    // 渲染状态分布
    renderStatusDistribution(stats, stats.total);

    // V1.3 P1-5: 渲染市场趋势洞察
    renderMarketInsights(history);

    // 渲染最近沟通列表（V1.3 P0-3: 传入搜索词和评分筛选）
    const searchText = dom.recordsSearch ? dom.recordsSearch.value.trim().toLowerCase() : '';
    const scoreFilter = getCurrentScoreFilter();
    renderRecentList(history, filter, searchText, scoreFilter);
}

/**
 * V1.3 P0-3: 获取当前评分筛选状态
 */
function getCurrentScoreFilter() {
    const activeBtn = document.querySelector(
        '.score-filter-btn[data-score][style*="var(--color-primary)"]'
    );
    if (activeBtn) return activeBtn.dataset.score;
    // fallback: 检查 background 颜色
    const btns = document.querySelectorAll('.score-filter-btn');
    for (const btn of btns) {
        if (btn.style.background && btn.style.background.includes('var(--color-primary)')) {
            return btn.dataset.score;
        }
    }
    return 'all';
}

/**
 * 渲染 7 天沟通趋势
 */
function renderTrendChart(history) {
    if (!dom.trendChart || !dom.trendLabels) return;

    const days = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(d.getDate() - i);
        d.setHours(0, 0, 0, 0);
        days.push({
            date: d,
            startMs: d.getTime(),
            endMs: d.getTime() + 86400000,
            label: `${d.getMonth() + 1}/${d.getDate()}`,
            count: 0,
        });
    }

    history.forEach((h) => {
        const ts = h.lastChatAt || h.updatedAt || h.createdAt;
        if (!ts) return;
        const day = days.find((d) => ts >= d.startMs && ts < d.endMs);
        if (day) day.count++;
    });

    const max = Math.max(1, ...days.map((d) => d.count));
    const total = days.reduce((sum, d) => sum + d.count, 0);
    if (dom.trendTotal) dom.trendTotal.textContent = `合计 ${total} 次`;

    const isToday = (d) => {
        const t = new Date();
        t.setHours(0, 0, 0, 0);
        return d.startMs === t.getTime();
    };

    dom.trendChart.innerHTML = days
        .map((d) => {
            const heightPct = d.count === 0 ? 4 : (d.count / max) * 100;
            const isActive = isToday(d);
            return `<div class="flex-1 flex flex-col items-center justify-end h-full group cursor-default">
            <div class="text-[10px] font-semibold text-gray-500 mb-0.5 opacity-0 group-hover:opacity-100 transition-opacity">${d.count > 0 ? d.count : ''}</div>
            <div class="w-full rounded-t-md transition-all ${d.count > 0 ? 'bg-gradient-to-t from-indigo-400 to-indigo-500' : 'bg-gray-100'} ${isActive ? 'ring-2 ring-indigo-300' : ''}"
                 style="height:${heightPct}%;min-height:4px;"></div>
        </div>`;
        })
        .join('');

    dom.trendLabels.innerHTML = days
        .map((d) => {
            const isToday = (() => {
                const t = new Date();
                t.setHours(0, 0, 0, 0);
                return d.startMs === t.getTime();
            })();
            return `<div class="flex-1 text-center ${isToday ? 'text-indigo-600 font-bold' : ''}">${d.label}</div>`;
        })
        .join('');
}

/**
 * 渲染状态分布
 */
function renderStatusDistribution(stats, total) {
    if (!dom.statusDistribution) return;

    const items = [
        { key: 'analyzed', label: '已分析', color: 'bg-purple-500' }, // V1.3 P0-3
        { key: 'pending', label: '待沟通', color: 'bg-gray-400' },
        { key: 'chatting', label: '沟通中', color: 'bg-blue-500' },
        { key: 'interviewed', label: '已面试', color: 'bg-yellow-500' },
        { key: 'offered', label: '已获 Offer', color: 'bg-green-500' },
        { key: 'rejected', label: '已结束', color: 'bg-red-400' },
    ];

    dom.statusDistribution.innerHTML = items
        .map((item) => {
            const count = stats[item.key] || 0;
            const pct = total === 0 ? 0 : Math.round((count / total) * 100);
            return `<div class="flex items-center gap-2 text-xs">
            <div class="w-16 shrink-0 text-gray-600 font-medium">${item.label}</div>
            <div class="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                <div class="h-full ${item.color} rounded-full transition-all duration-500" style="width:${pct}%;"></div>
            </div>
            <div class="w-12 text-right text-gray-700 font-semibold">${count} <span class="text-gray-400 font-normal">(${pct}%)</span></div>
        </div>`;
        })
        .join('');
}

/**
 * V1.3 P1-5: 渲染市场趋势洞察
 *  - 高频技能需求 TOP 10（从所有记录的 skillGaps 聚合）
 *  - 个人技能短板（从 weaknesses 聚合）
 *  - 匹配度分布（5 档柱状图）
 */
function renderMarketInsights(history) {
    const withAnalysis = history.filter((h) => h.analysis);

    // 1. 高频技能需求（skillGaps 聚合）
    const skillCount = {};
    withAnalysis.forEach((h) => {
        (h.analysis.skillGaps || []).forEach((s) => {
            if (s) skillCount[s] = (skillCount[s] || 0) + 1;
        });
    });
    const topSkills = Object.entries(skillCount)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10);
    const maxSkillCount = topSkills.length > 0 ? topSkills[0][1] : 1;

    const topSkillsEl = document.getElementById('trend-top-skills');
    if (topSkillsEl) {
        if (topSkills.length === 0) {
            topSkillsEl.innerHTML =
                '<div class="text-[10px]" style="color:var(--text-muted);">暂无数据</div>';
        } else {
            topSkillsEl.innerHTML = topSkills
                .map(([skill, count]) => {
                    const pct = Math.round((count / maxSkillCount) * 100);
                    return `<div class="flex items-center gap-2">
                    <span class="text-[10px] w-20 truncate shrink-0" style="color:var(--text-secondary);" title="${escapeHtml(skill)}">${escapeHtml(skill)}</span>
                    <div class="flex-1 h-3 rounded-full overflow-hidden" style="background:var(--color-bg-elevated);">
                        <div class="h-full rounded-full" style="width:${pct}%;background:var(--color-primary);opacity:0.7;"></div>
                    </div>
                    <span class="text-[10px] shrink-0 font-medium" style="color:var(--text-muted);">${count}</span>
                </div>`;
                })
                .join('');
        }
    }

    // 2. 个人技能短板（weaknesses 聚合）
    const weaknessCount = {};
    withAnalysis.forEach((h) => {
        (h.analysis.weaknesses || []).forEach((w) => {
            if (w) weaknessCount[w] = (weaknessCount[w] || 0) + 1;
        });
    });
    const topWeaknesses = Object.entries(weaknessCount)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8);

    const weaknessesEl = document.getElementById('trend-weaknesses');
    if (weaknessesEl) {
        if (topWeaknesses.length === 0) {
            weaknessesEl.innerHTML =
                '<span class="text-[10px]" style="color:var(--text-muted);">暂无数据</span>';
        } else {
            weaknessesEl.innerHTML = topWeaknesses
                .map(
                    ([w, count]) =>
                        `<span class="text-[10px] px-1.5 py-0.5 rounded" style="background:rgba(239,68,68,0.1);color:var(--error-color);">${escapeHtml(w)} (${count})</span>`
                )
                .join('');
        }
    }

    // 3. 匹配度分布（5 档）
    const buckets = [0, 0, 0, 0, 0]; // <60, 60-70, 70-80, 80-90, >=90
    history.forEach((h) => {
        const s = h.matchScore;
        if (s == null) return;
        if (s < 60) buckets[0]++;
        else if (s < 70) buckets[1]++;
        else if (s < 80) buckets[2]++;
        else if (s < 90) buckets[3]++;
        else buckets[4]++;
    });
    const maxBucket = Math.max(...buckets, 1);

    const scoreDistEl = document.getElementById('trend-score-dist');
    if (scoreDistEl) {
        const colors = [
            'var(--color-error)',
            'var(--color-warning)',
            'var(--color-primary)',
            'var(--color-primary)',
            'var(--color-success)',
        ];
        scoreDistEl.innerHTML = buckets
            .map((count, i) => {
                const pct = Math.round((count / maxBucket) * 100);
                return `<div class="flex-1 flex flex-col items-center justify-end">
                <span class="text-[9px] mb-0.5 font-medium" style="color:var(--text-muted);">${count || ''}</span>
                <div class="w-full rounded-t" style="height:${Math.max(pct, 4)}%;background:${colors[i]};opacity:0.7;"></div>
            </div>`;
            })
            .join('');
    }
}

/**
 * 渲染最近沟通列表（V1.3 P0-3: 增强搜索/评分筛选/详情展开）
 *
 * 设计：
 *   - 列表项用统一 .card 玻璃质感
 *   - 左侧 3px 状态色条
 *   - 状态徽章用渐变胶囊
 *   - 点击展开分析详情（自荐语/评分/技能差距/改进建议）
 *   - 操作按钮：打开/删除
 */
function renderRecentList(history, filter, searchText, scoreFilter) {
    if (!dom.historyList) return;

    // 筛选：状态
    let filtered = filter === 'all' ? history : history.filter((h) => h.status === filter);

    // 筛选：搜索
    if (searchText) {
        filtered = filtered.filter(
            (h) =>
                (h.jobTitle || '').toLowerCase().includes(searchText) ||
                (h.companyName || '').toLowerCase().includes(searchText)
        );
    }

    // 筛选：评分段（基于 matchScore 0-100）
    if (scoreFilter && scoreFilter !== 'all') {
        filtered = filtered.filter((h) => {
            const s = h.matchScore;
            if (s == null) return false;
            if (scoreFilter === 'high') return s >= 80;
            if (scoreFilter === 'mid') return s >= 60 && s < 80;
            if (scoreFilter === 'low') return s < 60;
            return true;
        });
    }

    // 倒序：按 lastChatAt 降序
    const sorted = filtered.slice().sort((a, b) => {
        const ta = a.lastChatAt || a.updatedAt || a.createdAt || 0;
        const tb = b.lastChatAt || b.updatedAt || b.createdAt || 0;
        return tb - ta;
    });

    if (sorted.length === 0) {
        const isFiltered = filter !== 'all' || searchText || (scoreFilter && scoreFilter !== 'all');
        dom.historyList.innerHTML = `
            <div class="text-center py-10">
                <div class="w-20 h-20 mx-auto mb-4 rounded-2xl flex items-center justify-center" style="background:linear-gradient(135deg,#f1f5f9 0%,#e2e8f0 100%);">
                    <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" style="color:#cbd5e1;">
                        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
                    </svg>
                </div>
                <p class="text-sm mb-1" style="color:var(--text-secondary);">${isFiltered ? '暂无符合条件的记录' : '还没有分析记录'}</p>
                <p class="text-xs" style="color:var(--text-muted);">${isFiltered ? '试试调整筛选条件' : '分析岗位后会自动记录'}</p>
            </div>`;
        return;
    }

    dom.historyList.innerHTML = sorted
        .slice(0, 30)
        .map((record) => {
            const status = record.status || 'pending';
            const jobTitle = escapeHtml(record.jobTitle || '未知岗位');
            const company = escapeHtml(record.companyName || '');
            const salary = record.salary ? escapeHtml(record.salary) : '';
            const statusLabel = STATUS_LABELS[status] || '未知';
            const ts = record.lastChatAt || record.updatedAt || record.createdAt;
            const timeText = ts ? formatTime(ts) : '—';
            const matchScore = record.matchScore || record.score || '';
            const hasUrl = !!record.url;
            const hasAnalysis = !!record.analysis;

            // V1.3 P0-3: 分析详情区域
            const analysisDetail = hasAnalysis ? buildAnalysisDetailHtml(record.analysis) : '';

            return `
            <div class="history-item status-${status}" data-id="${record.id}">
                <!-- 第 1 行：岗位 + 状态徽章 -->
                <div class="flex items-start justify-between gap-2 mb-1.5">
                    <div class="flex-1 min-w-0">
                        <div class="font-semibold text-[13px] truncate" style="color:var(--text-primary);">${jobTitle}</div>
                        <div class="text-[11px] mt-0.5 truncate" style="color:var(--text-muted);">
                            ${company}${company && salary ? ' · ' : ''}${salary}
                        </div>
                    </div>
                    <span class="status-badge ${status}">${statusLabel}</span>
                </div>
                <!-- 第 2 行：时间 + 匹配度 + 展开按钮 -->
                <div class="flex items-center gap-1.5 mb-2 text-[11px]" style="color:var(--text-muted);">
                    <span>${timeText}</span>
                    ${matchScore ? `<span class="match-score">⚡ ${matchScore}%</span>` : ''}
                    ${hasAnalysis ? `<button class="btn-toggle-detail ml-auto text-[10px] font-medium transition-colors" style="color:var(--color-primary);" data-id="${record.id}">查看详情 ▾</button>` : ''}
                </div>
                <!-- 第 3 行：状态下拉 + 操作按钮 -->
                <div class="flex gap-1.5">
                    <select class="status-select flex-1" data-id="${record.id}" aria-label="修改状态">
                        <option value="analyzed" ${status === 'analyzed' ? 'selected' : ''}>已分析</option>
                        <option value="pending" ${status === 'pending' ? 'selected' : ''}>待沟通</option>
                        <option value="chatting" ${status === 'chatting' ? 'selected' : ''}>沟通中</option>
                        <option value="interviewed" ${status === 'interviewed' ? 'selected' : ''}>已面试</option>
                        <option value="offered" ${status === 'offered' ? 'selected' : ''}>已获Offer</option>
                        <option value="rejected" ${status === 'rejected' ? 'selected' : ''}>已结束</option>
                    </select>
                    <button class="btn-icon btn-open" data-url="${escapeHtml(record.url || '')}" ${hasUrl ? '' : 'disabled style="opacity:.4;cursor:not-allowed;"'}>
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
                        打开
                    </button>
                    <button class="btn-icon btn-delete" data-id="${record.id}" aria-label="删除记录">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-2 14a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>
                        删除
                    </button>
                </div>
                <!-- V1.3 P0-3: 分析详情（默认隐藏） -->
                ${hasAnalysis ? `<div class="analysis-detail hidden mt-3 pt-3" style="border-top:1px solid var(--border);" data-detail-id="${record.id}">${analysisDetail}</div>` : ''}
            </div>`;
        })
        .join('');

    // 绑定事件
    dom.historyList.querySelectorAll('.status-select').forEach((select) => {
        select.addEventListener('change', async (e) => {
            const id = e.target.dataset.id;
            const status = e.target.value;
            await updateRecordStatus(id, status);
            showToast(`状态已更新为「${STATUS_LABELS[status] || status}」`);
            loadStatistics();
        });
    });

    dom.historyList.querySelectorAll('.btn-open').forEach((btn) => {
        btn.addEventListener('click', (e) => {
            const url = e.currentTarget.dataset.url;
            if (!url || e.currentTarget.disabled) return;
            chrome.tabs.create({ url });
        });
    });

    dom.historyList.querySelectorAll('.btn-delete').forEach((btn) => {
        btn.addEventListener('click', async (e) => {
            const id = e.currentTarget.dataset.id;
            const record = history.find((h) => h.id === id);
            const title = record ? record.jobTitle || '未知岗位' : '该记录';
            const ok = window.confirm(`确定删除「${title}」的记录吗？\n删除后无法恢复。`);
            if (!ok) return;
            await deleteChatRecord(id);
            showToast('已删除');
            loadStatistics();
        });
    });

    // V1.3 P0-3: 详情展开/收起
    dom.historyList.querySelectorAll('.btn-toggle-detail').forEach((btn) => {
        btn.addEventListener('click', (e) => {
            const id = e.currentTarget.dataset.id;
            const detail = dom.historyList.querySelector(`[data-detail-id="${id}"]`);
            if (!detail) return;
            const isHidden = detail.classList.contains('hidden');
            detail.classList.toggle('hidden');
            e.currentTarget.textContent = isHidden ? '收起详情 ▴' : '查看详情 ▾';
        });
    });

    // V1.3 P0-3: 复制自荐语
    dom.historyList.querySelectorAll('.btn-copy-intro').forEach((btn) => {
        btn.addEventListener('click', (e) => {
            const text = e.currentTarget.dataset.intro || '';
            if (!text) return;
            navigator.clipboard
                .writeText(text)
                .then(() => {
                    showToast('自荐语已复制');
                })
                .catch(() => {
                    showToast('复制失败', 'error');
                });
        });
    });
}

/**
 * V1.3 P0-3: 构建分析详情 HTML
 */
function buildAnalysisDetailHtml(analysis) {
    const selfIntro = escapeHtml(analysis.selfIntro || '');
    const grade = analysis.grade || '';
    const overallScore = analysis.overallScore || 0;
    const dims = analysis.dimensionScores || {};
    const skillGaps = analysis.skillGaps || [];
    const improvements = analysis.improvements || [];
    const weaknesses = analysis.weaknesses || [];
    const interviewPrep = analysis.interviewPrep || [];

    let html = '';

    // 自荐语
    if (selfIntro) {
        html += `<div class="mb-2.5">
            <div class="text-[10px] font-semibold mb-1" style="color:var(--text-muted);">自荐语</div>
            <div class="text-xs leading-relaxed p-2 rounded-lg" style="background:var(--color-bg-elevated);color:var(--text-secondary);">${selfIntro.length > 150 ? selfIntro.slice(0, 150) + '...' : selfIntro}</div>
            <button class="btn-copy-intro text-[10px] mt-1 font-medium transition-colors" style="color:var(--color-primary);" data-intro="${selfIntro.replace(/"/g, '&quot;')}">复制自荐语</button>
        </div>`;
    }

    // 评分
    if (grade || overallScore) {
        html += `<div class="mb-2.5">
            <div class="text-[10px] font-semibold mb-1" style="color:var(--text-muted);">评分</div>
            <div class="flex items-center gap-2 text-xs">
                <span class="font-bold" style="color:var(--color-primary);">${grade} · ${overallScore}/5</span>
                ${dims.naturalness != null ? `<span style="color:var(--text-muted);">自然${dims.naturalness} | 针对${dims.relevance || dims.targeted || '-'} | 量化${dims.quantifiability || '-'} | 钩子${dims.hook || '-'}</span>` : ''}
            </div>
        </div>`;
    }

    // 技能差距
    if (skillGaps.length > 0) {
        html += `<div class="mb-2.5">
            <div class="text-[10px] font-semibold mb-1" style="color:var(--error-color);">技能差距</div>
            <div class="flex flex-wrap gap-1">${skillGaps.map((g) => `<span class="text-[10px] px-1.5 py-0.5 rounded" style="background:rgba(239,68,68,0.1);color:var(--error-color);">${escapeHtml(g)}</span>`).join('')}</div>
        </div>`;
    }

    // 改进建议
    if (improvements.length > 0) {
        const validImprov = improvements.filter((i) => i);
        if (validImprov.length > 0) {
            html += `<div class="mb-2.5">
                <div class="text-[10px] font-semibold mb-1" style="color:var(--color-warning);">改进建议</div>
                <ul class="text-[11px] space-y-0.5" style="color:var(--text-secondary);">${validImprov.map((i) => `<li>· ${escapeHtml(i)}</li>`).join('')}</ul>
            </div>`;
        }
    }

    // 技能不足
    if (weaknesses.length > 0) {
        html += `<div class="mb-2.5">
            <div class="text-[10px] font-semibold mb-1" style="color:var(--error-color);">技能不足</div>
            <div class="flex flex-wrap gap-1">${weaknesses.map((w) => `<span class="text-[10px] px-1.5 py-0.5 rounded" style="background:rgba(239,68,68,0.1);color:var(--error-color);">${escapeHtml(w)}</span>`).join('')}</div>
        </div>`;
    }

    // 面试准备
    if (interviewPrep.length > 0) {
        html += `<div class="mb-1">
            <div class="text-[10px] font-semibold mb-1" style="color:var(--color-warning);">面试准备</div>
            <div class="flex flex-wrap gap-1">${interviewPrep.map((p) => `<span class="text-[10px] px-1.5 py-0.5 rounded" style="background:rgba(245,158,11,0.1);color:var(--color-warning);">${escapeHtml(p)}</span>`).join('')}</div>
        </div>`;
    }

    if (!html) {
        html = `<div class="text-xs" style="color:var(--text-muted);">暂无分析详情</div>`;
    }

    return html;
}

// 筛选器事件
if (dom.historyFilter) {
    dom.historyFilter.addEventListener('change', loadStatistics);
}

// V1.3 P0-3: 搜索框事件（防抖 300ms）
if (dom.recordsSearch) {
    let searchTimer = null;
    dom.recordsSearch.addEventListener('input', () => {
        clearTimeout(searchTimer);
        searchTimer = setTimeout(loadStatistics, 300);
    });
}

// V1.3 P0-3: 评分筛选按钮事件
document.querySelectorAll('.score-filter-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
        // 更新按钮样式
        document.querySelectorAll('.score-filter-btn').forEach((b) => {
            b.style.background = 'var(--color-bg-elevated)';
            b.style.color = 'var(--text-muted)';
        });
        btn.style.background = 'var(--color-primary)';
        btn.style.color = '#fff';
        loadStatistics();
    });
});

// 清空按钮
if (dom.btnClearHistory) {
    dom.btnClearHistory.addEventListener('click', async () => {
        if (confirm('确定要清空所有沟通记录吗？')) {
            await saveChatHistory([]);
            showToast('已清空');
            loadStatistics();
        }
    });
}

/**
 * V1.3 P0-4: 导出分析记录为 CSV
 *  - 零依赖，Excel 可直接打开
 *  - 导出当前筛选结果
 *  - BOM 头确保中文正确显示
 */
async function exportRecordsToCSV() {
    const history = await getAllChatHistory();
    const filter = dom.historyFilter ? dom.historyFilter.value : 'all';
    const searchText = dom.recordsSearch ? dom.recordsSearch.value.trim().toLowerCase() : '';
    const scoreFilter = getCurrentScoreFilter();

    // 复用筛选逻辑
    let filtered = filter === 'all' ? history : history.filter((h) => h.status === filter);
    if (searchText) {
        filtered = filtered.filter(
            (h) =>
                (h.jobTitle || '').toLowerCase().includes(searchText) ||
                (h.companyName || '').toLowerCase().includes(searchText)
        );
    }
    if (scoreFilter && scoreFilter !== 'all') {
        filtered = filtered.filter((h) => {
            const s = h.matchScore;
            if (s == null) return false;
            if (scoreFilter === 'high') return s >= 80;
            if (scoreFilter === 'mid') return s >= 60 && s < 80;
            if (scoreFilter === 'low') return s < 60;
            return true;
        });
    }

    if (filtered.length === 0) {
        showToast('没有可导出的记录', 'error');
        return;
    }

    // CSV 表头
    const headers = [
        '岗位名称',
        '公司名称',
        '薪资',
        '匹配度',
        '评级',
        '总评分',
        '状态',
        '自荐语',
        '技能差距',
        '改进建议',
        '面试准备',
        '分析时间',
        '页面链接',
    ];

    // CSV 行
    const rows = filtered.map((record) => {
        const a = record.analysis || {};
        const analyzedAt = a.analyzedAt ? new Date(a.analyzedAt).toLocaleString('zh-CN') : '';
        const statusLabel = STATUS_LABELS[record.status] || record.status || '';
        const improvements = (a.improvements || []).filter((i) => i).join('; ');
        return [
            csvEscape(record.jobTitle || ''),
            csvEscape(record.companyName || ''),
            csvEscape(record.salary || ''),
            record.matchScore != null ? record.matchScore + '%' : '',
            csvEscape(a.grade || ''),
            a.overallScore || '',
            csvEscape(statusLabel),
            csvEscape(a.selfIntro || ''),
            csvEscape((a.skillGaps || []).join('; ')),
            csvEscape(improvements),
            csvEscape((a.interviewPrep || []).join('; ')),
            csvEscape(analyzedAt),
            csvEscape(record.url || ''),
        ].join(',');
    });

    // BOM + CSV 内容
    const bom = '\uFEFF';
    const csv = bom + headers.join(',') + '\n' + rows.join('\n');

    // 下载
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const filename = `boss-assistant-records-${date}.csv`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);

    showToast(`已导出 ${filtered.length} 条记录`);
}

/**
 * CSV 字段转义：包含逗号/引号/换行时用双引号包裹
 */
function csvEscape(str) {
    if (!str) return '';
    const s = String(str);
    if (s.includes(',') || s.includes('"') || s.includes('\n') || s.includes('\r')) {
        return '"' + s.replace(/"/g, '""') + '"';
    }
    return s;
}

// V1.3 P0-4: 导出按钮
const btnExportCSV = document.getElementById('btn-export-csv');
if (btnExportCSV) {
    btnExportCSV.addEventListener('click', exportRecordsToCSV);
}

// V1.3 P1-4: 在线浏览记录网页
const btnOpenRecordsPage = document.getElementById('btn-open-records-page');
if (btnOpenRecordsPage) {
    btnOpenRecordsPage.addEventListener('click', () => {
        const url = chrome.runtime.getURL('records-page.html');
        chrome.tabs.create({ url });
    });
}

// ============================================================
//  V1.3 P0-2: 列表页批量分析
// ============================================================

const batchState = {
    phase: 'idle', // idle | fetching | selecting | analyzing | done
    jobs: [], // 抓取到的岗位列表
    selectedIds: new Set(), // 选中的岗位 ID
    results: [], // 分析结果
    currentIndex: 0, // 当前分析到第几个
    aborted: false, // 是否被中断
};

// DOM 引用
const batchDom = {
    btnFetchList: document.getElementById('btn-fetch-list'),
    jobList: document.getElementById('batch-job-list'),
    batchCount: document.getElementById('batch-count'),
    batchItems: document.getElementById('batch-items'),
    selectedCount: document.getElementById('batch-selected-count'),
    btnSelectAll: document.getElementById('btn-select-all'),
    btnSelectNone: document.getElementById('btn-select-none'),
    btnStartBatch: document.getElementById('btn-start-batch'),
    progress: document.getElementById('batch-progress'),
    progressText: document.getElementById('batch-progress-text'),
    progressBar: document.getElementById('batch-progress-bar'),
    currentJob: document.getElementById('batch-current-job'),
    btnStopBatch: document.getElementById('btn-stop-batch'),
    results: document.getElementById('batch-results'),
    resultItems: document.getElementById('batch-result-items'),
    btnExportBatch: document.getElementById('btn-export-batch'),
};

// 抓取列表
if (batchDom.btnFetchList) {
    batchDom.btnFetchList.addEventListener('click', async () => {
        batchDom.btnFetchList.disabled = true;
        batchDom.btnFetchList.textContent = '正在抓取...';
        try {
            const response = await new Promise((resolve) => {
                chrome.runtime.sendMessage({ action: 'fetchJobList' }, (res) => {
                    if (chrome.runtime.lastError) {
                        resolve({ ok: false, error: chrome.runtime.lastError.message });
                    } else {
                        resolve(res || { ok: false, error: '无响应' });
                    }
                });
            });

            if (!response.ok) {
                showToast(response.error || '抓取失败', 'error');
                return;
            }

            batchState.jobs = response.jobs || [];
            batchState.selectedIds = new Set();
            batchState.results = [];
            batchState.phase = 'selecting';

            // 渲染岗位列表
            renderBatchJobList();
            batchDom.jobList.classList.remove('hidden');
            batchDom.progress.classList.add('hidden');
            batchDom.results.classList.add('hidden');

            showToast(`已发现 ${batchState.jobs.length} 个岗位`);
        } finally {
            batchDom.btnFetchList.disabled = false;
            batchDom.btnFetchList.textContent = '抓取当前列表页岗位';
        }
    });
}

function renderBatchJobList() {
    if (!batchDom.batchItems) return;
    batchDom.batchCount.textContent = batchState.jobs.length;

    batchDom.batchItems.innerHTML = batchState.jobs
        .map((job, i) => {
            const checked = batchState.selectedIds.has(job.id) ? 'checked' : '';
            return `<label class="flex items-center gap-2 p-2 rounded-lg cursor-pointer transition-all hover:bg-gray-50" style="font-size:12px;">
            <input type="checkbox" class="batch-checkbox shrink-0" data-id="${job.id}" ${checked} />
            <span class="flex-1 min-w-0 truncate" style="color:var(--text-primary);">${escapeHtml(job.title)}</span>
            <span class="text-[10px] shrink-0" style="color:var(--text-muted);">${escapeHtml(job.company || '')}</span>
            ${job.salary ? `<span class="text-[10px] shrink-0 font-medium" style="color:var(--color-primary);">${escapeHtml(job.salary)}</span>` : ''}
        </label>`;
        })
        .join('');

    // 绑定 checkbox 事件
    batchDom.batchItems.querySelectorAll('.batch-checkbox').forEach((cb) => {
        cb.addEventListener('change', (e) => {
            const id = e.target.dataset.id;
            if (e.target.checked) {
                batchState.selectedIds.add(id);
            } else {
                batchState.selectedIds.delete(id);
            }
            updateSelectedCount();
        });
    });

    updateSelectedCount();
}

function updateSelectedCount() {
    if (batchDom.selectedCount) {
        batchDom.selectedCount.textContent = batchState.selectedIds.size;
    }
    if (batchDom.btnStartBatch) {
        batchDom.btnStartBatch.textContent = `开始分析 (${batchState.selectedIds.size}个岗位)`;
        batchDom.btnStartBatch.disabled = batchState.selectedIds.size === 0;
    }
}

// 全选/全不选
if (batchDom.btnSelectAll) {
    batchDom.btnSelectAll.addEventListener('click', () => {
        batchState.jobs.forEach((j) => batchState.selectedIds.add(j.id));
        batchDom.batchItems
            .querySelectorAll('.batch-checkbox')
            .forEach((cb) => (cb.checked = true));
        updateSelectedCount();
    });
}
if (batchDom.btnSelectNone) {
    batchDom.btnSelectNone.addEventListener('click', () => {
        batchState.selectedIds.clear();
        batchDom.batchItems
            .querySelectorAll('.batch-checkbox')
            .forEach((cb) => (cb.checked = false));
        updateSelectedCount();
    });
}

// 开始批量分析
if (batchDom.btnStartBatch) {
    batchDom.btnStartBatch.addEventListener('click', startBatchAnalysis);
}

async function startBatchAnalysis() {
    const selectedJobs = batchState.jobs.filter((j) => batchState.selectedIds.has(j.id));
    if (selectedJobs.length === 0) return;

    batchState.phase = 'analyzing';
    batchState.aborted = false;
    batchState.results = [];
    batchState.currentIndex = 0;

    // 显示进度
    batchDom.progress.classList.remove('hidden');
    batchDom.results.classList.add('hidden');
    batchDom.btnStartBatch.disabled = true;

    const config = await getUserConfig();
    if (!config?.apiKey) {
        showToast('请先配置 API Key', 'error');
        batchState.phase = 'selecting';
        batchDom.btnStartBatch.disabled = false;
        return;
    }

    for (let i = 0; i < selectedJobs.length; i++) {
        if (batchState.aborted) break;

        const job = selectedJobs[i];
        batchState.currentIndex = i + 1;

        // 更新进度
        const pct = Math.round((i / selectedJobs.length) * 100);
        if (batchDom.progressBar) batchDom.progressBar.style.width = pct + '%';
        if (batchDom.progressText)
            batchDom.progressText.textContent = `${i + 1}/${selectedJobs.length}`;
        if (batchDom.currentJob) batchDom.currentJob.textContent = `正在分析：${job.title}`;

        try {
            // 1. 抓取 JD（如果有 URL）
            let jdText = '';
            if (job.url) {
                const jdResult = await new Promise((resolve) => {
                    chrome.runtime.sendMessage({ action: 'fetchJd' }, (res) => {
                        resolve(res || { ok: false });
                    });
                });
                if (jdResult.ok) jdText = jdResult.text || '';
            }

            // 2. 调用 AI 分析
            const prompt = buildBatchAnalysisPrompt(job, jdText);
            const aiResult = await callAiApi(config, prompt);

            if (aiResult.ok) {
                batchState.results.push({
                    job,
                    ok: true,
                    result: aiResult.text,
                });
            } else {
                batchState.results.push({
                    job,
                    ok: false,
                    error: aiResult.error || 'AI 分析失败',
                });
            }
        } catch (err) {
            batchState.results.push({
                job,
                ok: false,
                error: err.message || '未知错误',
            });
        }

        // 间隔 1 秒，避免 API 限流
        if (i < selectedJobs.length - 1 && !batchState.aborted) {
            await new Promise((r) => setTimeout(r, 1000));
        }
    }

    // 完成
    batchState.phase = 'done';
    if (batchDom.progressBar) batchDom.progressBar.style.width = '100%';
    if (batchDom.currentJob)
        batchDom.currentJob.textContent = batchState.aborted ? '已停止' : '分析完成';
    batchDom.btnStartBatch.disabled = false;

    // 渲染结果
    renderBatchResults();
    batchDom.results.classList.remove('hidden');

    showToast(
        batchState.aborted ? '批量分析已停止' : `批量分析完成，${batchState.results.length} 条结果`
    );
}

// 停止分析
if (batchDom.btnStopBatch) {
    batchDom.btnStopBatch.addEventListener('click', () => {
        batchState.aborted = true;
        showToast('正在停止...');
    });
}

function renderBatchResults() {
    if (!batchDom.resultItems) return;

    batchDom.resultItems.innerHTML = batchState.results
        .map((r) => {
            if (r.ok) {
                // 简单解析 AI 结果
                const text = r.result || '';
                const matchScore = text.match(/匹配度[：:]\s*(\d+)/)?.[1] || '';
                const grade = text.match(/评级[：:]\s*([A-F])/)?.[1] || '';
                return `<div class="card p-2.5">
                <div class="flex items-center justify-between gap-2">
                    <span class="text-xs font-medium truncate" style="color:var(--text-primary);">${escapeHtml(r.job.title)}</span>
                    <div class="flex items-center gap-1.5 shrink-0">
                        ${matchScore ? `<span class="text-[10px] font-bold" style="color:var(--color-primary);">⚡${matchScore}%</span>` : ''}
                        ${grade ? `<span class="text-[10px] px-1.5 py-0.5 rounded" style="background:var(--gradient-purple-soft);color:var(--color-primary);">${grade}</span>` : ''}
                    </div>
                </div>
                <div class="text-[10px] mt-0.5 truncate" style="color:var(--text-muted);">${escapeHtml(r.job.company || '')}${r.job.salary ? ' · ' + escapeHtml(r.job.salary) : ''}</div>
            </div>`;
            } else {
                return `<div class="card p-2.5" style="border-color:var(--error-color);">
                <div class="flex items-center justify-between gap-2">
                    <span class="text-xs font-medium truncate" style="color:var(--text-primary);">${escapeHtml(r.job.title)}</span>
                    <span class="text-[10px]" style="color:var(--error-color);">❌ 失败</span>
                </div>
                <div class="text-[10px] mt-0.5" style="color:var(--text-muted);">${escapeHtml(r.error || '')}</div>
            </div>`;
            }
        })
        .join('');
}

/**
 * V1.3 P0-2: 构建批量分析 prompt
 */
function buildBatchAnalysisPrompt(job, jdText) {
    const resumeSummary = dom.resumeSummary?.textContent || '';
    const parts = [
        '请分析以下岗位与我的匹配度，并生成自荐语。',
        '',
        `岗位：${job.title}`,
        `公司：${job.company || '未知'}`,
        `薪资：${job.salary || '未知'}`,
    ];
    if (jdText) {
        parts.push('', '岗位描述：', jdText.slice(0, 2000));
    }
    if (resumeSummary) {
        parts.push('', '我的简历摘要：', resumeSummary.slice(0, 1000));
    }
    parts.push('', '请输出：1.匹配度(0-100) 2.评级(A-F) 3.自荐语(150字内) 4.技能差距');
    return parts.join('\n');
}

/**
 * V1.3 P0-2: 批量分析复用现有 getUserConfig() 和 callAiApi()
 */

// 导出批量结果 CSV
if (batchDom.btnExportBatch) {
    batchDom.btnExportBatch.addEventListener('click', () => {
        if (batchState.results.length === 0) {
            showToast('没有可导出的结果', 'error');
            return;
        }

        const headers = [
            '岗位名称',
            '公司名称',
            '薪资',
            '匹配度',
            '评级',
            '状态',
            '自荐语',
            '错误信息',
        ];
        const rows = batchState.results.map((r) => {
            if (r.ok) {
                const text = r.result || '';
                const matchScore = text.match(/匹配度[：:]\s*(\d+)/)?.[1] || '';
                const grade = text.match(/评级[：:]\s*([A-F])/)?.[1] || '';
                const introMatch = text.match(/自荐语[：:]\s*([\s\S]+?)(?=\n\d\.|\n技能差距|$)/);
                const intro = introMatch ? introMatch[1].trim() : '';
                return [
                    csvEscape(r.job.title),
                    csvEscape(r.job.company || ''),
                    csvEscape(r.job.salary || ''),
                    matchScore ? matchScore + '%' : '',
                    grade,
                    '成功',
                    csvEscape(intro),
                    '',
                ].join(',');
            } else {
                return [
                    csvEscape(r.job.title),
                    csvEscape(r.job.company || ''),
                    csvEscape(r.job.salary || ''),
                    '',
                    '',
                    '失败',
                    '',
                    csvEscape(r.error || ''),
                ].join(',');
            }
        });

        const bom = '\uFEFF';
        const csv = bom + headers.join(',') + '\n' + rows.join('\n');
        const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
        const filename = `boss-assistant-batch-${date}.csv`;
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);

        showToast(`已导出 ${batchState.results.length} 条结果`);
    });
}

// ============================================================
//  初始化
// ============================================================

async function init() {
    // 暴露 promptUI 给 switchTab 调用
    window.promptUI = {
        renderPrompts: async () => {
            await initPromptUI();
        },
    };

    await checkCurrentPage();
    switchTab('analysis'); // V1.3 P0-1：旧 'match' → 新 'analysis'
    // 异步预热 promptUI（不阻塞 UI）
    initPromptUI().catch((e) => console.warn('[init] promptUI 预热失败', e));

    // V1.3 P0-2 T1.4: EventBus 订阅
    EventBus.on('analysis:complete', (data) => {
        setTabBadge('diagnosis', 1);
        if (typeof renderDiagnosisCenter === 'function') renderDiagnosisCenter(data);
    });
    EventBus.on('record:saved', () => {
        setTabBadge('records', 1);
    });

    // 🔄 监听 storage 变化：用户在设置页保存后，自动刷新状态
    chrome.storage.onChanged.addListener((changes, area) => {
        // 配置分散在 sync（API）和 local（简历），两个区域都要监听
        if (area !== 'sync' && area !== 'local') return;
        // 只关心这几个键
        const watched = ['apiKey', 'apiUrl', 'modelName', 'apiType', 'resume'];
        const hit = Object.keys(changes).some((k) => watched.includes(k));
        if (!hit) return;
        console.log('[sidepanel] storage 变更，自动刷新配置状态', area, Object.keys(changes));
        // 重新检测设置状态（更新 setupBanner + 步骤指示等）
        checkSetupStatus();
        // 重新检测当前页面（提示用户可以抓取）
        checkCurrentPage();
    });

    // 🔄 窗口重新聚焦时也刷新一次（防止设置页跨 tab 改动未触发 onChanged）
    window.addEventListener('focus', () => {
        checkSetupStatus();
    });
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden) {
            checkSetupStatus();
        }
    });
}

init();
