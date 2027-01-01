export interface ScheduleDocItem {
    id: string;
    title: string;
    sourceType: 'pdf' | 'image' | 'text';
    fileUrl?: string;
    rawText?: string;
    aiSummary: string;
    uploadedAt: string;
    year?: string;
    active: boolean;
}

export interface CoursePriceRule {
    id: string;
    courseName: string;
    aliases: string[];
    regularPrice: string;
    discountPrice: string;
    note?: string;
}

export interface BotSettings {
    enabled: boolean;
    systemPrompt: string;
    scheduleDocs: ScheduleDocItem[];
    coursePrices: CoursePriceRule[];
    updatedAt?: string;
}

export const PRICE_SECTION_START = '[자동 반영 수강료 및 할인 안내]';
export const PRICE_SECTION_END = '[자동 반영 수강료 끝]';
export const SCHEDULE_SECTION_START = '[자동 반영 큐넷 시험 일정]';
export const SCHEDULE_SECTION_END = '[자동 반영 시험 일정 끝]';

export const DEFAULT_COURSE_PRICES: CoursePriceRule[] = [
    {
        id: 'puffer_practical',
        courseName: '복어실기',
        aliases: ['복어실기', '복어 실기', '복어기능사 실기', '복어조리기능사 실기'],
        regularPrice: '',
        discountPrice: '',
        note: '실기 집중반',
    },
    {
        id: 'korean',
        courseName: '한식',
        aliases: ['한식조리기능사', '한식조리 기능사', '한식기능사', '한식 기능사', '한식'],
        regularPrice: '',
        discountPrice: '',
        note: '월 8회 / 17회',
    },
    {
        id: 'western',
        courseName: '양식',
        aliases: ['양식조리기능사', '양식조리 기능사', '양식기능사', '양식 기능사', '양식'],
        regularPrice: '',
        discountPrice: '',
        note: '월 8회 / 16회',
    },
    {
        id: 'chinese',
        courseName: '중식',
        aliases: ['중식조리기능사', '중식조리 기능사', '중식기능사', '중식 기능사', '중식'],
        regularPrice: '',
        discountPrice: '',
        note: '월 8회',
    },
    {
        id: 'japanese',
        courseName: '일식',
        aliases: ['일식조리기능사', '일식조리 기능사', '일식기능사', '일식 기능사', '일식'],
        regularPrice: '',
        discountPrice: '',
        note: '월 8회',
    },
    {
        id: 'puffer',
        courseName: '복어',
        aliases: ['복어조리기능사', '복어조리 기능사', '복어기능사', '복어 기능사', '복어'],
        regularPrice: '',
        discountPrice: '',
        note: '10회',
    },
    {
        id: 'oneday',
        courseName: '원데이',
        aliases: ['쿠킹 원데이', '베이킹 원데이', '원데이클래스', '원데이 클래스', '원데이'],
        regularPrice: '',
        discountPrice: '',
        note: '원데이 클래스',
    },
    {
        id: 'home_cooking',
        courseName: '가정요리',
        aliases: ['가정요리', '가정 요리'],
        regularPrice: '',
        discountPrice: '',
        note: '',
    },
    {
        id: 'hobby_cooking',
        courseName: '취미요리',
        aliases: ['취미요리', '취미 요리'],
        regularPrice: '',
        discountPrice: '',
        note: '64개 메뉴',
    },
    {
        id: 'confectionery',
        courseName: '제과',
        aliases: ['제과기능사', '제과 기능사', '제과'],
        regularPrice: '',
        discountPrice: '',
        note: '10주 과정',
    },
    {
        id: 'baking',
        courseName: '제빵',
        aliases: ['제빵기능사', '제빵 기능사', '제빵'],
        regularPrice: '',
        discountPrice: '',
        note: '10주 과정',
    },
];

export function buildCourseAliases(courseName: string): string[] {
    const clean = courseName.trim().replace(/조리\s*기능사$|기능사$/g, '').trim() || courseName.trim();
    const candidates = new Set<string>([
        `${clean}조리기능사`,
        `${clean} 조리기능사`,
        `${clean}조리 기능사`,
        `${clean}기능사`,
        `${clean} 기능사`,
        courseName.trim(),
        clean,
    ]);
    if (clean === '복어실기' || clean === '복어 실기') {
        [
            '복어조리기능사실기',
            '복어조리기능사 실기',
            '복어기능사실기',
            '복어기능사 실기',
            '복어 실기',
            '복어실기',
        ].forEach((a) => candidates.add(a));
    }
    return Array.from(candidates)
        .filter(Boolean)
        .sort((a, b) => b.length - a.length);
}

