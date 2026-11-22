/**
 * content.js - 注入到 Boss直聘页面
 *
 * 职责：
 *   1. 抓取岗位 JD / 标题 / 薪资 / 公司 / 岗位 ID
 *   2. 响应 background 转发过来的 fetchJd / fetchJobInfo 消息
 *   3. 在聊天输入框插入文本（用于粘贴自荐语）
 *
 * V3.0 变更：
 *   - fetchJd 同时返回 company / jobId / requirements 三段式结构化数据
 *   - 抓取失败时返回结构化错误 {ok: false, code, error, suggestion}
 *   - 抓取过程留 console 日志，便于排查
 */

'use strict';

// ============================================================
//  模块 A：岗位信息抓取
// ============================================================

/**
 * 列表页：模拟点击第 1 个 list card，等待详情面板出现
 * 详情页：直接返回 ok
 *
 * V3.3 新增：解决列表页（/web/geek/jobs）默认没有详情面板的问题。
 *
 * V3.4 修复：Boss 直聘改版后 list card 的 className 完全变了
 *   - 旧选择器 `.job-card-wrapper` / `.job-card` / `.job-primary-box` **全失败** → 报 NO_LIST_CARDS
 *   - 原因：Boss 2025+ 用 CSS Modules 哈希后缀（如 `.job-card-x7z9`）+ SPA 改版
 *   - 修复：先尝试常见 className（带 [class*="..."] 宽匹配），**再**用启发式查找
 *          （扫**所有** li / div，**任何**含"数字+K"薪资 + 岗位名（4-30字中文）的元素）
 *
 * @returns {Promise<{ok: boolean, pageType?: 'detail'|'list', reason?: string, message?: string}>}
 */
async function ensureDetailPanel() {
    const url = window.location.href;
    const isDetailPage = /\/job_detail\//.test(url);
    if (isDetailPage) {
        return { ok: true, pageType: 'detail' };
    }

    // V3.5 扩展：详情面板识别选择器（覆盖 Boss 改版后的各种命名）
    const DETAIL_PANEL_SELECTORS = [
        '.job-detail',
        '.job-detail-box',
        '[class*="job-detail-box"]',
        '[class*="jobDetailBox"]',
        '[class*="job-detail"]',
        '[class*="jobDetail"]',
        '[class*="position-detail"]',
        '[class*="positionDetail"]',
    ];
    const panelQuery = DETAIL_PANEL_SELECTORS.join(', ');

    // 1) 详情面板已存在（用户**已**手动点过 list card）→ 直接返回
    if (document.querySelector(panelQuery)) {
        console.log('[Boss助手/content] 详情面板已存在，跳过点击');
        return { ok: true, pageType: 'list' };
    }

    // 2) 找第 1 个可点击的 list card（先 className，再启发式）
    const card = findListCard();
    if (!card) {
        return {
            ok: false,
            reason: 'NO_LIST_CARDS',
            message: '当前列表页没有找到岗位卡片（页面可能还没加载完 / BOSS 改版了 / 请刷新页面）',
        };
    }

    const cardDesc = `${card.tagName}.${String(card.className || '').slice(0, 60)}`;
    console.log(`[Boss助手/content] 列表页自动点击 list card: ${cardDesc}`);

    // 3) 模拟点击
    try {
        card.scrollIntoView({ block: 'center', behavior: 'instant' });
        card.click();
        card.dispatchEvent(
            new MouseEvent('click', { bubbles: true, cancelable: true, view: window })
        );
    } catch (e) {
        console.warn('[Boss助手/content] click 失败:', e);
    }

    // 4) 轮询等待详情面板出现（V3.5 延长到 3500ms，适配 BOSS 改版后加载变慢）
    const start = Date.now();
    const TIMEOUT_MS = 3500;
    const POLL_MS = 80;
    while (Date.now() - start < TIMEOUT_MS) {
        await new Promise((r) => setTimeout(r, POLL_MS));
        if (document.querySelector(panelQuery)) {
            const elapsed = Date.now() - start;
            console.log(`[Boss助手/content] ✅ 详情面板加载完成 (${elapsed}ms)`);
            return { ok: true, pageType: 'list' };
        }
    }

    return {
        ok: false,
        reason: 'CLICK_NO_PANEL',
        message: `已点击 list card (${cardDesc})，但 3.5 秒内详情面板未出现（可能点击被拦截 / 页面已变）\n\n请尝试：\n1. 手动点击列表中某个岗位卡片\n2. 刷新 Boss 页面\n3. 在侧边栏点 "🔍 dump 当前页面" 看 DOM 状态`,
    };
}

/**
 * 找"看起来像 list card"的元素
 * V3.4 启发式：先 className 宽匹配，失败再扫所有 li/div 找含"薪资+岗位名"的
 */
function findListCard() {
    // 第一轮：常见 className（含 [class*="..."] 宽匹配，适配 CSS Modules 哈希后缀）
    const cardSelectors = [
        '.job-card-wrapper',
        '.job-card',
        '.job-primary-box',
        '.job-card-box',
        '.job-list-box > li',
        '.job-list > li',
        '[class*="job-card-wrapper"]',
        '[class*="jobCardWrapper"]',
        '[class*="job-card"]',
        '[class*="jobCard"]',
        '[class*="job-primary-box"]',
        '[class*="jobPrimaryBox"]',
        'li[data-jobid]',
        'li[data-jid]',
        'li[data-job-id]',
    ];
    for (const sel of cardSelectors) {
        const el = document.querySelector(sel);
        if (el) {
            console.log(`[Boss助手/content] findListCard: 命中 className 选择器 ${sel}`);
            return el;
        }
    }

    // 第二轮：启发式
    console.log('[Boss助手/content] findListCard: className 全失败，启动启发式扫描');
    return findListCardByHeuristics();
}

/**
 * 启发式找 list card：扫所有 li / list item 容器，找含"薪资+岗位名"的
 * 不依赖 className，BOSS 改版也能工作
 */
function findListCardByHeuristics() {
    // 扫所有 li 和 "看起来像列表项" 的 div
    const candidates = document.querySelectorAll(
        'li, [class*="list"] > *, [class*="card-list"] > *'
    );
    const matched = [];
    for (const el of candidates) {
        // 必须在 list 容器内（不能在 footer / sidebar / 推荐位）
        if (
            el.closest(
                'footer, .footer, [class*="sidebar"], [class*="recommend"], [class*="similar"], [class*="related"]'
            )
        )
            continue;

        // 必须**直接**含薪资（"15-30K" / "10-20K·15薪" / "面议"）
        const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
        if (text.length < 8 || text.length > 500) continue;
        if (!/\d+\s*[-~到至]\s*\d+\s*K|面议/i.test(text)) continue;

        // 排除：太短（只有 1 行 / 按钮）/ 太多（整页 list 都包进来）
        // 直接子元素数量 1-30 之间
        const directChildCount = el.children.length;
        if (directChildCount === 0 || directChildCount > 50) continue;

        // 优先取**直接子元素少**的（更可能是单个 list card）
        matched.push({ el, directChildCount, textLen: text.length });
    }
    if (matched.length === 0) return null;

    // 排序：直接子元素少的优先（更精确的 list card）
    matched.sort((a, b) => a.directChildCount - b.directChildCount);
    const best = matched[0];
    console.log(
        `[Boss助手/content] findListCardByHeuristics: 命中 ${matched.length} 个候选，选 childCount=${best.directChildCount}, text="${best.textLen > 60 ? best.textLen + '字' : ''}"`
    );
    return best.el;
}

