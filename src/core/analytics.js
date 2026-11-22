/**
 * analytics.js —— 分析记录数据洞察模块
 *
 * 能力：
 *   1. 薪资解析（从 "15K-25K" / "15-25K·14薪" / "面议" 等格式提取数值）
 *   2. 岗位分类（从 jobTitle 提取关键词，自动归类）
 *   3. 技能需求热度聚合（TOP N 技能 + 频次 + 占比）
 *   4. 个人短板雷达（反复被标记的 weakness 聚合）
 *   5. 薪资分布统计（按岗位分类 / 全局，min/avg/max/中位数）
 *   6. 匹配度分布（分档直方图）
 *   7. 状态漏斗（转化率）
 *   8. 投递节奏（按周/按天统计）
 *   9. 匹配度趋势（按时间序列）
 */

// ============================================================
//  薪资解析
// ============================================================

/**
 * 从薪资字符串中解析出数值范围
 * 支持格式：
 *   "15K-25K"        → { min: 15000, max: 25000, avg: 20000, raw: "15K-25K" }
 *   "15-25K"          → { min: 15000, max: 25000, avg: 20000, raw: "15-25K" }
 *   "15K-25K·14薪"    → { min: 15000, max: 25000, avg: 20000, months: 14, raw: "15K-25K·14薪" }
 *   "20K"             → { min: 20000, max: 20000, avg: 20000, raw: "20K" }
 *   "面议"            → null
 *   "200-300元/天"    → { min: 200, max: 300, avg: 250, unit: 'day', raw: "200-300元/天" }
 */
export function parseSalary(raw) {
    if (!raw || typeof raw !== 'string') return null;

    const text = raw.trim();

    // 面议 / 不详
    if (/面议|不详|薪资待定/i.test(text)) return null;

    // 提取月份数（如 "14薪" "13薪"）
    const monthsMatch = text.match(/(\d+)\s*薪/);
    const months = monthsMatch ? parseInt(monthsMatch[1], 10) : 12;

    // ── 日薪/时薪（V1.3.1 修复：必须先于月薪区间判断）──
    // 此前 rangeMatch 的 [kK]? 允许为空，"200-300元/天" 会先被当成"月薪 200-300 元"，
    // 导致下方的日薪分支永远不可达（死代码），统计里日结岗位严重拉低平均月薪。
    const unitMatch = text.match(
        /(\d+(?:\.\d+)?)\s*(?:[-~至到]\s*(\d+(?:\.\d+)?))?\s*(?:元|￥)?\s*[/每]\s*(天|日|小时)/
    );
    if (unitMatch) {
        const lo = parseFloat(unitMatch[1]);
        const hi = unitMatch[2] ? parseFloat(unitMatch[2]) : lo;
        const min = Math.min(lo, hi);
        const max = Math.max(lo, hi);
        return {
            min,
            max,
            avg: Math.round((min + max) / 2),
            unit: unitMatch[3] === '小时' ? 'hour' : 'day',
            raw: text,
        };
    }

    // 提取数值范围，支持 K/k 和 元
    // 匹配 "15K-25K" / "15-25K" / "15000-25000"
    // （日薪/时薪已在上方先行处理，此处不用担心 "200-300元/天" 误入）
    const rangeMatch = text.match(/(\d+(?:\.\d+)?)\s*[kK]?\s*[-~至到]\s*(\d+(?:\.\d+)?)\s*[kK]?/);
    const singleMatch = text.match(/(\d+(?:\.\d+)?)\s*[kK](?!\s*[-~])/);
    const singleWanMatch = text.match(/(\d+(?:\.\d+)?)\s*万(?!\s*[-~至到])/);

    let min, max;
    const isK = /[kK]/.test(text);
    // V1.3.1：支持 Boss 常见的"万"格式（如 "1.5-2.5万·14薪"）。
    //  此前 "1.5-2.5万" 被解析为月薪 1.5-2.5 元，严重拉低薪资统计。
    const isWan = /万/.test(text);

    if (rangeMatch) {
        min = parseFloat(rangeMatch[1]);
        max = parseFloat(rangeMatch[2]);
        if (isK) {
            min *= 1000;
            max *= 1000;
        } else if (isWan) {
            min *= 10000;
            max *= 10000;
        }
    } else if (singleMatch) {
        min = max = parseFloat(singleMatch[1]) * 1000;
    } else if (singleWanMatch) {
        min = max = parseFloat(singleWanMatch[1]) * 10000;
    } else {
        return null;
    }

    if (min > max) [min, max] = [max, min];

    return {
        min,
        max,
        avg: Math.round((min + max) / 2),
        months,
        annualMin: min * months,
        annualMax: max * months,
        raw: text,
    };
}

