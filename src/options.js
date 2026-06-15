/**
 * options.js - 设置页面逻辑
 *
 * 负责：
 *   1. 加载/保存 API 配置（Key、URL、模型名称）
 *   2. 加载/保存简历内容
 *   3. 步骤指示器更新
 *   4. PDF/Word 文件上传与解析
 *   5. 调试控制台：查看/下载/清空持久化日志
 */

/* global pdfjsLib, mammoth */
// pdfjsLib 与 mammoth 由 options.html 通过 <script src="lib/..."> 注入的 UMD 全局变量

import { logger } from './infra/logger.js';
import { promptStore } from './core/prompt-store.js';

// ============================================================
//  DOM 引用
// ============================================================

const $ = (id) => document.getElementById(id);

const dom = {
    apiType: $('api-type'),
    apiKey: $('api-key'),
    apiUrl: $('api-url'),
    modelName: $('model-name'),
    resume: $('resume-content'),
    resumeCharCount: $('resume-char-count'),
    btnSaveApi: $('btn-save-api'),
    btnSaveResume: $('btn-save-resume'),
    btnTestApi: $('btn-test-api'),
    apiTestResult: $('api-test-result'),
    apiStatusPill: $('api-status-pill'),
    resumeStatusPill: $('resume-status-pill'),
    btnBackToPanel: $('btn-back-to-panel'),
    toast: $('toast'),
    // 文件上传
    fileUploadArea: $('file-upload-area'),
    resumeFile: $('resume-file'),
    fileSelected: $('file-selected'),
    fileName: $('file-name'),
    fileSize: $('file-size'),
    btnRemoveFile: $('btn-remove-file'),
    loadingOverlay: $('loading-overlay'),
    // 调试控制台
    debugConsole: $('debug-console'),
    dcLog: $('dc-log'),
    dcMeta: $('dc-meta'),
    dcRefresh: $('dc-refresh'),
    dcClear: $('dc-clear'),
    dcCopy: $('dc-copy'),
    dcDownloadLog: $('dc-download-log'),
    dcLogMeta: $('dc-log-meta'),
    dcAutoScroll: $('dc-auto-scroll'),

    // ===== 简历概要确认（FEATURE-002 · 2026-06-11）=====
    profileWorkYears: $('profile-work-years'),
    profileCurrentTitle: $('profile-current-title'),
    profileIndustries: $('profile-industries'),
    profileTechStack: $('profile-tech-stack'),
    profileExpectedSalary: $('profile-expected-salary'),
    profileExpectedCities: $('profile-expected-cities'),
    btnExtractResume: $('btn-extract-resume'),
    btnSaveProfile: $('btn-save-profile'),
    resumeProfilePill: $('resume-profile-pill'),
    profileMeta: $('profile-meta'),
};

// ============================================================
//  Toast 提示
// ============================================================

let toastTimer = null;

function showToast(message, type = 'success') {
    const toast = dom.toast;
    toast.textContent = message;
    toast.className = 'toast-show';
    if (type === 'success') {
        toast.classList.add('toast-success');
        toast.classList.remove('toast-error');
    } else {
        toast.classList.add('toast-error');
        toast.classList.remove('toast-success');
    }

    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
        toast.classList.remove('toast-show');
    }, 3500);
}

// ============================================================
//  按钮三态：idle → saving/spinning → success → idle
// ============================================================

/**
 * 设置按钮的瞬时状态
 * @param {HTMLButtonElement} btn
 * @param {'idle'|'loading'|'success'|'error'} state
 * @param {string} text  state=success|error 时显示的文字
 */
function setButtonState(btn, state, text) {
    if (!btn) return;
    btn.dataset.state = state;
    const textEl = btn.querySelector('.btn-text');
    if (textEl && text) textEl.textContent = text;
}

// ============================================================
//  状态 Pill 更新
// ============================================================

function setStatusPill(pillEl, status, label) {
    if (!pillEl) return;
    pillEl.classList.remove('status-empty', 'status-ok', 'status-error');
    pillEl.classList.add(`status-${status}`);
    pillEl.textContent = label;
}

function updateAllStatusPills(config) {
    // API Pill
    if (config.apiKey && config.apiUrl) {
        setStatusPill(dom.apiStatusPill, 'ok', '✓ 已配置');
    } else if (config.apiKey) {
        setStatusPill(dom.apiStatusPill, 'error', '! 不完整');
    } else {
        setStatusPill(dom.apiStatusPill, 'empty', '未配置');
    }

    // Resume Pill
    if (config.resume && config.resume.trim().length >= 20) {
        setStatusPill(dom.resumeStatusPill, 'ok', '✓ 已就绪');
    } else if (config.resume) {
        setStatusPill(dom.resumeStatusPill, 'error', '! 内容过少');
    } else {
        setStatusPill(dom.resumeStatusPill, 'empty', '未配置');
    }

    // 步骤指示器
    const apiDone = !!(config.apiKey && config.apiUrl);
    const resumeDone = !!(config.resume && config.resume.trim().length >= 20);
    updateStepCards(apiDone, resumeDone);
}

