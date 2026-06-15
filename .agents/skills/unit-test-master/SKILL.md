---
name: unit-test-master
version: 1.2.0
description: "单元测试全流程引擎。覆盖测试编写（生成测试）、测试修复（解析失败）、测试巡检（评估覆盖）三大场景。触发词：写测试、测试用例、覆盖率、补测试、测试挂了、测试失败。"
---

# Unit Test Master (单元测试全流程引擎)

> **核心定位**：单元测试的"全流程管家"——编写、修复、巡检三大场景全覆盖。
> **设计哲学**：测试是对**行为契约**的验证，契约稳定则测试稳定，实现可改可重构。
> **项目适配**：基于 Vitest（JS/TS 单元测试）+ Playwright（E2E）技术栈，已剔除 Java/JUnit 特定示例。

> ⚠️ **上下文保护约束**：本 Skill 的 reference 文档仅在执行到对应步骤时按需读取，**严禁一次性全部加载**。每次最多读取 1-2 个最相关的 reference 文件。

## 场景总览

| 场景 | 触发关键词 | 模式 | 说明 |
|------|----------|------|------|
| **生成测试** | "写测试"、"补测试"、"补充测试用例" | Mode 1 | 根据方法签名+分支逻辑生成测试 |
| **修复测试** | "测试挂了"、"测试失败" | Mode 2 | 解析失败原因并修复 |
| **巡检测试** | "测试覆盖率"、"测试质量" | Mode 3 | 评估现有测试覆盖度并补缺 |

---

## 模式选择决策树

```
用户输入触发 unit-test-master
    ↓
用户意图分类
    ├── 想"写新测试" → Mode 1
    ├── 想"修测试"   → Mode 2
    ├── 想"看覆盖"   → Mode 3
    └── 未明确       → 输出"场景选择"询问
```

---

## Mode 1: 生成测试（核心场景）

### 适用场景
- 任务执行框架复杂任务流程的"实现需求并写测试"协议
- 用户说"实现 XX 后写测试"、"为这个方法补测试"、"我新加了一个方法，帮我写测试"

### 执行流程

#### Step 1：明确测试范围

从用户输入提取：
- **被测对象**：方法/类/模块名（如 `calculateMatchScore`）
- **测试框架**：项目使用的（`Vitest` 优先，回退到 Jest/Mocha）

> **通过 `package.json` 确认测试框架**：
> - 看到 `vitest` 依赖 → 使用 Vitest 风格
> - 看到 `jest` 依赖 → 使用 Jest 风格
> - 无依赖 → 推荐安装 Vitest（更适合 Vite 项目）

#### Step 2：读取被测代码

```
读源文件
读方法签名（参数类型、返回类型、可见性）
读方法体（分支逻辑、异常路径、边界条件）
读调用方（理解业务上下文）
```

**关键提取**：
- 分支点（if/else/switch）
- 异常路径（throw / 拒绝）
- 边界条件（空值/0/负数/最大/Unicode/空数组/null/undefined）
- 异步路径（Promise resolve/reject）
- 副作用（chrome.storage / sendMessage / DOM 操作）

#### Step 3：设计测试用例

| 类别 | 设计要点 |
|------|---------|
| **正常路径** | 1-2 个 happy path 验证主要功能 |
| **分支覆盖** | 每个 if/else 至少 1 个用例 |
| **边界条件** | 空/null/0/负数/最大值/Unicode/空对象/空数组 |
| **异常路径** | 每个 throw / reject 至少 1 个用例验证错误类型 |
| **异步路径** | resolve / reject / 超时 |
| **副作用验证** | 验证 mock 的调用次数、参数、顺序 |
| **Chrome 扩展特有** | 消息传递成功/失败、storage 限额错误、跨域拦截 |

**最小可交付测试集**：正常路径 1-2 个 + 分支 1 个 + 边界 2-3 个 + 异常 1 个

#### Step 4：生成测试代码

##### 4.1 测试文件命名

| 类型 | 规范 | 示例 |
|------|------|------|
| **JS/TS 文件** | 与源文件同目录或 `__tests__/` 子目录 | `src/sidepanel.js` → `src/__tests__/sidepanel.test.js` 或 `src/sidepanel.test.js` |

##### 4.2 Vitest 测试模板

