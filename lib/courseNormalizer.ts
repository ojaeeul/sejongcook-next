/**
 * 세종요리제과기술학원 과정명 자동 인식 · 표준화 엔진
 *
 * 어떤 약칭·띄어쓰기·변형 과정명이 입력되더라도 시간표(settings.timetable)의
 * 표준 과정명으로 자동 변환합니다. 시간 표기 `(10:00)`, `(17:00)` 등은 그대로 유지됩니다.
 *
 * 예시:
 * - "양식조리기능사(17:00)" -> "양식기능사(17:00)"
 * - "양식"                 -> "양식기능사"
 * - "제과 제빵"            -> "제과제빵기능사"
 * - "제과"                 -> "제과기능사"
 * - "제빵"                 -> "제빵기능사"
 * - "중식"                 -> "중식기능사"
 * - "한식조리(10:00)"      -> "한식기능사(10:00)"
 * - "복어"                 -> "복어기능사"
 */

interface CourseRule {
    canonical: string;
    patterns: string[];
}

const COMPACT_RULES: CourseRule[] = [
    // 반드시 '제과제빵' 복합 과정을 '제과'/'제빵' 단독 규칙보다 먼저 검사
    {
        canonical: '제과제빵기능사',
        patterns: [
            '제과제빵기능사',
            '제과제빵자격증',
            '제과제빵',
            '제과·제빵기능사',
            '제과/제빵기능사',
            '제과+제빵기능사',
            '제과·제빵',
            '제과/제빵',
            '제과+제빵',
            '제과,제빵',
            '제빵제과',
        ],
    },
    {
        canonical: '제과기능사',
        patterns: ['제과기능사', '제과자격증', '제과조리기능사', '제과'],
    },
    {
        canonical: '제빵기능사',
        patterns: ['제빵기능사', '제빵자격증', '제빵조리기능사', '제빵'],
    },
    {
        canonical: '한식기능사',
        patterns: ['한식기능사', '한식조리기능사', '한식조리', '한식자격증', '한식'],
    },
    {
        canonical: '양식기능사',
        patterns: ['양식기능사', '양식조리기능사', '양식조리', '양식자격증', '양식'],
    },
    {
        canonical: '일식기능사',
        patterns: ['일식기능사', '일식조리기능사', '일식조리', '일식자격증', '일식'],
    },
    {
        canonical: '중식기능사',
        patterns: ['중식기능사', '중식조리기능사', '중식조리', '중식자격증', '중식'],
    },
    {
        canonical: '복어기능사',
        patterns: ['복어기능사', '복어조리기능사', '복어조리', '복어자격증', '복어'],
    },
    {
        canonical: '케익디자이너',
        patterns: ['케익디자이너', '케이크디자이너', '케익디자인', '케이크디자인', '케이크', '케익'],
    },
    {
        canonical: '산업기사',
        patterns: ['조리산업기사', '한식산업기사', '양식산업기사', '산업기사'],
    },
    {
        canonical: '가정요리',
        patterns: ['가정요리', '생활요리', '가정생활요리', '가정'],
    },
    {
        canonical: '취미요리',
        patterns: ['취미요리', '취미'],
    },
    {
        canonical: '브런치',
        patterns: ['브런치과정', '브런치요리', '브런치'],
    },
    {
        canonical: '베이킹 원데이',
        patterns: ['베이킹원데이', '베이킹원데이클래스', '원데이베이킹', '원데이클래스', '원데이'],
    },
    {
        canonical: '쿠킹클래스',
        patterns: ['쿠킹클래스', '쿠킹'],
    },
    {
        canonical: '분식',
        patterns: ['분식요리', '분식'],
    },
    {
        canonical: '피자',
        patterns: ['피자요리', '피자'],
    },
];

const IGNORE_NAMES = new Set(['전화번호부 업로드']);

function compactCourseToken(raw: string): string {
    return raw.replace(/\s+/g, '').replace(/[·•&+]/g, '·').toLowerCase();
}

/**
 * Strips any `(HH:MM)` suffix and maps a raw course name to its canonical name.
 */
export function getCanonicalCourseBase(rawBase: string): string {
    const trimmed = rawBase.trim();
    if (!trimmed || IGNORE_NAMES.has(trimmed)) return trimmed;
    if (trimmed.includes('[삭제]')) return trimmed;

    const compact = compactCourseToken(trimmed);
    const strippedPunct = compact.replace(/[·/,-]/g, '');

    for (const rule of COMPACT_RULES) {
        for (const p of rule.patterns) {
            const pCompact = compactCourseToken(p);
            const pStripped = pCompact.replace(/[·/,-]/g, '');
            if (compact === pCompact || strippedPunct === pStripped) {
                return rule.canonical;
            }
        }
    }

    // Fallback partial match for longer descriptive labels (e.g. "양식조리기능사 자격증반")
    for (const rule of COMPACT_RULES) {
        for (const p of rule.patterns) {
            const pStripped = compactCourseToken(p).replace(/[·/,-]/g, '');
            if (pStripped.length >= 2 && strippedPunct.includes(pStripped)) {
                return rule.canonical;
            }
        }
    }

    return trimmed;
}

/**
 * Normalizes a single course entry while preserving any `(time)` suffix.
 * Example: "양식조리기능사(17:00)" -> "양식기능사(17:00)"
 */
export function normalizeCourseName(rawEntry: string): string {
    const trimmed = rawEntry.trim();
    if (!trimmed || IGNORE_NAMES.has(trimmed) || trimmed.includes('[삭제]')) return trimmed;

    // Preserve trailing per-course status tag used by phonebook: "수료" | "종료" | "변경"
    let statusSuffix = '';
    let working = trimmed;
    const statusMatch = working.match(/\s+(수료|종료|변경)$/);
    if (statusMatch) {
        statusSuffix = ` ${statusMatch[1]}`;
        working = working.slice(0, statusMatch.index).trim();
    }

    const match = working.match(/^(.*?)\s*(\([^)]*\))\s*$/);
    if (match) {
        const base = getCanonicalCourseBase(match[1]);
        const suffix = match[2].trim();
        return `${base}${suffix}${statusSuffix}`;
    }

    return `${getCanonicalCourseBase(working)}${statusSuffix}`;
}

/**
 * Normalizes a comma-separated course string stored on `members.course`.
 */
export function normalizeCourseList(courseField?: string | null): string {
    if (!courseField || typeof courseField !== 'string') return '';
    if (IGNORE_NAMES.has(courseField.trim())) return courseField.trim();

    const parts = courseField
        .split(',')
        .map((c) => normalizeCourseName(c))
        .filter(Boolean);

    // Deduplicate while preserving order
    return Array.from(new Set(parts)).join(', ');
}