/**
 * V1.3 P0-2: 批量抓取列表页所有岗位卡片信息
 * 复用 findListCard 的选择器逻辑，但返回所有匹配的卡片
 */
function fetchJobList() {
    const url = location.href;
    const isListPage = /\/web\/geek\/(job|recommend)/.test(url);
    if (!isListPage) {
        return { ok: false, error: '当前不在列表页，请先打开 BOSS 直聘岗位列表页' };
    }

    // 尝试多种选择器找到所有卡片
    const cardSelectors = [
        '.job-card-wrapper',
        '.job-card',
        '.job-primary-box',
        '.job-card-box',
        '.job-list-box > li',
        '.job-list > li',
        '[class*="job-card-wrapper"]',
        '[class*="jobCardWrapper"]',
        '[class*="job-card"]',
        '[class*="jobCard"]',
        'li[data-jobid]',
        'li[data-jid]',
    ];

    let cards = [];
    let usedSelector = '';

    // 按优先级尝试选择器，取第一个有多个结果的
    for (const sel of cardSelectors) {
        const els = document.querySelectorAll(sel);
        if (els.length >= 2) {
            cards = Array.from(els);
            usedSelector = sel;
            break;
        }
    }

    // 选择器全失败 → 启发式
    if (cards.length === 0) {
        const candidates = document.querySelectorAll(
            'li, [class*="list"] > *, [class*="card-list"] > *'
        );
        const matched = [];
        for (const el of candidates) {
            if (
                el.closest(
                    'footer, .footer, [class*="sidebar"], [class*="recommend"], [class*="similar"], [class*="related"]'
                )
            )
                continue;
            const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
            if (text.length < 8 || text.length > 500) continue;
            if (!/\d+\s*[-~到至]\s*\d+\s*K|面议/i.test(text)) continue;
            const directChildCount = el.children.length;
            if (directChildCount === 0 || directChildCount > 50) continue;
            matched.push(el);
        }
        cards = matched;
        usedSelector = 'heuristic';
    }

    if (cards.length === 0) {
        return { ok: false, error: '未找到岗位卡片，请确认页面已加载完成' };
    }

    // 从每个卡片提取信息
    const jobs = cards
        .map((card, index) => {
            const text = (card.textContent || '').replace(/\s+/g, ' ').trim();

            // 标题：优先 h3/a，否则取第一个短文本
            let title = '';
            const titleEl = card.querySelector(
                'h3, [class*="job-name"], [class*="jobName"], .job-title, a[title]'
            );
            if (titleEl)
                title = (titleEl.textContent || titleEl.getAttribute('title') || '').trim();

            // 公司名
            let company = '';
            const companyEl = card.querySelector(
                '[class*="company-name"], [class*="companyName"], .company-name, a[href*="company"]'
            );
            if (companyEl) company = (companyEl.textContent || '').trim();

            // 薪资
            let salary = '';
            const salaryEl = card.querySelector('[class*="salary"], .salary, .red, [class*="pay"]');
            if (salaryEl) salary = (salaryEl.textContent || '').trim();
            if (!salary) {
                const salaryMatch = text.match(/\d+\s*[-~到至]\s*\d+\s*K[^ ]{0,10}/i);
                if (salaryMatch) salary = salaryMatch[0];
            }

            // 链接
            let jobUrl = '';
            const linkEl = card.querySelector('a[href*="/job_detail/"], a[href*="/job/"]');
            if (linkEl) jobUrl = linkEl.href;
            if (!jobUrl) {
                const anyLink = card.querySelector('a[href]');
                if (anyLink) jobUrl = anyLink.href;
            }

            // jobId
            let jobId = '';
            if (card.dataset.jobid) jobId = card.dataset.jobid;
            if (card.dataset.jid) jobId = card.dataset.jid;
            if (!jobId && jobUrl) {
                const m = jobUrl.match(/\/job_detail\/([^.?/]+)/);
                if (m) jobId = m[1];
            }

            return {
                id: jobId || `list-${index}`,
                jobId,
                title: title || `岗位 ${index + 1}`,
                company,
                salary,
                url: jobUrl,
            };
        })
        .filter((j) => j.title && !/^岗位 \d+$/.test(j.title)); // 过滤空标题/占位标题（广告位等垃圾卡片）

    return {
        ok: true,
        count: jobs.length,
        jobs,
        selector: usedSelector,
        url,
    };
}

/**
 * 调试用：dump 列表页 DOM 诊断信息（让用户**不**用 F12 也能看）
 * 返回对象描述当前页面的 list card 候选 + className + 父容器
 */
