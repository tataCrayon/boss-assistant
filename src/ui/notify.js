/**
 * notify.js - 统一 UI 反馈层（V3.0）
 *
 * 4 个能力：
 *   1. notify.toast(msg, type, opts?)     - 浮层提示（自动消失）
 *   2. notify.banner(cfg)                - 内联 banner（页面级，可带 action）
 *   3. notify.progress(text) → task      - 进度任务（可 update / finish / fail）
 *   4. notify.console  - 调试控制台（折叠面板，仅 options 页用）
 *
 * 设计原则：
 *   - 所有提示都有 emoji 前缀，让用户第一眼分辨类型
 *   - 错误类提示时长 ≥ 4s，给用户阅读时间
 *   - banner 默认可关闭
 *   - 失败信息包含「刚才发生了什么 + 下一步该做什么」
 *
 * 兼容：保留 window.showToast 别名，老代码不破。
 */

const TOAST_DURATIONS = {
    success: 3500,
    error: 5000,
    warning: 4000,
    info: 2500,
};

const ICONS = {
    success: '✅',
    error: '❌',
    warning: '⚠️',
    info: 'ℹ️',
};

// ============================================================
//  内部：保证根元素存在
// ============================================================

let _toastRoot = null;
function getToastRoot() {
    if (_toastRoot && document.body.contains(_toastRoot)) return _toastRoot;
    _toastRoot = document.getElementById('toast');
    if (!_toastRoot) {
        _toastRoot = document.createElement('div');
        _toastRoot.id = 'toast';
        _toastRoot.setAttribute('role', 'status');
        _toastRoot.setAttribute('aria-live', 'polite');
        document.body.appendChild(_toastRoot);
    }
    return _toastRoot;
}

let _bannerRoot = null;
function getBannerRoot() {
    if (_bannerRoot && document.body.contains(_bannerRoot)) return _bannerRoot;
    // 默认插入到 .container / #app 顶部，找不到就插 body
    const host =
        document.querySelector('.container') || document.querySelector('#app') || document.body;
    _bannerRoot = document.createElement('div');
    _bannerRoot.id = 'notify-banners';
    _bannerRoot.className = 'notify-banners';
    host.insertBefore(_bannerRoot, host.firstChild);
    return _bannerRoot;
}

// ============================================================
//  Toast
// ============================================================

let _toastTimer = null;
let _toastQueue = [];

function showToast(message, type = 'success', opts = {}) {
    const root = getToastRoot();
    const icon = ICONS[type] || ICONS.info;
    const fullText = opts.withoutIcon ? String(message) : `${icon} ${message}`;

    // 队列化：连续触发时让最后一条覆盖所有
    _toastQueue.push({ text: fullText, type });
    if (_toastTimer) {
        clearTimeout(_toastTimer);
        _toastTimer = null;
    }

    // 渲染最新一条
    const latest = _toastQueue[_toastQueue.length - 1];
    root.textContent = latest.text;
    root.className = `toast-show toast-${latest.type}`;

    const duration = opts.duration || TOAST_DURATIONS[type] || 3000;
    _toastTimer = setTimeout(() => {
        root.classList.remove('toast-show');
        _toastQueue = [];
        _toastTimer = null;
    }, duration);

    // 同步 console
    const tag = `[notify.${type}]`;
    if (type === 'error') console.error(tag, message);
    else if (type === 'warning') console.warn(tag, message);
    else console.log(tag, message);
}

// ============================================================
//  Banner
// ============================================================

