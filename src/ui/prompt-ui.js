/**
 * prompt-ui.js —— 提示词中心 UI 逻辑
 *
 * 职责：
 *   1. 渲染模板列表（按 scope 分组）
 *   2. 增 / 删 / 改 / 复制 / 激活
 *   3. 编辑器：实时变量提取 + 插值预览
 *   4. 版本历史 + diff + 回滚
 *   5. 导入 / 导出
 *   6. 评分（1-5 星 + 反馈）
 *   7. AI 优化（基于评分 + 反馈 + 当前 prompt 让 AI 改写）
 *   8. A/B 对比入口
 */

import { promptStore } from '../core/prompt-store.js';
import { setButtonState } from './state-ui.js';

const $ = (id) => document.getElementById(id);

let currentScope = 'match-analysis';
let currentEditingId = null; // null 表示新建
let currentContextVars = null; // { jobTitle, company, salary, requirements, resume }

// ============================================================
//  初始化
// ============================================================

export async function initPromptUI() {
    await promptStore.ensureInit();
    bindPromptEvents();
    await renderPrompts();
}

function bindPromptEvents() {
    // Scope 切换
    document.querySelectorAll('.scope-pill').forEach((btn) => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.scope-pill').forEach((b) => b.classList.remove('active'));
            btn.classList.add('active');
            currentScope = btn.dataset.scope;
            currentEditingId = null;
            hideEditor();
            renderPrompts();
        });
    });

    // 新建模板
    $('btn-new-template')?.addEventListener('click', () => {
        currentEditingId = null;
        showEditor(null);
    });

    // 关闭编辑器
    $('btn-close-editor')?.addEventListener('click', hideEditor);
    $('btn-cancel-template')?.addEventListener('click', hideEditor);

    // 保存模板
    $('btn-save-template')?.addEventListener('click', handleSaveTemplate);

    // AI 优化
    $('btn-ai-optimize')?.addEventListener('click', handleAIOptimize);

    // 导入 / 导出
    $('btn-import-prompts')?.addEventListener('click', handleImport);
    $('btn-export-prompts')?.addEventListener('click', handleExport);

    // 编辑器输入时实时预览 + 提取变量
    $('tpl-edit-body')?.addEventListener('input', () => {
        updateEditorPreview();
    });
}

// ============================================================
//  渲染主面板
// ============================================================

async function renderPrompts() {
    const all = await promptStore.listTemplates();
    const filtered = all.filter((t) => t.scope === currentScope);
    const active = await promptStore.getActiveTemplate(currentScope);

    // 当前激活卡片
    if (active) {
        $('active-template-name').textContent = active.name;
        $('active-template-desc').textContent = active.description || '—';
        const avg = await promptStore.getAverageRating(active.id);
        const ratingEl = $('active-template-rating');
        if (avg == null) {
            ratingEl.textContent = '未评分';
            ratingEl.style.background = 'linear-gradient(135deg,#f1f5f9 0%,#e2e8f0 100%)';
            ratingEl.style.color = 'var(--text-muted)';
        } else {
            ratingEl.textContent = `★ ${avg.toFixed(1)}`;
            ratingEl.style.background = 'linear-gradient(135deg,#fef3c7 0%,#fde68a 100%)';
            ratingEl.style.color = '#92400e';
        }
    }

    // 模板列表
    $('tpl-count').textContent = `${filtered.length} 个`;
    const list = $('tpl-list');
    if (filtered.length === 0) {
        list.innerHTML = `<div class="text-center py-8 text-xs" style="color:var(--text-muted);">该分类下还没有模板</div>`;
        return;
    }

    list.innerHTML = '';
    for (const tpl of filtered) {
        list.appendChild(buildTplCard(tpl, tpl.id === active?.id));
    }
}

