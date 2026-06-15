# 发布流程

> 从「代码合入 main」到「Chrome Web Store 审核通过」的标准流程。
> 适用于：V1.0、V1.1、V1.2 等正式版本发布。

---

## 一、发布前清单（Pre-Release Checklist）

### 1.1 代码质量

- [ ] 所有 TODO 已清除（搜索 `TODO|FIXME|XXX`）
- [ ] `node --check src/*.js` 通过（语法检查）
- [ ] `npm run build` 构建成功，产物在 `dist/` 目录
- [ ] `npm run test:e2e` E2E 测试通过（如有 Playwright）
- [ ] CR Review 通过：使用 `skills/code-review-checklist`

### 1.2 版本号管理

- [ ] `package.json` 的 `version` 已更新（遵循 SemVer）
- [ ] `manifest.json` 的 `version` 与 `package.json` 一致
- [ ] 在 `.aicoding/context/Vx.x/` 写 `RELEASE-NOTES.md`

### 1.3 文档同步

- [ ] `README.md` 更新（如有新功能/使用方式变化）
- [ ] `.notes/foundation/ROADMAP.md` 标记该版本为「已发布」
- [ ] `.notes/analysis/iterations-log.md` 记录本次发布要点

### 1.4 硬约束自检

对照 `.notes/foundation/tech-context.md` 的「Hard Constraints」逐条确认：
- [ ] 未升级 Vite / @crxjs/vite-plugin 版本
- [ ] 未引入 React/Vue 等前端框架
- [ ] CSS 仍是三文件（tokens / base / components）
- [ ] API Key / 简历存储位置正确（sync / local）
- [ ] manifest.json 的 `web_accessible_resources` 包含 `lib/*`
- [ ] 自荐语字数 5 处对齐（prompt / UI / 截断 / 计数 / 红色阈值）

---

## 二、构建产物

### 2.1 本地构建

```bash
# 清理旧产物
rm -rf dist/

# 生产构建
npm run build

# 检查产物
ls -la dist/
# 预期：manifest.json + assets/ + src/ + lib/ + icons/
```

### 2.2 产物校验

- [ ] `dist/manifest.json` 存在且 `manifest_version: 3`
- [ ] `dist/icons/` 下有 16/48/128 三种尺寸图标
- [ ] `dist/lib/html-to-image.min.js` 存在（**非** `html2canvas`，避免 CSP unsafe-eval）
- [ ] JS 文件已 minify（无 `.map` 也可，但需保留便于排查）

---

## 三、打包 ZIP

### 3.1 打包命令

```bash
# 进入 dist 目录打包
cd dist
zip -r ../boss-assistant-v1.2.0.zip . -x "*.DS_Store"
cd ..
```

### 3.2 文件命名规范

- 格式：`boss-assistant-v{version}.zip`
- 示例：`boss-assistant-v1.2.0.zip`

---

## 四、Chrome Web Store 提交流程

### 4.1 开发者账号

- 一次性注册费：$5 USD
- 地址：https://chrome.google.com/webstore/devconsole/

### 4.2 商店信息

- **名称**：AI求职助手
- **简短描述**（132 字符内）：帮助求职者分析岗位匹配度，AI 生成自荐语、便利贴问答、求职进度管理
- **详细描述**：从 README.md 复制，注意格式
- **类别**：生产力 (Productivity)
- **语言**：简体中文 + English

### 4.3 隐私清单

- [ ] 单用途说明
- [ ] 权限理由（host_permissions、storage、sidePanel、activeTab、scripting）
- [ ] 数据使用情况：API Key 存 sync（用户设备），简历存 local（用户设备）
- [ ] 不收集任何分析数据

### 4.4 截图与宣传图

- 1 张主宣传图（1280×800）
- 4-5 张功能截图（1280×800，标注功能名）
- 1 个 128×128 应用图标

### 4.5 提交审核

- 上传 ZIP → 填写信息 → 提交
- 审核周期：通常 1-3 个工作日
- 拒常见原因：权限说明不清、单用途违规、违规内容

---

## 五、发布后

### 5.1 监控

- Chrome Web Store 评分与评论
- GitHub Issues 反馈
- 关键错误日志（`chrome.storage` 中检查 `errorLogs`）

### 5.2 灰度策略

- **首次发布**：开放给所有用户
- **重大变更**：考虑灰度（Chrome 不支持原生灰度，可用「分阶段推广」）

### 5.3 紧急回滚

```bash
# 在 Chrome Web Store 控制台
开发者控制台 → 你的扩展 → 「取消发布」
# 用户会在 24h 内失去更新能力
```

---

## 六、版本管理最佳实践

### 6.1 SemVer 规范

- **MAJOR**（X.0.0）：不兼容的架构变更
- **MINOR**（0.X.0）：新增功能、向后兼容
- **PATCH**（0.0.X）：Bug 修复、文案调整

### 6.2 变更日志格式

```markdown
# V1.2.0 (2026-06-12)

## ✨ 新功能
- 推荐文本实时评分（4 维度）
- 评分历史持久化

## 🐛 Bug 修复
- 修复卡片复制后视觉重叠问题
- 修复 BOSS 选择器匹配到「相关推荐」容器

## 🎨 UI 优化
- 卡片样式重写：正常块级预览
- 评分徽章 7 状态设计

## ⚠️ Breaking Changes
- 自荐语长度阈值从 100 → 120（5 处对齐）
```

---

## 七、相关文档

- [../foundation/tech-context.md](../../foundation/tech-context.md) — 硬约束
- [../foundation/ROADMAP.md](../../foundation/ROADMAP.md) — 版本路线图
- [./dev-setup.md](./dev-setup.md) — 开发环境搭建
- [./test-e2e.md](./test-e2e.md) — E2E 测试流程

---

**最后更新**：2026-06-13
**维护者**：Trae AI 助手