let _bannerId = 0;
function banner({
    type = 'info',
    title = '',
    text = '',
    action = null, // { label, onClick }
    dismissible = true,
    duration = 0, // 0 = 不自动消失
} = {}) {
    const root = getBannerRoot();
    const id = `banner-${++_bannerId}`;
    const el = document.createElement('div');
    el.id = id;
    el.className = `notify-banner notify-banner-${type}`;
    el.setAttribute('role', type === 'error' || type === 'warning' ? 'alert' : 'status');

    const icon = ICONS[type] || ICONS.info;
    el.innerHTML = `
        <div class="notify-banner-icon">${icon}</div>
        <div class="notify-banner-body">
            ${title ? `<div class="notify-banner-title">${escapeHtml(title)}</div>` : ''}
            <div class="notify-banner-text">${escapeHtml(text)}</div>
        </div>
        ${action ? `<button class="notify-banner-action" data-action>${escapeHtml(action.label)}</button>` : ''}
        ${dismissible ? `<button class="notify-banner-close" data-close aria-label="关闭">✕</button>` : ''}
    `;

    root.appendChild(el);

    // 触发入场动画
    requestAnimationFrame(() => el.classList.add('notify-banner-show'));

    const close = () => {
        el.classList.remove('notify-banner-show');
        el.classList.add('notify-banner-hide');
        setTimeout(() => el.remove(), 300);
    };

    el.querySelector('[data-close]')?.addEventListener('click', close);
    if (action && typeof action.onClick === 'function') {
        el.querySelector('[data-action]')?.addEventListener('click', (e) => {
            try {
                action.onClick(e);
            } catch (err) {
                console.error('[notify.banner] action error:', err);
            }
        });
    }

    if (duration > 0) {
        setTimeout(close, duration);
    }

    return { id, el, close };
}

// ============================================================
//  Progress
// ============================================================

function progress(initialText = '处理中...') {
    const root = getToastRoot();
    const startedAt = Date.now();
    const icon = ICONS.info;

    function render(text) {
        const elapsed = ((Date.now() - startedAt) / 1000).toFixed(1);
        root.innerHTML = `
            <div class="notify-progress">
                <div class="notify-progress-icon">
                    <span class="spinner-mini"></span>
                </div>
                <div class="notify-progress-body">
                    <div class="notify-progress-text">${escapeHtml(text)}</div>
                    <div class="notify-progress-bar"><div class="notify-progress-bar-inner"></div></div>
                    <div class="notify-progress-meta">已用 ${elapsed}s</div>
                </div>
            </div>
        `;
        root.className = 'toast-show toast-info notify-progress-root';
    }

    function update(text) {
        render(text);
    }

    function finish(text = '✓ 完成', holdMs = 1800) {
        const elapsed = ((Date.now() - startedAt) / 1000).toFixed(1);
        root.innerHTML = `
            <div class="notify-progress">
                <div class="notify-progress-icon" style="color:#10b981;">✓</div>
                <div class="notify-progress-body">
                    <div class="notify-progress-text">${escapeHtml(text)}</div>
                    <div class="notify-progress-meta">用时 ${elapsed}s</div>
                </div>
            </div>
        `;
        root.className = 'toast-show toast-success notify-progress-root';
        if (_toastTimer) clearTimeout(_toastTimer);
        _toastTimer = setTimeout(() => {
            root.classList.remove('toast-show');
            _toastTimer = null;
        }, holdMs);
    }

    function fail(text = '✗ 失败', holdMs = 4500) {
        const elapsed = ((Date.now() - startedAt) / 1000).toFixed(1);
        root.innerHTML = `
            <div class="notify-progress">
                <div class="notify-progress-icon" style="color:#ef4444;">✗</div>
                <div class="notify-progress-body">
                    <div class="notify-progress-text">${escapeHtml(text)}</div>
                    <div class="notify-progress-meta">用时 ${elapsed}s</div>
                </div>
            </div>
        `;
        root.className = 'toast-show toast-error notify-progress-root';
        if (_toastTimer) clearTimeout(_toastTimer);
        _toastTimer = setTimeout(() => {
            root.classList.remove('toast-show');
            _toastTimer = null;
        }, holdMs);
    }

    render(initialText);

    // 启动一个轻量 timer，每秒刷新"已用 N s"
    const tickInterval = setInterval(() => {
        if (!root.classList.contains('toast-show')) {
            clearInterval(tickInterval);
            return;
        }
        const textNode = root.querySelector('.notify-progress-text');
        const metaNode = root.querySelector('.notify-progress-meta');
        if (
            textNode &&
            metaNode &&
            !root.classList.contains('toast-success') &&
            !root.classList.contains('toast-error')
        ) {
            const elapsed = ((Date.now() - startedAt) / 1000).toFixed(1);
            metaNode.textContent = `已用 ${elapsed}s`;
        }
    }, 1000);

    return { update, finish, fail, startedAt };
}

