import { parseSalary, categorizeJob, aggregateSalaryOverall } from './core/analytics.js';

const STATUS_LABELS = {
    pending: '待沟通',
    analyzed: '已分析',
    'batch-analyzed': '批量已分析',
    chatting: '沟通中',
    interviewed: '已面试',
    offered: '已获Offer',
    rejected: '已结束',
};
let allRecords = [];
let expandedId = null;
let currentView = 'list'; // 'list' | 'group'

// ── Init ──
document.addEventListener('DOMContentLoaded', loadRecords);

async function loadRecords() {
    try {
        const result = await chrome.storage.local.get({ chatHistory: [] });
        allRecords = result.chatHistory || [];
    } catch (e) {
        allRecords = [];
    }
    renderStats();
    initCityFilter();
    renderSummaryBar();
    renderTable();
}

// ── Stats（全局统计卡片） ──
function renderStats() {
    const total = allRecords.length;
    const analyzed = allRecords.filter((r) => r.status === 'analyzed').length;
    const chatting = allRecords.filter((r) => r.status === 'chatting').length;
    const offered = allRecords.filter((r) => r.status === 'offered').length;
    const withScore = allRecords.filter((r) => r.matchScore != null);
    const avgScore = withScore.length
        ? Math.round(withScore.reduce((s, r) => s + r.matchScore, 0) / withScore.length)
        : 0;

    // 薪资统计
    const salaryOverall = aggregateSalaryOverall(allRecords);
    const toK = (v) => (v >= 1000 ? `${Math.round(v / 1000)}K` : v);
    const salaryText = salaryOverall
        ? `${toK(salaryOverall.avg)} (中位 ${toK(salaryOverall.median)})`
        : '暂无';

    document.getElementById('stats').innerHTML = `
        <div class="stat-card"><div class="label">总记录</div><div class="value">${total}</div></div>
        <div class="stat-card"><div class="label">已分析</div><div class="value purple">${analyzed}</div></div>
        <div class="stat-card"><div class="label">沟通中</div><div class="value blue">${chatting}</div></div>
        <div class="stat-card"><div class="label">已获Offer</div><div class="value green">${offered}</div></div>
        <div class="stat-card"><div class="label">平均匹配</div><div class="value yellow">${avgScore}%</div></div>
        <div class="stat-card"><div class="label">薪资中位</div><div class="value" style="color:var(--color-info);font-size:16px;">${salaryText}</div></div>
      `;
}

// ── 统计摘要栏（当前筛选结果） ──
function renderSummaryBar() {
    const records = getFiltered();
    const el = document.getElementById('summary-bar');
    if (!el) return;

    if (records.length === 0) {
        el.innerHTML = '';
        return;
    }

    const withScore = records.filter((r) => r.matchScore != null);
    const avgScore = withScore.length
        ? Math.round(withScore.reduce((s, r) => s + r.matchScore, 0) / withScore.length)
        : 0;

    const salaryOverall = aggregateSalaryOverall(records);
    const toK = (v) => (v >= 1000 ? `${Math.round(v / 1000)}K` : v);

    let salaryHtml = '暂无薪资数据';
    if (salaryOverall) {
        salaryHtml = `<span style="color:var(--text-secondary);">薪资范围</span>
            <strong style="color:var(--color-primary);">${toK(salaryOverall.min)} - ${toK(salaryOverall.max)}</strong>
            <span style="color:var(--text-muted);">| 中位</span>
            <strong style="color:var(--color-info);">${toK(salaryOverall.median)}</strong>
            <span style="color:var(--text-muted);">| 均</span>
            <strong style="color:var(--color-info);">${toK(salaryOverall.avg)}</strong>`;
    }

    el.innerHTML = `
        <div class="summary-bar-inner">
            <div class="summary-item">
                <span style="color:var(--text-muted);">当前筛选</span>
                <strong style="color:var(--text-primary);">${records.length}</strong>
                <span style="color:var(--text-muted);">条</span>
            </div>
            <div class="summary-divider"></div>
            <div class="summary-item">
                <span style="color:var(--text-muted);">平均匹配</span>
                <strong style="color:var(--color-warning);">${avgScore}%</strong>
            </div>
            <div class="summary-divider"></div>
            <div class="summary-item">${salaryHtml}</div>
        </div>
    `;
}