/**
 * 升级版的步骤指示器（Bento 风格）
 * @param {boolean} apiDone
 * @param {boolean} resumeDone
 */
function updateStepCards(apiDone, resumeDone) {
    const steps = [
        { idx: 1, done: apiDone, state: 'api' },
        { idx: 2, done: apiDone, done2: resumeDone, state: 'resume' },
        { idx: 3, done: apiDone && resumeDone, state: 'ready' },
    ];

    const cards = document.querySelectorAll('.step-card');
    cards.forEach((card) => {
        const idx = parseInt(card.dataset.step, 10);
        const cfg = steps.find((s) => s.idx === idx);
        if (!cfg) return;

        card.classList.remove('active', 'completed', 'pending');
        const stateEl = card.querySelector('.step-state');
        const checkEl = card.querySelector('.step-check');

        let isDone = false;
        if (idx === 1) isDone = apiDone;
        else if (idx === 2) isDone = apiDone && resumeDone;
        else if (idx === 3) isDone = apiDone && resumeDone;

        if (isDone) {
            card.classList.add('completed');
            if (stateEl) {
                if (idx === 1) stateEl.textContent = '✓ 已配置';
                else if (idx === 2) stateEl.textContent = '✓ 已就绪';
                else if (idx === 3) stateEl.textContent = '✓ 可以开始';
            }
            if (checkEl) checkEl.classList.remove('hidden');
        } else {
            card.classList.add('pending');
            if (stateEl) {
                if (idx === 1) stateEl.textContent = '未配置';
                else if (idx === 2) stateEl.textContent = apiDone ? '待配置' : '未配置';
                else if (idx === 3) stateEl.textContent = '未就绪';
            }
            if (checkEl) checkEl.classList.add('hidden');
        }
    });
}

// ============================================================
//  Loading 状态
// ============================================================

function showLoading() {
    dom.loadingOverlay.classList.add('show');
}

function hideLoading() {
    dom.loadingOverlay.classList.remove('show');
}

// ============================================================
//  文件上传与解析
// ============================================================

let currentFile = null;

/**
 * 格式化文件大小
 */
function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

/**
 * 显示选中的文件信息
 */
function showFileSelected(file) {
    dom.fileName.textContent = file.name;
    dom.fileSize.textContent = formatFileSize(file.size);
    dom.fileSelected.classList.add('show');
}

/**
 * 隐藏选中的文件信息
 */
function hideFileSelected() {
    dom.fileSelected.classList.remove('show');
    dom.fileName.textContent = '未选择文件';
    dom.fileSize.textContent = '';
    currentFile = null;
}

/**
 * 解析 PDF 文件
 */
async function parsePdf(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = async function (e) {
            try {
                const typedarray = new Uint8Array(e.target.result);

                // 设置 PDF.js worker
                pdfjsLib.GlobalWorkerOptions.workerSrc = 'lib/pdfjs/pdf.worker.min.js';

                const pdf = await pdfjsLib.getDocument(typedarray).promise;
                let fullText = '';

                // 提取所有页面的文本
                for (let i = 1; i <= pdf.numPages; i++) {
                    const page = await pdf.getPage(i);
                    const textContent = await page.getTextContent();
                    const pageText = textContent.items.map((item) => item.str).join(' ');
                    fullText += pageText + '\n\n';
                }

                resolve(fullText.trim());
            } catch (error) {
                reject(new Error('PDF 解析失败: ' + error.message));
            }
        };
        reader.onerror = () => reject(new Error('文件读取失败'));
        reader.readAsArrayBuffer(file);
    });
}

/**
 * 解析 Word 文件
 */
async function parseDocx(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = async function (e) {
            try {
                const result = await mammoth.extractRawText({ arrayBuffer: e.target.result });
                resolve(result.value.trim());
            } catch (error) {
                reject(new Error('Word 文档解析失败: ' + error.message));
            }
        };
        reader.onerror = () => reject(new Error('文件读取失败'));
        reader.readAsArrayBuffer(file);
    });
}

/**
 * 处理文件上传
 */
