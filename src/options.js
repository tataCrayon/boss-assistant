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
    // V1.3 P2-MCP：小红书 MCP
    xhsMcpEnabled: $('xhs-mcp-enabled'),
    xhsMcpEndpoint: $('xhs-mcp-endpoint'),
    xhsMcpSearchCount: $('xhs-mcp-search-count'),
    xhsMcpDetailCount: $('xhs-mcp-detail-count'),
    xhsMcpToolAuth: $('xhs-mcp-tool-auth'),
    xhsMcpToolSearch: $('xhs-mcp-tool-search'),
    xhsMcpToolDetail: $('xhs-mcp-tool-detail'),
    btnXhsMcpTest: $('btn-xhs-mcp-test'),
    btnXhsMcpAuth: $('btn-xhs-mcp-auth'),
    btnXhsMcpSave: $('btn-xhs-mcp-save'),
    xhsMcpStatusPill: $('xhs-mcp-status-pill'),
    xhsMcpGuide: $('xhs-mcp-guide'),
    xhsMcpTestResult: $('xhs-mcp-test-result'),
    // V2.0 隐私中心
    privacyOrigins: $('privacy-origins'),
    privacyStorage: $('privacy-storage'),
    btnPrivacyExport: $('btn-privacy-export'),
    btnPrivacyImport: $('btn-privacy-import'),
    privacyImportFile: $('privacy-import-file'),
    btnPrivacyClearAll: $('btn-privacy-clear-all'),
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
    // V1.3.1：支持 opts.duration 自定义时长（此前调用方传了第三参但签名不收，全部无效）
    const duration = opts.duration || 3500;
    toastTimer = setTimeout(() => {
        toast.classList.remove('toast-show');
    }, duration);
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

        // V1.3 P2-MCP：加载小红书 MCP 配置
        await loadXhsMcpConfig();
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

// ============================================================
//  宿主权限动态授权（V1.3.1 权限收敛）
//  manifest 不再静态申请 <all_urls>；用户保存 API / MCP 配置时，
//  借助点击手势运行时申请该域名的访问权限。拒绝时给出明确后果说明。
// ============================================================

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
 * 确保已授权访问某个 URL 的宿主（可选权限）。
 * @returns {Promise<boolean>} 是否已授权
 */