function dumpListDom() {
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

    // 1) 每个选择器命中多少元素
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

    // 2) 启发式候选（**前 5 个**）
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

    // 3) 可能的"推荐位 / 看过该职位"容器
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

/**
 * 抓取岗位描述正文（核心：JD 文本）
 * 策略：按"语义权重"评分，从高到低尝试多个选择器，取最佳
 *
 * V3.2 修复：`[class*="job-sec-text"]` / `[class*="job-detail"]` 太宽
 *   会命中**底部"看过该职位的人还看过"**区域 → 抓到错误 JD
 *   修复：URL 区分 + 强黑名单容器过滤 + 优先 .job-detail 内的 JD
 *
 * V3.3 修复：列表页（/web/geek/jobs）默认**没有详情面板**
 *   - 列表页的 DOM 结构：左侧 N 个 list card + 右侧 .job-detail（**点击 list card 后才出现**）
 *   - 旧代码直接搜 .job-detail → 详情面板**不存在** → 失败
 *   - 修复：列表页分支**先**调用 `ensureDetailPanel()`（自动点 list card + 等待），
 *          **再**抓详情面板
 */
async function fetchJobDetail() {
    console.log('[Boss助手/content] 开始抓取 JD...');

    const url = window.location.href;
    const isDetailPage = /\/job_detail\//.test(url);
    const isListPage = /\/web\/geek\/(job|jobs|recommend|chat)/.test(url);

    // ★ 列表页：先确保详情面板已加载（自动点击 + 轮询等待）
    if (isListPage) {
        const panel = await ensureDetailPanel();
        if (!panel.ok) {
            console.warn(`[Boss助手/content] 列表页详情面板未就绪: ${panel.reason}`);
            return {
                ok: false,
                code: 'NO_DETAIL_PANEL',
                error: `列表页未找到详情面板（${panel.reason}）`,
                suggestion:
                    '请先点击列表中**任意一个岗位**卡片，等待右侧详情面板加载完成后再试。如果列表为空，请搜索岗位后重试。',
                url: window.location.href,
            };
        }
    }

    // ★ 黑名单容器（任何选择器命中的元素如果在这些容器内 → 跳过）
    const blacklistedContainers = [
        '[class*="similar"]',
        '[class*="recommend"]',
        '[class*="related"]',
        '[class*="more-jobs"]',
        '[class*="also-viewed"]',
        '[class*="also-look"]',
        '[class*="hot-jobs"]',
        '[class*="popular"]',
        '[class*="job-list"]',
        '[class*="position-list"]',
        '[class*="footer"]',
    ];
    const isInBlacklist = (el) => {
        return blacklistedContainers.some((sel) => {
            try {
                return el.closest(sel);
            } catch {
                return null;
            }
        });
    };

    // 选择器按"命中率"排序：详情页 vs 列表页不同
    const selectors = isDetailPage
        ? [
              // 详情页：主区 JD（精确 className 优先）
              '.job-detail .detail-content',
              '.job-detail-section .job-sec-text',
              '.job-detail .text',
              '.job-detail .job-sec-text',
              '.job-primary [class*="job-sec-text"]',
              '.job-primary .text',
              '.job-sec-text',
              '.job-detail-section',
              // 详情页兜底（这些会命中多个，但有黑名单容器过滤）
              '[class*="job-sec-text"]',
              '[class*="job-detail"] [class*="desc"]',
              '[class*="jobDetail"] [class*="content"]',
              '[class*="job-detail"] [class*="content"]',
              'main .job-detail',
              '.job-detail',
          ]
        : [
              // 列表页：详情面板内 JD（**只搜详情面板**，避免命中左侧 list card）
              '.job-detail .detail-content',
              '.job-detail-section .job-sec-text',
              '.job-detail .text',
              '.job-primary .text',
              '.job-sec-text',
              '.job-detail .job-sec-text',
              '.job-detail-section',
          ];

    let bestText = '';
    let bestScore = 0;
    let usedSelector = '';
    let tried = [];

    for (const selector of selectors) {
        const elements = document.querySelectorAll(selector);
        tried.push(`${selector}(${elements.length})`);
        for (const element of elements) {
            // ★ 硬过滤黑名单容器
            if (isInBlacklist(element)) continue;

            // 排除显然不是 JD 的区域
            if (isNonJdElement(element)) continue;

            const text = cleanJdText(element.textContent);
            if (text.length < 80) continue;

            const score = scoreJdText(text);
            if (score > bestScore) {
                bestScore = score;
                bestText = text;
                usedSelector = selector;
            }
        }
        // 命中第一个就 break
        if (bestText && bestScore >= 100) break;
    }

    console.log(`[Boss助手/content] 尝试了 ${selectors.length} 个选择器: ${tried.join(', ')}`);
    console.log(
        `[Boss助手/content] 最佳选择器: ${usedSelector}, 长度: ${bestText.length}, 评分: ${bestScore}`
    );

    if (bestText && bestText.length >= 80) {
        return {
            ok: true,
            text: bestText,
            selector: usedSelector,
            url: window.location.href,
        };
    }

    return {
        ok: false,
        code: 'NO_JD',
        error: `未找到 JD 区域（已尝试 ${selectors.length} 个选择器）`,
        suggestion: isDetailPage
            ? '请确保页面已完全加载。建议刷新页面后重试。'
            : '列表页未找到 JD 区域，请点击列表中某个岗位卡片，等待详情面板加载后再试。',
        url: window.location.href,
        tried,
    };
}

/**
 * 排除显然不是 JD 文本的元素（右侧公司卡、底部推荐、登录弹窗等）
 *
 * V3.1 扩充：Boss 2025+ 相似岗位 / 看了还看 / 你可能感兴趣 等推荐位
 *   这些区域用 `similar-jobs` / `more-jobs` / `recommend-area` 等 className
 *   **且每个 li 含巨长 inline style**（height:0;...font-weight:normal;...）——
 *   一旦命中会污染整段 JD 文本（截图里那段英文乱码的根因）
 */
function isNonJdElement(el) {
    if (!el || !el.className) return false;
    const cls = String(el.className);
    const blacklist = [
        // 通用
        'sidebar',
        'company-card',
        'recommend',
        'related',
        'footer',
        'login',
        'modal',
        'dialog',
        'popup',
        'banner',
        'advert',
        'nav',
        'menu',
        'tab',
        'breadcrumb',
        'chat',
        'message',
        'sticky',
        'toolbar',
        // ★ Boss 直聘专属：相似岗位 / 看了还看 / 底部推荐
        'similar-jobs',
        'similar_jobs',
        'similarjobs',
        'similar-position',
        'more-jobs',
        'more-jobs-area',
        'job-list-footer',
        'job-list-recommend',
        'job-recommend',
        'recommend-area',
        'recommend-card',
        'recommend-list',
        'job-also-viewed',
        'also-viewed',
        'also-look',
        'related-jobs',
        'relate-job',
        'related-job',
        'related-position',
        'position-recommend',
        'position-list',
        'job-list-box',
        'job-recommend-card',
        'job-card-list',
        'job-list',
    ];
    const clsLower = cls.toLowerCase();
    return blacklist.some((kw) => clsLower.includes(kw));
}

/**
 * JD 文本评分：长度 + 关键词密度
 *  - 长度 80~3500 加分（过短/过长都降权）
 *  - 含 JD 关键词加分（"负责"/"熟悉"/"经验"等）
 *  - 含列表标记（数字编号、•、-）加分
 */
function scoreJdText(text) {
    if (!text) return 0;
    const len = text.length;
    let score = 0;

    // 长度评分（80~3500 最佳）
    if (len >= 200 && len <= 3500) score += 50;
    else if (len >= 80 && len < 200) score += 20;
    else if (len > 3500) score += 10;
    else score += 5;

    // 关键词密度（每命中一个 +10，最多 +60）
    const keywords = [
        '负责',
        '熟悉',
        '精通',
        '掌握',
        '经验',
        '学历',
        '本科',
        '大专',
        '硕士',
        '技能',
        '要求',
        '任职',
        '资格',
        '职责',
        '工作',
        '团队',
        '开发',
        '设计',
        '优化',
        '维护',
        '项目',
        '能力',
        '加分',
        '优先',
        '福利',
        '薪资',
        '五险',
        'Java',
        'Python',
        'React',
        'Vue',
        'Node',
        'Spring',
        'MySQL',
        'Redis',
    ];
    let hit = 0;
    for (const kw of keywords) {
        if (text.includes(kw)) {
            hit++;
            if (hit >= 6) break;
        }
    }
    score += hit * 10;

    // 列表标记加分
    if (/\d+[.、)]/.test(text)) score += 15;
    if (/[•·-]/.test(text)) score += 5;

    // 包含"职位描述"/"岗位职责"/"任职要求"等结构性标题 → 极可能是 JD
    if (/(职位描述|岗位职责|任职要求|岗位要求|工作内容)/.test(text)) score += 30;

    return score;
}

/**
 * JD 文本清洗：
 * 1) 全角空白 → 半角
 * 2) 连续空白 → 单空格
 * 3) 切掉 "职位描述"/"任职资格" 重复标题（保留内容）
 * 4) 切掉底部"竞争力分析"等无关段落
 */
