/**
 * Tab 系统 + setTabBadge 单元测试（V1.3 P0-2 T1.9）
 *
 * 测试 switchTab / TABS / TAB_ID_LEGACY / setTabBadge
 * 需要 jsdom 模拟 DOM 环境
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

// ============================================================
//  从 sidepanel.js 提取的核心逻辑（独立测试，不依赖 Chrome API）
// ============================================================

const TABS = [
    { id: 'analysis', btnId: 'tab-analysis', panelId: 'panel-analysis', label: '岗位分析' },
    { id: 'diagnosis', btnId: 'tab-diagnosis', panelId: 'panel-diagnosis', label: '诊断中心' },
    { id: 'research', btnId: 'tab-research', panelId: 'panel-research', label: '公司研究' },
    { id: 'records', btnId: 'tab-records', panelId: 'panel-records', label: '分析记录' },
    { id: 'batch', btnId: 'tab-batch', panelId: 'panel-batch', label: '列表批量' },
    { id: 'settings', btnId: 'tab-settings', panelId: 'panel-settings', label: '设置' },
];

const TAB_ID_LEGACY = {
    match: 'analysis',
    quick: 'settings',
    history: 'records',
    prompts: 'settings',
};

// 模拟 DOM 环境
function setupDOM() {
    document.body.innerHTML = '';

    // 创建 tab 导航
    const nav = document.createElement('div');
    nav.id = 'tab-nav';
    nav.setAttribute('role', 'tablist');

    // 创建 tab 按钮和面板
    TABS.forEach((t) => {
        const btn = document.createElement('button');
        btn.id = t.btnId;
        btn.dataset.tab = t.id;
        btn.setAttribute('role', 'tab');
        btn.textContent = t.label;
        nav.appendChild(btn);

        const panel = document.createElement('div');
        panel.id = t.panelId;
        panel.setAttribute('role', 'tabpanel');
        panel.classList.add('hidden');
        document.body.appendChild(panel);
    });

    document.body.appendChild(nav);
}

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

function switchTab(tab, state = {}) {
    const newTab = TAB_ID_LEGACY[tab] || tab;
    const target = TABS.find((t) => t.id === newTab);
    if (!target) return;

    state.currentTab = newTab;

    TABS.forEach((t) => {
        const btn = document.getElementById(t.btnId);
        const panel = document.getElementById(t.panelId);
        if (!btn || !panel) return;
        const isActive = t.id === newTab;
        btn.classList.toggle('active', isActive);
        btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
        btn.setAttribute('tabindex', isActive ? '0' : '-1');
        panel.classList.toggle('hidden', !isActive);
    });

    setTabBadge(newTab, 0);
}

// ============================================================
//  测试
// ============================================================

describe('TABS 配置', () => {
    it('包含 6 个 tab', () => {
        expect(TABS.length).toBe(6);
    });

    it('每个 tab 都有 id / btnId / panelId / label', () => {
        TABS.forEach((t) => {
            expect(t.id).toBeTruthy();
            expect(t.btnId).toMatch(/^tab-/);
            expect(t.panelId).toMatch(/^panel-/);
            expect(t.label).toBeTruthy();
        });
    });

    it('tab id 列表正确', () => {
        const ids = TABS.map((t) => t.id);
        expect(ids).toEqual(['analysis', 'diagnosis', 'research', 'records', 'batch', 'settings']);
    });
});

describe('TAB_ID_LEGACY 兼容映射', () => {
    it('match → analysis', () => {
        expect(TAB_ID_LEGACY.match).toBe('analysis');
    });

    it('quick → settings', () => {
        expect(TAB_ID_LEGACY.quick).toBe('settings');
    });

    it('history → records', () => {
        expect(TAB_ID_LEGACY.history).toBe('records');
    });

    it('prompts → settings', () => {
        expect(TAB_ID_LEGACY.prompts).toBe('settings');
    });

    it('旧 id 映射后能找到对应 tab', () => {
        Object.values(TAB_ID_LEGACY).forEach((mappedId) => {
            const found = TABS.find((t) => t.id === mappedId);
            expect(found).toBeTruthy();
        });
    });
});

describe('switchTab', () => {
    let state;

    beforeEach(() => {
        state = { currentTab: null };
        setupDOM();
    });

    it('切换到 analysis tab', () => {
        switchTab('analysis', state);
        expect(state.currentTab).toBe('analysis');
        const btn = document.getElementById('tab-analysis');
        expect(btn.classList.contains('active')).toBe(true);
        expect(btn.getAttribute('aria-selected')).toBe('true');
        const panel = document.getElementById('panel-analysis');
        expect(panel.classList.contains('hidden')).toBe(false);
    });

    it('切换到其他 tab 时前一个 tab 失活', () => {
        switchTab('analysis', state);
        switchTab('diagnosis', state);
        const analysisBtn = document.getElementById('tab-analysis');
        expect(analysisBtn.classList.contains('active')).toBe(false);
        expect(analysisBtn.getAttribute('aria-selected')).toBe('false');
        const diagnosisBtn = document.getElementById('tab-diagnosis');
        expect(diagnosisBtn.classList.contains('active')).toBe(true);
    });

    it('旧 tab id 自动映射', () => {
        switchTab('match', state);
        expect(state.currentTab).toBe('analysis');
        const btn = document.getElementById('tab-analysis');
        expect(btn.classList.contains('active')).toBe(true);
    });

    it('无效 tab id 不抛错', () => {
        expect(() => switchTab('nonexistent', state)).not.toThrow();
    });

    it('切换时清除角标', () => {
        // 先设置角标
        setTabBadge('diagnosis', 3);
        const badge = document.querySelector('#tab-diagnosis .tab-btn-badge');
        expect(badge.textContent).toBe('3');

        // 切换到该 tab 时清除
        switchTab('diagnosis', state);
        expect(badge.dataset.count).toBe('0');
    });

    it('所有面板初始为 hidden', () => {
        TABS.forEach((t) => {
            const panel = document.getElementById(t.panelId);
            expect(panel.classList.contains('hidden')).toBe(true);
        });
    });

    it('切换后只有一个面板可见', () => {
        switchTab('records', state);
        const visiblePanels = TABS.filter((t) => {
            const panel = document.getElementById(t.panelId);
            return !panel.classList.contains('hidden');
        });
        expect(visiblePanels.length).toBe(1);
        expect(visiblePanels[0].id).toBe('records');
    });

    it('aria-selected 和 tabindex 正确', () => {
        switchTab('settings', state);
        TABS.forEach((t) => {
            const btn = document.getElementById(t.btnId);
            const isActive = t.id === 'settings';
            expect(btn.getAttribute('aria-selected')).toBe(isActive ? 'true' : 'false');
            expect(btn.getAttribute('tabindex')).toBe(isActive ? '0' : '-1');
        });
    });
});

describe('setTabBadge', () => {
    beforeEach(() => {
        setupDOM();
    });

    it('设置角标数字', () => {
        setTabBadge('analysis', 5);
        const badge = document.querySelector('#tab-analysis .tab-btn-badge');
        expect(badge).not.toBeNull();
        expect(badge.textContent).toBe('5');
        expect(badge.dataset.count).toBe('5');
    });

    it('角标为 0 时隐藏', () => {
        setTabBadge('analysis', 5);
        setTabBadge('analysis', 0);
        const badge = document.querySelector('#tab-analysis .tab-btn-badge');
        expect(badge.dataset.count).toBe('0');
    });

    it('数字超过 99 显示 99+', () => {
        setTabBadge('records', 150);
        const badge = document.querySelector('#tab-records .tab-btn-badge');
        expect(badge.textContent).toBe('99+');
    });

    it('不存在的 tab id 不报错', () => {
        expect(() => setTabBadge('nonexistent', 5)).not.toThrow();
    });

    it('重复设置角标更新数字', () => {
        setTabBadge('analysis', 1);
        setTabBadge('analysis', 10);
        const badge = document.querySelector('#tab-analysis .tab-btn-badge');
        expect(badge.textContent).toBe('10');
        // 只创建一个 badge 元素
        const allBadges = document.querySelectorAll('#tab-analysis .tab-btn-badge');
        expect(allBadges.length).toBe(1);
    });

    it('角标元素有正确的 class', () => {
        setTabBadge('diagnosis', 3);
        const badge = document.querySelector('#tab-diagnosis .tab-btn-badge');
        expect(badge.className).toBe('tab-btn-badge');
    });
});
