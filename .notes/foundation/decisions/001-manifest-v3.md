# ADR-001: 锁版本 Vite 5.4 + @crxjs/vite-plugin beta28

**状态**：已采纳
**日期**：2026-06-13
**决策者**：Trae AI 助手

---

## 一、背景

Chrome 扩展构建链经历了从 webpack → vite + crxjs 的迁移。期间出现多次版本不兼容。

## 二、决策

**锁版本**：
- `vite@5.4.x`
- `@crxjs/vite-plugin@beta28`

**禁止升级**到 vite 6.x 或 crxjs 正式版（除非团队明确决策）。

## 三、原因

1. crxjs 在 vite 5.4 + beta28 是**已知稳定**的组合
2. 升级 vite 6 会破坏 manifest 解析逻辑
3. crxjs 正式版仍在频繁变动，生产环境风险高

## 四、后果

- ✅ 团队有可复现的构建环境
- ✅ 避免"本地能跑，CI 挂"的诡异问题
- ❌ 不能享受 vite 6 的新特性（如 `import.meta.env` 改进）
- ❌ 安全漏洞需要 backport 到老版本

## 五、替代方案

| 方案 | 评估 |
|------|------|
| 升级 vite 6 + crxjs latest | **拒绝**：破坏性变更多，未充分测试 |
| 退回 webpack | **拒绝**：构建慢、HMR 差 |
| 改用 Plasmo | **保留**：未来如 crxjs 长期不稳定可迁移 |

---

**最后更新**：2026-06-13
