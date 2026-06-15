// tests/e2e/helpers/extension.js
// 公共 helper：启动 Chrome、获取扩展 ID、打开 sidepanel、清理 storage
const path = require('path');
const fs = require('fs');

/**
 * 等待 Chrome 扩展 service worker 注册完成，从 background page 拿到扩展 ID
 * Playwright 启动后 chrome.runtime.id 不在 page context 里，需要从 service worker 拿
 */
async function getExtensionId(context) {
  // 找到 service worker
  const workers = context.serviceWorkers();
  let worker = workers[0];
  if (!worker) {
    worker = await context.waitForEvent('serviceworker', { timeout: 15_000 });
  }
  const url = worker.url(); // chrome-extension://<id>/background.js
  const match = url.match(/chrome-extension:\/\/([a-z]+)\//);
  if (!match) throw new Error(`无法从 service worker URL 解析扩展 ID: ${url}`);
  return match[1];
}

/**
 * 直接打开 sidepanel.html（避免依赖 chrome.sidePanel.open API）
 */
async function openSidePanel(context, extensionId) {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
  // 等脚本初始化完毕（init 结束会显示 tab-match）
  await page.waitForSelector('#tab-match', { timeout: 10_000 });
  return page;
}

/**
 * 重置扩展存储（让每个 case 干净启动）
 * 必须在 sidepanel 已打开时调用
 */
async function resetStorage(page) {
  await page.evaluate(async () => {
    await new Promise((resolve) => {
      chrome.storage.local.clear(() => resolve());
    });
    await new Promise((resolve) => {
      chrome.storage.sync.clear(() => resolve());
    });
  });
  // 强制刷新页面以应用空存储
  await page.reload();
  await page.waitForSelector('#tab-match', { timeout: 10_000 });
}

/**
 * 预填：把 API 配置 + 简历都塞进 storage，模拟"已配置完成"的用户
 */
async function seedConfiguredState(page, { apiKey = 'test-key', apiUrl = 'https://api.openai.com/v1/chat/completions', resumeText = '3 年前端经验，React/Vue/TypeScript 熟练，参与过 Chrome 扩展开发。' } = {}) {
  await page.evaluate(async (data) => {
    await new Promise((resolve) => {
      chrome.storage.local.set(
        {
          apiKey: data.apiKey,
          apiUrl: data.apiUrl,
          resumeText: data.resumeText,
          chatHistory: [],
          jobHistory: [],
          notes: [],
        },
        resolve
      );
    });
  }, { apiKey, apiUrl, resumeText });
}

/**
 * 切到指定 tab
 */
async function switchTab(page, tabId) {
  await page.click(`[data-tab="${tabId}"]`);
  await page.waitForTimeout(150);
}

/**
 * 截屏到 reports/screenshots/ 目录
 */
async function snapshot(page, caseId, label) {
  const dir = path.resolve(__dirname, '../reports/screenshots');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${caseId}-${label}.png`);
  await page.screenshot({ path: file, fullPage: true });
  return file;
}

module.exports = {
  getExtensionId,
  openSidePanel,
  resetStorage,
  seedConfiguredState,
  switchTab,
  snapshot,
};
