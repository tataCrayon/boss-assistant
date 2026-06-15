/**
 * state-ui.js - AI 触点 7 状态机（V1.3 P0-2 全面 UI 优化）
 *
 * 7 个状态（按 UX 7 States 模式 + AI 特定场景）：
 *   1. idle       - 初始 / 静默（无操作）
 *   2. loading    - 加载中（spinner）
 *   3. streaming  - 流式生成中（带光标 ▋ 的实时文字）
 *   4. success    - 成功（正常展示）
 *   5. error      - 错误（红边框 + retry 按钮）
 *   6. partial    - 部分完成（虚线边框 + continue 按钮）
 *   7. uncertain  - 不确定（琥珀徽章 + verify 按钮）
 *   8. empty      - 空状态（提示 + 行动建议）
 *   9. disabled   - 禁用（灰色 + cursor: not-allowed）
 *
 * 设计原则：
 *   - 单一 API：setState(el, state, opts)
 *   - 复用现有 data-state 属性（不破坏 notify.js 的 setButtonState）
 *   - 状态切换时同时设置 ARIA 属性（role + aria-live + aria-busy）
 *   - 不在 JS 里写硬编码颜色，className 引用 components.css
 *
 * 6 个触点接入（按 SPEC §4.2.3）：
 *   - 自荐语、4 维度评分、JD 摘要、技能差距、面试准备、便利贴列表
 *
 * 用法：
 *   setState(recommendEl, 'loading', { text: '生成中…' });
 *   setState(recommendEl, 'streaming', { text: '我有 5 年...' });
 *   setState(recommendEl, 'success', { data: '...', onRetry: fn });
 *   setState(recommendEl, 'error', { message: 'AI 失败', onRetry: fn });
 *   setState(recommendEl, 'empty', { suggestions: ['先抓取 JD', '试试 Demo'] });
 */

// ============================================================
//  状态 → CSS class / ARIA 映射
// ============================================================
const STATE_CONFIG = {
    idle: {
        className: 'state-idle',
        aria: { 'aria-busy': 'false' },
        role: null,
    },
    loading: {
        className: 'state-loading',
        aria: { 'aria-busy': 'true' },
        role: 'status',
        live: 'polite',
    },
    streaming: {
        className: 'state-streaming',
        aria: { 'aria-busy': 'true' },
        role: 'log',
        live: 'polite',
    },
    success: {
        className: 'state-success',
        aria: { 'aria-busy': 'false' },
        role: 'region',
    },
    error: {
        className: 'state-error',
        aria: { 'aria-busy': 'false' },
        role: 'alert',
        live: 'assertive',
    },
    partial: {
        className: 'state-partial',
        aria: { 'aria-busy': 'false' },
        role: 'status',
        live: 'polite',
    },
    uncertain: {
        className: 'state-uncertain',
        aria: { 'aria-busy': 'false' },
        role: 'status',
        live: 'polite',
    },
    empty: {
        className: 'state-empty',
        aria: { 'aria-busy': 'false' },
        role: 'status',
        live: 'polite',
    },
    disabled: {
        className: 'state-disabled',
        aria: { 'aria-busy': 'false', 'aria-disabled': 'true' },
        role: null,
    },
};

// ============================================================
//  核心 API
// ============================================================

/**
 * 设置 AI 触点状态
 * @param {HTMLElement} el - 目标元素（容器，不是按钮）
 * @param {string} newState - 7 状态之一
 * @param {Object} opts - 可选配置
 * @param {string} opts.text - loading/streaming/partial 时的文字
 * @param {string} opts.message - error 时的错误信息
 * @param {Function} opts.onRetry - error 时的重试回调
 * @param {Function} opts.onContinue - partial 时的继续回调
 * @param {Function} opts.onVerify - uncertain 时的核验回调
 * @param {string[]} opts.suggestions - empty 时的行动建议
 */
function setState(el, newState, opts = {}) {
    if (!el) {
        console.warn('[state-ui] setState: element is null');
        return;
    }
    const validStates = Object.keys(STATE_CONFIG);
    if (!validStates.includes(newState)) {
        console.warn(`[state-ui] unknown state: ${newState}, expected: ${validStates.join(', ')}`);
        return;
    }

    const config = STATE_CONFIG[newState];

    // 1. 清除所有状态 class
    validStates.forEach((s) => el.classList.remove(STATE_CONFIG[s].className));

    // 2. 添加新状态 class
    el.classList.add(config.className);

    // 3. 设置 ARIA 属性
    if (config.role) el.setAttribute('role', config.role);
    else el.removeAttribute('role');

    if (config.aria) {
        Object.entries(config.aria).forEach(([key, val]) => el.setAttribute(key, val));
    }
    if (config.live) {
        el.setAttribute('aria-live', config.live);
        el.setAttribute('aria-atomic', 'true');
    } else {
        el.removeAttribute('aria-live');
        el.removeAttribute('aria-atomic');
    }

    // 4. 渲染状态内容（loading spinner / error message / empty suggestions）
    renderStateContent(el, newState, opts);
}