async function handleFileUpload(file) {
    // 验证文件类型
    const validTypes = [
        'application/pdf',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ];

    const validExtensions = ['.pdf', '.docx'];
    const fileExtension = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();

    if (!validTypes.includes(file.type) && !validExtensions.includes(fileExtension)) {
        showToast('请上传 PDF 或 Word 文档', 'error');
        return;
    }

    // 验证文件大小 (限制 10MB)
    if (file.size > 10 * 1024 * 1024) {
        showToast('文件大小不能超过 10MB', 'error');
        return;
    }

    showLoading();
    currentFile = file;
    showFileSelected(file);

    try {
        let text = '';

        if (fileExtension === '.pdf' || file.type === 'application/pdf') {
            text = await parsePdf(file);
        } else if (
            fileExtension === '.docx' ||
            file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        ) {
            text = await parseDocx(file);
        }

        if (!text || text.trim().length === 0) {
            throw new Error('无法从文件中提取文本内容');
        }

        // 将解析出的内容填充到文本框
        dom.resume.value = text;
        updateCharCount();
        showToast(`成功解析 ${file.name}，内容已填充到文本框`);

        // V1.2 P0-#2：解析成功后自动触发 AI 提取简历概要
        //  - PDF/Word 解析 → 文本框填充 → AI 提取 6 字段 → 用户确认保存
        //  - 之前需要手动点"AI 智能提取"按钮，对长简历用户容易漏掉这一步
        //  - 提取失败不影响文件解析结果（用户已可手动点按钮）
        try {
            await extractResumeInfo({ silent: true });
        } catch (extractErr) {
            console.warn('[handleFileUpload] 自动提取概要失败（不影响文件解析）', extractErr);
        }
    } catch (error) {
        console.error('文件解析失败:', error);
        showToast(error.message || '文件解析失败，请重试', 'error');
        hideFileSelected();
    } finally {
        hideLoading();
    }
}

/**
 * 文件上传点击事件
 */
dom.fileUploadArea.addEventListener('click', () => {
    dom.resumeFile.click();
});

/**
 * 文件选择事件
 */
dom.resumeFile.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
        handleFileUpload(file);
    }
});

/**
 * 拖拽事件
 */
dom.fileUploadArea.addEventListener('dragover', (e) => {
    e.preventDefault();
    e.stopPropagation();
    dom.fileUploadArea.classList.add('dragover');
});

dom.fileUploadArea.addEventListener('dragleave', (e) => {
    e.preventDefault();
    e.stopPropagation();
    dom.fileUploadArea.classList.remove('dragover');
});

dom.fileUploadArea.addEventListener('drop', (e) => {
    e.preventDefault();
    e.stopPropagation();
    dom.fileUploadArea.classList.remove('dragover');

    const files = e.dataTransfer.files;
    if (files.length > 0) {
        handleFileUpload(files[0]);
    }
});

/**
 * 移除文件按钮
 */
dom.btnRemoveFile.addEventListener('click', () => {
    hideFileSelected();
    dom.resumeFile.value = '';
});

// ============================================================
//  步骤指示器更新（已升级为 updateStepCards / updateAllStatusPills）
// ============================================================

// ============================================================
//  加载配置
// ============================================================

/**
 * 集中读取用户配置
 * - API 类配置：chrome.storage.sync（< 8KB，可跨设备同步）
 * - 简历：chrome.storage.local（可能 > 8KB，单项 5MB 上限）
 */
async function getCurrentConfig() {
    const apiDefaults = {
        apiType: 'openai',
        apiKey: '',
        apiUrl: 'https://api.deepseek.com/chat/completions',
        modelName: 'deepseek-chat',
    };
    const localDefaults = { resume: '' };
    const [apiCfg, localCfg] = await Promise.all([
        chrome.storage.sync.get(apiDefaults),
        chrome.storage.local.get(localDefaults),
    ]);
    return { ...apiDefaults, ...apiCfg, ...localDefaults, ...localCfg };
}

async function loadConfig() {
    try {
        const config = await getCurrentConfig();

        dom.apiType.value = config.apiType;
        dom.apiKey.value = config.apiKey;
        dom.apiUrl.value = config.apiUrl;
        dom.modelName.value = config.modelName;
        dom.resume.value = config.resume;
        updateCharCount();

        // 更新顶部 Pill 和步骤卡
        updateAllStatusPills(config);
    } catch (e) {
        console.error('加载配置失败:', e);
        showToast('加载配置失败', 'error');
    }
}

// ============================================================
//  字符计数
// ============================================================

function updateCharCount() {
    if (!dom.resumeCharCount) return;
    const len = dom.resume.value.trim().length;
    dom.resumeCharCount.textContent = `${len} 字${len < 20 ? '（建议 ≥ 20 字）' : ''}`;
    dom.resumeCharCount.classList.toggle('warn', len > 0 && len < 20);
}

dom.resume.addEventListener('input', updateCharCount);

// ============================================================
//  保存配置（带按钮三态反馈）
// ============================================================

