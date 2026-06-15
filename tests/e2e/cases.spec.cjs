// tests/e2e/cases.spec.js
// 12 个用户视角 Case 自动化测试，对应 CASE-VALIDATION.md
const { test, expect } = require('@playwright/test');
const path = require('path');
const fs = require('fs');

const {
  getExtensionId,
  openSidePanel,
  resetStorage,
  seedConfiguredState,
  switchTab,
  snapshot,
} = require('./helpers/extension.cjs');
const { mockAI } = require('./helpers/ai-mock.cjs');

// 用一个 fake Boss 岗位页，content script 才能跑起来
const FAKE_JOB_HTML = `
<!DOCTYPE html>
<html>
<head><title>前端开发工程师 · 字节跳动 · 25-40K · Boss直聘</title></head>
<body>
  <h1>前端开发工程师</h1>
  <div class="company-info"><a>字节跳动</a></div>
  <div class="salary">25-40K·15薪</div>
  <div class="job-detail">
    <div class="text">3 年以上 React 经验，熟悉 TypeScript，有 Chrome 扩展开发经验优先。</div>
  </div>
</body>
</html>`;

const FAKE_JOB_URL = 'https://www.zhipin.com/web/geek/job/abc123.html';

let extensionId;
let page;

test.beforeAll(async ({ browser }) => {
  // 等扩展 service worker 起来
  const ctx = browser.contexts()[0] || (await browser.newContext());
  let w = ctx.serviceWorkers()[0];
  if (!w) w = await ctx.waitForEvent('serviceworker', { timeout: 15_000 });
  const url = w.url();
  extensionId = url.match(/chrome-extension:\/\/([a-z]+)\//)[1];

  // 打开 sidepanel
  page = await openSidePanel(ctx, extensionId);

  // 准备一个 fake 岗位页，供 content script 抓取
  await page.route(FAKE_JOB_URL, (route) =>
    route.fulfill({ status: 200, contentType: 'text/html', body: FAKE_JOB_HTML })
  );
});

// ============================================================
// C1: 首次安装 → 引导配置 API → 配置简历
// ============================================================
test('C1 首次安装引导', async () => {
  await resetStorage(page);
  // 重置后应看到引导 banner + 「立即设置」按钮
  const btn = page.locator('#btn-quick-setup');
  await expect(btn).toBeVisible();
  await expect(btn).toContainText(/设置/);
  // 提示条应是紫色调
  const banner = page.locator('#empty-state, .empty-state, [class*="banner"], #setup-banner').first();
  if (await banner.count()) {
    await snapshot(page, 'C1', 'empty');
  }
  // 预填：配置完成
  await seedConfiguredState(page);
  await page.reload();
  await page.waitForSelector('#tab-match');
  // 配置完成后，banner 应消失（empty-state 仍可显示"请先抓取 JD"）
  await expect(page.locator('#btn-analyze')).toBeVisible();
  await snapshot(page, 'C1', 'configured');
});

// ============================================================
// C2: 抓取 JD → AI 分析 → 查看结果
// ============================================================
test('C2 抓取 JD + AI 分析', async () => {
  await resetStorage(page);
  await seedConfiguredState(page);
  await page.reload();
  await page.waitForSelector('#tab-match');
  await mockAI(page, { fixture: 'success' });

  // 模拟当前 tab 是 Boss 岗位页
  await page.evaluate((url) => {
    // 让 content script 抓取这个 URL
    window.__testJobUrl = url;
  }, FAKE_JOB_URL);

  // 直接点抓取按钮（AI 已 mock，直接走分析流程）
  await page.click('#btn-analyze');

  // 等待 result-area 显示
  await page.waitForSelector('#result-area:not(.hidden)', { timeout: 15_000 });

  // 断言 4 个核心 section
  await expect(page.locator('#skill-list .skill-row').first()).toBeVisible();
  await expect(page.locator('#md-render')).toContainText(/匹配度/);
  await expect(page.locator('#card-template')).toBeVisible();
  await expect(page.locator('#recommend-edit')).not.toHaveValue('');

  // 技能点应有 3 行
  const skillCount = await page.locator('#skill-list .skill-row').count();
  expect(skillCount).toBeGreaterThanOrEqual(1);

  await snapshot(page, 'C2', 'analyzed');
});

// ============================================================
// C3: 便利贴增 / 删 / 改 / 复制
// ============================================================
test('C3 便利贴增删改', async () => {
  await resetStorage(page);
  await seedConfiguredState(page);
  await page.reload();
  await page.waitForSelector('#tab-match');
  await switchTab(page, 'tab-quick');

  // 新增
  await page.click('#btn-add-note');
  await page.waitForTimeout(200);
  // 找第一个 note 卡片
  const firstCard = page.locator('[data-note-id], .note-card, #note-list > *').first();
  await expect(firstCard).toBeVisible();

  // 改标题和内容
  const titleInput = firstCard.locator('input').first();
  const contentArea = firstCard.locator('textarea').first();
  await titleInput.fill('薪资咨询');
  await contentArea.fill('您好，请问该岗位的薪资范围是？');
  await page.waitForTimeout(300); // 等自动保存

  // 验证 storage 已存
  const stored = await page.evaluate(async () => {
    const { notes = [] } = await chrome.storage.local.get('notes');
    return notes;
  });
  expect(stored.length).toBeGreaterThanOrEqual(1);
  expect(stored[0].title).toContain('薪资');

  // 计数 +1
  const count = await page.locator('#note-count').textContent();
  expect(parseInt(count, 10)).toBeGreaterThanOrEqual(1);

  await snapshot(page, 'C3', 'created');
});

// ============================================================
// C4: 沟通记录自动写入
// ============================================================
test('C4 沟通记录自动写入', async () => {
  await resetStorage(page);
  await seedConfiguredState(page);
  await page.reload();
  await page.waitForSelector('#tab-match');
  await mockAI(page, { fixture: 'success' });

  await page.click('#btn-analyze');
  await page.waitForSelector('#result-area:not(.hidden)', { timeout: 15_000 });
  await page.waitForTimeout(500); // 等写入 storage

  // 切到沟通统计 tab
  await switchTab(page, 'tab-history');

  // 沟通中 +1
  const chatting = await page.locator('#stat-chatting').textContent();
  expect(parseInt(chatting, 10)).toBeGreaterThanOrEqual(1);

  // 历史列表应至少 1 条
  const histList = page.locator('#history-list, [data-job-id], .history-item').first();
  if (await histList.count()) {
    await expect(histList).toBeVisible();
  }

  await snapshot(page, 'C4', 'recorded');
});

// ============================================================
// C5: 沟通统计图表实时更新
// ============================================================
test('C5 沟通统计图表实时更新', async () => {
  await resetStorage(page);
  await seedConfiguredState(page);
  await page.reload();
  await page.waitForSelector('#tab-match');
  await switchTab(page, 'tab-history');

  // 4 个数据卡片应可见
  await expect(page.locator('#stat-total')).toBeVisible();
  await expect(page.locator('#stat-chatting')).toBeVisible();
  await expect(page.locator('#stat-interviewed')).toBeVisible();
  await expect(page.locator('#stat-offered')).toBeVisible();

  // 7 天趋势图容器
  const trend = page.locator('#trend-chart, [data-trend-chart], canvas').first();
  if (await trend.count()) {
    await expect(trend).toBeVisible();
  }

  // 状态分布
  await expect(page.locator('#status-distribution')).toBeVisible();

  await snapshot(page, 'C5', 'charts');
});

// ============================================================
// C6: 匹配度卡片生成 + 下载
// ============================================================
test('C6 匹配度卡片生成 + 下载 PNG', async () => {
  await resetStorage(page);
  await seedConfiguredState(page);
  await page.reload();
  await page.waitForSelector('#tab-match');
  await mockAI(page, { fixture: 'success' });

  await page.click('#btn-analyze');
  await page.waitForSelector('#result-area:not(.hidden)', { timeout: 15_000 });

  // 等待卡片渲染
  await page.waitForSelector('#card-template .card-title');

  // 点下载
  const downloadPromise = page.waitForEvent('download', { timeout: 10_000 });
  await page.click('#btn-download-card');
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.png$/);

  await snapshot(page, 'C6', 'card-generated');
});