// ============================================================
//  内部：渲染状态内容
// ============================================================
function renderStateContent(el, state, opts) {
    // 保留用户原有内容（data-state-content），避免覆盖业务数据
    const existingContent = el.querySelector('[data-state-content]');
    if (existingContent) existingContent.remove();

    const content = document.createElement('div');
    content.setAttribute('data-state-content', state);
    content.className = 'state-content';

    switch (state) {
        case 'loading':
            content.innerHTML = `
                <div class="state-loading-inner flex items-center gap-2">
                    <span class="spinner-mini" aria-hidden="true"></span>
                    <span class="text-sm">${escapeHtml(opts.text || '加载中…')}</span>
                </div>
            `;
            break;
        case 'streaming':
            content.innerHTML = `
                <div class="state-streaming-inner">
                    <span class="text-sm">${escapeHtml(opts.text || '')}<span class="streaming-cursor" aria-hidden="true">▋</span></span>
                </div>
            `;
            break;
        case 'error': {
            const retryBtn = opts.onRetry
                ? `<button type="button" class="state-retry-btn" data-state-action="retry">重试</button>`
                : '';
            content.innerHTML = `
                <div class="state-error-inner p-3 rounded-lg" style="background:var(--color-error-subtle);border:1px solid var(--color-error);color:var(--color-error);">
                    <p class="text-sm font-semibold flex items-center gap-1.5">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                        ${escapeHtml(opts.message || '出错了')}
                    </p>
                    ${retryBtn}
                </div>
            `;
            break;
        }
        case 'partial': {
            const continueBtn = opts.onContinue
                ? `<button type="button" class="state-continue-btn" data-state-action="continue">继续生成</button>`
                : '';
            content.innerHTML = `
                <div class="state-partial-inner p-3 rounded-lg" style="background:var(--color-warning-subtle);border:1px dashed var(--color-warning);">
                    <p class="text-sm">${escapeHtml(opts.text || '回答被截断')}</p>
                    ${continueBtn}
                </div>
            `;
            break;
        }
        case 'uncertain': {
            const verifyBtn = opts.onVerify
                ? `<button type="button" class="state-verify-btn" data-state-action="verify">核验</button>`
                : '';
            content.innerHTML = `
                <div class="state-uncertain-inner p-3 rounded-lg" style="background:var(--color-warning-subtle);border:1px solid var(--color-warning);">
                    <p class="text-sm flex items-center gap-1.5">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                        仅供参考 · ${escapeHtml(opts.text || '置信度较低')}
                    </p>
                    ${verifyBtn}
                </div>
            `;
            break;
        }
        case 'empty': {
            const suggestionsHtml = (opts.suggestions || [])
                .map(
                    (s) =>
                        `<button type="button" class="state-suggestion-btn">${escapeHtml(s)}</button>`
                )
                .join(' ');
            content.innerHTML = `
                <div class="state-empty-inner text-center py-6">
                    <p class="text-sm mb-2" style="color:var(--color-text-muted);">${escapeHtml(opts.text || '还没有内容')}</p>
                    ${suggestionsHtml ? `<div class="flex flex-wrap gap-2 justify-center">${suggestionsHtml}</div>` : ''}
                </div>
            `;
            break;
        }
        case 'disabled':
            // 不渲染额外内容，只加 class 控制样式
            break;
        case 'idle':
        case 'success':
        default:
            // 不渲染额外内容（业务内容由调用方自己渲染）
            return;
    }

    el.appendChild(content);

    // 绑定 action 回调
    if (state === 'error' && opts.onRetry) {
        el.querySelector('[data-state-action="retry"]')?.addEventListener('click', opts.onRetry);
    }
    if (state === 'partial' && opts.onContinue) {
        el.querySelector('[data-state-action="continue"]')?.addEventListener(
            'click',
            opts.onContinue
        );
    }
    if (state === 'uncertain' && opts.onVerify) {
        el.querySelector('[data-state-action="verify"]')?.addEventListener('click', opts.onVerify);
    }
    // empty suggestion 默认行为：触发点击
    if (state === 'empty') {
        el.querySelectorAll('.state-suggestion-btn').forEach((btn, i) => {
            if (opts.onSuggestionClick) {
                btn.addEventListener('click', () => opts.onSuggestionClick(i, opts.suggestions[i]));
            }
        });
    }
}

// ============================================================
//  工具
// ============================================================
function escapeHtml(s) {
    return String(s).replace(
        /[&<>"']/g,
        (c) =>
            ({
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                '"': '&quot;',
                "'": '&#39;',
            })[c]
    );
}

// ============================================================
//  兼容老 setButtonState（来自 notify.js）
//  - 旧 API 5 状态：idle/loading/success/error/disabled
//  - 新 API 9 状态：以上 + streaming/partial/uncertain/empty
// ============================================================
function setButtonState(btn, state, label) {
    // 这是 notify.js 的旧 API，这里只做 stub 委托到 setState
    // 真正的实现仍在 notify.js
    if (!btn) return;
    btn.dataset.state = state;
    if (label) {
        const textEl = btn.querySelector('.btn-text');
        if (textEl) textEl.textContent = label;
    }
}

// ============================================================
//  暴露
// ============================================================
window.stateUI = {
    setState,
    setButtonState,
    STATES: Object.keys(STATE_CONFIG),
};

// ESM export（侧边栏用静态 import 引入）
export { setState, setButtonState, STATE_CONFIG };
