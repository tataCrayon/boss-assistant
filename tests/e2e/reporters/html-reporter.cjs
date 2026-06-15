// tests/e2e/reporters/html-reporter.js
// 自定义 Playwright reporter：把 JSON 结果转成可视化 HTML
// 用法：在 playwright.config.js 的 reporter 数组里加 ['./tests/e2e/reporters/html-reporter.js']

const fs = require('fs');
const path = require('path');

class HtmlReporter {
  constructor(options) {
    this.options = options || {};
    this.reportDir = path.resolve(__dirname, '../reports');
  }

  onBegin(config, suite) {
    if (!fs.existsSync(this.reportDir)) {
      fs.mkdirSync(this.reportDir, { recursive: true });
    }
  }

  async onEnd(result) {
    // Playwright 默认 json reporter 也会写 report.json，这里再读它生成 HTML
    const jsonPath = path.join(this.reportDir, 'report.json');
    let data;
    try {
      data = JSON.parse(fs.readFileSync(jsonPath, 'utf-8'));
    } catch (e) {
      console.warn('[html-reporter] 未找到 report.json，跳过 HTML 生成');
      return;
    }

    const stats = data.stats || {};
    const tests = [];

    // 遍历所有 suites 收集测试
    const walk = (suites) => {
      for (const s of suites || []) {
        for (const spec of s.specs || []) {
          for (const t of spec.tests || []) {
            const results = t.results || [];
            const last = results[results.length - 1] || {};
            const caseId = (spec.title.match(/^C\d+/i) || [''])[0];
            tests.push({
              caseId: caseId || spec.title,
              title: spec.title,
              file: spec.file,
              status: last.status, // passed | failed | timedOut | skipped
              duration: last.duration,
              error: last.error?.message || '',
              screenshots: (last.attachments || [])
                .filter((a) => a.name === 'screenshot')
                .map((a) => a.path)
                .filter(Boolean),
            });
          }
        }
        walk(suites?.suites || []);
      }
    };
    walk(data.suites || []);

    const passed = tests.filter((t) => t.status === 'expected').length;
    const failed = tests.filter((t) => t.status !== 'expected' && t.status !== 'skipped').length;
    const skipped = tests.filter((t) => t.status === 'skipped').length;

    const html = this.renderHTML({
      total: tests.length,
      passed,
      failed,
      skipped,
      duration: stats.duration,
      tests,
    });

    const outFile = path.join(this.reportDir, 'report.html');
    fs.writeFileSync(outFile, html, 'utf-8');
    console.log(`\n📊 HTML 报告已生成：file:///${outFile.replace(/\\/g, '/')}\n`);
  }

  renderHTML({ total, passed, failed, skipped, duration, tests }) {
    const pct = (n) => (total ? Math.round((n / total) * 100) : 0);
    const rows = tests
      .map((t, i) => {
        const statusColor =
          t.status === 'expected' ? '#10b981' : t.status === 'skipped' ? '#9ca3af' : '#ef4444';
        const statusLabel =
          t.status === 'expected' ? '✅ PASS' : t.status === 'skipped' ? '⏭ SKIP' : '❌ FAIL';
        const shots = (t.screenshots || [])
          .map((p) => `<a href="file:///${p.replace(/\\/g, '/')}" target="_blank">📷</a>`)
          .join(' ');
        return `
        <tr>
          <td>${i + 1}</td>
          <td><b>${t.caseId}</b></td>
          <td>${this.escape(t.title.replace(t.caseId, '').trim())}</td>
          <td><span class="badge" style="background:${statusColor}">${statusLabel}</span></td>
          <td>${(t.duration / 1000).toFixed(2)}s</td>
          <td class="err">${this.escape(t.error.slice(0, 200))}</td>
          <td>${shots}</td>
        </tr>`;
      })
      .join('');

    return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<title>Boss助手 - Case 验证报告</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: -apple-system, "Segoe UI", "PingFang SC", sans-serif; margin: 0; padding: 24px; background: #f5f3ff; color: #1f2937; }
  h1 { margin: 0 0 8px; color: #6d28d9; }
  .meta { color: #6b7280; font-size: 13px; margin-bottom: 24px; }
  .summary { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 24px; }
  .card { background: white; border-radius: 12px; padding: 16px; box-shadow: 0 1px 3px rgba(0,0,0,.06); }
  .card .num { font-size: 28px; font-weight: 700; }
  .card .label { color: #6b7280; font-size: 12px; margin-top: 4px; }
  .card.passed .num { color: #10b981; }
  .card.failed .num { color: #ef4444; }
  .card.skipped .num { color: #9ca3af; }
  .card.total .num { color: #6d28d9; }
  table { width: 100%; border-collapse: collapse; background: white; border-radius: 12px; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,.06); }
  th, td { padding: 10px 12px; text-align: left; border-bottom: 1px solid #f3f4f6; font-size: 13px; vertical-align: top; }
  th { background: #ede9fe; color: #6d28d9; font-weight: 600; font-size: 12px; text-transform: uppercase; letter-spacing: .05em; }
  tr:hover { background: #faf5ff; }
  .badge { display: inline-block; padding: 2px 8px; border-radius: 6px; color: white; font-size: 11px; font-weight: 700; }
  .err { color: #b91c1c; font-family: ui-monospace, monospace; font-size: 11px; }
  a { color: #6d28d9; text-decoration: none; }
  a:hover { text-decoration: underline; }
</style>
</head>
<body>
  <h1>🧪 AI求职助手 - Case 验证报告</h1>
  <div class="meta">生成时间：${new Date().toLocaleString('zh-CN')} · 耗时：${(duration / 1000).toFixed(1)}s</div>

  <div class="summary">
    <div class="card total"><div class="num">${total}</div><div class="label">总用例</div></div>
    <div class="card passed"><div class="num">${passed}</div><div class="label">通过 (${pct(passed)}%)</div></div>
    <div class="card failed"><div class="num">${failed}</div><div class="label">失败 (${pct(failed)}%)</div></div>
    <div class="card skipped"><div class="num">${skipped}</div><div class="label">跳过 (${pct(skipped)}%)</div></div>
  </div>

  <table>
    <thead>
      <tr><th>#</th><th>ID</th><th>场景</th><th>状态</th><th>耗时</th><th>错误</th><th>截图</th></tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>
</body>
</html>`;
  }

  escape(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }
}

module.exports = HtmlReporter;