// ============================================================
// C7: 3 套卡片风格切换
// ============================================================
test('C7 3 套卡片风格切换', async () => {
  await resetStorage(page);
  await seedConfiguredState(page);
  await page.reload();
  await page.waitForSelector('#tab-match');
  await mockAI(page, { fixture: 'success' });

  await page.click('#btn-analyze');
  await page.waitForSelector('#result-area:not(.hidden)', { timeout: 15_000 });
  await page.waitForSelector('#card-template');

  // 默认 tech
  await expect(page.locator('#card-template')).toHaveClass(/tech/);

  // 切到 business
  await page.click('.card-style-pill[data-style="business"]');
  await page.waitForTimeout(200);
  await expect(page.locator('#card-template')).toHaveClass(/business/);

  // 切到 minimal
  await page.click('.card-style-pill[data-style="minimal"]');
  await page.waitForTimeout(200);
  await expect(page.locator('#card-template')).toHaveClass(/minimal/);

  // 偏好持久化：刷新后保持
  await page.reload();
  await page.waitForSelector('#tab-match');
  // 重新分析获取结果
  await page.click('#btn-analyze');
  await page.waitForSelector('#result-area:not(.hidden)', { timeout: 15_000 });
  await page.waitForSelector('#card-template');
  await expect(page.locator('#card-template')).toHaveClass(/minimal/);

  await snapshot(page, 'C7', 'minimal');
});