function cleanJdText(raw) {
    let t = (raw || '')
        .replace(/[\u00A0\u3000\u2003\u2002]/g, ' ') // 全角空格
        .replace(/[ \t]+/g, ' ') // 连续水平空白
        .replace(/\s*\n\s*/g, '\n') // 保留段落换行
        .trim();

    // ★ V3.1 新增：过滤 CSS 文本污染
    //   根因：Boss 直聘"相似岗位"li 元素含巨长 inline style（截图里那段英文乱码）
    //   模式：连续 property:value; 出现 ≥ 3 次（如 `height:0;font-weight:normal;color:#fff;...`）
    //   策略：把这种 CSS-like 连续片段整段切掉
    t = t.replace(
        /(?:\b(?:height|width|padding|margin|top|left|right|bottom|font-size|font-weight|color|background|background-color|opacity|display|visibility|position|z-index|transform|transition|line-height|max-width|min-width|overflow|overflow-y|overflow-x|border|border-radius|box-shadow|flex|grid|gap|justify|align|flex-direction|grid-template|vertical-align|text-align|letter-spacing|word-spacing|white-space|text-overflow|cursor|pointer-events|user-select|content|mask|filter|backdrop)\s*:\s*[^;]{1,80};[\s]*){3,}/gi,
        ' '
    );

    // ★ V3.1 新增：清理残留的 `AdBlock;Oddp;gtw;v=new&height=625&...` 这种 URL/CSS 混编
    //   特征：含 `&height=` / `&width=` / `&size=` 等广告参数
    t = t.replace(
        /[^\s]{0,30}&(?:height|width|size|power|visible|weight|font|color|background|reem|oddp)=[^&\s]{1,80}[^\s]{0,30}/g,
        ' '
    );

    // 切掉 JD 区域下方的"竞争力分析"、"推荐相似岗位"等
    const tailCut = t.search(
        /(竞争力分析|推荐.*?岗位|看了.*?的.*?职位|Boss 观点|相似岗位|你可能感兴趣|看了.*?的.*?招聘|看了.*?的.*?还看|看过该职位)/
    );
    if (tailCut > 200 && tailCut < t.length) t = t.slice(0, tailCut).trim();

    // ★ V3.1 新增：硬限长度（正常 JD < 3000 字符；超 4000 一定异常 —— 截断兜底）
    if (t.length > 4000) t = t.slice(0, 4000).trim();

    // 把多行压成单行（AI 阅读时单行更稳定，token 更省）
    return t.replace(/\n+/g, ' ').replace(/\s+/g, ' ').trim();
}

/**
 * 抓取岗位标题
 *
 * 难点：Boss 列表页有 N 个 job card（每个都有标题元素）+ 1 个详情面板（也有）
 *   旧实现用 `document.querySelector('h1')` 只拿第一个 → 命中左侧 list 第一个岗位
 *   用户实际点开的是右侧详情面板里的岗位 → 标题错位
 *
 * 修复：
 *   1) 先定位"详情面板"容器（详情页用同一套 class 体系）
 *   2) 只在容器内搜标题；找不到才 fallback 到整页（处理"直接打开详情页"场景）
 *   3) 多候选评分：详情面板内 > 外；长度 3-25 字最常见（岗位名典型长度）
 */
function fetchJobTitle() {
    const url = window.location.href;
    const isDetailPage = /\/job_detail\//.test(url); // /job_detail/{jobId}.html
    const isListPage = /\/web\/geek\/(job|recommend)/.test(url); // 列表页 / 推荐页

    console.log(
        `[Boss助手/content] === fetchJobTitle 诊断 (detail=${isDetailPage}, list=${isListPage}) ===`
    );

    // ★ V3.2 关键修复：URL 区分策略
    // 详情页 (`/job_detail/xxx.html`)：整页就 1 个主区
    //   旧实现用 `[class*="job-detail"]` 找容器 → 命中**底部"看过该职位的人还看过"**容器
    //   （它也叫 job-detail-*xxx*）→ 抓到的是"AI工程师 100-120K"
    // 列表页 (`/web/geek/job`)：N 个 list card + 1 个详情面板
    //   必须用"详情面板容器"限定，避免命中 list 第一个

    if (isDetailPage) {
        return findBestTitle({
            scope: document,
            pageType: 'detail',
            // 详情页不用 [class*="job-detail"] 找容器（会命中相似岗位）
            // 直接搜 h1 + 强黑名单过滤
            titleSelectors: [
                '.job-detail h1',
                '.job-primary h1',
                '.position-detail h1',
                '[class*="job-name"] h1',
                '[class*="jobName"]',
                '.job-name h1',
                '.job-name .name h1',
                '.job-name .name',
                'h1',
            ],
        });
    }

    // 列表页 / 推荐页 / 兜底：用"详情面板容器"策略
    const detailContainerSelectors = [
        // ★ 精确 className 优先（不用 [class*="job-detail"] 这种宽匹配）
        '.job-detail',
        '.job-detail-box',
        '.job-primary',
        '.position-detail',
        '.job-card-wrapper',
        '.job-inner',
        '.detail-content',
        // 实在找不到再退化到宽匹配（**但要验证子元素数量** + 排除短小容器）
        '[class*="job-detail"]',
        '[class*="job-primary"]',
        '[class*="jobCardWrapper"]',
    ];

    let detailContainer = null;
    for (const sel of detailContainerSelectors) {
        const el = document.querySelector(sel);
        if (el && el.children.length > 0) {
            // 验证：容器必须含 h1 才算"详情面板"（避免命中"看过该职位"小卡片）
            if (el.querySelector('h1, [class*="job-name"]')) {
                detailContainer = el;
                console.log('  详情面板容器:', sel, '→', el.className);
                break;
            }
        }
    }
    if (!detailContainer) {
        console.log('  未找到详情面板 → fallback 整页 h1');
    }

    return findBestTitle({
        scope: detailContainer || document,
        pageType: 'list',
        detailContainer,
        titleSelectors: [
            '[class*="job-name"] h1',
            '[class*="job-name"] .name',
            '[class*="job-title"]',
            '[class*="position-title"]',
            '.job-name h1',
            '.job-name .name h1',
            '.job-name .name',
            'h1',
        ],
    });
}

/**
 * 在指定 scope 内找最佳 h1 / 岗位名
 * 通用评分：黑名单容器 > 黑名单文本 > 长度 4-25 > .job-name 内的 > 详情面板内
 */
function findBestTitle({ scope, pageType, detailContainer = null, titleSelectors }) {
    // ★ 详情页 / 列表页 都要排除的"底部推荐 / 看过该职位"容器
    const blacklistedSubSelectors = [
        '[class*="similar"]',
        '[class*="recommend"]',
        '[class*="related"]',
        '[class*="more-jobs"]',
        '[class*="also-viewed"]',
        '[class*="also-look"]',
        '[class*="hot-jobs"]',
        '[class*="popular"]',
        '[class*="footer"]',
        '[class*="job-list"]',
        '[class*="position-list"]',
    ];

    const textBlacklist = [
        '立即沟通',
        '登录',
        '注册',
        '收藏',
        '分享',
        '举报',
        '查看地图',
        '沟通',
        '投递简历',
        '不合适',
        '竞争力分析',
        '相似岗位',
        '看过该职位',
        '你可能感兴趣',
        '看了',
        '推荐',
        'Boss 观点',
    ];

    const seen = new Set();
    const candidates = [];

    const isInBlacklistArea = (el) => {
        return blacklistedSubSelectors.some((sel) => {
            try {
                return el.closest(sel);
            } catch {
                return null;
            }
        });
    };

    for (const sel of titleSelectors) {
        const elements = scope.querySelectorAll(sel);
        for (const element of elements) {
            // ★ 硬过滤：在黑名单容器内的 h1 直接跳过
            if (isInBlacklistArea(element)) continue;

            const text = element.textContent.trim();
            if (!text) continue;
            if (seen.has(text)) continue;
            if (text.length < 3 || text.length > 60) continue;
            if (textBlacklist.some((kw) => text.includes(kw))) continue;
            if (/^(立即沟通|登录|注册|收藏|分享|举报|查看地图|沟通|投递简历|不合适)$/.test(text))
                continue;

            seen.add(text);
            const inJobName = !!element.closest('[class*="job-name"], .job-name');
            const inJobDetail = detailContainer
                ? detailContainer.contains(element)
                : pageType === 'detail';
            candidates.push({
                text,
                selector: sel,
                inJobName,
                inJobDetail,
            });
        }
    }

    console.log(
        '  候选:',
        candidates.length
            ? candidates.map((c) => `"${c.text}"(jobName=${c.inJobName},detail=${c.inJobDetail})`)
            : '(空)'
    );
    console.log('  ====================================');

    if (candidates.length === 0) return '';

    // 评分：.job-name 内 > 详情面板内 > 长度 4-25 字
    candidates.sort((a, b) => {
        const sa =
            (a.inJobName ? 100 : 0) +
            (a.inJobDetail ? 50 : 0) +
            (a.text.length >= 4 && a.text.length <= 25 ? 30 : 0);
        const sb =
            (b.inJobName ? 100 : 0) +
            (b.inJobDetail ? 50 : 0) +
            (b.text.length >= 4 && b.text.length <= 25 ? 30 : 0);
        return sb - sa;
    });

    const best = candidates[0];
    console.log('  ★ 命中:', best.text, `(${best.selector}, jobName=${best.inJobName})`);
    return best.text;
}

