// 测试七牛云代理 API 连通性
// 用法：node test-qiniu-api.mjs

const API_URL = 'https://anthropic.qnaigc.com';
const API_KEY = 'sk-982df72d9df4bd26bdf5d39533c6188015f53d8ed333ab5fb31d4aaa7c92a139';
const MODEL = 'deepseek/deepseek-v4-flash';

const candidateEndpoints = [
  '/v1/chat/completions',
  '/v1/models',
  '/',
  '/v1',
  '/anthropic/v1/chat/completions',
];

async function probe(path) {
  const url = API_URL + path;
  const isChat = path.includes('chat');
  const init = {
    method: isChat ? 'POST' : 'GET',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${API_KEY}`,
    },
  };
  if (isChat) {
    init.body = JSON.stringify({
      model: MODEL,
      messages: [{ role: 'user', content: '用一句话介绍你自己' }],
      max_tokens: 100,
      stream: false,
    });
  }
  try {
    const r = await fetch(url, init);
    const text = await r.text();
    return { path, status: r.status, ok: r.ok, body: text.slice(0, 1500) };
  } catch (e) {
    return { path, status: 'NETWORK_ERROR', error: String(e) };
  }
}

(async () => {
  console.log('='.repeat(70));
  console.log('七牛云代理 API 连通性测试');
  console.log(`URL:   ${API_URL}`);
  console.log(`Model: ${MODEL}`);
  console.log('='.repeat(70));

  for (const path of candidateEndpoints) {
    console.log(`\n>>> ${API_URL}${path}`);
    const res = await probe(path);
    if (res.error) {
      console.log(`STATUS: ${res.status}`);
      console.log(`ERROR:  ${res.error}`);
    } else {
      console.log(`STATUS: ${res.status} (ok=${res.ok})`);
      console.log(`BODY:   ${res.body}`);
    }
  }

  // 用成功的端点做一次完整对话
  console.log('\n' + '='.repeat(70));
  console.log('完整对话测试 (POST /v1/chat/completions)');
  console.log('='.repeat(70));
  try {
    const r = await fetch(`${API_URL}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${API_KEY}`,
      },
      body: JSON.stringify({
        model: MODEL,
        messages: [{ role: 'user', content: '用一句话介绍你自己' }],
        max_tokens: 100,
        stream: false,
      }),
    });
    const data = await r.json();
    console.log(`HTTP ${r.status}`);
    console.log(JSON.stringify(data, null, 2));
  } catch (e) {
    console.log('FAILED:', String(e));
  }
})();
