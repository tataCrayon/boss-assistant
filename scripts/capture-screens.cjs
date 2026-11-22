/**
 * capture-screens.cjs — 用 Playwright 加载真实扩展 + 注入演示数据，为 README 生成截图
 *
 * 用法：npm run build && node scripts/capture-screens.cjs
 * 产物：docs/images/*.png
 *
 * 说明：所有演示数据仅存在于本次脚本运行的临时浏览器 profile 中，不影响真实用户数据。
 */
const { chromium } = require('@playwright/test');
const path = require('path');

const DIST = path.resolve(__dirname, '../dist');
const OUT = path.resolve(__dirname, '../docs/images');

const DAY = 24 * 60 * 60 * 1000;
const now = Date.now();

// ─────────────────────────────────────────────────────────────
// 演示数据：分析记录（18 条，覆盖 6 状态 / 6 城市 / 多种薪资格式）
// ─────────────────────────────────────────────────────────────
function rec(i, jobTitle, company, city, salary, score, grade, status, skills, intro, daysAgo) {
    const ts = now - daysAgo * DAY;
    return {
        id: `rec-demo-${String(i).padStart(2, '0')}`,
        jobId: `demo${i}`,
        jobTitle,
        salary,
        city,
        companyName: company,
        companyId: '',
        url: `https://www.zhipin.com/job_detail/demo${i}.html`,
        matchScore: score,
        grade,
        status,
        jdText: `${jobTitle}：负责核心业务系统设计与开发，参与技术方案评审…`,
        extractedInfo: { skills },
        analysis: {
            matchPercent: String(score),
            grade,
            selfIntro: intro,
            gaps: skills.slice(-2),
            weaknesses: ['大型项目并发经验待加强'],
            prepPoints: ['准备高并发场景案例', '梳理微服务拆分思路'],
            analyzedAt: ts,
        },
        createdAt: ts,
        updatedAt: ts,
        lastChatAt: ts,
    };
}