// ── Filter ──
function getFiltered() {
    const search = document.getElementById('search').value.trim().toLowerCase();
    const status = document.getElementById('status-filter').value;
    const score = document.getElementById('score-filter').value;
    const city = document.getElementById('city-filter')
        ? document.getElementById('city-filter').value
        : 'all';

    let filtered = allRecords;
    if (status !== 'all') filtered = filtered.filter((r) => r.status === status);
    if (city !== 'all') {
        filtered = filtered.filter((r) => {
            const rCity = (r.city || '').trim() || '未知城市';
            return rCity === city;
        });
    }
    if (search)
        filtered = filtered.filter(
            (r) =>
                (r.jobTitle || '').toLowerCase().includes(search) ||
                (r.companyName || '').toLowerCase().includes(search)
        );
    if (score !== 'all')
        filtered = filtered.filter((r) => {
            const s = r.matchScore;
            if (s == null) return false;
            if (score === 'high') return s >= 80;
            if (score === 'mid') return s >= 60 && s < 80;
            if (score === 'low') return s < 60;
            return true;
        });

    return filtered.sort(
        (a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0)
    );
}

// ── 城市筛选器初始化 ──
function initCityFilter() {
    const select = document.getElementById('city-filter');
    if (!select) return;
    const cityMap = new Map();
    for (const r of allRecords) {
        const city = (r.city || '').trim() || '未知城市';
        cityMap.set(city, (cityMap.get(city) || 0) + 1);
    }
    const cities = [...cityMap.entries()].sort((a, b) => b[1] - a[1]);
    // 保留"全部城市"选项
    select.innerHTML =
        '<option value="all">全部城市</option>' +
        cities
            .map(([city, count]) => `<option value="${esc(city)}">${esc(city)} (${count})</option>`)
            .join('');
}

// ── 视图切换 ──
function switchView(view) {
    currentView = view;
    const btnList = document.getElementById('btn-view-list');
    const btnGroup = document.getElementById('btn-view-group');
    const listView = document.getElementById('list-view');
    const groupView = document.getElementById('group-view');

    if (view === 'list') {
        if (btnList) btnList.classList.add('active');
        if (btnGroup) btnGroup.classList.remove('active');
        if (listView) listView.style.display = '';
        if (groupView) groupView.style.display = 'none';
        renderTable();
    } else {
        if (btnList) btnList.classList.remove('active');
        if (btnGroup) btnGroup.classList.add('active');
        if (listView) listView.style.display = 'none';
        if (groupView) groupView.style.display = '';
        renderGroupView();
    }
}

