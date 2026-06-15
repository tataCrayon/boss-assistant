# E2E 测试手册

> Playwright E2E 测试的标准流程。

---

## 一、前置条件

```bash
npm install -D @playwright/test
npx playwright install chromium
```

---

## 二、配置

`playwright.config.cjs` 关键项：

```javascript
module.exports = {
    testDir: './tests/e2e',
    timeout: 30000,
    use: {
        headless: false,  // 调试时用 false
        viewport: { width: 400, height: 800 },  // 侧边栏尺寸
    },
    // 扩展测试需特殊配置
    launchOptions: {
        args: [
            `--disable-extensions-except=${path.resolve('./dist')}`,
            `--load-extension=${path.resolve('./dist')}`,
        ],
    },
};
```

---

## 三、典型 Case：侧边栏加载

```javascript
// tests/e2e/cases/sidepanel-load.spec.cjs
const { test, expect } = require('@playwright/test');

test('侧边栏正确加载', async ({ page }) => {
    await page.goto('chrome-extension://<extension-id>/sidepanel.html');
    await expect(page.locator('h1')).toContainText('AI求职助手');
    await expect(page.locator('#btn-analyze')).toBeVisible();
});
```

---

## 四、典型 Case：BOSS 抓取

```javascript
// tests/e2e/cases/boss-scraping.spec.cjs
test('BOSS JD 抓取', async ({ page, context }) => {
    // 1. 注入扩展
    await page.goto('https://www.zhipin.com/job_detail/xxx');
    await page.waitForLoadState('domcontentloaded');

    // 2. 触发 content script 抓取
    const jd = await page.evaluate(() => fetchJobDetail());

    // 3. 验证
    expect(jd).toBeTruthy();
    expect(jd.length).toBeGreaterThan(100);
    expect(jd).not.toContain('看过该职位的人还看过');
});
```

---

## 五、典型 Case：AI 分析

```javascript
test('AI 分析完整流程', async ({ page }) => {
    await page.goto('chrome-extension://<extension-id>/sidepanel.html');
    await page.click('#btn-analyze');
    await page.waitForSelector('#result-area .match-score', { timeout: 15000 });
    const score = await page.textContent('.match-score');
    expect(parseInt(score)).toBeGreaterThan(0);
});
```

---

## 六、报告生成

```javascript
// tests/e2e/reporters/html-reporter.cjs
class HtmlReporter {
    onEnd(result) {
        const html = this.render(result);
        fs.writeFileSync('tests/e2e/reports/report.html', html);
    }
    // ...
}
```

---

## 七、调试技巧

1. **慢动作**：`await page.waitForTimeout(ms)` + 截图
2. **失败截图**：`test.afterEach(async ({ page }, testInfo) => { if (testInfo.status !== 'passed') await page.screenshot(); })`
3. **trace 模式**：在 `playwright.config.cjs` 设 `trace: 'on-first-retry'`
4. **BOSS 反爬**：用 `--disable-web-security` + 自定义 user agent

---

## 八、CI 集成

```yaml
# .github/workflows/e2e.yml
- name: Run E2E tests
  run: |
    npm ci
    npm run build
    npx playwright install --with-deps chromium
    npx playwright test
```

---

**最后更新**：2026-06-13
**维护者**：Trae AI 助手