const demoHistory = [
    rec(1, '高级Java开发工程师', '字节跳动', '北京', '30-50K·15薪', 88, 'A', 'offered', ['Java', 'Spring Cloud', 'Redis', 'Kafka', 'MySQL', 'K8s'], '您好！我有 6 年 Java 后端经验，主导过日订单千万级的交易系统重构，熟悉 Spring Cloud 微服务与高并发场景，看到贵司交易方向高度契合，期待进一步沟通。', 2),
    rec(2, '资深前端工程师', '蚂蚁集团', '杭州', '28-45K·16薪', 85, 'A', 'interviewed', ['React', 'TypeScript', '微前端', 'Vite', 'Node.js'], '您好！我有 5 年前端经验，长期深耕 React 生态，主导过微前端架构落地（30+ 子应用），期待与您聊聊贵司的前端基建方向。', 5),
    rec(3, 'AI应用开发工程师', '月之暗面', '北京', '35-60K·14薪', 82, 'A', 'chatting', ['Python', 'LangChain', 'RAG', 'Agent', 'FastAPI'], '您好！我有大模型应用落地经验，从 0 到 1 搭建过企业级 RAG 系统，熟悉 Agent 编排与记忆机制，看到贵司 Agent 方向非常契合。', 3),
    rec(4, 'Golang后开发工程师', '腾讯', '深圳', '28-45K·14薪', 74, 'B', 'chatting', ['Go', 'gRPC', 'Redis', 'MySQL', 'Docker'], '您好！我有 4 年 Go 开发经验，负责过高并发网关服务（QPS 峰值 50w+），熟悉 gRPC 与云原生部署，期待进一步沟通。', 6),
    rec(5, '全栈开发工程师', '杭州阿里云', '杭州', '25-40K·15薪', 79, 'B', 'analyzed', ['Java', 'React', 'Node.js', 'MySQL', 'Redis'], '您好！我是全栈背景，前后端都有生产级项目经验，独立负责过 SaaS 产品从 0 到 1，看到贵司岗位很契合，期待沟通。', 8),
    rec(6, '数据开发工程师', '美团', '北京', '25-40K·14.5薪', 71, 'B', 'analyzed', ['Python', 'Spark', 'Flink', 'Hive', '数据仓库'], '您好！我有 5 年大数据开发经验，主导过集团级实时数仓建设（日增 10TB），熟悉 Spark/Flink 流批一体，期待与您聊聊。', 9),
    rec(7, 'Java开发工程师', '招商银行', '深圳', '20-35K·14薪', 68, 'C', 'interviewed', ['Java', 'SpringBoot', 'Oracle', 'Redis'], '您好！我有金融行业后端开发经验，参与过核心支付系统改造，对银行技术栈比较熟悉，期待进一步沟通。', 11),
    rec(8, '后端开发工程师', '小红书', '上海', '28-45K·15薪', 81, 'A', 'chatting', ['Java', 'Kafka', 'Elasticsearch', 'Redis', 'MySQL'], '您好！我有内容社区场景的后端经验，做过亿级内容检索优化（ES 集群调优），看到贵司社区方向很契合，期待聊聊。', 4),
    rec(9, 'AI平台开发工程师', '百度', '北京', '30-50K·14.5薪', 77, 'B', 'batch-analyzed', ['Python', 'Go', 'K8s', 'GPU调度', 'FastAPI'], '您好！我有 AI 平台工程经验，搭建过千卡 GPU 集群调度系统，熟悉推理服务优化，期待与贵司团队交流。', 1),
    rec(10, '前端开发工程师', '网易', '杭州', '18-30K·14薪', 83, 'A', 'batch-analyzed', ['React', 'TypeScript', 'Webpack', 'CSS'], '您好！我有 4 年 React 项目经验，主导过组件库建设与首屏性能优化（FCP 降低 40%），期待进一步沟通。', 2),
    rec(11, '测试开发工程师', '华为', '深圳', '22-38K·13薪', 62, 'C', 'rejected', ['Python', 'Selenium', 'JMeter', 'CI/CD'], '您好！我有测试开发经验，搭建过全链路自动化测试平台，用例覆盖率达 85%，期待与您沟通。', 14),
    rec(12, '架构师', '浦发银行', '上海', '45-70K·14薪', 66, 'C', 'analyzed', ['Java', '微服务', 'DDD', 'Kafka'], '您好！我有 8 年后端经验，近 3 年负责交易中台架构演进（DDD + 微服务拆分），对金融架构治理有实践，期待沟通。', 12),
    rec(13, 'DevOps工程师', '拼多多', '上海', '30-55K·14薪', 70, 'B', 'rejected', ['K8s', 'Terraform', 'Prometheus', 'Go'], '您好！我有云原生运维开发经验，落地过多云 K8s 平台（500+ 节点），熟悉可观测性体系建设，期待聊聊。', 15),
    rec(14, '小程序开发工程师', '京东', '北京', '20-32K·14薪', 75, 'B', 'analyzed', ['小程序', 'React', 'Node.js'], '您好！我有电商小程序开发经验，主导过日活百万级小程序的性能优化与埋点体系，期待进一步沟通。', 7),
    rec(15, '推荐算法工程师', '快手', '北京', '40-65K·15薪', 58, 'D', 'analyzed', ['Python', 'PyTorch', '推荐系统', 'Spark'], '您好！我有推荐系统经验，负责过短视频推荐排序模块（CTR +3.2%），熟悉深度学习召回排序，期待沟通。', 13),
    rec(16, '云计算开发工程师', '阿里云', '杭州', '26-42K·15薪', 73, 'B', 'batch-analyzed', ['Java', 'K8s', 'OpenAPI', 'MySQL'], '您好！我有云产品开发经验，参与过云监控产品研发，熟悉 OpenAPI 与多租户架构，期待与您交流。', 5),
    rec(17, '后端开发工程师', '字节跳动', '北京', '25-40K·15薪', 86, 'A', 'offered', ['Go', 'Kafka', 'Redis', 'MySQL'], '您好！我有 5 年 Go 后端经验，负责过直播弹幕系统（百万并发长连接），熟悉消息队列与稳定性保障，期待沟通。', 3),
    rec(18, '数据分析工程师', '腾讯', '深圳', '24-38K·14薪', 61, 'C', 'chatting', ['SQL', 'Python', 'Tableau', 'Hive'], '您好！我有数据分析工程经验，搭建过业务自助分析平台（覆盖 20+ 部门），熟悉指标体系建设，期待聊聊。', 10),
];