async function saveApiConfig() {
    const apiKey = dom.apiKey.value.trim();
    if (!apiKey) {
        showToast('请输入 API Key', 'error');
        dom.apiKey.focus();
        return;
    }

    const config = {
        apiType: dom.apiType.value,
        apiKey: apiKey,
        apiUrl: dom.apiUrl.value.trim() || 'https://api.deepseek.com/chat/completions',
        modelName: dom.modelName.value.trim() || 'deepseek-chat',
    };

    // 按钮变 loading
    setButtonState(dom.btnSaveApi, 'loading', '保存中...');

    try {
        // 4 个字段一次性保存到 sync：apiType / apiKey / apiUrl / modelName
        await chrome.storage.sync.set(config);

        // 立即更新 Pill（不等下一次 loadConfig）
        const fresh = await getCurrentConfig();
        updateAllStatusPills(fresh);
        if (typeof updateStepCards === 'function') {
            const apiDone = !!(fresh.apiKey && fresh.apiUrl);
            const resumeDone = !!(fresh.resume && fresh.resume.trim().length >= 20);
            updateStepCards(apiDone, resumeDone);
        }

        // 按钮变 success
        setButtonState(dom.btnSaveApi, 'success', '✓ 已保存');
        showToast('API 已保存 ✓（Key / URL / 类型 / 模型）');

        // 2s 后恢复
        setTimeout(() => {
            setButtonState(dom.btnSaveApi, 'idle', '保存 API');
        }, 2000);
    } catch (e) {
        console.error('保存配置失败:', e);
        setButtonState(dom.btnSaveApi, 'error', '✗ 保存失败');
        showToast('保存失败：' + (e?.message || '请重试'), 'error');
        setTimeout(() => {
            setButtonState(dom.btnSaveApi, 'idle', '保存 API');
        }, 2000);
    }
}

async function saveResume() {
    const resume = dom.resume.value.trim();
    if (!resume) {
        showToast('请填写简历内容', 'error');
        dom.resume.focus();
        return;
    }
    if (resume.length < 20) {
        showToast('简历内容过短（建议 ≥ 20 字）', 'error');
        return;
    }

    // V1.2 P2-#8：保存前先读旧简历，计算长度变化
    //  - 变化 ≥ 20% → 自动触发 AI 提取（用户大概率改了重要内容）
    //  - 变化 < 20% → 跳过（轻微修正不值得再花一次 AI 调用）
    //  - 首次保存（无旧版）→ 走"无历史"分支，变化视为 100% → 触发
    const { resume: oldResume = '' } = await chrome.storage.local.get('resume');
    const lenDelta = oldResume
        ? Math.abs(resume.length - oldResume.length) / Math.max(oldResume.length, 1)
        : 1;
    const shouldAutoExtract = lenDelta >= 0.2;

    setButtonState(dom.btnSaveResume, 'loading', '保存中...');

    try {
        // ⚠️ 简历可能很大（PDF 解析后常常超过 8KB），
        //  chrome.storage.sync 单条 8KB 限制 → 必须存 local（5MB/项）
        await chrome.storage.local.set({ resume });

        const fresh = await getCurrentConfig();
        updateAllStatusPills(fresh);
        if (typeof updateStepCards === 'function') updateStepCards(fresh);

        setButtonState(dom.btnSaveResume, 'success', '✓ 已保存');
        showToast(`简历已保存 ✓（${resume.length.toLocaleString()} 字）`);

        setTimeout(() => {
            setButtonState(dom.btnSaveResume, 'idle', '保存简历');
        }, 2000);

        // V1.2 P2-#8：长度变化 ≥ 20% 时自动触发 AI 提取（静默模式，不弹 toast）
        if (shouldAutoExtract) {
            console.log(
                `[saveResume] 长度变化 ${(lenDelta * 100).toFixed(1)}% ≥ 20%，自动触发 AI 提取`
            );
            try {
                await extractResumeInfo({ silent: true });
            } catch (extractErr) {
                console.warn('[saveResume] 自动提取失败（不影响保存）', extractErr);
            }
        } else {
            console.log(
                `[saveResume] 长度变化 ${(lenDelta * 100).toFixed(1)}% < 20%，跳过自动提取`
            );
        }
    } catch (e) {
        console.error('保存简历失败:', e);
        setButtonState(dom.btnSaveResume, 'error', '✗ 保存失败');
        showToast('保存失败：' + (e?.message || '请重试'), 'error');
        setTimeout(() => {
            setButtonState(dom.btnSaveResume, 'idle', '保存简历');
        }, 2500);
    }
}

// ============================================================
//  简历概要（FEATURE-002 · 2026-06-11）
//
//  流程：保存简历 → 手动/自动点「AI 智能提取」→ 字段填入 → 「确认保存」
//  存储：chrome.storage.local  key = resumeProfile
//  字段：workYears / currentTitle / industries / techStack / expectedSalary / expectedCities
// ============================================================

const PROFILE_FIELDS = [
    'workYears',
    'currentTitle',
    'industries',
    'techStack',
    'expectedSalary',
    'expectedCities',
];

/**
 * 从表单读取当前值
 */
function readProfileFromForm() {
    return {
        workYears: (dom.profileWorkYears.value || '').trim(),
        currentTitle: (dom.profileCurrentTitle.value || '').trim(),
        industries: (dom.profileIndustries.value || '').trim(),
        techStack: (dom.profileTechStack.value || '').trim(),
        expectedSalary: (dom.profileExpectedSalary.value || '').trim(),
        expectedCities: (dom.profileExpectedCities.value || '').trim(),
    };
}

/**
 * 把数据回填到表单（空值显示为空字符串）
 */