async function ensureHostPermission(url) {
    const pattern = originPatternOf(url);
    if (!pattern) return true; // URL 异常时交给后续请求逻辑报错
    try {
        const already = await chrome.permissions.contains({ origins: [pattern] });
        if (already) return true;
        const granted = await chrome.permissions.request({ origins: [pattern] });
        return granted;
    } catch (e) {
        console.warn('[permissions] 授权流程异常', e);
        return false;
    }
}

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
        // V1.3.1 权限收敛：manifest 不再申请 <all_urls>，
        // 保存时（有用户手势）动态申请该 API 域名的访问权限
        const granted = await ensureHostPermission(config.apiUrl);
        if (!granted) {
            showToast(
                '⚠️ 未授权访问该 API 域名：分析功能将无法使用。可稍后重新点"保存 API"再授权。',
                'warning',
                { duration: 6000 }
            );
        }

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
        // V1.3.1 修复：此前误传整个配置对象 → apiDone 恒为真、resumeDone 为 undefined，
        // 步骤卡 2/3 保存简历后永远回退显示"未配置"
        if (typeof updateStepCards === 'function') {
            updateStepCards(!!(fresh.apiKey && fresh.apiUrl), !!fresh.resume);
        }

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
        // V1.3.1 修复：用函数替换器，避免简历内容里的 $&/$'/$$ 等 $ 序列被解释为替换模式
        const prompt = template.replace(/\{resume\}/g, () => resume);

        // 复用 sidepanel 的消息模式：让 background.js 转发 AI 请求
        // V1.3.1 修复：字段必须包在 payload 里（background 端 handleCallAi(message.payload)），
        //  此前平铺在顶层导致 AI 提取永远报"请先填写 API Base URL"
        const content = await new Promise((resolve, reject) => {
            chrome.runtime.sendMessage(
                {
                    action: 'callAi',
                    payload: {
                        apiUrl: config.apiUrl,
                        apiKey: config.apiKey,
                        apiType: config.apiType,
                        modelName: config.modelName,
                        prompt,
                    },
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
//  小红书 MCP 配置（V1.3 P2-MCP）
// ============================================================

const XHS_MCP_STORAGE_KEY = 'xhsMcpConfig';
const XHS_MCP_DEFAULTS = {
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

function getXhsMcpConfigFromForm() {
    return {
        enabled: dom.xhsMcpEnabled?.checked ?? true,
        endpoint: (dom.xhsMcpEndpoint?.value || '').trim() || XHS_MCP_DEFAULTS.endpoint,
        transport: 'http',
        searchCount: Math.min(
            50,
            Math.max(1, parseInt(dom.xhsMcpSearchCount?.value, 10) || XHS_MCP_DEFAULTS.searchCount)
        ),
        detailCount: Math.min(
            20,
            Math.max(1, parseInt(dom.xhsMcpDetailCount?.value, 10) || XHS_MCP_DEFAULTS.detailCount)
        ),
        toolNames: {
            auth: (dom.xhsMcpToolAuth?.value || '').trim() || XHS_MCP_DEFAULTS.toolNames.auth,
            search: (dom.xhsMcpToolSearch?.value || '').trim() || XHS_MCP_DEFAULTS.toolNames.search,
            detail: (dom.xhsMcpToolDetail?.value || '').trim() || XHS_MCP_DEFAULTS.toolNames.detail,
        },
    };
}

async function loadXhsMcpConfig() {
    try {
        const data = await chrome.storage.sync.get(XHS_MCP_STORAGE_KEY);
        const cfg = { ...XHS_MCP_DEFAULTS, ...(data[XHS_MCP_STORAGE_KEY] || {}) };

        if (dom.xhsMcpEnabled) dom.xhsMcpEnabled.checked = cfg.enabled;
        if (dom.xhsMcpEndpoint) dom.xhsMcpEndpoint.value = cfg.endpoint;
        if (dom.xhsMcpSearchCount) dom.xhsMcpSearchCount.value = String(cfg.searchCount);
        if (dom.xhsMcpDetailCount) dom.xhsMcpDetailCount.value = String(cfg.detailCount);
        if (dom.xhsMcpToolAuth) dom.xhsMcpToolAuth.value = cfg.toolNames.auth;
        if (dom.xhsMcpToolSearch) dom.xhsMcpToolSearch.value = cfg.toolNames.search;
        if (dom.xhsMcpToolDetail) dom.xhsMcpToolDetail.value = cfg.toolNames.detail;

        updateXhsMcpStatusPill(cfg, null);
    } catch (e) {
        console.error('[loadXhsMcpConfig] 失败:', e);
    }
}

async function saveXhsMcpConfig() {
    const cfg = getXhsMcpConfigFromForm();

    setButtonState(dom.btnXhsMcpSave, 'loading', '保存中...');
    try {
        // V1.3.1 权限收敛：MCP 端点（默认 localhost:18060）同样走动态授权
        const granted = await ensureHostPermission(cfg.endpoint);
        if (!granted) {
            showToast('⚠️ 未授权访问该端点：公司研究功能将无法连接 MCP Server。', 'warning', {
                duration: 6000,
            });
        }
        await chrome.storage.sync.set({ [XHS_MCP_STORAGE_KEY]: cfg });
        updateXhsMcpStatusPill(cfg, null);
        setButtonState(dom.btnXhsMcpSave, 'success', '✓ 已保存');
        showToast('小红书 MCP 配置已保存 ✓');
        setTimeout(() => setButtonState(dom.btnXhsMcpSave, 'idle', '保存配置'), 2000);
    } catch (e) {
        console.error('[saveXhsMcpConfig] 失败:', e);
        setButtonState(dom.btnXhsMcpSave, 'error', '✗ 保存失败');
        showToast('保存失败：' + (e?.message || '请重试'), 'error');
        setTimeout(() => setButtonState(dom.btnXhsMcpSave, 'idle', '保存配置'), 2500);
    }
}

function updateXhsMcpStatusPill(cfg, authResult) {
    if (!dom.xhsMcpStatusPill) return;

    if (!cfg || !cfg.enabled) {
        setStatusPill(dom.xhsMcpStatusPill, 'empty', '已禁用');
        return;
    }

    if (authResult === null || authResult === undefined) {
        // 仅保存/加载时，不知道连接状态，显示"已配置"
        setStatusPill(dom.xhsMcpStatusPill, 'ok', '✓ 已配置');
        return;
    }

    if (authResult.loggedIn) {
        const name = authResult.account?.nickname || authResult.account?.userId || '已登录';
        setStatusPill(dom.xhsMcpStatusPill, 'ok', `✓ ${name}`);
    } else {
        setStatusPill(dom.xhsMcpStatusPill, 'error', '! 未登录');
    }
}

function showXhsMcpGuide(type, message) {
    if (!dom.xhsMcpGuide) return;
    dom.xhsMcpGuide.classList.remove('hidden', 'test-success', 'test-error', 'test-info');
    dom.xhsMcpGuide.classList.add(`test-${type}`);
    dom.xhsMcpGuide.innerHTML = message;
}

function hideXhsMcpGuide() {
    if (!dom.xhsMcpGuide) return;
    dom.xhsMcpGuide.classList.add('hidden');
}

function getXhsMcpSetupGuideHtml() {
    return `
        <div style="text-align:left">
            <p class="text-xs font-semibold mb-1" style="color: var(--color-warning)">如何启动小红书 MCP Server</p>
            <ol class="text-[11px] leading-relaxed" style="color: var(--color-text-secondary); padding-left: 16px; margin: 4px 0">
                <li>安装 Docker 或 Go 环境</li>
                <li>执行：<code style="background:#f1f5f9;padding:1px 4px;border-radius:4px">docker run -p 18060:18060 xpzouying/xiaohongshu-mcp</code></li>
                <li>首次使用需运行登录工具并扫码完成授权</li>
                <li>点击上方「检测登录状态」确认连接</li>
            </ol>
            <p class="text-[10px] mt-1" style="color: var(--color-text-muted)">
                源码与更多启动方式见：<a href="https://github.com/xpzouying/xiaohongshu-mcp" target="_blank" rel="noopener" style="color:#6366f1">xpzouying/xiaohongshu-mcp</a>
            </p>
        </div>
    `;
}

async function testXhsMcpConnection() {
    const cfg = getXhsMcpConfigFromForm();
    if (!cfg.endpoint) {
        showXhsMcpGuide('error', '请先填写 MCP 端点地址');
        return;
    }

    setButtonState(dom.btnXhsMcpTest, 'loading', '测试中...');
    hideXhsMcpGuide();
    showXhsMcpGuide('info', '⏳ 正在连接 MCP Server...');

    try {
        const resp = await chrome.runtime.sendMessage({
            action: 'xhsResearch',
            payload: { method: 'checkAuth', params: {} },
        });

        if (chrome.runtime.lastError) {
            throw new Error(chrome.runtime.lastError.message);
        }
        if (!resp || !resp.ok) {
            const err = new Error(resp?.error || 'MCP 请求失败');
            err.code = resp?.code;
            throw err;
        }

        const auth = resp.result || {};
        updateXhsMcpStatusPill(cfg, auth);
        if (auth.loggedIn) {
            showXhsMcpGuide('success', `✅ MCP Server 可连接，小红书账号已登录。`);
        } else {
            showXhsMcpGuide(
                'error',
                `❌ MCP Server 可连接，但小红书账号未登录。<br/>${getXhsMcpSetupGuideHtml()}`
            );
        }
        setButtonState(dom.btnXhsMcpTest, 'success', '✓ 连接成功');
        setTimeout(() => setButtonState(dom.btnXhsMcpTest, 'idle', '连接测试'), 2000);
    } catch (e) {
        console.error('[testXhsMcpConnection] 失败:', e);
        const code = e?.code || '';
        const isConnectionError = /CONNECTION_FAILED|TIMEOUT|Failed to fetch|无法连接/i.test(
            String(code) + e.message
        );
        if (isConnectionError) {
            showXhsMcpGuide(
                'error',
                `❌ 无法连接到 MCP Server（${cfg.endpoint}）<br/>${getXhsMcpSetupGuideHtml()}`
            );
        } else {
            showXhsMcpGuide('error', '❌ ' + (e?.message || '连接失败'));
        }
        setButtonState(dom.btnXhsMcpTest, 'error', '✗ 失败');
        setTimeout(() => setButtonState(dom.btnXhsMcpTest, 'idle', '连接测试'), 2500);
    }
}

async function checkXhsMcpAuth() {
    const cfg = getXhsMcpConfigFromForm();
    setButtonState(dom.btnXhsMcpAuth, 'loading', '检测中...');
    hideXhsMcpGuide();
    showXhsMcpGuide('info', '⏳ 正在检测小红书登录状态...');

    try {
        const resp = await chrome.runtime.sendMessage({
            action: 'xhsResearch',
            payload: { method: 'checkAuth', params: {} },
        });

        if (chrome.runtime.lastError) throw new Error(chrome.runtime.lastError.message);
        if (!resp || !resp.ok) {
            const err = new Error(resp?.error || '检测失败');
            err.code = resp?.code;
            throw err;
        }

        const auth = resp.result || {};
        updateXhsMcpStatusPill(cfg, auth);
        if (auth.loggedIn) {
            showXhsMcpGuide('success', `✅ 小红书账号已登录。`);
            setButtonState(dom.btnXhsMcpAuth, 'success', '✓ 已登录');
        } else {
            showXhsMcpGuide(
                'error',
                `❌ 小红书账号未登录。<br/>请在 MCP Server 所在终端运行登录工具并扫码。`
            );
            setButtonState(dom.btnXhsMcpAuth, 'error', '✗ 未登录');
        }
        setTimeout(() => setButtonState(dom.btnXhsMcpAuth, 'idle', '检测登录状态'), 2000);
    } catch (e) {
        console.error('[checkXhsMcpAuth] 失败:', e);
        showXhsMcpGuide('error', '❌ ' + (e?.message || '检测失败'));
        setButtonState(dom.btnXhsMcpAuth, 'error', '✗ 失败');
        setTimeout(() => setButtonState(dom.btnXhsMcpAuth, 'idle', '检测登录状态'), 2500);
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

// ===== V1.3 P2-MCP 小红书 MCP 事件 =====
if (dom.btnXhsMcpSave) dom.btnXhsMcpSave.addEventListener('click', saveXhsMcpConfig);
if (dom.btnXhsMcpTest) dom.btnXhsMcpTest.addEventListener('click', testXhsMcpConnection);
if (dom.btnXhsMcpAuth) dom.btnXhsMcpAuth.addEventListener('click', checkXhsMcpAuth);

// MCP 端点/数量/工具名变化时，pill 回到「已配置」未知连接状态
[
    'xhsMcpEnabled',
    'xhsMcpEndpoint',
    'xhsMcpSearchCount',
    'xhsMcpDetailCount',
    'xhsMcpToolAuth',
    'xhsMcpToolSearch',
    'xhsMcpToolDetail',
].forEach((k) => {
    if (dom[k])
        dom[k].addEventListener('input', () => {
            updateXhsMcpStatusPill(getXhsMcpConfigFromForm(), null);
            hideXhsMcpGuide();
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

// ============================================================
//  隐私中心（V2.0）：权限可视化 + 数据占用 + 导出/导入/清除
// ============================================================

const STORAGE_KEY_LABELS = {
    chatHistory: '分析记录',
    resume: '简历内容',
    resumeProfile: '简历概要',
    stickyNotes: '求职便利贴',
    appLogs: '运行日志',
    promptSystemV1: '提示词模板',
    xhsMcpConfig: '小红书 MCP 配置',
    xhsResearchLastSnapshot: '公司研究快照',
    cardStyle: '卡片样式偏好',
};

/** 已知静态权限 → 中文说明（不可撤销，仅展示） */
const STATIC_PERMISSION_LABELS = {
    activeTab: '当前标签页',
    scripting: '内容注入',
    storage: '本地存储',
    clipboardWrite: '剪贴板写入',
    sidePanel: '侧边栏',
};

function formatBytes(n) {
    if (!n && n !== 0) return '—';
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / 1024 / 1024).toFixed(2)} MB`;
}

function escHtml(s) {
    const div = document.createElement('div');
    div.textContent = s == null ? '' : String(s);
    return div.innerHTML;
}

/** 渲染权限面板：静态权限（说明）+ 已授权的可选 origin（可撤销） */
async function renderPrivacyPermissions() {
    const container = dom.privacyOrigins;
    if (!container) return;
    try {
        const all = await chrome.permissions.getAll();
        const permBadges = (all.permissions || [])
            .map(
                (p) =>
                    `<code style="font-size:11px">${escHtml(STATIC_PERMISSION_LABELS[p] || p)}</code>`
            )
            .join(' ');

        const origins = all.origins || [];
        const originRows = origins
            .map((o) => {
                if (/zhipin\.com/.test(o)) {
                    return `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;background:var(--color-bg-elevated);padding:7px 10px;border-radius:8px;">
                        <span class="text-xs" style="color:var(--text-primary)">🔒 ${escHtml(o)}</span>
                        <span class="text-[10px]" style="color:var(--text-muted)">Boss直聘 · 核心功能，不可撤销</span>
                    </div>`;
                }
                return `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;background:var(--color-bg-elevated);padding:7px 10px;border-radius:8px;">
                    <span class="text-xs" style="color:var(--text-primary)">🌐 ${escHtml(o)}</span>
                    <button type="button" class="privacy-revoke-btn text-[10px]" data-origin="${escHtml(o)}"
                        style="border:none;background:none;color:var(--color-error);cursor:pointer;font-weight:600;">
                        撤销
                    </button>
                </div>`;
            })
            .join('');

        container.innerHTML = `
            <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:${originRows ? '8px' : '0'};">${permBadges}</div>
            ${originRows || '<p class="text-xs" style="color:var(--text-muted)">未授权任何额外网站（AI 域名在保存配置时按需授权）</p>'}
        `;

        container.querySelectorAll('.privacy-revoke-btn').forEach((btn) => {
            btn.addEventListener('click', async () => {
                const origin = btn.dataset.origin;
                if (
                    !confirm(
                        `撤销对 ${origin} 的访问授权？\n撤销后，如该域名是你配置的 API 地址，分析功能将不可用（可重新保存配置恢复授权）。`
                    )
                )
                    return;
                try {
                    await chrome.permissions.remove({ origins: [origin] });
                    showToast(`已撤销 ${origin}`);
                    renderPrivacyPermissions();
                } catch (e) {
                    showToast('撤销失败：' + (e?.message || ''), 'error');
                }
            });
        });
    } catch (e) {
        container.innerHTML = `<p class="text-xs" style="color:var(--color-error)">权限读取失败：${escHtml(e?.message || '')}</p>`;
    }
}

/** 渲染本地数据占用明细（按 key 分项 + 分项清除按钮） */
async function renderPrivacyStorage() {
    const container = dom.privacyStorage;
    if (!container) return;
    try {
        const local = await chrome.storage.local.get(null);
        const rows = Object.keys(local)
            .map((key) => {
                const bytes = new Blob([JSON.stringify(local[key] ?? '')]).size;
                const label =
                    STORAGE_KEY_LABELS[key] || (key.startsWith('aiCache:') ? '分析缓存' : key);
                return `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;background:var(--color-bg-elevated);padding:7px 10px;border-radius:8px;">
                    <span class="text-xs" style="color:var(--text-primary)">${escHtml(label)}</span>
                    <span style="display:flex;align-items:center;gap:10px;">
                        <span class="text-[10px]" style="color:var(--text-muted)">${formatBytes(bytes)}</span>
                        <button type="button" class="privacy-clear-key text-[10px]" data-key="${escHtml(key)}"
                            style="border:none;background:none;color:var(--color-error);cursor:pointer;font-weight:600;">
                            清除
                        </button>
                    </span>
                </div>`;
            })
            .join('');
        const total = new Blob([JSON.stringify(local)]).size;
        container.innerHTML =
            (rows || '<p class="text-xs" style="color:var(--text-muted)">暂无本地数据</p>') +
            `<p class="text-[10px] mt-1" style="color:var(--text-muted)">合计约 ${formatBytes(total)}（chrome.storage.local 上限 10MB）</p>`;

        container.querySelectorAll('.privacy-clear-key').forEach((btn) => {
            btn.addEventListener('click', async () => {
                const key = btn.dataset.key;
                const label =
                    STORAGE_KEY_LABELS[key] || (key.startsWith('aiCache:') ? '分析缓存' : key);
                if (!confirm(`确定清除「${label}」？此操作不可恢复。`)) return;
                try {
                    await chrome.storage.local.remove(key);
                    showToast(`已清除「${label}」`);
                    renderPrivacyStorage();
                } catch (e) {
                    showToast('清除失败：' + (e?.message || ''), 'error');
                }
            });
        });
    } catch (e) {
        container.innerHTML = `<p class="text-xs" style="color:var(--color-error)">数据读取失败：${escHtml(e?.message || '')}</p>`;
    }
}

/** 导出全部本地数据（JSON，含版本标记） */
async function exportPrivacyData() {
    try {
        const [local, sync] = await Promise.all([
            chrome.storage.local.get(null),
            chrome.storage.sync.get(null),
        ]);
        const payload = {
            _meta: {
                app: 'boss-assistant',
                version: '2.0.0',
                exportedAt: new Date().toISOString(),
                note: '含 API Key（sync 区）与全部本地数据，请妥善保管备份文件',
            },
            local,
            sync,
        };
        const blob = new Blob([JSON.stringify(payload, null, 2)], {
            type: 'application/json',
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `boss-assistant-backup-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
        showToast('已导出备份文件（含 API Key，请妥善保管）', 'warning', { duration: 5000 });
    } catch (e) {
        showToast('导出失败：' + (e?.message || ''), 'error');
    }
}

/** 导入备份（restore local + sync 区，meta 校验 + 覆盖确认） */
function importPrivacyData(file) {
    const reader = new FileReader();
    reader.onload = async () => {
        try {
            const payload = JSON.parse(String(reader.result || ''));
            if (!payload || payload._meta?.app !== 'boss-assistant') {
                showToast('不是本插件的备份文件（缺少 _meta 标记）', 'error');
                return;
            }
            if (
                !confirm(
                    `导入 ${payload._meta.exportedAt || '未知时间'} 的备份？\n将覆盖当前的同名数据（包括分析记录与简历）。`
                )
            )
                return;
            if (payload.local && typeof payload.local === 'object') {
                const clean = Object.fromEntries(
                    Object.entries(payload.local).filter(([k]) => !k.startsWith('_'))
                );
                await chrome.storage.local.set(clean);
            }
            if (payload.sync && typeof payload.sync === 'object') {
                const clean = Object.fromEntries(
                    Object.entries(payload.sync).filter(([k]) => !k.startsWith('_'))
                );
                await chrome.storage.sync.set(clean);
            }
            showToast('备份已恢复 ✓ 页面将刷新以重新加载配置');
            setTimeout(() => location.reload(), 1200);
        } catch (e) {
            showToast('导入失败：文件格式不正确', 'error');
        }
    };
    reader.onerror = () => showToast('读取文件失败', 'error');
    reader.readAsText(file);
}

/** 清除全部本地数据（二次确认） */
async function clearAllPrivacyData() {
    if (
        !confirm(
            '⚠️ 将清除全部本地数据：分析记录、简历、提示词模板、缓存、日志。\n\n此操作不可恢复！建议先「导出全部数据」备份。\n\n确定继续？'
        )
    )
        return;
    if (!confirm('再次确认：真的要清除全部本地数据吗？')) return;
    try {
        await chrome.storage.local.clear();
        showToast('已清除全部本地数据，页面将刷新');
        setTimeout(() => location.reload(), 1200);
    } catch (e) {
        showToast('清除失败：' + (e?.message || ''), 'error');
    }
}

function initPrivacyCenter() {
    renderPrivacyPermissions();
    renderPrivacyStorage();
    dom.btnPrivacyExport?.addEventListener('click', exportPrivacyData);
    dom.btnPrivacyImport?.addEventListener('click', () => dom.privacyImportFile?.click());
    dom.privacyImportFile?.addEventListener('change', (e) => {
        const file = e.target?.files?.[0];
        if (file) importPrivacyData(file);
        e.target.value = ''; // 允许重复选择同一文件
    });
    dom.btnPrivacyClearAll?.addEventListener('click', clearAllPrivacyData);
}

async function init() {
    const alive = await pingBackground();
    if (!alive) {
        showReloadExtensionBanner();
        // V1.3.1 修复：此前 ping 失败直接 return → SW 冷启动慢（低端机/首装）时
        // 整个设置页空白。loadConfig 读的是 storage（不依赖 SW），照常执行，
        // 只有"连接测试/AI 提取"这类真正依赖 SW 的功能在点击时会得到明确报错。
    }
    await loadConfig();
    await loadResumeProfile(); // FEATURE-002 加载概要
    initDebugConsole();
    wrapRuntimeSendMessage();
    initPrivacyCenter(); // V2.0 隐私中心（不依赖 SW，storage/permissions API 在页面上下文可用）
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