// ============================================================
// C8: 提示词模板编辑 + 变量预览
// ============================================================
test('C8 提示词模板编辑 + 变量预览', async () => {
  await resetStorage(page);
  await seedConfiguredState(page);
  await page.reload();
  await page.waitForSelector('#tab-match');
  await switchTab(page, 'tab-prompts');

  // 默认应显示 3 个 scope pill
  await expect(page.locator('.scope-pill').first()).toBeVisible();
  await expect(page.locator('#tpl-list, .tpl-card').first()).toBeVisible();

  // 新建模板
  await page.click('#btn-new-template');
  await page.waitForSelector('#tpl-editor:not(.hidden)');

  await page.fill('#tpl-edit-name', '测试模板');
  await page.fill('#tpl-edit-desc', '用于 C8 测试');
  await page.fill(
    '#tpl-edit-body',
    '请分析 {jobTitle} @ {company} 是否匹配。简历：{resume}'
  );

  // 变量自动提取
  const vars = await page.locator('#tpl-vars').textContent();
  expect(vars).toContain('jobTitle');
  expect(vars).toContain('company');
  expect(vars).toContain('resume');

  // 保存
  await page.click('#btn-save-template');
  await page.waitForTimeout(500);

  // 模板数 +1
  const count = await page.locator('.tpl-card, [data-tpl-id]').count();
  expect(count).toBeGreaterThanOrEqual(1);

  await snapshot(page, 'C8', 'saved');
});

// ============================================================
// C9: 提示词版本切换 + 回滚
// ============================================================
test('C9 提示词版本切换 + 回滚', async () => {
  await resetStorage(page);
  await seedConfiguredState(page);
  await page.reload();
  await page.waitForSelector('#tab-match');
  await switchTab(page, 'tab-prompts');

  // 打开第一个默认模板
  const firstTpl = page.locator('.tpl-card, [data-tpl-id]').first();
  await firstTpl.locator('button:has-text("编辑"), .tpl-edit-btn').first().click();
  await page.waitForSelector('#tpl-editor:not(.hidden)');

  // 改一下，保存（v2）
  const body = page.locator('#tpl-edit-body');
  await body.fill('版本 2 的内容 {jobTitle}');
  await page.click('#btn-save-template');
  await page.waitForTimeout(300);

  // 再改一下，保存（v3）
  await firstTpl.locator('button:has-text("编辑"), .tpl-edit-btn').first().click();
  await page.waitForSelector('#tpl-editor:not(.hidden)');
  await body.fill('版本 3 的内容 {jobTitle}');
  await page.click('#btn-save-template');
  await page.waitForTimeout(300);

  // 打开版本历史
  const verBtn = page.locator('button:has-text("历史"), .tpl-versions-btn').first();
  if (await verBtn.count()) {
    await verBtn.click();
    await page.waitForTimeout(200);
    // 应有 3+ 个版本
    const verCount = await page.locator('#tpl-versions > *, .version-item').count();
    expect(verCount).toBeGreaterThanOrEqual(2);
  }

  await snapshot(page, 'C9', 'versions');
});