// ── 分组聚合视图 ──
function renderGroupView() {
    const records = getFiltered();
    const el = document.getElementById('group-view');
    if (!el) return;

    if (records.length === 0) {
        el.innerHTML = '<div class="empty"><p>暂无数据</p></div>';
        return;
    }

    // 按岗位分类分组
    const groups = {};
    records.forEach((r) => {
        const cat = categorizeJob(r.jobTitle);
        if (!groups[cat.key]) {
            groups[cat.key] = { ...cat, records: [] };
        }
        groups[cat.key].records.push(r);
    });

    const groupList = Object.values(groups).sort((a, b) => b.records.length - a.records.length);
    const toK = (v) => (v >= 1000 ? `${Math.round(v / 1000)}K` : v);

    el.innerHTML = groupList
        .map((g) => {
            const recs = g.records;
            const count = recs.length;
            const withScore = recs.filter((r) => r.matchScore != null);
            const avgScore = withScore.length
                ? Math.round(withScore.reduce((s, r) => s + r.matchScore, 0) / withScore.length)
                : 0;
            const salaries = recs
                .map((r) => parseSalary(r.salary))
                .filter((s) => s)
                .map((s) => s.avg);
            const salaryMin = salaries.length ? Math.min(...salaries) : null;
            const salaryMax = salaries.length ? Math.max(...salaries) : null;
            const salaryAvg = salaries.length
                ? Math.round(salaries.reduce((s, v) => s + v, 0) / salaries.length)
                : null;

            // 技能需求 TOP 5
            const skillCount = {};
            recs.forEach((r) => {
                if (!r.analysis) return;
                (r.analysis.skillGaps || []).forEach((s) => {
                    if (s) skillCount[s] = (skillCount[s] || 0) + 1;
                });
            });
            const topSkills = Object.entries(skillCount)
                .sort((a, b) => b[1] - a[1])
                .slice(0, 5);

            return `
            <div class="group-card">
                <div class="group-header">
                    <div class="group-title">
                        <span class="group-badge">${esc(g.label)}</span>
                        <span class="group-count">${count} 条</span>
                    </div>
                    <div class="group-stats">
                        ${avgScore ? `<span class="group-stat">平均匹配 <strong>${avgScore}%</strong></span>` : ''}
                        ${salaryMin != null ? `<span class="group-stat">薪资 <strong>${toK(salaryMin)}-${toK(salaryMax)}</strong></span>` : ''}
                        ${salaryAvg != null ? `<span class="group-stat">均薪 <strong>${toK(salaryAvg)}</strong></span>` : ''}
                    </div>
                </div>
                ${
                    topSkills.length > 0
                        ? `
                <div class="group-skills">
                    <span class="group-skills-label">高频技能：</span>
                    ${topSkills.map(([s, c]) => `<span class="group-skill-tag">${esc(s)} (${c})</span>`).join('')}
                </div>`
                        : ''
                }
                <div class="group-jobs">
                    ${recs
                        .slice(0, 5)
                        .map(
                            (r) => `
                        <div class="group-job-item">
                            <a href="${r.url || '#'}" target="_blank" style="color:var(--color-primary);text-decoration:none;font-weight:500;">${esc(r.jobTitle || '未知')}</a>
                            <span style="color:var(--text-muted);">@ ${esc(r.companyName || '—')}</span>
                            <span style="color:var(--text-secondary);">${esc(r.salary || '')}</span>
                            ${r.matchScore != null ? `<span class="group-job-score">${r.matchScore}%</span>` : ''}
                        </div>
                    `
                        )
                        .join('')}
                    ${count > 5 ? `<div class="group-more">还有 ${count - 5} 条...</div>` : ''}
                </div>
            </div>`;
        })
        .join('');
}