// ============================================================
//  Debug Console（options 页折叠面板）
// ============================================================

let _consoleRoot = null;
let _consoleLines = [];
const MAX_LINES = 100;

function console2(type, ...args) {
    const ts = new Date().toLocaleTimeString('zh-CN', { hour12: false });
    const line = `[${ts}] [${type}] ${args.map(stringify).join(' ')}`;
    _consoleLines.push(line);
    if (_consoleLines.length > MAX_LINES) _consoleLines.shift();

    // 更新 DOM
    if (_consoleRoot) {
        const body = _consoleRoot.querySelector('.debug-console-body');
        if (body) {
            const lineEl = document.createElement('div');
            lineEl.className = `debug-console-line debug-console-${type}`;
            lineEl.textContent = line;
            body.appendChild(lineEl);
            // 自动滚动到底部
            body.scrollTop = body.scrollHeight;
            // 限制行数
            while (body.children.length > MAX_LINES) body.firstChild.remove();
        }
    }
}

function mountDebugConsole(opts = {}) {
    if (_consoleRoot) return _consoleRoot;

    const root = document.createElement('details');
    root.id = 'debug-console';
    root.className = 'debug-console';
    root.innerHTML = `
        <summary class="debug-console-summary">
            <span class="debug-console-icon">🐞</span>
            <span>调试控制台</span>
            <span class="debug-console-count">0</span>
        </summary>
        <div class="debug-console-toolbar">
            <button class="debug-console-btn" data-action="copy">复制全部</button>
            <button class="debug-console-btn" data-action="clear">清空</button>
        </div>
        <div class="debug-console-body"></div>
    `;

    // 插入位置：默认 body 末尾
    (opts.container || document.body).appendChild(root);
    _consoleRoot = root;

    // 绑定按钮
    root.querySelector('[data-action="copy"]')?.addEventListener('click', () => {
        navigator.clipboard
            .writeText(_consoleLines.join('\n'))
            .then(() => showToast('日志已复制', 'success'))
            .catch(() => showToast('复制失败', 'error'));
    });
    root.querySelector('[data-action="clear"]')?.addEventListener('click', () => {
        _consoleLines = [];
        const body = _consoleRoot.querySelector('.debug-console-body');
        if (body) body.innerHTML = '';
        updateConsoleCount();
    });

    // 钩入 console
    const origLog = console.log;
    const origWarn = console.warn;
    const origErr = console.error;
    console.log = (...a) => {
        console2('log', ...a);
        origLog.apply(console, a);
    };
    console.warn = (...a) => {
        console2('warn', ...a);
        origWarn.apply(console, a);
    };
    console.error = (...a) => {
        console2('error', ...a);
        origErr.apply(console, a);
    };

    // 初始化历史
    if (_consoleLines.length) {
        const body = _consoleRoot.querySelector('.debug-console-body');
        _consoleLines.forEach((line) => {
            const lineEl = document.createElement('div');
            lineEl.className = 'debug-console-line';
            lineEl.textContent = line;
            body.appendChild(lineEl);
        });
    }
    updateConsoleCount();

    return root;
}

function updateConsoleCount() {
    if (!_consoleRoot) return;
    const countEl = _consoleRoot.querySelector('.debug-console-count');
    if (countEl) countEl.textContent = _consoleLines.length;
}

// ============================================================
//  工具
// ============================================================

function escapeHtml(s) {
    const div = document.createElement('div');
    div.textContent = s == null ? '' : String(s);
    return div.innerHTML;
}

function stringify(arg) {
    if (arg === null) return 'null';
    if (arg === undefined) return 'undefined';
    if (typeof arg === 'string') return arg;
    if (typeof arg === 'object') {
        try {
            return JSON.stringify(arg);
        } catch (_) {
            return String(arg);
        }
    }
    return String(arg);
}

// ============================================================
//  导出
// ============================================================

const notify = {
    toast: showToast,
    banner,
    progress,
    console: console2,
    mountDebugConsole,
    ICONS,
};

window.notify = notify;
// 兼容老代码
window.showToast = showToast;

export { showToast, banner, progress, console2, mountDebugConsole, notify };