/**
 * 格式化薪资用于显示
 * parseSalary 返回的对象 → "15K-25K" / "20K" / "面议"
 */
export function formatSalary(parsed) {
    if (!parsed) return '面议';
    const toK = (v) => (v >= 1000 ? `${Math.round(v / 1000)}K` : v);
    if (parsed.min === parsed.max) return toK(parsed.min);
    return `${toK(parsed.min)}-${toK(parsed.max)}`;
}

// ============================================================
//  岗位分类
// ============================================================

const JOB_CATEGORIES = [
    { key: 'java', label: 'Java', patterns: [/java/i, /jvm/i, /spring/i, /mybatis/i] },
    {
        key: 'frontend',
        label: '前端',
        patterns: [/前端/i, /frontend/i, /vue/i, /react/i, /angular/i, /web\s*开发/i],
    },
    { key: 'python', label: 'Python', patterns: [/python/i, /django/i, /flask/i, /fastapi/i] },
    { key: 'golang', label: 'Go', patterns: [/golang/i, /\bgo\b/i, /go语言/i] },
    { key: 'node', label: 'Node.js', patterns: [/node/i, /nodejs/i, /express/i, /nest/i] },
    {
        key: 'ai',
        label: 'AI/算法',
        patterns: [/ai/i, /算法/i, /机器学习/i, /深度学习/i, /llm/i, /nlp/i, /大模型/i, /aigc/i],
    },
    {
        key: 'data',
        label: '数据',
        patterns: [/数据/i, /data/i, /大数据/i, /hive/i, /spark/i, /flink/i, /etl/i],
    },
    {
        key: 'devops',
        label: '运维/DevOps',
        patterns: [/运维/i, /devops/i, /sre/i, /k8s/i, /kubernetes/i, /docker/i],
    },
    {
        key: 'mobile',
        label: '移动端',
        patterns: [/android/i, /ios/i, /flutter/i, /移动/i, /app\s*开发/i],
    },
    { key: 'product', label: '产品', patterns: [/产品/i, /product/i, /pm/i] },
    { key: 'test', label: '测试', patterns: [/测试/i, /test/i, /qa/i, /质量/i] },
    { key: 'fullstack', label: '全栈', patterns: [/全栈/i, /fullstack/i, /full\s*stack/i] },
];

/**
 * 从岗位名称中提取分类
 */
export function categorizeJob(jobTitle) {
    if (!jobTitle) return { key: 'other', label: '其他' };
    for (const cat of JOB_CATEGORIES) {
        for (const pattern of cat.patterns) {
            if (pattern.test(jobTitle)) return cat;
        }
    }
    return { key: 'other', label: '其他' };
}

// ============================================================
//  统计聚合
// ============================================================

/**
 * 技能需求热度 TOP N
 * V1.3 P0-3 重构：仅从 extractedInfo.skills 统计（AI 提取的市场需求技能）
 * 不再回退到 analysis.skillGaps，避免把个人改进建议长文本错当成市场需求技能展示
 * @returns { items: [{ skill, count, percentage }], totalRecords, extractedCount, source }
 */
