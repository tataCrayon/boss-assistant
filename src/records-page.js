const STATUS_LABELS = {
    pending: '待沟通',
    analyzed: '已分析',
    chatting: '沟通中',
    interviewed: '已面试',
    offered: '已获Offer',
    rejected: '已结束',
};
let allRecords = [];
let expandedId = null;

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
    renderTable();
}

// ── Stats ──
function renderStats() {
    const total = allRecords.length;
    const analyzed = allRecords.filter((r) => r.status === 'analyzed').length;
    const chatting = allRecords.filter((r) => r.status === 'chatting').length;
    const offered = allRecords.filter((r) => r.status === 'offered').length;
    const withScore = allRecords.filter((r) => r.matchScore != null);
    const avgScore = withScore.length
        ? Math.round(withScore.reduce((s, r) => s + r.matchScore, 0) / withScore.length)
        : 0;

    document.getElementById('stats').innerHTML = `
        <div class="stat-card"><div class="label">总记录</div><div class="value">${total}</div></div>
        <div class="stat-card"><div class="label">已分析</div><div class="value purple">${analyzed}</div></div>
        <div class="stat-card"><div class="label">沟通中</div><div class="value blue">${chatting}</div></div>
        <div class="stat-card"><div class="label">已获Offer</div><div class="value green">${offered}</div></div>
        <div class="stat-card"><div class="label">平均匹配</div><div class="value yellow">${avgScore}%</div></div>
      `;
}

// ── Filter ──
function getFiltered() {
    const search = document.getElementById('search').value.trim().toLowerCase();
    const status = document.getElementById('status-filter').value;
    const score = document.getElementById('score-filter').value;

    let filtered = allRecords;
    if (status !== 'all') filtered = filtered.filter((r) => r.status === status);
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

// ── Render Table ──
function renderTable() {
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
            const intro =
                (a.selfIntro || '').slice(0, 80) +
                (a.selfIntro && a.selfIntro.length > 80 ? '...' : '');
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
            <td style="white-space:nowrap;">${esc(r.salary || '—')}</td>
            <td>${r.matchScore != null ? `<span class="score ${scoreClass}">${r.matchScore}%</span>` : '—'}</td>
            <td>${a.grade ? `<span style="font-weight:700;color:var(--color-primary);">${a.grade}</span>` : '—'}</td>
            <td><span class="badge badge-${status}">${STATUS_LABELS[status] || status}</span></td>
            <td style="max-width:200px;"><div class="editable" contenteditable="true" data-field="selfIntro" data-id="${r.id}" title="点击编辑">${esc(intro || '—')}</div></td>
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

    // Bind editable
    tbody.querySelectorAll('.editable').forEach((el) => {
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
    if (a.selfIntro)
        html += `<div class="section"><h4>自荐语</h4><div>${esc(a.selfIntro)}</div></div>`;
    if (a.overallScore || a.grade)
        html += `<div class="section"><h4>评分</h4><div>${a.grade || ''} ${a.overallScore ? a.overallScore + '/5' : ''} ${a.dimensionScores ? `| 自然${a.dimensionScores.naturalness || '-'} 针对${a.dimensionScores.relevance || a.dimensionScores.targeted || '-'} 量化${a.dimensionScores.quantifiability || '-'} 钩子${a.dimensionScores.hook || '-'}` : ''}</div></div>`;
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

    if (field === 'selfIntro' && record.analysis) {
        record.analysis.selfIntro = value;
    }
    record.updatedAt = Date.now();

    try {
        await chrome.storage.local.set({ chatHistory: allRecords });
        showToast('已保存');
    } catch (err) {
        showToast('保存失败', 'error');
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
document.getElementById('search').addEventListener('input', debounce(renderTable, 300));
document.getElementById('status-filter').addEventListener('change', renderTable);
document.getElementById('score-filter').addEventListener('change', renderTable);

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
function showToast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.add('show');
    setTimeout(() => t.classList.remove('show'), 2000);
}