function fillProfileForm(profile) {
    const safe = profile || {};
    dom.profileWorkYears.value = safe.workYears || '';
    dom.profileCurrentTitle.value = safe.currentTitle || '';
    dom.profileIndustries.value = safe.industries || '';
    dom.profileTechStack.value = safe.techStack || '';
    dom.profileExpectedSalary.value = safe.expectedSalary || '';
    dom.profileExpectedCities.value = safe.expectedCities || '';
}

/**
 * 更新概要卡的状态 pill + meta 文案
 */
function updateProfileStatus(profile) {
    const hasData = profile && PROFILE_FIELDS.some((k) => profile[k] && String(profile[k]).trim());
    if (!hasData) {
        setStatusPill(dom.resumeProfilePill, 'empty', '未提取');
        dom.profileMeta.textContent = '尚未提取 · 保存简历后点「AI 智能提取」开始';
        return;
    }
    const fieldsCount = PROFILE_FIELDS.filter(
        (k) => profile[k] && String(profile[k]).trim()
    ).length;
    const ts = profile.extractedAt ? new Date(profile.extractedAt).toLocaleString('zh-CN') : '';
    setStatusPill(dom.resumeProfilePill, 'ok', `✓ 已就绪 (${fieldsCount}/6)`);
    dom.profileMeta.innerHTML = ts
        ? `上次提取：<strong>${ts}</strong> · 可直接修改后再次保存`
        : `已加载 ${fieldsCount}/6 字段 · 可直接修改后再次保存`;
}

/**
 * 加载概要（启动时调用）
 */
async function loadResumeProfile() {
    try {
        const { resumeProfile } = await chrome.storage.local.get('resumeProfile');
        fillProfileForm(resumeProfile);
        updateProfileStatus(resumeProfile);
    } catch (e) {
        console.error('加载简历概要失败:', e);
    }
}

/**
 * 保存概要（不调用 AI，直接存当前表单值）
 */
async function saveResumeProfile() {
    const profile = readProfileFromForm();
    profile.savedAt = Date.now();
    setButtonState(dom.btnSaveProfile, 'loading', '保存中...');
    try {
        await chrome.storage.local.set({ resumeProfile: profile });
        setButtonState(dom.btnSaveProfile, 'success', '✓ 已保存');
        showToast('简历概要已保存 ✓');
        updateProfileStatus(profile);
        setTimeout(() => setButtonState(dom.btnSaveProfile, 'idle', '确认保存'), 2000);
    } catch (e) {
        console.error('保存简历概要失败:', e);
        setButtonState(dom.btnSaveProfile, 'error', '✗ 保存失败');
        showToast('保存失败：' + (e?.message || '请重试'), 'error');
        setTimeout(() => setButtonState(dom.btnSaveProfile, 'idle', '确认保存'), 2500);
    }
}

/**
 * AI 智能提取（调 background.js 的 callAi action）
 *
 * @param {Object} [opts]
 * @param {boolean} [opts.silent=false] V1.2 P0-#2 静默模式：文件解析后自动调用，
 *   不弹 toast（避免与"文件解析成功"toast 冲突），仅在按钮上反馈结果
 */