export function extractManwonDigits(raw: string): string {
    const trimmed = (raw || '').trim().replace(/,/g, '').replace(/\s+/g, '');
    if (!trimmed) return '';
    if (/^\d+만원$/.test(trimmed)) {
        return trimmed.replace(/만원$/, '');
    }
    if (/^\d+원$/.test(trimmed)) {
        const won = Number(trimmed.replace(/원$/, ''));
        if (won >= 10000 && won % 10000 === 0) {
            return String(won / 10000);
        }
    }
    const digits = trimmed.replace(/[^0-9]/g, '');
    return digits;
}

export function formatManwonFromDigits(digits: string): string {
    const clean = (digits || '').replace(/[^0-9]/g, '');
    return clean ? `${clean}만원` : '';
}

export function normalizePriceText(raw: string): string {
    const trimmed = (raw || '').trim().replace(/\s+/g, '');
    if (!trimmed) return '';
    if (trimmed.endsWith('원')) return trimmed;
    if (trimmed.endsWith('만')) return `${trimmed}원`;
    if (/^\d+$/.test(trimmed)) {
        const num = Number(trimmed);
        return num >= 1000 ? `${num.toLocaleString('ko-KR')}원` : `${trimmed}만원`;
    }
    return trimmed;
}

export function resolveEffectiveCoursePrice(rule: CoursePriceRule): {
    hasPrice: boolean;
    price: string;
    isDiscount: boolean;
    regularPrice: string;
    discountPrice: string;
    displayLabel: string;
} {
    const regularPrice = normalizePriceText(rule.regularPrice);
    const discountPrice = normalizePriceText(rule.discountPrice);

    if (discountPrice) {
        return {
            hasPrice: true,
            price: discountPrice,
            isDiscount: true,
            regularPrice,
            discountPrice,
            displayLabel: `${rule.courseName} ${discountPrice}(할인가)`,
        };
    }

    if (regularPrice) {
        return {
            hasPrice: true,
            price: regularPrice,
            isDiscount: false,
            regularPrice,
            discountPrice: '',
            displayLabel: `${rule.courseName} ${regularPrice}`,
        };
    }

    return {
        hasPrice: false,
        price: '',
        isDiscount: false,
        regularPrice: '',
        discountPrice: '',
        displayLabel: '',
    };
}