// ─────────────────────────────────────────────────────────────
// 演示数据：便利贴
// ─────────────────────────────────────────────────────────────
const demoNotes = [
    { id: 'n1', question: '自我介绍（1 分钟版）', answer: '6 年后端经验，最近 3 年聚焦交易系统：主导千万级订单重构，QPS 提升 3 倍；熟悉微服务拆分和稳定性保障。对贵司业务方向很认同，希望深入交流。', category: 'self-intro', updatedAt: now - 2 * DAY },
    { id: 'n2', question: '为什么离职？', answer: '不是否定前东家——平台给了我很大成长。离职主因是业务进入平稳期，我希望在技术挑战更密集的环境继续精进，贵司的业务规模正是我看重的。', category: 'leave-reason', updatedAt: now - 2 * DAY },
    { id: 'n3', question: '期望薪资？', answer: '目前基数 35K，期望 40-45K，具体可以结合岗位职责和综合包来聊，我更看重成长空间和业务方向是否匹配。', category: 'other', updatedAt: now - 3 * DAY },
    { id: 'n4', question: '项目亮点：交易系统重构', answer: '背景：老系统单体，发布慢、故障多。动作：DDD 拆分 12 个微服务 + 灰度发布体系。结果：发布频率周级→日级，可用性 99.9%→99.99%，单机 QPS 提升 3 倍。', category: 'project', updatedAt: now - 4 * DAY },
    { id: 'n5', question: '你的缺点？', answer: '对技术方案有时追求完美，早期会拉长评审周期。现在的做法是给方案分级：核心链路坚持高标准，实验性功能先跑通再优化。', category: 'other', updatedAt: now - 5 * DAY },
    { id: 'n6', question: '职业规划（3 年）', answer: '短期深耕交易/稳定性方向成为团队技术骨干；中期希望主导一个业务域的架构演进；长期往"懂业务+懂技术"的架构师方向发展。', category: 'career', updatedAt: now - 6 * DAY },
];

// ─────────────────────────────────────────────────────────────
// 主流程
// ─────────────────────────────────────────────────────────────
(async () => {
    console.log('[capture] 启动浏览器（加载 dist 扩展）...');
    const context = await chromium.launchPersistentContext('', {
        headless: false,
        viewport: { width: 400, height: 840 },
        locale: 'zh-CN',
        args: [
            `--disable-extensions-except=${DIST}`,
            `--load-extension=${DIST}`,
            '--window-size=520,960',
            '--window-position=2000,2000', // 窗口挪到屏幕外，不干扰用户
        ],
    });

    let [sw] = context.serviceWorkers();
    if (!sw) sw = await context.waitForEvent('serviceworker', { timeout: 20000 });
    const extId = sw.url().split('/')[2];
    console.log('[capture] 扩展 ID:', extId);

    const page = await context.newPage();
    await page.goto(`chrome-extension://${extId}/sidepanel.html`);
    await page.waitForTimeout(1500);

    // 注入演示数据（仅临时 profile）
    await page.evaluate(
        async ({ local, sync }) => {
            await chrome.storage.local.set(local);
            await chrome.storage.sync.set(sync);
        },
        {
            local: { chatHistory: demoHistory, stickyNotes: demoNotes },
            sync: {
                apiType: 'openai',
                apiKey: 'sk-demo-key-not-real',
                apiUrl: 'https://api.deepseek.com/chat/completions',
                modelName: 'deepseek-chat',
                cardStyle: 'tech',
            },
        }
    );
    await page.reload();
    await page.waitForTimeout(2000);

    // 逐 Tab 截图
    const shots = [
        ['#tab-analysis', 'v2-analysis.png', 800],
        ['#tab-records', 'v2-records.png', 900],
        ['#tab-sticky-notes', 'v2-notes.png', 800],
        ['#tab-chat', 'v2-chat.png', 800],
        ['#tab-diagnosis', 'v2-diagnosis.png', 800],
        ['#tab-batch', 'v2-batch.png', 800],
    ];
    for (const [selector, file, ms] of shots) {
        await page.click(selector);
        await page.waitForTimeout(ms);
        await page.screenshot({ path: path.join(OUT, file), fullPage: true });
        console.log('[capture] ✓', file);
    }

    // 设置页（隐私中心）
    const opt = await context.newPage();
    await opt.setViewportSize({ width: 780, height: 980 });
    await opt.goto(`chrome-extension://${extId}/options.html`);
    await opt.waitForTimeout(2000);
    await opt.evaluate(() => window.scrollTo(0, 0));
    await opt.waitForTimeout(300);
    await opt.screenshot({ path: path.join(OUT, 'v2-options.png'), fullPage: false });
    console.log('[capture] ✓ v2-options.png');
    await opt.locator('#privacy-center-card').scrollIntoViewIfNeeded();
    await opt.waitForTimeout(500);
    await opt.screenshot({ path: path.join(OUT, 'v2-privacy.png'), fullPage: false });
    console.log('[capture] ✓ v2-privacy.png');

    await context.close();
    console.log('[capture] 完成 → docs/images/');
})().catch((e) => {
    console.error('[capture] 失败:', e);
    process.exit(1);
});
