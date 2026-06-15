// playwright.config.js
// 端到端测试配置：启动 Chrome 加载 dist/ 扩展
const { defineConfig, devices } = require('@playwright/test');
const path = require('path');
const fs = require('fs');

const distPath = path.resolve(__dirname, 'dist');

if (!fs.existsSync(distPath)) {
  console.warn(`\n⚠️  警告：dist 目录不存在：${distPath}`);
  console.warn('   请先运行 `npm run build` 后再跑测试。\n');
}

module.exports = defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false, // 同一扩展共享全局状态，必须串行
  workers: 1,
  retries: 0,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  reporter: [
    ['list'],
    ['json', { outputFile: 'tests/e2e/reports/report.json' }],
    ['./tests/e2e/reporters/html-reporter.cjs'],
  ],
  use: {
    headless: false, // 扩展测试必须 headed
    viewport: { width: 1280, height: 800 },
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    trace: 'retain-on-failure',
    actionTimeout: 8_000,
    // 启动参数：加载扩展
    launchOptions: {
      args: [
        `--disable-extensions-except=${distPath}`,
        `--load-extension=${distPath}`,
        '--no-first-run',
        '--no-default-browser-check',
        '--disable-background-timer-throttling',
        '--disable-features=Translate',
      ],
    },
  },
  projects: [
    {
      name: 'chrome-extension',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