export function aggregateSkillDemand(history, topN = 15) {
    const skillCount = {};
    let totalRecords = 0;
    let extractedCount = 0;

    history.forEach((h) => {
        // 仅统计有 AI 提取技能的记录，确保技能热度=市场需求技能
        const extracted = h.extractedInfo;
        if (!extracted || !Array.isArray(extracted.skills) || extracted.skills.length === 0) {
            return;
        }
        totalRecords++;
        extractedCount++;
        const seen = new Set();
        extracted.skills.forEach((s) => {
            if (!s) return;
            const skill = String(s).trim();
            if (!skill || seen.has(skill)) return;
            seen.add(skill);
            skillCount[skill] = (skillCount[skill] || 0) + 1;
        });
    });

    const result = Object.entries(skillCount)
        .map(([skill, count]) => ({
            skill,
            count,
            percentage: totalRecords > 0 ? Math.round((count / totalRecords) * 100) : 0,
        }))
        .sort((a, b) => b.count - a.count)
        .slice(0, topN);

    return {
        items: result,
        totalRecords,
        extractedCount,
        source: extractedCount > 0 ? 'extracted' : 'none',
    };
}

/**
 * 个人短板雷达
 * 从所有记录的 analysis.weaknesses 中统计反复被提及的短板
 * @returns [{ weakness, count, percentage, severity }]
 */
export function aggregateWeaknesses(history, topN = 10) {
    const weaknessCount = {};
    let totalRecords = 0;

    history.forEach((h) => {
        if (!h.analysis) return;
        totalRecords++;
        const weaknesses = h.analysis.weaknesses || [];
        const seen = new Set();
        weaknesses.forEach((w) => {
            if (!w) return;
            const weakness = String(w).trim();
            if (!weakness || seen.has(weakness)) return;
            seen.add(weakness);
            weaknessCount[weakness] = (weaknessCount[weakness] || 0) + 1;
        });
    });

    const result = Object.entries(weaknessCount)
        .map(([weakness, count]) => {
            const pct = totalRecords > 0 ? Math.round((count / totalRecords) * 100) : 0;
            return {
                weakness,
                count,
                percentage: pct,
                severity: count >= 3 ? 'high' : count >= 2 ? 'medium' : 'low',
            };
        })
        .sort((a, b) => b.count - a.count)
        .slice(0, topN);

    return { items: result, totalRecords };
}

/**
 * 薪资分布统计
 * 按岗位分类聚合薪资
 * @returns [{ category, label, count, min, max, avg, median, records }]
 */
export function aggregateSalaryByCategory(history) {
    const groups = {};

    history.forEach((h) => {
        const parsed = parseSalary(h.salary);
        if (!parsed) return;

        const cat = categorizeJob(h.jobTitle);
        if (!groups[cat.key]) {
            groups[cat.key] = { ...cat, salaries: [], records: [] };
        }
        groups[cat.key].salaries.push(parsed.avg);
        groups[cat.key].records.push(h);
    });

    return Object.values(groups)
        .map((g) => {
            const sorted = g.salaries.sort((a, b) => a - b);
            const sum = sorted.reduce((s, v) => s + v, 0);
            const mid = Math.floor(sorted.length / 2);
            return {
                category: g.key,
                label: g.label,
                count: sorted.length,
                min: sorted[0],
                max: sorted[sorted.length - 1],
                avg: Math.round(sum / sorted.length),
                median:
                    sorted.length % 2 === 0
                        ? Math.round((sorted[mid - 1] + sorted[mid]) / 2)
                        : sorted[mid],
                records: g.records,
            };
        })
        .filter((g) => g.count >= 1)
        .sort((a, b) => b.count - a.count);
}

/**
 * 全局薪资统计
 */
export function aggregateSalaryOverall(history) {
    const salaries = [];
    history.forEach((h) => {
        const parsed = parseSalary(h.salary);
        if (parsed) salaries.push(parsed.avg);
    });

    if (salaries.length === 0) return null;

    const sorted = salaries.sort((a, b) => a - b);
    const sum = sorted.reduce((s, v) => s + v, 0);
    const mid = Math.floor(sorted.length / 2);

    return {
        count: sorted.length,
        min: sorted[0],
        max: sorted[sorted.length - 1],
        avg: Math.round(sum / sorted.length),
        median:
            sorted.length % 2 === 0 ? Math.round((sorted[mid - 1] + sorted[mid]) / 2) : sorted[mid],
        // 分位数
        p25: sorted[Math.floor(sorted.length * 0.25)],
        p75: sorted[Math.floor(sorted.length * 0.75)],
    };
}

/**
 * 匹配度分布（分档直方图）
 */