// ── Render Table ──
function renderTable() {
    if (currentView !== 'list') return;
    const records = getFiltered();
    const tbody = document.getElementById('tbody');
    const empty = document.getElementById('empty');

    if (records.length === 0) {
        tbody.innerHTML = '';
        empty.style.display = 'block';
        return;
    }
    empty.style.display = 'none';

    tbody.innerHTML = records
        .map((r, i) => {
            const a = r.analysis || {};
            const status = r.status || 'pending';
            const scoreClass =
                r.matchScore >= 80 ? 'score-high' : r.matchScore >= 60 ? 'score-mid' : 'score-low';
            const isExpanded = expandedId === r.id;
            const fullIntro = a.selfIntro || '';
            // V1.3.1 修复：单元格仍显示 80 字截断预览，但完整值挂在 data-full 上，
            //  编辑时展开全文、失焦时只在内容真的变化时保存
            //  （此前 blur 会把截断文本无条件写回存储 —— 点一下单元格，完整自荐语就被截断覆盖）
            const intro = fullIntro.slice(0, 80) + (fullIntro.length > 80 ? '...' : '');
            const date = a.analyzedAt
                ? new Date(a.analyzedAt).toLocaleDateString('zh-CN')
                : r.createdAt
                  ? new Date(r.createdAt).toLocaleDateString('zh-CN')
                  : '—';

            return `
          <tr data-id="${r.id}">
            <td style="color:var(--text-muted);font-size:11px;">${i + 1}</td>
            <td><a href="${r.url || '#'}" target="_blank" style="color:var(--color-primary);text-decoration:none;font-weight:600;">${esc(r.jobTitle || '未知')}</a></td>
            <td style="color:var(--text-secondary);">${esc(r.companyName || '—')}</td>
            <td style="color:var(--text-secondary);white-space:nowrap;">${esc(r.city || '—')}</td>
            <td style="white-space:nowrap;">${esc(r.salary || '—')}</td>
            <td>${r.matchScore != null ? `<span class="score ${scoreClass}">${r.matchScore}%</span>` : '—'}</td>
            <td>${a.grade ? `<span style="font-weight:700;color:var(--color-primary);">${a.grade}</span>` : '—'}</td>
            <td><span class="badge badge-${status}">${STATUS_LABELS[status] || status}</span></td>
            <td style="max-width:200px;"><div class="editable" contenteditable="true" data-field="selfIntro" data-id="${r.id}" data-full="${esc(fullIntro)}" title="点击编辑">${esc(intro || '—')}</div></td>
            <td style="white-space:nowrap;color:var(--text-muted);font-size:12px;">${date}</td>
            <td>
              <button class="btn-toggle-detail" data-detail-id="${r.id}" style="border:none;background:none;cursor:pointer;color:var(--color-primary);font-size:12px;font-weight:500;">${isExpanded ? '收起' : '详情'}</button>
            </td>
          </tr>
          ${isExpanded ? `<tr class="detail-row"><td colspan="10"><div class="detail-content">${renderDetail(a, r)}</div></td></tr>` : ''}
        `;
        })
        .join('');

    // Bind toggle detail buttons (CSP-safe, no inline onclick)
    tbody.querySelectorAll('.btn-toggle-detail').forEach((btn) => {
        btn.addEventListener('click', () => {
            const id = btn.dataset.detailId;
            if (id) toggleDetail(id);
        });
    });

    // V2.0：状态下拉 → 即改即存
    tbody.querySelectorAll('#status-select').forEach((sel) => {
        sel.addEventListener('change', async (e) => {
            const id = e.target.dataset.id;
            const status = e.target.value;
            const record = allRecords.find((r) => r.id === id);
            if (!record) return;
            record.status = status;
            record.updatedAt = Date.now();
            try {
                await chrome.storage.local.set({ chatHistory: allRecords });
                showToast(`已更新为「${STATUS_LABELS[status] || status}」`);
                renderStats();
                renderSummaryBar();
            } catch (err) {
                showToast('保存失败：' + (err?.message || ''), 'error');
            }
        });
    });

    // Bind editable
    tbody.querySelectorAll('.editable').forEach((el) => {
        // 聚焦时展开完整自荐语（否则用户会误以为原文就是截断的 80 字）
        el.addEventListener('focus', () => {
            const full = el.dataset.full || '';
            if (full && el.textContent !== full) el.textContent = full;
        });
        el.addEventListener('blur', handleEdit);
        el.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                el.blur();
            }
        });
    });
}

