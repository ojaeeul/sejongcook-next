/**
 * 대한민국 법정공휴일 · 대체공휴일 · 선거일 · 임시공휴일 영구 자동 생성 엔진
 *
 * - 내장 `Intl.DateTimeFormat('en-US-u-ca-dangi', { timeZone: 'Asia/Seoul' })` (한국 단기/음력)을
 *   사용하여 별도 수동 업데이트나 외부 API 없이 2025년 이후 모든 연도(2036, 2040, 2099 등)의
 *   설날 · 부처님오신날 · 추석 · 대체공휴일을 자동으로 계산합니다.
 * - 5월 1일 노동절(2026~), 7월 17일 제헌절(2026~) 법정공휴일 및 대체공휴일 반영.
 * - 공휴일에 관한 법률 시행령 제3조 준수: 중복 공휴일 날짜당 대체공휴일 1회 부여,
 *   설날·추석은 일요일 또는 다른 공휴일과 겹칠 때만 대체공휴일 적용(토요일 제외),
 *   신정(1/1)·현충일(6/6)은 대체공휴일 미적용.
 */

const SPECIAL_HOLIDAYS: Record<string, string> = {
    '2025-01-27': '임시공휴일',
    '2025-06-03': '대통령 선거일',
    '2026-06-03': '지방선거일',
    '2028-04-12': '국회의원 선거일',
    '2030-04-03': '대통령 선거일',
    '2030-06-12': '지방선거일',
    '2032-04-14': '국회의원 선거일',
    '2034-06-14': '지방선거일',
    '2035-04-04': '대통령 선거일',
};

const lunarFormatter = new Intl.DateTimeFormat('en-US-u-ca-dangi', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
});

const yearCache = new Map<number, Record<string, string>>();