function buildTplCard(tpl, isActive) {
    const card = document.createElement('div');
    card.className = `tpl-card ${isActive ? 'active' : ''}`;

    const vars = (tpl.variables || [])
        .map(
            (v) =>
                `<code class="px-1 py-0.5 rounded" style="background:rgba(102,126,234,.1);color:#5b21b6;">${v}</code>`
        )
        .join(' ');
    const updated = new Date(tpl.updatedAt).toLocaleString('zh-CN', {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
    });

    card.innerHTML = `
        <div class="tpl-name">
            <span>${escapeHtml(tpl.name)}</span>
            ${tpl.isDefault ? '<span class="badge-default">默认</span>' : ''}
            ${isActive ? '<span class="badge-default" style="background:linear-gradient(135deg,#dbeafe 0%,#bfdbfe 100%);color:#1d4ed8;">使用中</span>' : ''}
        </div>
        <div class="tpl-desc">${escapeHtml(tpl.description || '—')}</div>
        <div class="text-[10px] mt-2" style="color:var(--text-muted);">变量：${vars || '无'}</div>
        <div class="tpl-meta">
            <span>更新于 ${updated}</span>
            <span data-rating="${tpl.id}"></span>
        </div>
        <div class="tpl-actions">
            ${!isActive ? `<button class="tpl-btn" data-act="activate">设为激活</button>` : ''}
            <button class="tpl-btn" data-act="edit">编辑</button>
            <button class="tpl-btn" data-act="duplicate">复制</button>
            <button class="tpl-btn" data-act="rate">评分</button>
            <button class="tpl-btn" data-act="history">历史</button>
            ${!tpl.isDefault ? `<button class="tpl-btn danger" data-act="delete">删除</button>` : ''}
        </div>
        <div class="hidden mt-2" data-rate-panel></div>
    `;

    // 异步加载评分
    promptStore.getAverageRating(tpl.id).then((avg) => {
        const slot = card.querySelector(`[data-rating="${tpl.id}"]`);
        if (slot && avg != null) {
            slot.innerHTML = `<span class="tpl-rating">★ ${avg.toFixed(1)}</span>`;
        }
    });

    // 事件绑定
    card.querySelectorAll('[data-act]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            handleTplAction(tpl, btn.dataset.act, card);
        });
    });

    return card;
}

async function handleTplAction(tpl, act, cardEl) {
    if (act === 'activate') {
        await promptStore.setActive(tpl.scope, tpl.id);
        showToast('已切换为激活模板', 'success');
        await renderPrompts();
    } else if (act === 'edit') {
        currentEditingId = tpl.id;
        showEditor(tpl);
    } else if (act === 'duplicate') {
        await promptStore.duplicateTemplate(tpl.id);
        showToast('已复制', 'success');
        await renderPrompts();
    } else if (act === 'delete') {
        if (!confirm(`确认删除「${tpl.name}」？此操作不可恢复。`)) return;
        try {
            await promptStore.deleteTemplate(tpl.id);
            showToast('已删除', 'success');
            await renderPrompts();
        } catch (e) {
            showToast(e.message, 'error');
        }
    } else if (act === 'rate') {
        toggleRatePanel(cardEl, tpl);
    } else if (act === 'history') {
        currentEditingId = tpl.id;
        const versions = await promptStore.getVersions(tpl.id);
        if (versions.length === 0) {
            showToast('暂无历史版本', 'warning');
            return;
        }
        const full = await promptStore.getTemplate(tpl.id);
        showEditor(full, versions);
    }
}

function toggleRatePanel(cardEl, tpl) {
    const panel = cardEl.querySelector('[data-rate-panel]');
    if (!panel) return;
    const open = !panel.classList.contains('hidden');
    if (open) {
        panel.classList.add('hidden');
        return;
    }
    panel.classList.remove('hidden');
    panel.innerHTML = `
        <div class="rounded-lg p-2.5" style="background:rgba(245,158,11,.06);border:1px solid rgba(245,158,11,.2);">
            <div class="rate-stars mb-1.5" data-stars>
                ${[1, 2, 3, 4, 5].map((i) => `<span class="rate-star" data-score="${i}">★</span>`).join('')}
            </div>
            <textarea class="form-input" rows="2" placeholder="可选：写下你对这个 prompt 的反馈" style="font-size:11px;padding:8px 10px;"></textarea>
            <div class="flex items-center gap-1.5 mt-1.5">
                <button class="tpl-btn" data-rate-submit style="background:linear-gradient(135deg,#fef3c7 0%,#fde68a 100%);color:#92400e;border-color:#fde68a;">提交</button>
                <button class="tpl-btn" data-rate-cancel>取消</button>
            </div>
        </div>
    `;
    let picked = 0;
    panel.querySelectorAll('[data-score]').forEach((star) => {
        star.addEventListener('click', () => {
            picked = parseInt(star.dataset.score, 10);
            panel.querySelectorAll('[data-score]').forEach((s, idx) => {
                s.classList.toggle('filled', idx < picked);
            });
        });
    });
    panel
        .querySelector('[rate-cancel]')
        ?.addEventListener('click', () => panel.classList.add('hidden'));
    panel
        .querySelector('[data-rate-cancel]')
        ?.addEventListener('click', () => panel.classList.add('hidden'));
    panel.querySelector('[data-rate-submit]')?.addEventListener('click', async () => {
        if (picked === 0) {
            showToast('请先选择星级', 'warning');
            return;
        }
        const feedback = panel.querySelector('textarea').value;
        await promptStore.rateTemplate(tpl.id, picked, feedback);
        showToast('已记录评分', 'success');
        panel.classList.add('hidden');
        await renderPrompts();
    });
}