/**
 * 抓取薪资范围
 *
 * V3.2 修复：`[class*="salary"]` 太宽，会命中底部"看过该职位的人还看过"卡片里的薪资
 *   修复策略：URL 区分 + 强黑名单容器过滤 + 优先匹配 .job-name 内的薪资
 */
function fetchSalary() {
    const url = window.location.href;
    const isDetailPage = /\/job_detail\//.test(url);

    // ★ 黑名单容器（[class*="salary"] 会命中这些区域里的薪资）
    const blacklistedContainers = [
        '[class*="similar"]',
        '[class*="recommend"]',
        '[class*="related"]',
        '[class*="more-jobs"]',
        '[class*="also-viewed"]',
        '[class*="also-look"]',
        '[class*="hot-jobs"]',
        '[class*="popular"]',
        '[class*="job-list"]',
        '[class*="position-list"]',
        '[class*="footer"]',
    ];

    const isInBlacklist = (el) => {
        return blacklistedContainers.some((sel) => {
            try {
                return el.closest(sel);
            } catch {
                return null;
            }
        });
    };

    // 选择器按"命中率"排序：优先 .job-name 内的（详情页主区），然后才是页面级
    const selectors = isDetailPage
        ? [
              // 详情页：主区薪资（通常和岗位名 h1 在同一 .job-name 容器内）
              '.job-detail [class*="salary"]',
              '.job-primary [class*="salary"]',
              '.job-name [class*="salary"]',
              '.job-name .salary',
              // 详情页兜底：精确 className
              '.salary',
              '.red',
          ]
        : [
              // 列表页：详情面板内
              '.job-detail [class*="salary"]',
              '.job-primary [class*="salary"]',
              '.job-name [class*="salary"]',
              '.job-name .salary',
              // 兜底（注意：[class*="salary"] 会命中所有薪资元素，但加了黑名单过滤）
              '[class*="job-name"] [class*="salary"]',
              '[class*="salary"]',
              '.job-salary',
              '.salary',
              '.red',
          ];

    for (const selector of selectors) {
        const elements = document.querySelectorAll(selector);
        for (const element of elements) {
            // ★ 硬过滤黑名单容器
            if (isInBlacklist(element)) continue;

            const text = element.textContent.trim();
            if (text && (text.includes('K') || text.match(/\d+-\d+/))) {
                return text;
            }
        }
    }
    return '';
}

/**
 * 抓取公司名称
 *
 * Boss 直聘 DOM 结构：
 *   - 详情页：.job-detail .company-info .name / .company-name
 *   - 列表页详情面板：同上
 *   - 列表页 list card：.job-card-wrapper .company-name
 *
 * V1.3 P0-3 优化：
 *   - 精确选择器优先（避免命中其他 .name 元素）
 *   - 增加黑名单过滤（岗位/薪资/招聘等关键词）
 *   - 长度校验（2-30 字，避免抓到过长文本）
 *   - 去除尾部"招聘"等后缀
 */
function fetchCompanyName() {
    const selectors = [
        // 精确选择器优先（详情面板内）
        '.job-detail .company-info .name',
        '.job-primary .company-info .name',
        '.job-detail .company-name',
        '.job-primary .company-name',
        '.position-detail .company-name',
        '[class*="job-detail"] .company-name',
        '[class*="job-primary"] .company-name',
        // 列表 card
        '.job-card-wrapper .company-name',
        '.job-card .company-name',
        '[class*="job-card"] .company-name',
        // 兜底（宽匹配，但加严格校验）
        '.company-info .name',
        '.company-name',
        '[class*="company"] [class*="name"]',
        '.info-company a',
        '.job-primary .name',
    ];

    // 黑名单关键词（命中则跳过）
    const blacklist = /岗位|薪资|招聘|要求|职责|福利|待遇|经验|学历|本科|大专|硕士|不限|K$|k$|薪/;

    for (const selector of selectors) {
        const elements = document.querySelectorAll(selector);
        for (const element of elements) {
            const text = (element.textContent || '').trim();
            if (!text) continue;

            // 长度校验：2-30 字（公司名通常在这个范围）
            if (text.length < 2 || text.length > 30) continue;

            // 黑名单过滤
            if (blacklist.test(text)) continue;

            // 去除常见后缀中的"招聘"等
            const cleaned = text
                .replace(/(招聘|有限公司|有限责任公司|股份有限公司|集团)$/i, (match) => {
                    // 保留"有限公司"等合法后缀，只去除"招聘"
                    if (match === '招聘') return '';
                    return match;
                })
                .trim();

            if (cleaned.length >= 2 && cleaned.length <= 30) {
                return cleaned;
            }
        }
    }
    return '';
}

/**
 * 从 URL 提取岗位 ID
 * 格式：https://www.zhipin.com/job_detail/{jobId}.html
 */
function extractJobId() {
    const url = window.location.href;
    let m = url.match(/job[_/](?:detail[_/])?([a-zA-Z0-9]+)/);
    if (m && m[1]) return m[1];
    m = url.match(/position[_/]([a-zA-Z0-9]+)/);
    if (m && m[1]) return m[1];
    return '';
}

/**
 * 抓取岗位所在城市
 *
 * Boss 直聘 DOM 结构：
 *   - 详情页：.job-detail .job-area / .job-primary .job-area / [class*="job-area"]
 *   - 列表页详情面板：同上
 *   - 列表页 list card：.job-card-wrapper .job-area
 *
 * 城市文本格式（多种）：
 *   - "北京·朝阳区" → 北京
 *   - "北京" → 北京
 *   - "北京·3-5年·本科" → 北京（需过滤经验/学历）
 *   - "北京 经验3-5年 学历本科" → 北京（空格分隔）
 *
 * V1.3 P0-3 优化：
 *   - 增加中国主要城市白名单，提高准确率
 *   - 更智能的文本分割（先按 · 分割，再过滤）
 */