export function aggregateMatchScoreDist(history) {
    const buckets = [
        { label: '<60%', range: [0, 60], count: 0, color: 'var(--color-error)' },
        { label: '60-70%', range: [60, 70], count: 0, color: 'var(--color-warning)' },
        { label: '70-80%', range: [70, 80], count: 0, color: 'var(--color-info)' },
        { label: '80-90%', range: [80, 90], count: 0, color: 'var(--color-primary)' },
        { label: '≥90%', range: [90, 101], count: 0, color: 'var(--color-success)' },
    ];

    let total = 0;
    history.forEach((h) => {
        const s = h.matchScore;
        if (s == null) return;
        total++;
        for (const b of buckets) {
            if (s >= b.range[0] && s < b.range[1]) {
                b.count++;
                break;
            }
        }
    });

    const maxCount = Math.max(...buckets.map((b) => b.count), 1);
    buckets.forEach((b) => {
        b.percentage = total > 0 ? Math.round((b.count / total) * 100) : 0;
        b.barHeight = Math.round((b.count / maxCount) * 100);
    });

    return { buckets, total };
}

/**
 * 状态漏斗（转化率）
 */
export function aggregateStatusFunnel(history) {
    const stages = [
        { key: 'analyzed', label: '已分析', count: 0 },
        { key: 'chatting', label: '沟通中', count: 0 },
        { key: 'interviewed', label: '已面试', count: 0 },
        { key: 'offered', label: '已获Offer', count: 0 },
    ];

    stages.forEach((s) => {
        s.count = history.filter((h) => h.status === s.key).length;
    });

    // 计算转化率
    for (let i = 1; i < stages.length; i++) {
        const prev = stages[i - 1].count;
        const curr = stages[i].count;
        stages[i].conversionRate = prev > 0 ? Math.round((curr / prev) * 100) : 0;
    }
    // 第一个阶段的转化率基于总数
    const total = history.length;
    stages[0].conversionRate = total > 0 ? Math.round((stages[0].count / total) * 100) : 0;

    return { stages, total };
}

/**
 * 投递节奏（按周统计）
 * @returns [{ weekLabel, count, startDate }]
 */
export function aggregateWeeklyRhythm(history, weeks = 8) {
    const now = new Date();
    const result = [];

    for (let i = weeks - 1; i >= 0; i--) {
        const weekEnd = new Date(now);
        weekEnd.setDate(weekEnd.getDate() - i * 7);
        const weekStart = new Date(weekEnd);
        weekStart.setDate(weekStart.getDate() - 6);
        weekStart.setHours(0, 0, 0, 0);
        weekEnd.setHours(23, 59, 59, 999);

        const count = history.filter((h) => {
            const ts = h.createdAt || h.lastChatAt || h.updatedAt;
            if (!ts) return false;
            return ts >= weekStart.getTime() && ts <= weekEnd.getTime();
        }).length;

        result.push({
            weekLabel: `${weekStart.getMonth() + 1}/${weekStart.getDate()}`,
            count,
            startDate: weekStart.getTime(),
        });
    }

    return result;
}

/**
 * 匹配度趋势（按时间序列，最近 N 天）
 * @returns [{ date, label, avgScore, count }]
 */
export function aggregateMatchTrend(history, days = 30) {
    const now = new Date();
    now.setHours(23, 59, 59, 999);
    const result = [];

    // 按天聚合
    for (let i = days - 1; i >= 0; i--) {
        const day = new Date(now);
        day.setDate(day.getDate() - i);
        day.setHours(0, 0, 0, 0);
        const dayEnd = day.getTime() + 86400000 - 1;

        const dayRecords = history.filter((h) => {
            const ts = h.analysis?.analyzedAt || h.createdAt || h.updatedAt;
            if (!ts) return false;
            return ts >= day.getTime() && ts <= dayEnd;
        });

        const scores = dayRecords.map((h) => h.matchScore).filter((s) => s != null);

        result.push({
            date: day.getTime(),
            label: `${day.getMonth() + 1}/${day.getDate()}`,
            avgScore:
                scores.length > 0
                    ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
                    : null,
            count: dayRecords.length,
        });
    }

    return result;
}

/**
 * 本周新增记录数
 */
