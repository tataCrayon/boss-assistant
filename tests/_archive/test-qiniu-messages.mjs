// 测试七牛云代理 /v1/messages 端点（Anthropic 兼容格式）
const API_URL = 'https://anthropic.qnaigc.com';
const API_KEY = 'sk-982df72d9df4bd26bdf5d39533c6188015f53d8ed333ab5fb31d4aaa7c92a139';
const MODEL = 'deepseek/deepseek-v4-flash';

(async () => {
  console.log('='.repeat(70));
  console.log('测试 Anthropic 格式 /v1/messages');
  console.log('='.repeat(70));

  // Anthropic 格式
  const r1 = await fetch(`${API_URL}/v1/messages`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': API_KEY,
      'anthropic-version': '2023-06-01',
      Authorization: `Bearer ${API_KEY}`,
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 200,
      messages: [{ role: 'user', content: '用一句话介绍你自己' }],
    }),
  });
  const data1 = await r1.json();
  console.log(`HTTP ${r1.status}`);
  console.log(JSON.stringify(data1, null, 2));

  console.log('\n' + '='.repeat(70));
  console.log('测试 OpenAI 格式但加 anthropic-version 头');
  console.log('='.repeat(70));

  // OpenAI 格式 + anthropic headers
  const r2 = await fetch(`${API_URL}/v1/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': API_KEY,
      'anthropic-version': '2023-06-01',
      Authorization: `Bearer ${API_KEY}`,
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 200,
      messages: [{ role: 'user', content: '用一句话介绍你自己' }],
    }),
  });
  const data2 = await r2.text();
  console.log(`HTTP ${r2.status}`);
  console.log(data2.slice(0, 2000));
})();