// ============================================================
//  编辑器
// ============================================================

function showEditor(tpl, versions) {
    $('tpl-editor').classList.remove('hidden');
    $('tpl-edit-name').value = tpl?.name || '';
    $('tpl-edit-desc').value = tpl?.description || '';
    $('tpl-edit-body').value = tpl?.template || '';
    currentEditingId = tpl?.id || null;
    updateEditorPreview();

    // 版本历史
    const verEl = $('tpl-versions');
    if (versions) {
        verEl.innerHTML = versions
            .map(
                (v) => `
            <div class="rounded-lg p-2 flex items-center gap-2" style="background:rgba(102,126,234,.05);border:1px solid rgba(102,126,234,.1);">
                <div class="flex-1 min-w-0">
                    <div class="text-[11px] font-semibold" style="color:var(--text-primary);">v${v.version} · ${new Date(v.savedAt).toLocaleString('zh-CN')}</div>
                    <div class="text-[10px] truncate" style="color:var(--text-muted);">${escapeHtml(v.name)}</div>
                </div>
                <button class="tpl-btn" data-rollback="${v.version}">回滚</button>
                <button class="tpl-btn" data-diff="${v.version}">对比</button>
            </div>
        `
            )
            .join('');

        verEl.querySelectorAll('[data-rollback]').forEach((btn) => {
            btn.addEventListener('click', async () => {
                if (!confirm('回滚到此版本？当前内容会先保存为新版本。')) return;
                const target = parseInt(btn.dataset.rollback, 10);
                const updated = await promptStore.rollbackToVersion(currentEditingId, target);
                showEditor(updated);
                showToast('已回滚', 'success');
                await renderPrompts();
            });
        });
        verEl.querySelectorAll('[data-diff]').forEach((btn) => {
            btn.addEventListener('click', async () => {
                const target = parseInt(btn.dataset.diff, 10);
                const ver = versions.find((v) => v.version === target);
                if (!ver) return;
                const currentText = $('tpl-edit-body').value;
                showDiff(ver.template, currentText);
            });
        });
    } else {
        verEl.innerHTML =
            '<div class="text-[10px]" style="color:var(--text-muted);">保存后会自动生成版本</div>';
    }
}

function hideEditor() {
    $('tpl-editor').classList.add('hidden');
    currentEditingId = null;
}

function updateEditorPreview() {
    const body = $('tpl-edit-body').value;
    const vars = promptStore.extractVariables(body);
    $('tpl-vars').textContent = vars.length === 0 ? '无' : vars.join(', ');

    // 预览：用最新抓取的 JD 变量，没有则用占位示例
    const ctx = currentContextVars || {
        jobTitle: '[岗位名称]',
        company: '[公司]',
        salary: '[薪资]',
        requirements: '[岗位要求]',
        resume: '[候选人简历]',
    };
    const { result, missing } = promptStore.interpolate(body, ctx);
    $('tpl-preview').textContent = result || '（空模板）';
    $('tpl-preview').title = missing.length ? `缺失变量：${missing.join(', ')}` : '';
}

function showDiff(oldText, newText) {
    const diff = promptStore.diffLines(oldText, newText);
    const html = diff
        .map((d) => {
            const prefix = d.type === 'add' ? '+ ' : d.type === 'del' ? '- ' : '  ';
            return `<div class="diff-line ${d.type}">${prefix}${escapeHtml(d.text) || '&nbsp;'}</div>`;
        })
        .join('');
    const w = window.open('', '_blank', 'width=600,height=500');
    if (!w) return;
    w.document.write(`
        <html><head><title>Diff 对比</title>
        <style>body{font-family:ui-monospace,Consolas,monospace;padding:20px;background:#f8fafc;}
        .diff-line{padding:2px 6px;font-size:11px;line-height:1.6;border-radius:3px;white-space:pre-wrap;}
        .diff-line.same{color:#64748b;}
        .diff-line.add{background:#d1fae5;color:#065f46;}
        .diff-line.del{background:#fee2e2;color:#991b1b;text-decoration:line-through;}
        h2{font-family:sans-serif;font-size:14px;margin:0 0 12px;color:#1e293b;}
        </style></head>
        <body><h2>左：旧版本 · 右：当前编辑</h2>${html}</body></html>
    `);
}

