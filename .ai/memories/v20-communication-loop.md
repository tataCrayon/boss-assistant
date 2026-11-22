# V2.0 沟通闭环 + 数据自主权（2026-11-22）

## 新功能架构

- **沟通助手**：content.js `fetchChatContext`（选择器族+兜底+角色判定）→ background relay →
  sidepanel「沟通」Tab（聊天页自动切换+自动读取）→ `core/chat-assistant.js` 纯逻辑
  （`buildChatReplyPrompt` / `parseChatReplies`）→ `insertText` 填入聊天框。
- **面试准备卡**：诊断中心 → `buildInterviewPrepPrompt`/`parseInterviewPrep` →
  存 `record.analysis.interviewPrepDetail`，records 页详情展示。
- **隐私中心**：options 页 `initPrivacyCenter()` —— permissions.getAll 可视化+撤销、
  storage 分项占用+清除、全量导出（含 _meta）/导入、双重确认全清。

## 合规铁律（永不违反）

- 沟通助手只读取对话 + 只填入输入框，**绝不发送**（代码里不存在点发送的路径）
- 批量分析后台 tab 只读取；零自动点击投递/沟通按钮

## 关键契约

- `parseChatReplies` 兼容 `回复1（语气）：` 与 `回复1：` 两种标记；解析失败兜底整段原文
- 新消息角标：content MutationObserver（限消息容器，防抖 3s）→ `chatActivity` action →
  图标红点；sidepanel 打开沟通 Tab 发 `clearChatBadge`
- background relay 白名单新增了 `fetchChatContext`
- **按钮三态**：`setButtonState` 依赖 `.btn-content`（loading 隐藏）+ `.btn-text`（改文案）
  + `.btn-spinner`，新按钮 HTML 必须带全这三个 span
- `batch-analyzed` 状态三处同步：sidepanel STATUS_LABELS/COLORS + records STATUS_LABELS
  + badge CSS + 筛选下拉

## 已知待实测

聊天页 DOM 选择器依赖 Boss 现网结构，抓不到时看 fetchChatContext 返回的
`debug.sampleClasses` 补选择器；角色判定靠 class/float 启发式，错判只影响 prompt 标注。