function renderDetail(a, r) {
    let html = '';

    // V2.0：状态管理（解决"投了谁、聊了谁、面了谁"的进度混乱）
    const statusOptions = Object.entries(STATUS_LABELS)
        .map(
            ([v, label]) =>
                `<option value="${v}" ${r.status === v ? 'selected' : ''}>${esc(label)}</option>`
        )
        .join('');
    html += `<div class="section" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
        <h4 style="margin:0">求职进度</h4>
        <select id="status-select" data-id="${esc(r.id)}"
            style="font-size:12px;padding:4px 8px;border:1px solid var(--color-border,#e2e8f0);border-radius:8px;color:var(--text-primary);background:#fff;cursor:pointer;">
            ${statusOptions}
        </select>
        <span class="text-[11px]" style="color:var(--text-muted)">改完自动保存，仪表盘同步更新</span>
    </div>`;

    // V2.0：面试准备详情（sidepanel 生成后存入）
    if (a.interviewPrepDetail && a.interviewPrepDetail.length) {
        html += `<div class="section"><h4>面试准备（8 题预测）</h4>${a.interviewPrepDetail
            .map(
                (it, idx) => `
            <div style="border-left:3px solid var(--color-primary);background:#f8fafc;border-radius:0 8px 8px 0;padding:8px 12px;margin:6px 0;">
                <div style="font-size:12px;font-weight:700;color:var(--text-primary);">${idx + 1}. ${esc(it.question)}</div>
                ${
                    it.points && it.points.length
                        ? `<ul style="margin:4px 0 0;padding-left:16px;font-size:11px;line-height:1.6;color:var(--text-secondary);">${it.points
                              .map((p) => `<li>${esc(p)}</li>`)
                              .join('')}</ul>`
                        : ''
                }
            </div>`
            )
            .join('')}</div>`;
    }

    // JD 摘要
    if (a.jdSummary) {
        const truncated =
            a.jdSummary.length > 300 ? a.jdSummary.slice(0, 300) + '...' : a.jdSummary;
        html += `<div class="section"><h4>岗位描述摘要</h4><div style="color:var(--text-secondary);line-height:1.6;">${esc(truncated)}</div></div>`;
    }

    // 完整自荐语
    if (a.selfIntro)
        html += `<div class="section"><h4>自荐语（完整）</h4><div>${esc(a.selfIntro)}</div></div>`;

    // 评分明细
    if (a.overallScore || a.grade) {
        const dims = a.dimensionScores || {};
        const dimLabels = {
            naturalness: '自然度',
            relevance: '针对性',
            targeted: '针对性',
            quantifiability: '量化度',
            hook: '吸引力',
        };
        const dimParts = Object.entries(dims)
            .filter(([, v]) => v != null)
            .map(([k, v]) => `${dimLabels[k] || k} ${v}`)
            .join(' | ');
        html += `<div class="section"><h4>评分明细</h4><div>
            <strong style="color:var(--color-primary);font-size:14px;">${a.grade || ''}</strong>
            <strong style="color:var(--color-primary);">${a.overallScore ? a.overallScore + '/5' : ''}</strong>
            ${dimParts ? `<div style="margin-top:4px;color:var(--text-muted);font-size:11px;">${dimParts}</div>` : ''}
        </div></div>`;
    }

    if (a.skillGaps && a.skillGaps.length)
        html += `<div class="section"><h4>技能差距</h4><div>${a.skillGaps.map((g) => `<span class="tag tag-red">${esc(g)}</span>`).join('')}</div></div>`;
    if (a.improvements) {
        const valid = a.improvements.filter((i) => i);
        if (valid.length)
            html += `<div class="section"><h4>改进建议</h4><div>${valid.map((i) => `<span class="tag tag-orange">${esc(i)}</span>`).join('')}</div></div>`;
    }
    if (a.weaknesses && a.weaknesses.length)
        html += `<div class="section"><h4>技能不足</h4><div>${a.weaknesses.map((w) => `<span class="tag tag-red">${esc(w)}</span>`).join('')}</div></div>`;
    if (a.interviewPrep && a.interviewPrep.length)
        html += `<div class="section"><h4>面试准备</h4><div>${a.interviewPrep.map((p) => `<span class="tag tag-purple">${esc(p)}</span>`).join('')}</div></div>`;
    if (!html) html = '<div style="color:var(--text-muted);">暂无分析详情</div>';
    return html;
}

function toggleDetail(id) {
    expandedId = expandedId === id ? null : id;
    renderTable();
}

// ── Edit ──
async function handleEdit(e) {
    const el = e.target;
    const id = el.dataset.id;
    const field = el.dataset.field;
    const value = el.textContent.trim();
    if (!id || !field) return;

    const record = allRecords.find((r) => r.id === id);
    if (!record) return;

    // V1.3.1 修复：只在内容真的变化时才写库
    //  （此前把"截断展示值 + 无条件保存"组合起来，点一下单元格完整自荐语就被截断覆盖）
    const original = field === 'selfIntro' ? record.analysis?.selfIntro || '' : '';
    if (value === original.trim()) {
        // 无修改：恢复截断预览展示
        el.textContent = original.slice(0, 80) + (original.length > 80 ? '...' : '') || '—';
        return;
    }

    // V1.3.1 修复：无 analysis 的记录（pending 状态）此前编辑会被静默丢弃但仍提示"已保存"
    if (field === 'selfIntro') {
        if (!record.analysis) record.analysis = {};
        record.analysis.selfIntro = value;
        if (!record.analysis.analyzedAt) record.analysis.analyzedAt = Date.now();
    }
    record.updatedAt = Date.now();

    try {
        await chrome.storage.local.set({ chatHistory: allRecords });
        showToast('已保存');
        // 保存后把 data-full 同步为最新值
        if (field === 'selfIntro') el.dataset.full = value;
    } catch (err) {
        showToast('保存失败：' + (err?.message || '请重试'), 'error');
    }
}

