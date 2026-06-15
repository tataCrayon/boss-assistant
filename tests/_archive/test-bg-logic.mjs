// 模拟 background.js 的 AI 调用逻辑，验证修复
const API_URL = 'https://anthropic.qnaigc.com';
const API_KEY = 'sk-982df72d9df4bd26bdf5d39533c6188015f53d8ed333ab5fb31d4aaa7c92a139';
const MODEL = 'deepseek/deepseek-v4-flash';

// ── 复制 background.js 中的核心函数 ──
function detectProviderFromUrl(url) {
    const u = String(url || '').toLowerCase();
    if (u.includes('anthropic.qnaigc.com') || u.includes('claude')) return 'anthropic';
    if (u.includes('generativelanguage.') || u.includes('gemini')) return 'gemini';
    if (u.includes('openai.qnaigc.com')) return 'openai';
    if (u.includes('api.deepseek.com') || u.includes('api.moonshot.cn') || u.includes('dashscope.')) return 'openai';
    if (/\/v1\/messages(\?|$|\/)/.test(u)) return 'anthropic';
    if (/\/v1\/chat\/completions(\?|$|\/)/.test(u)) return 'openai';
    if (/\/v1beta\/models/.test(u) || /generateContent/.test(u)) return 'gemini';
    return null;
}

function buildRequestUrl(cleanUrl, apiType) {
    if (/\/(chat\/completions|messages|responses|generateContent|completions)(\?|$)/.test(cleanUrl)) {
        return cleanUrl;  // 已经有具体端点
    }
    if (apiType === 'anthropic') return `${cleanUrl}/v1/messages`;
    return `${cleanUrl}/v1/chat/completions`;
}

function extractAiText(data) {
    if (!data || typeof data !== 'object') return '';
    const c = data.choices?.[0];
    if (c) {
        if (c.message?.content) return String(c.message.content);
        if (c.message?.reasoning_content) return String(c.message.reasoning_content);
    }
    if (Array.isArray(data.content) && data.content[0]) {
        if (typeof data.content[0].text === 'string') return data.content[0].text;
    }
    if (Array.isArray(data.candidates) && data.candidates[0]) {
        const parts = data.candidates[0].content?.parts;
        if (Array.isArray(parts) && parts[0]?.text) return String(parts[0].text);
    }
    return '';
}

async function callAi({ apiType, apiUrl, apiKey, modelName, prompt }) {
    // 第 1 次
    const isAnthropic = apiType === 'anthropic';
    const headers = isAnthropic
        ? { 'Content-Type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' }
        : { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` };
    const body = isAnthropic
        ? { model: modelName, max_tokens: 200, messages: [{ role: 'user', content: prompt }] }
        : { model: modelName, max_tokens: 200, messages: [{ role: 'user', content: prompt }] };

    let res = await fetch(apiUrl, { method: 'POST', headers, body: JSON.stringify(body) });
    let data;
    if (res.ok) {
        data = await res.json();
    } else {
        const errText = await res.text();
        // 修正：直接抓 "Use /v1/..." 直到第一个空白/标点
        const useMatch = errText.match(/Use (\/\S+?)(?=[\s.,;]|$)/);
        if (useMatch) {
            const altPath = useMatch[1];
            const altType = altPath.endsWith('/v1/messages') ? 'anthropic' : 'openai';
            const baseUrl = apiUrl.replace(/\/v\d+\/(chat\/completions|messages).*$/i, '');
            const altUrl = baseUrl + altPath;
            console.log(`  [fallback-by-500] ${apiType} 失败，改用 ${altType} → ${altUrl}`);
            res = await fetch(altUrl, {
                method: 'POST',
                headers: altType === 'anthropic'
                    ? { 'Content-Type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' }
                    : { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
                body: JSON.stringify(body),
            });
            data = await res.json();
            apiType = altType;
        } else {
            throw new Error(`HTTP ${res.status}: ${errText.slice(0, 300)}`);
        }
    }

    let text = extractAiText(data);
    if (text) return { text, apiType, usedUrl: apiUrl, model: data?.model };

    // Fallback：换协议
    const urlLower = apiUrl.toLowerCase();
    const altType = urlLower.includes('/v1/messages') ? 'openai' : 'anthropic';
    const altUrl = urlLower.includes('/v1/messages')
        ? apiUrl.replace(/\/v1\/messages.*$/i, '/v1/chat/completions')
        : apiUrl.replace(/\/v1\/chat\/completions.*$/i, '/v1/messages');
    const altHeaders = altType === 'anthropic'
        ? { 'Content-Type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' }
        : { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` };
    console.log(`  [fallback-protocol] 协议切换 ${apiType} → ${altType}，URL: ${altUrl}`);
    res = await fetch(altUrl, { method: 'POST', headers: altHeaders, body: JSON.stringify(body) });
    data = await res.json();
    text = extractAiText(data);
    if (text) return { text, apiType: altType, usedUrl: altUrl, model: data?.model };
    throw new Error(`无法解析：${JSON.stringify(data).slice(0, 200)}`);
}

(async () => {
    console.log('='.repeat(70));
    console.log('模拟 background.js 的 AI 调用流程');
    console.log('='.repeat(70));

    const userInput = {
        apiType: 'openai',   // 用户当前默认是 openai
        apiUrl: 'https://anthropic.qnaigc.com',   // 但 URL 是七牛云
    };

    // 1. 模拟 handleCallAi 的处理流程
    const cleanUrl = userInput.apiUrl;
    const providerHint = detectProviderFromUrl(cleanUrl);
    const effectiveApiType = providerHint || userInput.apiType;
    const finalUrl = buildRequestUrl(cleanUrl, effectiveApiType);
    console.log(`\n[Step 1] URL 识别: providerHint=${providerHint}, effectiveApiType=${effectiveApiType}`);
    console.log(`[Step 2] URL 补全: ${cleanUrl} → ${finalUrl}`);

    // 2. 实际请求
    try {
        const result = await callAi({
            apiType: effectiveApiType,
            apiUrl: finalUrl,
            apiKey: API_KEY,
            modelName: MODEL,
            prompt: '用一句话介绍你自己',
        });
        console.log(`\n✅ 成功！`);
        console.log(`   协议: ${result.apiType}`);
        console.log(`   URL:  ${result.usedUrl}`);
        console.log(`   模型: ${result.model}`);
        console.log(`   文本: ${result.text.slice(0, 200)}`);
    } catch (e) {
        console.log(`\n❌ 失败：${e.message}`);
    }

    // 3. 再测试：用户误传 chat/completions 端点
    console.log('\n' + '='.repeat(70));
    console.log('场景 2：用户传 chat/completions 端点（即使不匹配）');
    console.log('='.repeat(70));
    try {
        const r2 = await callAi({
            apiType: 'openai',
            apiUrl: 'https://anthropic.qnaigc.com/v1/chat/completions',
            apiKey: API_KEY,
            modelName: MODEL,
            prompt: '用一句话介绍你自己',
        });
        console.log(`✅ 走 fallback 成功：${r2.apiType} → ${r2.text.slice(0, 100)}`);
    } catch (e) {
        console.log(`❌ 失败：${e.message}`);
    }
})();