function escapeRegExp(str: string): string {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function getAllSortedAliases(rule: CoursePriceRule): string[] {
    const set = new Set<string>([rule.courseName, ...(rule.aliases || []), ...buildCourseAliases(rule.courseName)]);
    return Array.from(set)
        .map((a) => a.trim())
        .filter(Boolean)
        .sort((a, b) => b.length - a.length);
}

/**
 * Parses free-form text such as:
 * "한식 30만원, 양식 30만원, 한식할인 27만원, 복어기능사 실기 35만원"
 * Matches courses with or without "기능사" and distinguishes regular vs discount ("할인").
 */
export function parsePriceDirectivesFromText(
    input: string,
    existingRules: CoursePriceRule[]
): { updatedRules: CoursePriceRule[]; matchedCount: number; matchedSummary: string[] } {
    const nextRules = existingRules.map((r) => ({ ...r, aliases: [...(r.aliases || [])] }));
    const segments = input
        .split(/[\n,;/]+/)
        .map((s) => s.trim())
        .filter(Boolean);

    const aliasPairs: { alias: string; ruleIndex: number }[] = [];
    nextRules.forEach((rule, idx) => {
        for (const alias of getAllSortedAliases(rule)) {
            aliasPairs.push({ alias, ruleIndex: idx });
        }
    });
    aliasPairs.sort((a, b) => b.alias.length - a.alias.length);

    let matchedCount = 0;
    const matchedSummary: string[] = [];

    for (const seg of segments) {
        const pairPattern = /([가-힣A-Za-z0-9\s:()\-]{1,25}?)\s*(\d+(?:,\d{3})*\s*만?\s*원|\d+\s*만|\d{1,4})(?=$|[\s,;/()\[\]])/g;
        const subMatches = Array.from(seg.matchAll(pairPattern));
        const candidates = subMatches.length > 0 ? subMatches.map((m) => m[0].trim()) : [seg];

        for (const chunk of candidates) {
            const normalizedChunk = chunk.replace(/\s+/g, ' ').trim();
            const found = aliasPairs.find(({ alias }) => normalizedChunk.includes(alias));
            if (!found) continue;

            const isDiscount = /할인/.test(normalizedChunk);
            const clearDiscount = isDiscount && /(없음|해제|삭제|초기화)/.test(normalizedChunk);
            const priceMatch = normalizedChunk.match(/(\d+(?:,\d{3})*\s*만?\s*원|\d+\s*만|\d{1,4})(?=$|[\s,;/()\[\]])/);
            const target = nextRules[found.ruleIndex];

            if (clearDiscount) {
                target.discountPrice = '';
                matchedCount++;
                matchedSummary.push(`${target.courseName} 할인 해제`);
                continue;
            }

            if (!priceMatch) continue;
            const formatted = normalizePriceText(priceMatch[1]);
            if (isDiscount) {
                target.discountPrice = formatted;
                matchedCount++;
                matchedSummary.push(`${target.courseName} ${formatted}(할인가)`);
            } else {
                target.regularPrice = formatted;
                matchedCount++;
                matchedSummary.push(`${target.courseName} 정가 ${formatted}`);
            }
        }
    }

    return { updatedRules: nextRules, matchedCount, matchedSummary };
}

/**
 * Detects which configured courses appear in a post or reply (matching with or without
 * "기능사" / "조리기능사", matching longer/specific names like "복어실기" before "복어").
 */
export function detectCoursesInText(text: string, rules: CoursePriceRule[]): CoursePriceRule[] {
    if (!text || !Array.isArray(rules) || rules.length === 0) return [];
    const normalized = text.replace(/\s+/g, ' ');
    const compact = normalized.replace(/\s+/g, '');

    const aliasPairs: { alias: string; compactAlias: string; rule: CoursePriceRule }[] = [];
    for (const rule of rules) {
        for (const alias of getAllSortedAliases(rule)) {
            aliasPairs.push({ alias, compactAlias: alias.replace(/\s+/g, ''), rule });
        }
    }
    aliasPairs.sort((a, b) => b.compactAlias.length - a.compactAlias.length);

    // Mask matched spans on compact text so "복어실기" doesn't also trigger "복어" unless "복어" appears separately
    let remaining = compact;
    const matchedIds = new Set<string>();
    const detected: CoursePriceRule[] = [];

    for (const { compactAlias, rule } of aliasPairs) {
        if (!compactAlias || !remaining.includes(compactAlias)) continue;
        remaining = remaining.split(compactAlias).join(' ');
        if (!matchedIds.has(rule.id)) {
            matchedIds.add(rule.id);
            detected.push(rule);
        }
    }

    return detected;
}

/**
 * Replaces course prices inside any text/HTML (prompt, notice post, AI reply).
 * When a course has a discount price, it overrides regularPrice and outputs "XX만원(할인가)".
 * When neither regularPrice nor discountPrice is configured, existing text is untouched.
 */
export function applyCoursePricesToText(text: string, rules: CoursePriceRule[]): string {
    if (!text || !Array.isArray(rules) || rules.length === 0) return text;

    const aliasTargets: { alias: string; rule: CoursePriceRule; replacementPrice: string }[] = [];
    for (const rule of rules) {
        const resolved = resolveEffectiveCoursePrice(rule);
        if (!resolved.hasPrice) continue;
        const replacementPrice = resolved.isDiscount
            ? `${resolved.price}(할인가)`
            : resolved.price;

        for (const alias of getAllSortedAliases(rule)) {
            aliasTargets.push({ alias, rule, replacementPrice });
        }
    }

    aliasTargets.sort((a, b) => b.alias.length - a.alias.length);
    if (aliasTargets.length === 0) return text;

    let result = text;
    for (const target of aliasTargets) {
        const aliasRegex = escapeRegExp(target.alias);
        const re = new RegExp(
            `(${aliasRegex})(\\s*(?:조리\\s*)?(?:기능사)?(?:\\s*(?:실기|필기|수강료|실습비|할인가|할인))?\\s*[:(\\-\\s]{0,6})(\\d+(?:,\\d{3})*\\s*만원|\\d+(?:,\\d{3})+\\s*원)(?:\\s*\\(할인가\\))?`,
            'g'
        );
        result = result.replace(re, (_match, matchedName: string, sep: string) => {
            const cleanSep = sep.trim() === '' ? ' ' : sep;
            return `${matchedName}${cleanSep}${target.replacementPrice}`;
        });
    }

    return result;
}

function stripDelimitedSection(
    source: string,
    startMarker: string,
    endMarker: string
): string {
    const escapedStart = escapeRegExp(startMarker);
    const escapedEnd = escapeRegExp(endMarker);
    const blockRegex = new RegExp(`\\n?${escapedStart}[\\s\\S]*?${escapedEnd}\\n?`, 'g');
    return source.replace(blockRegex, '\n').trimEnd();
}

export function syncPromptWithSettings(
    rawPrompt: string,
    coursePrices: CoursePriceRule[],
    scheduleDocs: ScheduleDocItem[]
): string {
    let basePrompt = stripDelimitedSection(rawPrompt || '', PRICE_SECTION_START, PRICE_SECTION_END);
    basePrompt = stripDelimitedSection(basePrompt, SCHEDULE_SECTION_START, SCHEDULE_SECTION_END);
    basePrompt = applyCoursePricesToText(basePrompt, coursePrices).trimEnd();

    const blocks: string[] = [];
    const activePrices = coursePrices
        .map((rule) => ({ rule, resolved: resolveEffectiveCoursePrice(rule) }))
        .filter(({ resolved }) => resolved.hasPrice);

    if (activePrices.length > 0) {
        const priceLines = [
            '※ 아래 가격 설정이 최우선 기준입니다. 할인가가 있는 과정은 반드시 정가 대신 할인가를 우선 안내하고 "(할인가)"를 붙여 표기하세요.',
        ];
        for (const { rule, resolved } of activePrices) {
            const extra = resolved.isDiscount && resolved.regularPrice ? ` (정가 ${resolved.regularPrice})` : '';
            const note = rule.note ? ` [${rule.note}]` : '';
            priceLines.push(`- ${resolved.displayLabel}${extra}${note}`);
        }
        blocks.push(`${PRICE_SECTION_START}\n${priceLines.join('\n')}\n${PRICE_SECTION_END}`);
    }

    const activeDocs = (scheduleDocs || []).filter((d) => d.active && d.aiSummary.trim());
    if (activeDocs.length > 0) {
        const scheduleLines = [
            '※ 관리자가 업로드한 공식 큐넷(Q-Net) 시험 일정 자료입니다. 시험 일정 문의 시 아래 일정을 최우선으로 안내하세요.',
        ];
        for (const doc of activeDocs) {
            const header = doc.year ? `[${doc.year}년] ${doc.title}` : doc.title;
            scheduleLines.push(`▶ ${header}`);
            scheduleLines.push(doc.aiSummary.trim());
        }
        blocks.push(`${SCHEDULE_SECTION_START}\n${scheduleLines.join('\n')}\n${SCHEDULE_SECTION_END}`);
    }

    if (blocks.length === 0) return basePrompt;
    return basePrompt ? `${basePrompt}\n\n${blocks.join('\n\n')}` : blocks.join('\n\n');
}

export function normalizeCoursePrices(input: unknown): CoursePriceRule[] {
    if (!Array.isArray(input) || input.length === 0) {
        return DEFAULT_COURSE_PRICES.map((r) => ({ ...r, aliases: [...r.aliases] }));
    }

    const normalized: CoursePriceRule[] = [];
    const seenIds = new Set<string>();

    for (const raw of input) {
        if (!raw || typeof raw !== 'object') continue;
        const item = raw as Partial<CoursePriceRule>;
        const courseName = String(item.courseName || '').trim();
        if (!courseName) continue;
        const id = String(item.id || courseName).trim();
        if (seenIds.has(id)) continue;
        seenIds.add(id);

        normalized.push({
            id,
            courseName,
            aliases: Array.isArray(item.aliases) && item.aliases.length > 0
                ? item.aliases.map((a) => String(a).trim()).filter(Boolean)
                : buildCourseAliases(courseName),
            regularPrice: String(item.regularPrice || '').trim(),
            discountPrice: String(item.discountPrice || '').trim(),
            note: String(item.note || '').trim(),
        });
    }

    return normalized.length > 0
        ? normalized
        : DEFAULT_COURSE_PRICES.map((r) => ({ ...r, aliases: [...r.aliases] }));
}

export function normalizeScheduleDocs(input: unknown): ScheduleDocItem[] {
    if (!Array.isArray(input)) return [];
    const docs: ScheduleDocItem[] = [];
    for (const raw of input) {
        if (!raw || typeof raw !== 'object') continue;
        const item = raw as Partial<ScheduleDocItem>;
        const aiSummary = String(item.aiSummary || '').trim();
        if (!aiSummary && !item.rawText && !item.fileUrl) continue;
        docs.push({
            id: String(item.id || `doc_${Date.now()}_${docs.length}`),
            title: String(item.title || '큐넷 시험 일정 자료').trim(),
            sourceType: item.sourceType === 'pdf' || item.sourceType === 'image' ? item.sourceType : 'text',
            fileUrl: item.fileUrl ? String(item.fileUrl) : undefined,
            rawText: item.rawText ? String(item.rawText) : undefined,
            aiSummary,
            uploadedAt: String(item.uploadedAt || new Date().toISOString().split('T')[0]),
            year: item.year ? String(item.year).trim() : undefined,
            active: item.active !== false,
        });
    }
    return docs;
}