async function handleSaveTemplate() {
    const name = $('tpl-edit-name').value.trim();
    const desc = $('tpl-edit-desc').value.trim();
    const body = $('tpl-edit-body').value.trim();
    if (!name) {
        showToast('请填写名称', 'error');
        return;
    }
    if (!body) {
        showToast('请填写模板内容', 'error');
        return;
    }

    try {
        if (currentEditingId) {
            const tpl = await promptStore.getTemplate(currentEditingId);
            if (!tpl) {
                showToast('模板不存在，可能已被删除', 'error');
                hideEditor();
                await renderPrompts();
                return;
            }
            if (tpl.isDefault) {
                // 默认模板不直接修改内容，提示用户先复制
                showToast('默认模板不可直接修改，请先复制再编辑', 'warning');
                return;
            }
            await promptStore.updateTemplate(currentEditingId, {
                name,
                description: desc,
                template: body,
            });
            showToast('已保存 ✅', 'success');
        } else {
            const tpl = await promptStore.createTemplate({
                scope: currentScope,
                name,
                description: desc,
                template: body,
            });
            currentEditingId = tpl.id;
            showToast('已创建模板 ✅', 'success');
        }
        hideEditor();
        await renderPrompts();
    } catch (e) {
        showToast(e.message || '保存失败', 'error');
    }
}

// ============================================================
//  AI 优化（基于当前 prompt + 评分历史 + 用户反馈，让 AI 改写）
// ============================================================

async function handleAIOptimize() {
    const body = $('tpl-edit-body').value.trim();
    if (!body) {
        showToast('请先填写模板内容', 'error');
        return;
    }

    // V1.2 P1-#6 7 States 接入：AI 优化按钮支持 streaming / partial / uncertain
    const btnOptimize = $('btn-ai-optimize');
    if (typeof setButtonState === 'function' && btnOptimize) {
        setButtonState(btnOptimize, 'loading', 'AI 优化中…');
    } else {
        showLoading('AI 正在优化 prompt...');
    }

    const ratings = currentEditingId ? await promptStore.getRatings(currentEditingId) : [];

    if (ratings.length === 0) {
        if (!confirm('当前模板还没有任何评分记录，AI 优化主要基于反馈。仍然继续吗？')) {
            if (typeof setButtonState === 'function' && btnOptimize) {
                setButtonState(btnOptimize, 'idle');
            } else {
                hideLoading();
            }
            return;
        }
    }

    try {
        const config = await getUserConfig();
        if (!config.apiKey) {
            showToast('请先在设置中配置 API Key', 'error');
            openOptions();
            if (typeof setButtonState === 'function' && btnOptimize) {
                setButtonState(btnOptimize, 'error', '未配置 Key');
            } else {
                hideLoading();
            }
            return;
        }

        const metaPrompt = buildOptimizePrompt({
            currentPrompt: body,
            scope: currentScope,
            ratings: ratings.slice(0, 10),
        });

        const newPrompt = await callAI({
            ...config,
            messages: [
                {
                    role: 'system',
                    content: '你是一位提示词工程专家，擅长根据用户反馈迭代 prompt。',
                },
                { role: 'user', content: metaPrompt },
            ],
        });

        if (newPrompt && newPrompt.trim().length > 20) {
            $('tpl-edit-body').value = newPrompt.trim();
            updateEditorPreview();
            showToast('AI 已生成新版本，请人工确认后保存', 'success');
            if (typeof setButtonState === 'function' && btnOptimize) {
                setButtonState(btnOptimize, 'success', '✅ 已生成');
                setTimeout(() => setButtonState(btnOptimize, 'idle'), 2500);
            }
        } else if (newPrompt && newPrompt.trim().length > 0) {
            // 返回内容但太短 → partial
            $('tpl-edit-body').value = newPrompt.trim();
            showToast('⚠️ AI 返回内容偏短，建议重试', 'warning');
            if (typeof setButtonState === 'function' && btnOptimize) {
                setButtonState(btnOptimize, 'partial', '⚠️ 偏短（重试）');
                setTimeout(() => setButtonState(btnOptimize, 'idle'), 3000);
            }
        } else {
            // 返回为空 → uncertain
            showToast('AI 返回为空', 'error');
            if (typeof setButtonState === 'function' && btnOptimize) {
                setButtonState(btnOptimize, 'uncertain', '❓ 返回为空');
                setTimeout(() => setButtonState(btnOptimize, 'idle'), 3000);
            }
        }
    } catch (e) {
        console.error('[prompt-ui] AI 优化失败', e);
        showToast(`AI 优化失败：${e.message}`, 'error');
        if (typeof setButtonState === 'function' && btnOptimize) {
            setButtonState(btnOptimize, 'error', '✗ 失败');
            setTimeout(() => setButtonState(btnOptimize, 'idle'), 3000);
        } else {
            hideLoading();
        }
    }
}