function fetchCity() {
    const selectors = [
        // 详情面板内的 job-area
        '.job-detail .job-area',
        '.job-primary .job-area',
        '.position-detail .job-area',
        '[class*="job-detail"] .job-area',
        '[class*="job-primary"] .job-area',
        // 列表 card 的 job-area
        '.job-card-wrapper .job-area',
        '.job-card .job-area',
        // 兜底
        '.job-area',
        '[class*="job-area"]',
    ];

    // 中国主要城市白名单（含直辖市/省会/计划单市）
    const cityWhitelist = new Set([
        '北京',
        '上海',
        '广州',
        '深圳',
        '杭州',
        '南京',
        '苏州',
        '成都',
        '武汉',
        '西安',
        '重庆',
        '天津',
        '青岛',
        '大连',
        '宁波',
        '厦门',
        '福州',
        '无锡',
        '长沙',
        '郑州',
        '济南',
        '合肥',
        '南昌',
        '昆明',
        '贵阳',
        '南宁',
        '兰州',
        '太原',
        '石家庄',
        '沈阳',
        '长春',
        '哈尔滨',
        '海口',
        '三亚',
        '银川',
        '西宁',
        '乌鲁木齐',
        '拉萨',
        '呼和浩特',
        '佛山',
        '东莞',
        '珠海',
        '中山',
        '惠州',
        '汕头',
        '湛江',
        '肇庆',
        '江门',
        '茂名',
        '温州',
        '绍兴',
        '嘉兴',
        '台州',
        '金华',
        '烟台',
        '潍坊',
        '临沂',
        '淄博',
        '泰安',
        '泉州',
        '漳州',
        '洛阳',
        '开封',
        '唐山',
        '保定',
        '邯郸',
        '徐州',
        '连云港',
        '盐城',
        '扬州',
        '南通',
        '镇江',
        '泰州',
        '淮安',
        '宿迁',
        '宜昌',
        '襄阳',
        '岳阳',
        '衡阳',
        '株洲',
        '湘潭',
        '九江',
        '赣州',
        '淄博',
        '威海',
        '日照',
        '滨州',
        '德州',
        '聊城',
    ]);

    for (const selector of selectors) {
        const elements = document.querySelectorAll(selector);
        for (const element of elements) {
            const text = (element.textContent || '').trim();
            if (!text) continue;

            // 策略 1：先按 "·" 分割，取第一段
            const parts = text.split(/[·•]/);
            const firstPart = parts[0].trim();

            // 白名单优先匹配
            if (firstPart && cityWhitelist.has(firstPart)) {
                return firstPart;
            }

            // 策略 2：firstPart 再按空格分割，取第一个词
            const words = firstPart.split(/\s+/);
            const candidate = words[0].trim();

            if (candidate && candidate.length >= 2 && candidate.length <= 10) {
                // 白名单匹配
                if (cityWhitelist.has(candidate)) {
                    return candidate;
                }
                // 过滤掉明显不是城市的文本
                if (!/经验|学历|本科|大专|硕士|不限|天|周|月|年|以上|以下/.test(candidate)) {
                    // 额外校验：必须是中文字符
                    if (/^[\u4e00-\u9fa5]{2,6}$/.test(candidate)) {
                        return candidate;
                    }
                }
            }

            // 策略 3：整段文本中查找白名单城市
            for (const city of cityWhitelist) {
                if (text.includes(city)) {
                    return city;
                }
            }
        }
    }

    // 兜底：从面包屑导航提取城市
    const breadcrumbSelectors = [
        '.location-address a:first-child',
        '.breadcrumb a:first-child',
        '.crumb a:first-child',
        '[class*="location"] a:first-child',
        '.job-location',
        '[class*="job-location"]',
    ];
    for (const selector of breadcrumbSelectors) {
        const el = document.querySelector(selector);
        if (el) {
            const text = (el.textContent || '').trim();
            if (text && text.length >= 2 && text.length <= 10) {
                // 白名单匹配
                if (cityWhitelist.has(text)) {
                    return text;
                }
                // 中文校验
                if (
                    /^[\u4e00-\u9fa5]{2,6}$/.test(text) &&
                    !/经验|学历|本科|大专|硕士|不限/.test(text)
                ) {
                    return text;
                }
            }
        }
    }

    return '';
}

/**
 * 抓取"任职要求"段（如果页面有结构化标签）
 */
function fetchRequirements() {
    // 尝试抓"岗位描述"和"任职要求"两块
    const sections = document.querySelectorAll(
        '.job-detail .text, .job-detail-section .text, [class*="job-sec-text"]'
    );
    if (sections.length === 0) return '';
    // 取最长的那段作为 requirements
    let best = '';
    for (const sec of sections) {
        const t = sec.textContent.replace(/\s+/g, ' ').trim();
        if (t.length > best.length) best = t;
    }
    return best;
}

/**
 * 综合抓取：JD 详情 + 标题 + 薪资 + 公司 + 岗位 ID
 *
 * V3.3 改 async：
 *   - 列表页必须**先** `ensureDetailPanel()` 自动点 list card + 等待详情面板出现
 *   - 然后**再**抓其他字段（这些函数**只**抓**详情面板内**的元素）
 */
async function fetchJobFull() {
    const detail = await fetchJobDetail();
    if (!detail.ok) {
        return {
            ok: false,
            code: detail.code,
            error: detail.error,
            suggestion: detail.suggestion,
            url: detail.url,
        };
    }

    return {
        ok: true,
        text: detail.text,
        selector: detail.selector,
        url: detail.url,
        title: fetchJobTitle(),
        salary: fetchSalary(),
        company: fetchCompanyName(),
        city: fetchCity(),
        jobId: extractJobId(),
        requirements: fetchRequirements() || detail.text,
    };
}

/**
 * 抓取用于聊天记录的精简信息
 *
 * V3.3 改 async：列表页必须**先** `ensureDetailPanel()` 才能抓到岗位名/薪资
 */
async function fetchJobInfo() {
    const url = window.location.href;
    const isListPage = /\/web\/geek\/(job|jobs|recommend|chat)/.test(url);

    // 列表页：先确保详情面板就绪（否则抓不到岗位名/薪资）
    if (isListPage) {
        const panel = await ensureDetailPanel();
        if (!panel.ok) {
            console.warn(`[Boss助手/content] fetchJobInfo: 列表页详情面板未就绪 (${panel.reason})`);
            // 降级：尝试抓左侧 list card 的信息
            const fallback = fetchListCardFallback();
            return {
                ok: true,
                id: extractJobId() || `temp_${Date.now()}`,
                jobId: extractJobId(),
                jobTitle: fallback.title,
                salary: fallback.salary,
                companyName: fallback.company,
                city: fallback.city || fetchCity(),
                companyId: '',
                url: url,
                _warning: panel.reason,
            };
        }
    }

    const jobId = extractJobId();
    const title = fetchJobTitle();
    const salary = fetchSalary();
    const companyName = fetchCompanyName();
    const city = fetchCity();
    return {
        ok: true,
        id: jobId || `temp_${Date.now()}`,
        jobId: jobId,
        jobTitle: title,
        salary: salary,
        companyName: companyName,
        city: city,
        companyId: '',
        url: url,
    };
}

/**
 * 列表页**降级**抓取：详情面板未就绪时，从**左侧 list card** 抓基本信息
 * 注意：list card 内的字段**远**不如详情面板准确（薪资/岗位名/公司都可能少字段）
 */