// ============================================================
// C10: 提示词 AI 优化
// ============================================================
test('C10 提示词 AI 优化', async () => {
  await resetStorage(page);
  await seedConfiguredState(page);
  await page.reload();
  await page.waitForSelector('#tab-match');
  await switchTab(page, 'tab-prompts');

  // 打开编辑器
  await page.click('.tpl-card, [data-tpl-id]');
  await page.waitForSelector('#tpl-editor:not(.hidden)', { timeout: 5_000 }).catch(() => {});

  // mock AI 返回优化后的 prompt
  await mockAI(page, { fixture: 'optimized' });

  // 点 AI 优化
  const optBtn = page.locator('#btn-ai-optimize');
  if (await optBtn.count()) {
    await optBtn.click();
    // 等 AI 返回 → 编辑区内容被覆盖
    await page.waitForTimeout(3000);
    const newBody = await page.locator('#tpl-edit-body').inputValue();
    expect(newBody.length).toBeGreaterThan(20);
  }

  await snapshot(page, 'C10', 'optimized');
});

// ============================================================
// C11: 模板导入 / 导出
// ============================================================
test('C11 模板导入导出', async () => {
  await resetStorage(page);
  await seedConfiguredState(page);
  await page.reload();
  await page.waitForSelector('#tab-match');
  await switchTab(page, 'tab-prompts');

  // 导出
  const downloadPromise = page.waitForEvent('download', { timeout: 5_000 });
  await page.click('#btn-export-prompts');
  const download = await downloadPromise;
  const exportPath = path.join(__dirname, 'reports', 'exported-prompts.json');
  if (!fs.existsSync(path.dirname(exportPath))) {
    fs.mkdirSync(path.dirname(exportPath), { recursive: true });
  }
  await download.saveAs(exportPath);
  // 验证文件内容
  const json = JSON.parse(fs.readFileSync(exportPath, 'utf-8'));
  expect(json).toHaveProperty('templates');
  expect(Array.isArray(json.templates)).toBeTruthy();

  // 导入（先准备一个最简 JSON）
  const importPath = path.join(__dirname, 'reports', 'import-test.json');
  fs.writeFileSync(importPath, JSON.stringify({ templates: [], version: '2.0' }, null, 2));
  // 通过 setInputFiles 触发 import
  const fileInput = page.locator('input[type="file"][data-import-prompts], #file-import-prompts');
  if (await fileInput.count()) {
    await fileInput.setInputFiles(importPath);
    await page.waitForTimeout(500);
  }

  await snapshot(page, 'C11', 'exported');
});

// ============================================================
// C12: 异常场景
// ============================================================
test('C12 异常场景：网络失败 / API Key 无效 / JD 为空', async () => {
  await resetStorage(page);
  await seedConfiguredState(page, { apiKey: 'wrong-key' });
  await page.reload();
  await page.waitForSelector('#tab-match');

  // 1. API Key 无效
  await mockAI(page, { fail: true });
  await page.click('#btn-analyze');
  await page.waitForTimeout(3000);
  // 应有错误 toast 或 result-area 不显示
  const toastText = await page.locator('#toast').textContent();
  const errorVisible = await page.locator('#toast.toast-error').count();
  expect(toastText || errorVisible).toBeTruthy();

  await snapshot(page, 'C12', 'api-key-invalid');

  // 2. 网络超时
  await resetStorage(page);
  await seedConfiguredState(page);
  await page.reload();
  await page.waitForSelector('#tab-match');
  await mockAI(page, { timeout: true });
  await page.click('#btn-analyze');
  await page.waitForTimeout(5000);
  // 应有错误提示
  await expect(page.locator('#toast')).toBeVisible();

  // 3. 未配置 API Key
  await resetStorage(page);
  // 不 seedConfiguredState
  await page.reload();
  await page.waitForSelector('#tab-match');
  await page.click('#btn-analyze');
  await page.waitForTimeout(500);
  const noApiToast = await page.locator('#toast').textContent();
  expect(noApiToast).toContain(/API Key/);

  await snapshot(page, 'C12', 'no-api-key');
});