// ── Export CSV ──
document.getElementById('btn-export').addEventListener('click', () => {
    const records = getFiltered();
    if (records.length === 0) {
        showToast('没有可导出的记录', 'error');
        return;
    }

    const headers = [
        '岗位名称',
        '公司名称',
        '城市',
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
    const rows = records.map((r) => {
        const a = r.analysis || {};
        return [
            csvE(r.jobTitle),
            csvE(r.companyName),
            csvE(r.city),
            csvE(r.salary),
            r.matchScore != null ? r.matchScore + '%' : '',
            csvE(a.grade),
            a.overallScore || '',
            csvE(STATUS_LABELS[r.status] || ''),
            csvE(a.selfIntro),
            csvE((a.skillGaps || []).join('; ')),
            csvE((a.improvements || []).filter((i) => i).join('; ')),
            csvE((a.interviewPrep || []).join('; ')),
            csvE(a.analyzedAt ? new Date(a.analyzedAt).toLocaleString('zh-CN') : ''),
            csvE(r.url),
        ].join(',');
    });

    const csv = '\uFEFF' + headers.join(',') + '\n' + rows.join('\n');
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    download(csv, `boss-assistant-records-${date}.csv`, 'text/csv;charset=utf-8');
    showToast(`已导出 ${records.length} 条记录`);
});

// ── Events ──
document.getElementById('search').addEventListener(
    'input',
    debounce(() => {
        renderSummaryBar();
        renderTable();
        if (currentView === 'group') renderGroupView();
    }, 300)
);
document.getElementById('status-filter').addEventListener('change', () => {
    renderSummaryBar();
    renderTable();
    if (currentView === 'group') renderGroupView();
});
document.getElementById('score-filter').addEventListener('change', () => {
    renderSummaryBar();
    renderTable();
    if (currentView === 'group') renderGroupView();
});
const cityFilterEl = document.getElementById('city-filter');
if (cityFilterEl) {
    cityFilterEl.addEventListener('change', () => {
        renderSummaryBar();
        renderTable();
        if (currentView === 'group') renderGroupView();
    });
}

// 视图切换按钮
const btnViewList = document.getElementById('btn-view-list');
const btnViewGroup = document.getElementById('btn-view-group');
if (btnViewList) btnViewList.addEventListener('click', () => switchView('list'));
if (btnViewGroup) btnViewGroup.addEventListener('click', () => switchView('group'));

// ── Helpers ──
function esc(s) {
    if (!s) return '';
    return String(s)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}
function csvE(s) {
    if (!s) return '';
    s = String(s);
    return s.includes(',') || s.includes('"') || s.includes('\n')
        ? '"' + s.replace(/"/g, '""') + '"'
        : s;
}
function download(content, filename, type) {
    const b = new Blob([content], { type });
    const u = URL.createObjectURL(b);
    const a = document.createElement('a');
    a.href = u;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(u);
}
function debounce(fn, ms) {
    let t;
    return (...a) => {
        clearTimeout(t);
        t = setTimeout(() => fn(...a), ms);
    };
}
function showToast(msg, type = 'success') {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.remove('toast-error', 'toast-success');
    t.classList.add('show', type === 'error' ? 'toast-error' : 'toast-success');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => t.classList.remove('show'), 2500);
}

// ── 自动刷新（V1.3.1）：侧边栏保存新分析后，本页无需手动刷新即可更新 ──
chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !changes.chatHistory) return;
    // 用户正在编辑单元格时不要打断（重渲染会销毁 contenteditable 内容）
    if (document.activeElement?.classList?.contains('editable')) return;
    loadRecords().catch((e) => console.warn('[records] 自动刷新失败', e));
});