async function extractResumeInfo(opts = {}) {
    const { silent = false } = opts;
    const resume = dom.resume.value.trim();
    if (!resume || resume.length < 20) {
        if (!silent) showToast('请先在「个人简历」粘贴 ≥ 20 字内容', 'error');
        return;
    }

    const config = await getCurrentConfig();
    if (!config.apiKey || !config.apiUrl) {
        if (!silent) showToast('请先在「API 设置」配置 Key 和 URL', 'error');
        return;
    }

    setButtonState(dom.btnExtractResume, 'loading', 'AI 提取中…');
    try {
        const tpl = await promptStore.getActiveTemplate('resume-extraction');
        const template = tpl?.template || '';
        const prompt = template.replace(/\{resume\}/g, resume);

        // 复用 sidepanel 的消息模式：让 background.js 转发 AI 请求
        const content = await new Promise((resolve, reject) => {
            chrome.runtime.sendMessage(
                {
                    action: 'callAi',
                    apiUrl: config.apiUrl,
                    apiKey: config.apiKey,
                    apiType: config.apiType,
                    modelName: config.modelName,
                    prompt,
                },
                (response) => {
                    if (chrome.runtime.lastError)
                        return reject(new Error(chrome.runtime.lastError.message));
                    if (!response?.success)
                        return reject(new Error(response?.error || 'AI 调用失败'));
                    resolve(response.content);
                }
            );
        });

        // 解析 JSON（带宽松匹配：容许 AI 在前后多说了几句废话）
        const jsonText = (content.match(/\{[\s\S]*\}/) || [''])[0];
        if (!jsonText) throw new Error('AI 未返回 JSON，请重试');
        const parsed = JSON.parse(jsonText);

        // 回填表单（即使某些字段缺失也 OK）
        const filled = {};
        for (const k of PROFILE_FIELDS) {
            const v = parsed[k];
            filled[k] = v == null || v === '' ? '' : String(v);
        }
        filled.extractedAt = Date.now();
        fillProfileForm(filled);

        // 不自动保存到 storage，等用户点「确认保存」
        const fieldsCount = PROFILE_FIELDS.filter((k) => filled[k]).length;
        // V1.2 P1-#6 7 States：按字段数区分 success / partial / uncertain
        if (fieldsCount === 6) {
            setButtonState(dom.btnExtractResume, 'success', `✓ 已提取 (${fieldsCount}/6)`);
        } else if (fieldsCount >= 3) {
            setButtonState(dom.btnExtractResume, 'partial', `⚠️ 部分提取 (${fieldsCount}/6)`);
        } else if (fieldsCount > 0) {
            setButtonState(dom.btnExtractResume, 'uncertain', `❓ 提取稀少 (${fieldsCount}/6)`);
        } else {
            setButtonState(dom.btnExtractResume, 'uncertain', `❓ 全部为空`);
        }
        if (!silent) {
            showToast(`提取完成 (${fieldsCount}/6 字段)，请核对后点「确认保存」`);
        }
        if (dom.profileMeta) {
            dom.profileMeta.innerHTML = `提取于 <strong>刚刚</strong> · 字段已填入，请核对后点「确认保存」`;
        }
        setStatusPill(
            dom.resumeProfilePill,
            fieldsCount > 0 ? 'ok' : 'empty',
            fieldsCount > 0 ? `待确认 (${fieldsCount}/6)` : '提取为空'
        );
        setTimeout(() => setButtonState(dom.btnExtractResume, 'idle', 'AI 智能提取'), 3000);
    } catch (e) {
        console.error('AI 提取失败:', e);
        // V1.2 P1-#6 7 States：JSON 解析失败 → uncertain；其它错误 → error
        const errMsg = e?.message || '';
        const isParseError = /JSON|未返回|parse/i.test(errMsg);
        if (isParseError) {
            setButtonState(dom.btnExtractResume, 'uncertain', '❓ 格式无法解析');
        } else {
            setButtonState(dom.btnExtractResume, 'error', '✗ 提取失败');
        }
        if (!silent) {
            showToast('提取失败：' + (e?.message || '请重试'), 'error');
        }
        setTimeout(() => setButtonState(dom.btnExtractResume, 'idle', 'AI 智能提取'), 3000);
    }
}

// ============================================================
//  测试连接（发送最简 "hi" 请求验证 key/URL）
// ============================================================

function showTestResult(type, text) {
    if (!dom.apiTestResult) return;
    dom.apiTestResult.classList.remove('hidden', 'test-success', 'test-error', 'test-info');
    dom.apiTestResult.classList.add(`test-${type}`);
    dom.apiTestResult.textContent = text;
}

function hideTestResult() {
    if (!dom.apiTestResult) return;
    dom.apiTestResult.classList.add('hidden');
}

async function testApiConnection() {
    const apiKey = dom.apiKey.value.trim();
    const apiUrl = dom.apiUrl.value.trim();
    const apiType = dom.apiType.value;
    const modelName =
        dom.modelName.value.trim() ||
        (apiType === 'anthropic' ? 'claude-3-5-sonnet-20241022' : 'gpt-4o-mini');

    if (!apiKey) {
        showTestResult('error', '❌ 请先填写 API Key');
        showToast('请先填写 API Key', 'error');
        return;
    }
    if (!apiUrl) {
        showTestResult('error', '❌ 请先填写 API Base URL');
        return;
    }

    setButtonState(dom.btnTestApi, 'loading', '测试中...');
    showTestResult('info', '⏳ 正在验证连接，请稍候...');

    try {
        // 跨域 fetch 走 background service worker（绕 CORS）
        const resp = await chrome.runtime.sendMessage({
            action: 'testApi',
            payload: { apiType, apiUrl, apiKey, modelName },
        });

        // 诊断日志：方便排查 "未知错误"
        console.log('[testApi] resp =', resp, 'lastError =', chrome.runtime.lastError?.message);

        if (chrome.runtime.lastError) {
            throw new Error(chrome.runtime.lastError.message || '调用后台失败');
        }

        if (resp && resp.ok) {
            showTestResult('success', `✅ 连接成功！模型：${resp.model}（HTTP ${resp.status}）`);
            setButtonState(dom.btnTestApi, 'success', '✓ 连接成功');
            setTimeout(() => setButtonState(dom.btnTestApi, 'idle', '测试连接'), 2000);
        } else if (resp && resp.error) {
            // 后台明确返回的错误（例如 HTTP 401、模型名错误、未识别 action 等）
            // V1.2 P1-#6 7 States：401/404 等 HTTP 错误 → partial（可重试）
            //                   模型返回空 → uncertain（配置问题）
            const errMsg = resp.error;
            const isHttpError = /HTTP\s*\d{3}/.test(errMsg);
            const isModelEmpty = /空|empty|没有|not found/i.test(errMsg);
            if (isModelEmpty) {
                setButtonState(dom.btnTestApi, 'uncertain', '❓ 模型不可用');
                setTimeout(() => setButtonState(dom.btnTestApi, 'idle', '测试连接'), 3000);
            } else if (isHttpError) {
                setButtonState(dom.btnTestApi, 'partial', '⚠️ 连接异常（重试）');
                setTimeout(() => setButtonState(dom.btnTestApi, 'idle', '测试连接'), 3000);
            }
            throw new Error(errMsg);
        } else {
            // resp 是 undefined —— 最常见：扩展没重新加载，旧 SW 不认识 testApi
            setButtonState(dom.btnTestApi, 'uncertain', '❓ 后台无响应');
            setTimeout(() => setButtonState(dom.btnTestApi, 'idle', '测试连接'), 3000);
            throw new Error(
                '后台未返回结果。请打开 chrome://extensions/ 找到本扩展并点击 🔄 重新加载，然后重试。'
            );
        }
    } catch (e) {
        console.error('[testApi] 失败:', e);
        showTestResult('error', '❌ ' + (e?.message || e));
        // 7 States：catch 走 error（但 inner 分支已设过 partial/uncertain 的会保持）
        if (
            dom.btnTestApi?.dataset?.state !== 'partial' &&
            dom.btnTestApi?.dataset?.state !== 'uncertain'
        ) {
            setButtonState(dom.btnTestApi, 'error', '✗ 失败');
            setTimeout(() => setButtonState(dom.btnTestApi, 'idle', '测试连接'), 2000);
        }
    }
}