export function countThisWeek(history) {
    const now = new Date();
    const weekStart = new Date(now);
    weekStart.setDate(weekStart.getDate() - 6);
    weekStart.setHours(0, 0, 0, 0);

    return history.filter((h) => {
        const ts = h.createdAt || h.lastChatAt || h.updatedAt;
        if (!ts) return false;
        return ts >= weekStart.getTime();
    }).length;
}

/**
 * 按城市维度聚合统计
 *
 * 返回每个城市的记录数、平均匹配度、薪资中位数、TOP 技能
 *
 * @param {Array} history - 聊天记录数组
 * @returns {Array<{city: string, count: number, avgMatch: number, medianSalary: number|null, topSkill: string}>}
 *   按记录数降序排列，最多返回 10 个城市
 */
export function aggregateByCity(history) {
    if (!Array.isArray(history) || history.length === 0) return [];

    const cityMap = new Map();
    for (const h of history) {
        const city = (h.city || '').trim() || '未知城市';
        if (!cityMap.has(city)) {
            cityMap.set(city, {
                city,
                count: 0,
                matchScores: [],
                salaries: [],
                skills: [],
            });
        }
        const entry = cityMap.get(city);
        entry.count += 1;
        if (typeof h.matchScore === 'number' && h.matchScore > 0) {
            entry.matchScores.push(h.matchScore);
        }
        const parsed = parseSalary(h.salary);
        if (parsed && parsed.min > 0) {
            entry.salaries.push((parsed.min + parsed.max) / 2);
        }
        // 从 analysis.keyPoints 或 keyPoints 提取技能
        const keyPoints = h.analysis?.keyPoints || h.keyPoints || [];
        if (Array.isArray(keyPoints)) {
            entry.skills.push(...keyPoints);
        }
    }

    const result = [];
    for (const entry of cityMap.values()) {
        const avgMatch =
            entry.matchScores.length > 0
                ? Math.round(
                      entry.matchScores.reduce((a, b) => a + b, 0) / entry.matchScores.length
                  )
                : 0;

        let medianSalary = null;
        if (entry.salaries.length > 0) {
            const sorted = [...entry.salaries].sort((a, b) => a - b);
            const mid = Math.floor(sorted.length / 2);
            medianSalary =
                sorted.length % 2 === 0
                    ? Math.round((sorted[mid - 1] + sorted[mid]) / 2)
                    : Math.round(sorted[mid]);
        }

        // TOP 技能
        let topSkill = '';
        if (entry.skills.length > 0) {
            const skillCount = new Map();
            for (const s of entry.skills) {
                const skill = String(s || '').trim();
                if (!skill) continue;
                skillCount.set(skill, (skillCount.get(skill) || 0) + 1);
            }
            if (skillCount.size > 0) {
                const sorted = [...skillCount.entries()].sort((a, b) => b[1] - a[1]);
                topSkill = sorted[0][0];
            }
        }

        result.push({
            city: entry.city,
            count: entry.count,
            avgMatch,
            medianSalary,
            topSkill,
        });
    }

    // 按记录数降序，最多 10 个
    result.sort((a, b) => b.count - a.count);
    return result.slice(0, 10);
}

/**
 * 按城市筛选历史记录
 *
 * @param {Array} history - 聊天记录数组
 * @param {string} city - 城市名，空字符串或 'all' 表示全部
 * @returns {Array} 筛选后的记录数组
 */
export function filterByCity(history, city) {
    if (!Array.isArray(history)) return [];
    if (!city || city === 'all' || city === '全部') return history;
    return history.filter((h) => {
        const recordCity = (h.city || '').trim() || '未知城市';
        return recordCity === city;
    });
}

/**
 * 获取所有城市列表（用于筛选器）
 *
 * @param {Array} history - 聊天记录数组
 * @returns {Array<{city: string, count: number}>} 按记录数降序
 */
export function getCityList(history) {
    if (!Array.isArray(history) || history.length === 0) return [];
    const cityMap = new Map();
    for (const h of history) {
        const city = (h.city || '').trim() || '未知城市';
        cityMap.set(city, (cityMap.get(city) || 0) + 1);
    }
    return [...cityMap.entries()]
        .map(([city, count]) => ({ city, count }))
        .sort((a, b) => b.count - a.count);
}