function fetchListCardFallback() {
    const titleSelectors = [
        '.job-card-wrapper .job-title',
        '.job-card .job-title',
        '[class*="job-card"] .job-title',
        '.job-title',
    ];
    const salarySelectors = [
        '.job-card-wrapper .salary',
        '.job-card .salary',
        '[class*="job-card"] .salary',
        '.red',
    ];
    const companySelectors = [
        '.job-card-wrapper .company-name',
        '.job-card .company-name',
        '[class*="job-card"] [class*="company-name"]',
        '.company-name',
    ];
    const citySelectors = [
        '.job-card-wrapper .job-area',
        '.job-card .job-area',
        '[class*="job-card"] .job-area',
        '.job-area',
    ];

    function pickFirst(selectors) {
        for (const sel of selectors) {
            const el = document.querySelector(sel);
            if (el) {
                const text = el.textContent.trim();
                if (text) return text;
            }
        }
        return '';
    }

    // 城市文本格式 "北京·朝阳区" → 只取城市名
    const rawCity = pickFirst(citySelectors);
    const city = rawCity ? rawCity.split(/[·\s]/)[0].trim() : '';

    return {
        title: pickFirst(titleSelectors),
        salary: pickFirst(salarySelectors),
        company: pickFirst(companySelectors),
        city: city,
    };
}

// ============================================================
//  模块 B：聊天输入框操作
// ============================================================

/**
 * 在当前聊天输入框中插入文本
 */
function insertTextToChat(text) {
    const inputSelectors = [
        '.chat-input [contenteditable="true"]',
        '[contenteditable="true"]',
        '.message-input textarea',
        '.chat-container textarea',
        'textarea',
    ];

    let inputElement = null;
    for (const selector of inputSelectors) {
        const el = document.querySelector(selector);
        if (el) {
            const isInChat = el.closest(
                '.chat-input, .chat-container, .message-list, [class*="chat"]'
            );
            if (isInChat || inputSelectors.length === 1) {
                inputElement = el;
                break;
            }
            if (el.tagName === 'TEXTAREA') {
                inputElement = el;
                break;
            }
            inputElement = inputElement || el;
        }
    }

    if (!inputElement) {
        return { ok: false, error: '未找到聊天输入框，请确保已打开聊天窗口' };
    }

    inputElement.focus();

    if (inputElement.tagName === 'TEXTAREA' || inputElement.tagName === 'INPUT') {
        const start = inputElement.selectionStart;
        const end = inputElement.selectionEnd;
        const original = inputElement.value;
        inputElement.value = original.slice(0, start) + text + original.slice(end);
        inputElement.selectionStart = inputElement.selectionEnd = start + text.length;
    } else {
        const selection = window.getSelection();
        if (selection.rangeCount > 0) {
            const range = selection.getRangeAt(0);
            if (inputElement.contains(range.commonAncestorContainer)) {
                range.deleteContents();
                const textNode = document.createTextNode(text);
                range.insertNode(textNode);
                range.setStartAfter(textNode);
                range.setEndAfter(textNode);
                selection.removeAllRanges();
                selection.addRange(range);
            } else {
                inputElement.appendChild(document.createTextNode(text));
            }
        } else {
            inputElement.appendChild(document.createTextNode(text));
        }
    }

    inputElement.dispatchEvent(new Event('input', { bubbles: true }));
    return { ok: true };
}

// ============================================================
//  模块 C：聊天页对话抓取（V2.0 沟通助手）
// ============================================================

/**
 * 判断当前是否在 Boss 聊天页
 */
function isChatPage() {
    return /\/web\/geek\/chat/.test(window.location.href);
}

/**
 * 从聊天页 DOM 抓取最近对话 + 顶部岗位信息。
 *
 * Boss 聊天 DOM 无稳定公开 class 名，采用三层策略：
 *  1. 常见选择器族（message-item / msg-item / im-message 等）
 *  2. 兜底：消息列表容器的直接子元素
 *  3. 角色判定：className 含 me/mine/self/right → 我方；
 *     含 friend/other/left → HR；再不行用 computed style float（我方消息靠右）
 *
 * 抓取失败时返回 ok:false + debug 提示（用户可在设置页 dump DOM 自诊断）。
 */
function fetchChatContext() {
    const url = window.location.href;
    if (!isChatPage()) {
        return {
            ok: false,
            code: 'NOT_CHAT_PAGE',
            error: '当前不在聊天页',
            suggestion: '请先在 Boss直聘 打开一个与 HR 的聊天窗口。',
        };
    }

    // ── 1. 找消息元素 ──
    const msgSelectors = [
        '.message-item',
        '[class*="message-item"]',
        '[class*="msg-item"]',
        '[class*="im-message"]',
        '[class*="msg-box"]',
        '[class*="message-list"] > div',
        '[class*="message-list"] > li',
    ];

    let msgEls = [];
    let usedSelector = null;
    for (const sel of msgSelectors) {
        try {
            const els = Array.from(document.querySelectorAll(sel));
            if (els.length >= 2) {
                msgEls = els;
                usedSelector = sel;
                break;
            }
        } catch (e) {
            /* invalid selector 不会发生，防御性忽略 */
        }
    }

    // ── 2. 角色判定工具 ──
    function detectRole(el) {
        const cls = String(el.className || '').toLowerCase();
        if (/\b(me|mine|self|right|my)\b|me[-_]/.test(cls)) return 'me';
        if (/friend|other|left|hr[-_]|recruiter/.test(cls)) return 'hr';
        // computed float：我方消息一般靠右
        try {
            const float = getComputedStyle(el).cssFloat;
            if (float === 'right') return 'me';
            if (float === 'left') return 'hr';
        } catch (e) {
            /* ignore */
        }
        // 容器对齐：text-align 右侧一般为 我方
        try {
            const ta = getComputedStyle(el).textAlign;
            if (ta === 'right') return 'me';
        } catch (e) {
            /* ignore */
        }
        return 'unknown';
    }

    const rawMessages = msgEls.map((el) => {
        // 避免嵌套容器把子消息的文本重复统计：只取"最深的有文本的子块"
        let textEl = el;
        while (
            textEl.children.length === 1 &&
            textEl.children[0].children.length === 0 &&
            (textEl.children[0].textContent || '').trim()
        ) {
            textEl = textEl.children[0];
        }
        return { role: detectRole(el), text: (textEl.textContent || '').trim() };
    });

    // ── 3. 顶部岗位信息（尽力而为，不阻塞）──
    let jobTitle = '';
    let company = '';
    const jobInfoEl = document.querySelector(
        '[class*="job-detail-box"], [class*="job-card"], [class*="position-box"], [class*="job-top"]'
    );
    if (jobInfoEl) {
        const titleEl = jobInfoEl.querySelector(
            '[class*="job-name"], [class*="jobName"], .job-title, h3, strong'
        );
        jobTitle = titleEl ? titleEl.textContent.trim().slice(0, 60) : '';
        const companyEl = jobInfoEl.querySelector(
            '[class*="company-name"], [class*="companyName"]'
        );
        company = companyEl ? companyEl.textContent.trim().slice(0, 60) : '';
    }

    const hasMessages = rawMessages.some((m) => m.text);

    return {
        ok: true,
        url,
        isChatPage: true,
        messages: rawMessages,
        jobTitle,
        company,
        debug: {
            msgElCount: msgEls.length,
            triedSelector: usedSelector,
            sampleClasses: msgEls.slice(0, 3).map((el) => String(el.className || '').slice(0, 80)),
        },
        ...(hasMessages
            ? {}
            : {
                  _warning: '未抓到消息内容，可能聊天 DOM 结构已变化，请到设置页用调试控制台反馈。',
              }),
    };
}