// ============================================================
//  事件绑定
// ============================================================

dom.btnSaveApi.addEventListener('click', saveApiConfig);
dom.btnSaveResume.addEventListener('click', saveResume);
if (dom.btnTestApi) dom.btnTestApi.addEventListener('click', testApiConnection);

// ===== FEATURE-002 简历概要事件（2026-06-11）=====
if (dom.btnExtractResume) dom.btnExtractResume.addEventListener('click', extractResumeInfo);
if (dom.btnSaveProfile) dom.btnSaveProfile.addEventListener('click', saveResumeProfile);
// 用户手动修改字段后，把 pill 切回「待确认」
[
    'profileWorkYears',
    'profileCurrentTitle',
    'profileIndustries',
    'profileTechStack',
    'profileExpectedSalary',
    'profileExpectedCities',
].forEach((k) => {
    if (dom[k])
        dom[k].addEventListener('input', () => {
            setStatusPill(dom.resumeProfilePill, 'empty', '待保存');
        });
});

// 监听输入变化清除旧的测试结果
['apiKey', 'apiUrl', 'modelName', 'apiType'].forEach((k) => {
    if (dom[k]) dom[k].addEventListener('input', hideTestResult);
});

// 快捷键保存 Ctrl+S（仅 API 区域，简历另算）
document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        // 默认行为：保存 API；如果焦点在 textarea，则只保存简历
        const active = document.activeElement;
        if (active === dom.resume) {
            saveResume();
        } else {
            saveApiConfig();
        }
    }
});

// ============================================================
//  返回侧边栏
// ============================================================

if (dom.btnBackToPanel) {
    dom.btnBackToPanel.addEventListener('click', async (e) => {
        e.preventDefault();
        try {
            // 优先尝试关闭当前 tab 并打开侧边栏
            const win = await chrome.windows.getCurrent();
            await chrome.sidePanel.open({ windowId: win.id });
            window.close();
        } catch (err) {
            // 兜底：跳到侧边栏页面
            chrome.tabs.create({ url: chrome.runtime.getURL('sidepanel.html') });
            window.close();
        }
    });
}

// ============================================================
//  初始化
// ============================================================

/**
 * 心跳检测：ping background SW，确认它已经加载并响应
 * 失败时显示全屏 banner，提示用户去 chrome://extensions 重新加载
 */
async function pingBackground() {
    try {
        const resp = await Promise.race([
            chrome.runtime.sendMessage({ action: 'ping' }),
            new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 2000)),
        ]);
        if (resp && resp.ok) {
            console.log('[init] background SW is alive, pong ts =', resp.ts);
            return true;
        }
        console.warn('[init] background SW responded but not ok:', resp);
        return false;
    } catch (e) {
        console.warn('[init] ping background failed:', e?.message || e);
        return false;
    }
}

function showReloadExtensionBanner() {
    const banner = document.createElement('div');
    banner.id = 'reload-extension-banner';
    banner.innerHTML = `
        <div class="re-banner-inner">
            <div class="re-banner-icon">⚠️</div>
            <div class="re-banner-text">
                <strong>扩展未就绪</strong>
                <span>设置页面已加载，但后台 service worker 没响应。请打开
                    <code>chrome://extensions/</code> → 找到本扩展 → 点击
                    <strong>🔄 重新加载</strong> 按钮，然后回到此页面刷新一次。
                </span>
            </div>
            <button class="re-banner-btn" id="re-banner-dismiss">知道了</button>
        </div>
    `;
    document.body.prepend(banner);
    document.getElementById('re-banner-dismiss')?.addEventListener('click', () => banner.remove());
}