function buildOptimizePrompt({ currentPrompt, scope, ratings }) {
    const avg = ratings.length
        ? (ratings.reduce((s, r) => s + r.score, 0) / ratings.length).toFixed(1)
        : 'N/A';
    const feedbacks = ratings
        .filter((r) => r.feedback)
        .map((r, i) => `  ${i + 1}. [${r.score}星] ${r.feedback}`)
        .join('\n');

    const scopeLabel =
        {
            'match-analysis': '岗位匹配度分析',
            'self-introduction': '自荐语生成',
            'skill-match': '3 技能匹配点',
        }[scope] || scope;

    return `# 任务
你的任务是优化一个用于「${scopeLabel}」的提示词，让它输出的质量更高、更稳定。

# 当前 prompt
\`\`\`
${currentPrompt}
\`\`\`

# 历史评分
- 平均分：${avg} / 5
- 反馈详情：
${feedbacks || '（暂无文字反馈）'}

# 优化要求
1. 保持原 prompt 的核心意图与变量占位符（{jobTitle} 等）
2. 根据反馈，修复具体问题（如输出格式不稳定、字数超标、过于啰嗦等）
3. 提升指令的清晰度和结构化
4. 直接输出优化后的完整 prompt，不要任何前缀解释或 Markdown 包裹
`;
}

// ============================================================
//  导入 / 导出
// ============================================================

async function handleExport() {
    const data = await promptStore.exportAll();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `prompts-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('已导出 JSON', 'success');
}

async function handleImport() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        try {
            const text = await file.text();
            const payload = JSON.parse(text);
            const strategy = confirm(
                '点 确定 = 合并（按名称去重，重复的更新）\n点 取消 = 仅新增（跳过已存在的）'
            )
                ? 'merge'
                : 'skip';
            const count = await promptStore.importAll(payload, strategy);
            showToast(`导入完成，当前共 ${count} 个模板`, 'success');
            await renderPrompts();
        } catch (err) {
            console.error(err);
            showToast(`导入失败：${err.message}`, 'error');
        }
    };
    input.click();
}

// ============================================================
//  工具
// ============================================================

export function setContextVars(vars) {
    currentContextVars = vars;
    // 编辑器打开时同步刷新
    if (!$('tpl-editor').classList.contains('hidden')) {
        updateEditorPreview();
    }
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text == null ? '' : String(text);
    return div.innerHTML;
}

function showToast(message, type) {
    // 复用 sidepanel.js 的全局 toast
    if (typeof window.showToast === 'function') {
        window.showToast(message, type);
    } else {
        const toast = $('toast');
        if (!toast) return;
        toast.textContent = message;
        toast.className = 'toast-show';
        toast.classList.add(
            type === 'error'
                ? 'toast-error'
                : type === 'warning'
                  ? 'toast-warning'
                  : 'toast-success'
        );
        setTimeout(() => toast.classList.remove('toast-show'), 2000);
    }
}

function showLoading(text) {
    const loading = $('loading');
    const loadingText = $('loading-text');
    if (loading && loadingText) {
        loadingText.textContent = text;
        loading.classList.remove('hidden');
    }
}

function hideLoading() {
    const loading = $('loading');
    if (loading) loading.classList.add('hidden');
}

function getUserConfig() {
    if (typeof window.getUserConfig === 'function') return window.getUserConfig();
    // fallback：直接从 storage 读
    return chrome.storage.sync.get({
        apiKey: '',
        apiUrl: 'https://api.deepseek.com/chat/completions',
        modelName: 'deepseek-chat',
    });
}

async function callAI(config) {
    const { apiKey, apiUrl, modelName, messages } = config;
    const res = await fetch(apiUrl, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
            model: modelName,
            messages,
            temperature: 0.7,
        }),
    });
    if (!res.ok) {
        const errText = await res.text();
        throw new Error(`HTTP ${res.status}: ${errText.slice(0, 200)}`);
    }
    const data = await res.json();
    return data?.choices?.[0]?.message?.content || '';
}

function openOptions() {
    try {
        if (chrome.runtime?.openOptionsPage) chrome.runtime.openOptionsPage();
    } catch (e) {
        chrome.runtime.sendMessage({ type: 'OPEN_OPTIONS_PAGE' });
    }
}
