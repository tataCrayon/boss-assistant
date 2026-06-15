# 开发环境搭建

> 第一次接手项目的标准流程。

---

## 一、前置环境

- **Node.js** ≥ 18
- **npm** ≥ 9
- **Chrome** ≥ 110（支持 Manifest V3 + Side Panel）

---

## 二、克隆与安装

```bash
git clone <repo-url> boss-assistant
cd boss-assistant
npm install
```

---

## 三、本地构建

```bash
# 开发模式（watch + HMR）
npm run dev

# 生产构建
npm run build
```

构建产物在 `dist/` 目录。

---

## 四、加载扩展

1. 打开 Chrome，访问 `chrome://extensions/`
2. 开启右上角「开发者模式」
3. 点击「加载已解压的扩展程序」
4. 选择 `dist/` 目录
5. 扩展出现在工具栏

---

## 五、调试

### 5.1 Side Panel

- 在扩展上点击「侧边栏」按钮打开
- DevTools：`Ctrl+Shift+I`（**注意**：BOSS 页面会拦截 F12）
- Console 日志在 Side Panel 自己的 DevTools

### 5.2 Background SW

- 访问 `chrome://extensions/`
- 找到本扩展，点击「Service Worker」链接
- 在新打开的 DevTools 中调试

### 5.3 Content Script

- 在 BOSS 页面按 `Ctrl+Shift+I`（**绕过 F12 拦截**）
- 在 Sources 面板左侧找到 `Content scripts` → 本扩展

### 5.4 BOSS DOM 调试

```javascript
// 在 BOSS 页面 Console 运行
__bossDebug()
```

输出当前页面的 DOM 抓取候选。

---

## 六、运行测试

```bash
# 单元测试（如配置了 vitest）
npm run test

# E2E 测试
npm run test:e2e
```

---

## 七、配置 API Key

1. 打开扩展 Options 页面（侧边栏右上角 ⚙️）
2. 填写：
   - Provider: openai / anthropic
   - API Key: sk-xxxxx
   - API URL（OpenAI 自定义代理时填）
   - Model: gpt-4o-mini / claude-3-5-sonnet
3. 上传简历（可选，但分析必填）

---

## 八、第一次分析

1. 访问 `https://www.zhipin.com/job_detail/xxx`（任意岗位详情）
2. 打开扩展侧边栏
3. 点击「开始分析」
4. 等待 5-10 秒（首次调用 AI）
5. 查看匹配度报告 + 卡片图

---

## 九、常见问题

| 问题 | 解决 |
|------|------|
| 扩展加载失败 | 检查 manifest.json 语法、`dist/` 目录存在 |
| Side Panel 不显示 | 检查 Chrome 版本 ≥ 110、`sidePanel` 权限 |
| 抓不到 JD | 在 Console 运行 `__bossDebug()`，查看选择器命中 |
| AI 调用失败 | 检查 API Key、网络、`chrome://extensions/` 的 SW 日志 |
| 卡片复制失败 | 检查浏览器剪贴板权限（image/png） |

---

**最后更新**：2026-06-13
**维护者**：Trae AI 助手