async function init() {
    const alive = await pingBackground();
    if (!alive) {
        showReloadExtensionBanner();
        // ⚠️ ping 失败时不要静默往下走，所有依赖 SW 的功能都不可用
        return;
    }
    await loadConfig();
    await loadResumeProfile(); // FEATURE-002 加载概要
    initDebugConsole();
    wrapRuntimeSendMessage();
}

// ============================================================
//  调试控制台（拦截 chrome.runtime.sendMessage + 收集 console）
// ============================================================

const dcBuffer = [];
const DC_MAX = 500;

function dcLog(level, ...args) {
    const ts = new Date().toLocaleTimeString('zh-CN', { hour12: false });
    const line = args
        .map((a) => {
            if (a instanceof Error) return `${a.name}: ${a.message}\n${a.stack || ''}`;
            if (typeof a === 'object') {
                try {
                    return JSON.stringify(a, null, 2);
                } catch (_) {
                    return String(a);
                }
            }
            return String(a);
        })
        .join(' ');
    dcBuffer.push({ ts, level, line });
    if (dcBuffer.length > DC_MAX) dcBuffer.shift();
    renderDebugConsole();
}

function renderDebugConsole() {
    if (!dom.dcLog) return;
    if (!dom.debugConsole?.open) return; // 用户没展开就不 render
    const text = dcBuffer.map((e) => `[${e.ts}][${e.level.toUpperCase()}] ${e.line}`).join('\n');
    dom.dcLog.textContent = text;
    if (dom.dcAutoScroll?.checked) {
        dom.dcLog.scrollTop = dom.dcLog.scrollHeight;
    }
}

function wrapRuntimeSendMessage() {
    if (!chrome?.runtime?.sendMessage) return;
    const orig = chrome.runtime.sendMessage.bind(chrome.runtime);
    chrome.runtime.sendMessage = function (msg, ...rest) {
        dcLog('→out', msg);
        const p = orig(msg, ...rest);
        p.then((resp) => dcLog('←ok', resp)).catch((e) => dcLog('←err', e?.message || String(e)));
        return p;
    };
}

function patchConsole() {
    const levels = ['log', 'warn', 'error', 'info', 'debug'];
    levels.forEach((lv) => {
        const orig = console[lv].bind(console);
        console[lv] = (...args) => {
            try {
                dcLog(lv, ...args);
            } catch (_) {}
            orig(...args);
        };
    });
    window.addEventListener('error', (e) =>
        dcLog('err', `[window.error] ${e.message} @ ${e.filename}:${e.lineno}`)
    );
    window.addEventListener('unhandledrejection', (e) =>
        dcLog('err', `[promise] ${e.reason?.message || e.reason}`)
    );
}

async function refreshDcMeta() {
    if (!dom.dcMeta) return;
    try {
        const info = {
            ext_version: chrome.runtime.getManifest().version,
            user_agent: navigator.userAgent,
            url: location.href,
            time: new Date().toLocaleString('zh-CN', { hour12: false }),
        };
        dom.dcMeta.textContent = `版本 v${info.ext_version}  |  UA: ${info.user_agent.split(') ')[0]})  |  ${info.time}`;
    } catch (e) {
        dom.dcMeta.textContent = '无法读取版本信息：' + e.message;
    }
}

function initDebugConsole() {
    patchConsole();
    refreshDcMeta();
    dom.dcRefresh?.addEventListener('click', () => {
        renderDebugConsole();
        showToast('已刷新', 'success', 1200);
    });
    dom.dcClear?.addEventListener('click', async () => {
        dcBuffer.length = 0;
        try {
            await logger.clear();
        } catch {}
        renderDebugConsole();
        showToast('已清空（页面缓冲 + 持久化日志）', 'success', 1200);
    });
    dom.dcCopy?.addEventListener('click', async () => {
        try {
            // 复制持久化日志（更全）
            const text = await logger.toText();
            await navigator.clipboard.writeText(text);
            showToast(`已复制 ${text.length} 字符的日志`, 'success', 1500);
        } catch {
            showToast('复制失败，请手动选择', 'error');
        }
    });
    dom.dcDownloadLog?.addEventListener('click', async () => {
        try {
            await logger.download();
            showToast('已开始下载 .log 文件', 'success', 1500);
        } catch (e) {
            showToast('下载失败：' + (e?.message || e), 'error');
        }
    });
    dom.debugConsole?.addEventListener('toggle', () => {
        if (dom.debugConsole.open) renderDebugConsole();
    });

    // 实时刷新持久化日志计数
    const updateMeta = () => {
        if (dom.dcLogMeta) dom.dcLogMeta.textContent = `日志：${dcBuffer.length} 条`;
    };
    updateMeta();
    logger.onChange(() => updateMeta());
}

init();