// ============================================================
//  消息监听
// ============================================================

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    console.log('[Boss助手/content] ← message:', message?.action, message?.payload);

    try {
        if (message.action === 'fetchJd') {
            // V3.3 改异步：fetchJobFull 现在是 async（要 await ensureDetailPanel）
            fetchJobFull()
                .then((result) => sendResponse(result))
                .catch((err) =>
                    sendResponse({
                        ok: false,
                        code: 'FETCH_FAILED',
                        error: err?.message || String(err),
                        suggestion: '抓取过程异常，请刷新页面后重试。',
                    })
                );
            return true; // ★ 异步响应
        }

        if (message.action === 'fetchJobInfo') {
            // V3.3 改异步：fetchJobInfo 现在是 async（要 await ensureDetailPanel）
            fetchJobInfo()
                .then((result) => sendResponse(result))
                .catch((err) =>
                    sendResponse({
                        ok: false,
                        code: 'FETCH_INFO_FAILED',
                        error: err?.message || String(err),
                        suggestion: '抓取过程异常，请刷新页面后重试。',
                    })
                );
            return true; // ★ 异步响应
        }

        if (message.action === 'insertText') {
            const result = insertTextToChat(message.text);
            sendResponse(result);
            return false;
        }

        if (message.action === 'ping') {
            sendResponse({ ok: true, pong: true, ts: Date.now() });
            return false;
        }

        if (message.action === 'dumpListDom') {
            // V3.4 新增：sidepanel 调试按钮调用（替代 F12 console.log）
            const dump = dumpListDom();
            sendResponse({ ok: true, dump });
            return false;
        }

        if (message.action === 'fetchJobList') {
            // V1.3 P0-2: 批量抓取列表页岗位卡片
            const result = fetchJobList();
            sendResponse(result);
            return false;
        }

        if (message.action === 'fetchChatContext') {
            // V2.0 沟通助手：抓取聊天页最近对话
            const result = fetchChatContext();
            sendResponse(result);
            return false;
        }

        // 未识别 action
        console.warn('[Boss助手/content] 未识别的 action:', message?.action);
        sendResponse({
            ok: false,
            code: 'UNKNOWN_ACTION',
            error: `未识别的 action: ${message?.action}`,
        });
        return false;
    } catch (err) {
        console.error('[Boss助手/content] 处理消息出错:', err);
        sendResponse({ ok: false, code: 'CONTENT_ERROR', error: err?.message || String(err) });
        return false;
    }
});

console.log('[Boss助手/content] 已加载，当前页面:', window.location.href);

// ============================================================
//  V2.0 沟通助手：聊天页新消息 → 扩展图标角标提醒
//  只观察消息容器（找不到就不启用，避免全页观察的性能开销）
// ============================================================
if (isChatPage()) {
    const badgeObserverSetup = () => {
        const container = document.querySelector(
            '[class*="message-list"], [class*="chat-content"], [class*="msg-list"]'
        );
        if (!container) return false;
        let timer = null;
        new MutationObserver(() => {
            clearTimeout(timer);
            timer = setTimeout(() => {
                try {
                    chrome.runtime.sendMessage({ action: 'chatActivity' });
                } catch (e) {
                    /* SW 冷启动失败可忽略，下次消息会再触发 */
                }
            }, 3000);
        }).observe(container, { childList: true, subtree: true });
        return true;
    };

    if (!badgeObserverSetup()) {
        // 聊天容器可能延迟渲染，稍后重试几次
        let retries = 0;
        const timerId = setInterval(() => {
            if (badgeObserverSetup() || ++retries >= 10) clearInterval(timerId);
        }, 1000);
    }
}

// ============================================================
//  全局调试函数（用户可手动调用）
// ============================================================
//
//   用法：
//     1) 打开 Boss 直聘页面
//     2) F12 打开 Console
//     3) 输入 `__bossDebug()` 回车
//     4) 把输出截图发我
//
//   作用：dump 当前页面所有"看起来像岗位信息"的 DOM 元素，
//         帮助定位"为什么抓错了岗位名/薪资/JD"
//
window.__bossDebug = function () {
    const out = {
        url: location.href,
        title: document.title,
        h1All: [],
        h2All: [],
        salaryAll: [],
        jobNameAll: [],
        jobSecTextAll: [],
        recommendContainers: [],
    };

    // 1) 所有 h1 / h2
    document.querySelectorAll('h1, h2').forEach((el, i) => {
        if (i > 30) return; // 限制数量
        const entry = {
            text: el.textContent.trim().slice(0, 50),
            tag: el.tagName,
            // 父容器 className 链（最近 3 层）—— 帮定位"在哪个容器内"
            parents: (function () {
                const ps = [];
                let p = el.parentElement;
                while (p && ps.length < 4) {
                    ps.push(p.className?.toString().slice(0, 60) || p.tagName);
                    p = p.parentElement;
                }
                return ps;
            })(),
        };
        if (el.tagName === 'H1') out.h1All.push(entry);
        else out.h2All.push(entry);
    });

    // 2) 所有 [class*="salary"] / .salary
    document.querySelectorAll('[class*="salary"], .salary').forEach((el, i) => {
        if (i > 20) return;
        const text = el.textContent.trim();
        if (!text || text.length > 50) return;
        out.salaryAll.push({
            text,
            className: el.className?.toString().slice(0, 80),
            parents: (function () {
                const ps = [];
                let p = el.parentElement;
                while (p && ps.length < 3) {
                    ps.push(p.className?.toString().slice(0, 60) || p.tagName);
                    p = p.parentElement;
                }
                return ps;
            })(),
        });
    });

    // 3) 所有 [class*="job-name"]
    document.querySelectorAll('[class*="job-name"], [class*="jobName"]').forEach((el, i) => {
        if (i > 20) return;
        out.jobNameAll.push({
            text: el.textContent.trim().slice(0, 80),
            className: el.className?.toString().slice(0, 80),
        });
    });

    // 4) 所有 [class*="job-sec-text"]
    document
        .querySelectorAll('[class*="job-sec-text"], [class*="job-sec-text"], .job-sec-text')
        .forEach((el, i) => {
            if (i > 20) return;
            const text = el.textContent.replace(/\s+/g, ' ').trim();
            out.jobSecTextAll.push({
                len: text.length,
                preview: text.slice(0, 100),
                className: el.className?.toString().slice(0, 80),
                parents: (function () {
                    const ps = [];
                    let p = el.parentElement;
                    while (p && ps.length < 3) {
                        ps.push(p.className?.toString().slice(0, 60) || p.tagName);
                        p = p.parentElement;
                    }
                    return ps;
                })(),
            });
        });

    // 5) 可能的"推荐位 / 看过该职位"容器
    [
        'similar',
        'recommend',
        'related',
        'more-jobs',
        'also-viewed',
        'also-look',
        'hot-jobs',
        'popular',
    ].forEach((kw) => {
        try {
            const els = document.querySelectorAll(`[class*="${kw}"]`);
            els.forEach((el, i) => {
                if (i > 5) return;
                out.recommendContainers.push({
                    keyword: kw,
                    className: el.className?.toString().slice(0, 100),
                    childCount: el.children.length,
                });
            });
        } catch (e) {}
    });

    console.log('[Boss助手/content] ============== __bossDebug 输出 ==============');
    console.log(JSON.stringify(out, null, 2));
    console.log('[Boss助手/content] ===========================================');
    return out;
};
console.log(
    '[Boss助手/content] 💡 调试：F12 console 输入 __bossDebug() 可 dump 当前页面所有岗位相关 DOM'
);