```js
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { calculateMatchScore } from '../sidepanel.js';

describe('calculateMatchScore', () => {
    let mockResume;
    let mockJob;

    beforeEach(() => {
        mockResume = { skills: ['JavaScript', 'CSS'], experience: 3 };
        mockJob = { requirements: ['JavaScript'], minExperience: 2 };
        vi.clearAllMocks();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    describe('正常路径', () => {
        it('应该为高度匹配的岗位返回高分', () => {
            const score = calculateMatchScore(mockResume, mockJob);
            expect(score).toBeGreaterThan(80);
        });
    });

    describe('边界条件', () => {
        it('简历为空时应该返回 0 分', () => {
            const score = calculateMatchScore(null, mockJob);
            expect(score).toBe(0);
        });

        it('岗位要求为空时应该返回 0 分', () => {
            const score = calculateMatchScore(mockResume, null);
            expect(score).toBe(0);
        });
    });

    describe('异常路径', () => {
        it('简历字段缺失时应该抛出明确错误', () => {
            const malformed = { skills: [] }; // experience 缺失
            expect(() => calculateMatchScore(malformed, mockJob))
                .toThrow(/experience/);
        });
    });
});
```

##### 4.3 Chrome 扩展 API Mock 模式

**Mock chrome.storage**：

```js
import { vi } from 'vitest';

const mockStorage = {
    sync: {
        get: vi.fn(),
        set: vi.fn(),
    },
    local: {
        get: vi.fn(),
        set: vi.fn(),
    },
};

global.chrome = {
    storage: mockStorage,
    runtime: { sendMessage: vi.fn(), onMessage: { addListener: vi.fn() } },
};
```

**Mock chrome.runtime.sendMessage**：

```js
import { vi } from 'vitest';
import { sendJobAnalysis } from '../sidepanel.js';

it('分析岗位时应该发送正确的消息格式', async () => {
    const mockResponse = { success: true, data: { matchScore: 85 } };
    chrome.runtime.sendMessage.mockImplementation((msg, callback) => {
        callback(mockResponse);
    });

    const result = await sendJobAnalysis({ url: 'https://www.zhipin.com/job/123' });
    expect(chrome.runtime.sendMessage).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'analyzeJob' }),
        expect.any(Function)
    );
    expect(result.matchScore).toBe(85);
});
```

**Mock DOM（Sidepanel/Options 组件测试）**：

```js
import { vi } from 'vitest';

beforeEach(() => {
    document.body.innerHTML = `
        <div id="result-area"></div>
        <button id="btn-analyze">分析</button>
    `;
});

it('点击分析按钮后应该调用分析函数', () => {
    const handleAnalyze = vi.fn();
    document.getElementById('btn-analyze').addEventListener('click', handleAnalyze);
    document.getElementById('btn-analyze').click();
    expect(handleAnalyze).toHaveBeenCalledTimes(1);
});
```

#### Step 5：测试用例说明文档

为每条测试生成简短的"为什么这么测"说明：

```markdown
| # | 测试名 | 测试目标 | 关键覆盖点 |
|---|-------|---------|-----------|
| 1 | 应该为高度匹配的岗位返回高分 | 主流程 | skills 重合度加权 |
| 2 | 简历为空时返回 0 | 边界 | null 输入兜底 |
| 3 | 岗位要求为空时返回 0 | 边界 | null 输入兜底 |
| 4 | 字段缺失时抛出明确错误 | 异常 | schema 校验 |
```

---

## Mode 2: 修复测试

### 适用场景
- 用户说"测试挂了"、"测试失败"、"测试跑不过"
- CI 流水线测试失败

### 执行流程

#### Step 1：运行测试，收集失败信息

```bash
npm test 2>&1 | tail -100
```

或在 IDE 中查看测试运行结果。

#### Step 2：失败信息分类

| 失败类型 | 识别标志 | 处理策略 |
|---------|---------|---------|
| **断言失败** | `expected X to be Y` | 检查实现是否变更，**先看代码后改测试** |
| **TypeError** | `Cannot read property of undefined` | 测试数据或 mock 缺失 |
| **超时** | `timeout exceeded` | async/Promise 未正确 await |
| **导入失败** | `Cannot find module` | 路径错误或模块未导出 |
| **Mock 不匹配** | `mock function not called` | 测试与实现解耦，需调整 mock |

#### Step 3：决定修复方向

| 情况 | 处理 |
|------|------|
| **实现变更导致测试失败** | 修正测试期望值（**实现是契约，测试跟随**） |
| **测试本身有 bug** | 修复测试代码 |
| **依赖/环境问题** | 修复 mock 或测试环境 |
| **真正的实现 bug** | **停止修复测试** → 报告用户 |

**黄金法则**：**修改测试以匹配新的正确行为，但绝不通过放宽测试来"让它通过"**。

#### Step 4：修复并验证

修改测试后，**必须**重新运行验证：

```bash
npm test -- --run path/to/test.js
```

#### Step 5：报告

输出修复摘要：
- 失败原因
- 修复内容
- 验证结果
- 是否涉及实现 bug（如有，单独标注）

