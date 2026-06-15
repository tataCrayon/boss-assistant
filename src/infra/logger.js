/**
 * logger.js —— 跨页面持久化日志系统
 *
 * 用途：所有关键错误/网络请求/抓取过程都写入 chrome.storage.local，
 *       即便刷新页面、关闭浏览器、重启扩展都能保留。
 *
 * 数据结构：chrome.storage.local 键 `appLogs`，值是数组 [{ts, level, source, msg, ctx}]，
 *           最多保留 LOG_MAX 条（环形覆盖）。
 *
 * 集成方式：
 *   - background.js:    import { logger } from './logger.js';
 *   - sidepanel.js:     同上
 *   - options.js:       同上 + 暴露下载/清空按钮
 *
 * 输出：控制台 + 持久化 + 可选文件下载（options 页一键导出）
 */

const LOG_KEY = 'appLogs';
const LOG_MAX = 5000; // 最大条数
const SESSION_ID = `s${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

let memCache = null; // 内存缓存，避免每次都读 storage
let writePromise = Promise.resolve(); // 串行化写入

async function loadCache() {
    if (memCache) return memCache;
    try {
        const r = await chrome.storage.local.get({ [LOG_KEY]: [] });
        memCache = r[LOG_KEY] || [];
        return memCache;
    } catch {
        memCache = [];
        return memCache;
    }
}

async function persist() {
    if (!memCache) return;
    try {
        await chrome.storage.local.set({ [LOG_KEY]: memCache });
    } catch (e) {
        // storage 写失败（配额/隐私模式）→ 回退到只打 console
        console.warn('[logger] persist failed:', e?.message);
    }
}

function entry(level, source, msg, ctx) {
    return {
        ts: Date.now(),
        sid: SESSION_ID,
        level,
        source,
        msg:
            typeof msg === 'string'
                ? msg
                : (() => {
                      try {
                          return JSON.stringify(msg);
                      } catch {
                          return String(msg);
                      }
                  })(),
        ctx: ctx && typeof ctx === 'object' ? safeClone(ctx) : undefined,
    };
}

function safeClone(o) {
    try {
        return JSON.parse(
            JSON.stringify(o, (_k, v) => {
                // 截断超长字符串 + Error 序列化
                if (v instanceof Error)
                    return { name: v.name, message: v.message, stack: v.stack?.slice(0, 800) };
                if (typeof v === 'string' && v.length > 2000)
                    return v.slice(0, 2000) + '…[truncated]';
                return v;
            })
        );
    } catch {
        return { _unserializable: String(o) };
    }
}

async function push(level, source, msg, ctx) {
    const e = entry(level, source, msg, ctx);
    // 同步写控制台，便于开发期观察
    const tag = `[${e.source}]`;
    if (level === 'error') console.error(tag, e.msg, ctx || '');
    else if (level === 'warn') console.warn(tag, e.msg, ctx || '');
    else console.log(tag, e.msg, ctx || '');

    await loadCache();
    memCache.push(e);
    if (memCache.length > LOG_MAX) {
        memCache.splice(0, memCache.length - LOG_MAX); // 环形裁剪
    }
    // 串行化写入避免竞争
    writePromise = writePromise.then(persist).catch(() => {});
    return e;
}

export const logger = {
    SESSION_ID,
    debug: (source, msg, ctx) => push('debug', source, msg, ctx),
    info: (source, msg, ctx) => push('info', source, msg, ctx),
    warn: (source, msg, ctx) => push('warn', source, msg, ctx),
    error: (source, msg, ctx) => push('error', source, msg, ctx),

    async getAll() {
        await loadCache();
        return memCache.slice();
    },

    async clear() {
        memCache = [];
        await persist();
    },

    /** 导出为可读文本（用于"下载日志"按钮） */
    async toText({ level, sinceTs } = {}) {
        const all = await this.getAll();
        return all
            .filter((e) => (!level || e.level === level) && (!sinceTs || e.ts >= sinceTs))
            .map((e) => {
                const t = new Date(e.ts).toISOString();
                const ctx = e.ctx ? `\n    ctx: ${JSON.stringify(e.ctx)}` : '';
                return `[${t}][${e.level.toUpperCase()}][${e.source}] ${e.msg}${ctx}`;
            })
            .join('\n');
    },

    /** 一键下载 .log 文件（用于上传给我们排查） */
    async download(
        filename = `boss-assistant-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.log`
    ) {
        const text = await this.toText();
        const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
    },

    /** 监听 storage 变化（用于 options 实时刷新） */
    onChange(cb) {
        if (!chrome?.storage?.onChanged) return () => {};
        const handler = (changes, area) => {
            if (area === 'local' && changes[LOG_KEY]) {
                memCache = changes[LOG_KEY].newValue || [];
                cb(memCache);
            }
        };
        chrome.storage.onChanged.addListener(handler);
        return () => chrome.storage.onChanged.removeListener(handler);
    },
};
