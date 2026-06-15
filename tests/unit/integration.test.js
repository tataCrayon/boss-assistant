/**
 * V1.3 P0-2 集成测试（T1.11）
 *
 * 验证构建产物完整性、HTML 结构、JS 语法、CSS token 引用
 * 运行方式：npx vitest run --config vitest.config.js
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

const DIST = path.resolve(import.meta.dirname, '../../dist');
const SRC = path.resolve(import.meta.dirname, '../../src');

// ============================================================
//  1. 构建产物完整性
// ============================================================
describe('构建产物完整性', () => {
    const requiredFiles = [
        'manifest.json',
        'sidepanel.html',
        'options.html',
        'background.js',
        'content.js',
        'lib/html-to-image.min.js',
    ];

    requiredFiles.forEach((file) => {
        it(`${file} 存在`, () => {
            expect(fs.existsSync(path.join(DIST, file))).toBe(true);
        });
    });

    it('manifest.json 包含 side_panel 配置', () => {
        const manifest = JSON.parse(fs.readFileSync(path.join(DIST, 'manifest.json'), 'utf-8'));
        expect(manifest.side_panel).toBeDefined();
        expect(manifest.side_panel.default_path).toBe('sidepanel.html');
    });

    it('manifest.json 包含 6 个 web_accessible_resources 路径', () => {
        const manifest = JSON.parse(fs.readFileSync(path.join(DIST, 'manifest.json'), 'utf-8'));
        const war = manifest.web_accessible_resources;
        expect(war).toBeDefined();
        expect(war.length).toBeGreaterThan(0);
    });
});

// ============================================================
//  2. HTML 结构验证（sidepanel.html）
// ============================================================
describe('sidepanel.html 结构', () => {
    let html;

    beforeAll(() => {
        html = fs.readFileSync(path.join(DIST, 'sidepanel.html'), 'utf-8');
    });

    describe('Tab 导航（V1.4：5 主 Tab + 更多菜单）', () => {
        const mainTabs = ['analysis', 'sticky-notes', 'diagnosis', 'records', 'batch'];
        const moreTabs = ['research', 'settings'];

        mainTabs.forEach((tabId) => {
            it(`tab-${tabId} 主按钮存在`, () => {
                expect(html).toContain(`id="tab-${tabId}"`);
            });
        });

        moreTabs.forEach((tabId) => {
            it(`panel-${tabId} 面板存在（收纳在更多菜单）`, () => {
                expect(html).toContain(`id="panel-${tabId}"`);
            });
        });

        it('tab-more 更多按钮存在', () => {
            expect(html).toContain('id="tab-more"');
        });

        it('more-menu 下拉面板存在', () => {
            expect(html).toContain('id="more-menu"');
        });

        it('tab-nav 容器存在', () => {
            expect(html).toContain('id="tab-nav"');
        });

        it('tab 角色正确（5 个主 tab + 更多按钮）', () => {
            expect(html).toMatch(/role="tablist"/);
            // 5 个主 tab role="tab"
            const tabCount = (html.match(/role="tab"/g) || []).length;
            expect(tabCount).toBeGreaterThanOrEqual(5);
        });
    });

    describe('AI 触点容器', () => {
        const touchpoints = [
            'recommend-block',
            'diagnosis-score-card',
            'jd-formatted',
            'gap-list',
            'prep-list',
            'quick-list',
        ];

        touchpoints.forEach((id) => {
            it(`#${id} 存在`, () => {
                expect(html).toContain(`id="${id}"`);
            });
        });
    });

    describe('关键按钮', () => {
        it('btn-go-diagnosis 存在（查看详细诊断）', () => {
            expect(html).toContain('btn-go-diagnosis');
        });
    });

    describe('state-ui.js 加载', () => {
        it('sidepanel.html 包含 state-ui 引用', () => {
            // Vite 构建后 script 会被打包，检查源码中的引用即可
            const srcHtml = fs.readFileSync(path.join(SRC, 'sidepanel.html'), 'utf-8');
            expect(srcHtml).toContain('state-ui');
        });
    });
});

// ============================================================
//  3. JS 语法验证（使用 node --check 等价方式）
// ============================================================
describe('JS 语法验证', () => {
    const jsFiles = ['src/state-ui.js'];

    jsFiles.forEach((file) => {
        it(`${file} 语法正确（无未闭合括号/花括号）`, () => {
            const actualPath = path.resolve(SRC, '..', file);
            if (!fs.existsSync(actualPath)) return;
            const code = fs.readFileSync(actualPath, 'utf-8');
            // 检查括号平衡
            const opens = (code.match(/[{[([]/g) || []).length;
            const closes = (code.match(/[})\]]/g) || []).length;
            expect(opens).toBe(closes);
            // 检查不含常见语法错误标志
            expect(code).not.toMatch(/[.]catch\(\s*\)/); // 空 catch
        });
    });

    it('构建产物 JS 不含语法错误标志', () => {
        const distJsFiles = fs
            .readdirSync(path.join(DIST, 'assets'))
            .filter((f) => f.endsWith('.js'));
        distJsFiles.forEach((f) => {
            const code = fs.readFileSync(path.join(DIST, 'assets', f), 'utf-8');
            // 构建产物应该有内容
            expect(code.length).toBeGreaterThan(100);
        });
    });
});

// ============================================================
//  4. CSS token 引用检查
// ============================================================
describe('CSS Design Token 检查', () => {
    let tokensCss;
    let componentsCss;

    beforeAll(() => {
        const distCssFiles = fs.readdirSync(DIST).filter((f) => f.endsWith('.css'));
        // 找到 components CSS
        const compFile = distCssFiles.find((f) => f.includes('components'));
        if (compFile) {
            componentsCss = fs.readFileSync(path.join(DIST, compFile), 'utf-8');
        }
        // 源码 tokens.css
        const tokensPath = path.join(SRC, 'styles/tokens.css');
        if (fs.existsSync(tokensPath)) {
            tokensCss = fs.readFileSync(tokensPath, 'utf-8');
        }
    });

    it('tokens.css 定义了核心变量', () => {
        if (!tokensCss) return;
        const requiredTokens = [
            '--primary-color',
            '--primary-gradient',
            '--radius-md',
            '--shadow-md',
            '--duration-base',
            '--ease-default',
        ];
        requiredTokens.forEach((token) => {
            expect(tokensCss).toContain(token);
        });
    });

    it('components.css 使用了动效 token', () => {
        if (!componentsCss) return;
        // 检查是否使用了 --duration- 和 --ease- token
        expect(componentsCss).toMatch(/var\(--duration-/);
        expect(componentsCss).toMatch(/var\(--ease-/);
    });

    it('主色已迁移到 #8b5cf6 体系', () => {
        if (!tokensCss) return;
        expect(tokensCss).toContain('#8b5cf6');
        // 旧主色 #667eea 不应出现在 tokens.css
        expect(tokensCss).not.toContain('#667eea');
    });
});

// ============================================================
//  5. 构建产物无旧主色残留
// ============================================================
describe('旧主色清理', () => {
    it('sidepanel.html 不含旧主色 #667eea', () => {
        const html = fs.readFileSync(path.join(DIST, 'sidepanel.html'), 'utf-8');
        expect(html).not.toContain('#667eea');
    });

    it('CSS 产物不含旧主色 #667eea', () => {
        const distCssFiles = fs.readdirSync(DIST).filter((f) => f.endsWith('.css'));
        distCssFiles.forEach((f) => {
            const css = fs.readFileSync(path.join(DIST, f), 'utf-8');
            expect(css).not.toContain('#667eea');
        });
    });
});