function formatDateLocal(dt: Date): string {
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const d = String(dt.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function addDays(dateStr: string, delta: number): string {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    dt.setDate(dt.getDate() + delta);
    return formatDateLocal(dt);
}

function dayOfWeek(dateStr: string): number {
    const [y, m, d] = dateStr.split('-').map(Number);
    return new Date(y, m - 1, d).getDay();
}

export function getKoreanHolidaysForYear(year: number): Record<string, string> {
    const cached = yearCache.get(year);
    if (cached) return cached;

    const map: Record<string, string> = {};
    const addName = (ds: string, name: string) => {
        map[ds] = map[ds] ? `${map[ds]}; ${name}` : name;
    };

    const singleSubList: { date: string; label: string }[] = [];
    const multiSubList: { dates: string[]; label: string }[] = [];

    // 1. Fixed solar statutory holidays
    addName(`${year}-01-01`, '신정연휴');
    addName(`${year}-03-01`, '삼일절');
    singleSubList.push({ date: `${year}-03-01`, label: '삼일절 대체 휴일' });

    if (year >= 2026) {
        addName(`${year}-05-01`, '노동절');
        singleSubList.push({ date: `${year}-05-01`, label: '노동절 대체 휴일' });
    }

    addName(`${year}-05-05`, '어린이날');
    singleSubList.push({ date: `${year}-05-05`, label: '어린이날 대체 휴일' });

    addName(`${year}-06-06`, '현충일');

    if (year >= 2026) {
        addName(`${year}-07-17`, '제헌절');
        singleSubList.push({ date: `${year}-07-17`, label: '제헌절 대체 휴일' });
    }

    addName(`${year}-08-15`, '광복절');
    singleSubList.push({ date: `${year}-08-15`, label: '광복절 대체 휴일' });

    addName(`${year}-10-03`, '개천절');
    singleSubList.push({ date: `${year}-10-03`, label: '개천절 대체 휴일' });

    addName(`${year}-10-09`, '한글날');
    singleSubList.push({ date: `${year}-10-09`, label: '한글날 대체 휴일' });

    addName(`${year}-12-25`, '기독탄신일');
    singleSubList.push({ date: `${year}-12-25`, label: '기독탄신일 대체 휴일' });

    // 2. Lunar statutory holidays via Korean Dangi calendar
    for (let month = 0; month < 12; month++) {
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        for (let day = 1; day <= daysInMonth; day++) {
            const ds = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            const parts = lunarFormatter.formatToParts(new Date(`${ds}T12:00:00+09:00`));
            const lm = parts.find((p) => p.type === 'month')?.value;
            const ld = parseInt(parts.find((p) => p.type === 'day')?.value || '0', 10);

            if (lm === '1' && ld === 1) {
                const d1 = addDays(ds, -1);
                const d2 = ds;
                const d3 = addDays(ds, 1);
                addName(d1, '설날 전날');
                addName(d2, '설날');
                addName(d3, '설날 다음날');
                multiSubList.push({ dates: [d1, d2, d3], label: '설날 대체 휴일' });
            } else if (lm === '4' && ld === 8) {
                addName(ds, '부처님오신날');
                singleSubList.push({ date: ds, label: '부처님오신날 대체 휴일' });
            } else if (lm === '8' && ld === 15) {
                const d1 = addDays(ds, -1);
                const d2 = ds;
                const d3 = addDays(ds, 1);
                addName(d1, '추석 전날');
                addName(d2, '추석');
                addName(d3, '추석 다음날');
                multiSubList.push({ dates: [d1, d2, d3], label: '추석 대체 휴일' });
            }
        }
    }

    // 3. Known election & temporary holidays
    for (const [ds, label] of Object.entries(SPECIAL_HOLIDAYS)) {
        if (ds.startsWith(`${year}-`)) {
            addName(ds, label);
        }
    }

    // 4. Statutory substitute holidays (1 substitute day per overlapping holiday date)
    const isOccupied = (ds: string) => Object.prototype.hasOwnProperty.call(map, ds);
    const hasOverlap = (ds: string) => (map[ds] || '').includes('; ');
    const nextFreeWeekday = (startDs: string) => {
        let cur = addDays(startDs, 1);
        while (dayOfWeek(cur) === 0 || dayOfWeek(cur) === 6 || isOccupied(cur)) {
            cur = addDays(cur, 1);
        }
        return cur;
    };

    const usedOverlapDates = new Set<string>();
    const pendingSubs: { anchor: string; label: string }[] = [];

    for (const m of multiSubList) {
        const overlapDate = m.dates.find((ds) => hasOverlap(ds));
        const hasSunday = m.dates.some((ds) => dayOfWeek(ds) === 0);
        if (overlapDate || hasSunday) {
            if (overlapDate) usedOverlapDates.add(overlapDate);
            pendingSubs.push({ anchor: m.dates[m.dates.length - 1], label: m.label });
        }
    }

    for (const s of singleSubList) {
        if (usedOverlapDates.has(s.date)) continue;
        const dow = dayOfWeek(s.date);
        if (dow === 0 || dow === 6 || hasOverlap(s.date)) {
            if (hasOverlap(s.date)) usedOverlapDates.add(s.date);
            pendingSubs.push({ anchor: s.date, label: s.label });
        }
    }

    pendingSubs.sort((a, b) => a.anchor.localeCompare(b.anchor));
    for (const sub of pendingSubs) {
        addName(nextFreeWeekday(sub.anchor), sub.label);
    }

    yearCache.set(year, map);
    return map;
}

export function getKoreanHolidaysRange(fromYear: number, toYear: number): Record<string, string> {
    const merged: Record<string, string> = {};
    for (let y = fromYear; y <= toYear; y++) {
        Object.assign(merged, getKoreanHolidaysForYear(y));
    }
    return merged;
}

const currentYearNow = new Date().getFullYear();
export const KOREAN_HOLIDAYS_MAP: Record<string, string> = getKoreanHolidaysRange(
    Math.min(2025, currentYearNow - 2),
    Math.max(2035, currentYearNow + 10)
);

export function isKoreanStatutoryHoliday(dateStr: string): boolean {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
    const year = parseInt(dateStr.slice(0, 4), 10);
    if (Number.isNaN(year) || year < 1900 || year > 2200) return false;
    return Object.prototype.hasOwnProperty.call(getKoreanHolidaysForYear(year), dateStr);
}

export function getKoreanHolidayName(dateStr: string): string | null {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
    const year = parseInt(dateStr.slice(0, 4), 10);
    if (Number.isNaN(year) || year < 1900 || year > 2200) return null;
    return getKoreanHolidaysForYear(year)[dateStr] ?? null;
}