---

## Mode 3: 巡检测试

### 适用场景
- 用户说"测试覆盖率怎么样"、"测试质量评估"、"补缺测试"
- Code Review 阶段需要评估测试覆盖

### 执行流程

#### Step 1：运行覆盖率工具

```bash
npx vitest run --coverage
```

生成覆盖率报告：
- Line coverage
- Branch coverage
- Function coverage
- Statement coverage

#### Step 2：识别低覆盖区域

| 阈值 | 评级 | 建议 |
|------|------|------|
| ≥ 80% | 优秀 | 保持 |
| 60-80% | 良好 | 关注核心业务方法 |
| < 60% | 不足 | 优先补足核心逻辑 |

#### Step 3：优先级判定

按"业务重要性 × 当前覆盖率"打分：

| 业务重要性 | 当前 < 60% | 60-80% | ≥ 80% |
|----------|----------|--------|-------|
| **核心**（AI 调用、消息路由、评分） | 🔴 极高 | 🟡 高 | 🟢 维持 |
| **辅助**（UI 工具、Toast） | 🟡 高 | 🟢 维持 | ⚪ 跳过 |
| **边缘**（日志、调试） | 🟢 维持 | ⚪ 跳过 | ⚪ 跳过 |

#### Step 4：生成补缺计划

按优先级输出：

```
🟡 高优先级（建议本轮补）：
- calculateMatchScore() — 当前 35%，业务核心
  - 缺失：边界条件（null/0/空数组）
  - 建议：补 5 个测试用例
  - 预计覆盖：35% → 85%

🟢 低优先级（可后续补）：
- showToast() — 当前 70%，辅助函数
  - 建议：可跳过
```

#### Step 5：用户决策

询问用户：
- 立即补全：进入 Mode 1 为每个 🔴🟡 项生成测试
- 仅生成报告：保留补缺计划待后续
- 选择性补：用户挑选重点补

---

## 反模式（避免这些做法）

| 反模式 | 原因 | 正确做法 |
|-------|------|---------|
| 复制生产代码到测试 | 失去测试价值 | 黑盒测试，只验证行为 |
| 只测 happy path | 边界和异常才是测试价值所在 | 至少 30% 用例覆盖边界/异常 |
| 过度 mock | 测的是 mock 不是代码 | 只 mock 外部依赖（chrome.* / 网络） |
| 测试依赖文件系统 | 不可移植 | 用内存 mock |
| 共享全局状态 | 测试间相互影响 | 每个测试独立 setup/teardown |
| 用 `it.skip` 跳过 | 技术债积累 | 立即修复或删除 |
| 断言宽松（toBeTruthy） | 漏掉真 bug | 精确断言（toBe / toEqual） |
| 写测试时改实现 | 反客为主 | 发现实现 bug 立即报告，单独修复 |
| **不要测"皮毛"** | 测的是实现细节不是行为 | 测业务行为而非代码写法 |

---

## 测试文件位置

| 源文件路径 | 测试文件路径 | 备注 |
|----------|------------|------|
| `src/sidepanel.js` | `src/__tests__/sidepanel.test.js` | 项目推荐（`__tests__/` 子目录） |
| `src/lib/storage.js` | `src/lib/__tests__/storage.test.js` | 同上 |
| `src/content.js` | `src/__tests__/content.test.js` | |
| `src/background.js` | `src/__tests__/background.test.js` | |
| `src/prompt-store.js` | `src/__tests__/prompt-store.test.js` | |

---

## 与其他 Skill 的协作

| 上游 | 本 Skill | 下游 |
|------|---------|------|
| `code-business-analyzer` → 业务规则 | **生成覆盖业务规则的测试** | → `code-review-checklist` 审查测试 |
| `code-review-checklist` → "测试覆盖不足" | **Mode 3 补缺** | → CI 流水线 |

### 在工作流中的定位

```
code-business-analyzer（理解业务规则）
  ↓
[生成实现] → spec-verifier 验证
  ↓
unit-test-master Mode 1（生成测试）  ← 协议 1
  ↓
CI 流水线（npm test）
  ↓
失败 → unit-test-master Mode 2（修复）  ← 回路
  ↓
code-review-checklist（审查测试质量）
```

## Sub Agent 委派策略

- **Mode 1 Step 4（生成测试代码）**：可委派 Sub Agent 加速
  - 当需生成 ≥3 个测试文件时，委派一个 Sub Agent
  - 委派 prompt 包含：完整业务规则、目标路径、测试框架、覆盖率要求
- **Mode 2 Step 1（运行测试）**：主对话执行（涉及 npm 命令）
- **Mode 3 Step 1（运行覆盖率）**：主对话执行
