import { supabase } from '@/lib/sejongDataHandler';
import { isKoreanStatutoryHoliday } from '@/lib/koreanHolidays';
import { getCanonicalCourseBase, normalizeCourseName } from '@/lib/courseNormalizer';

export interface AutoAbsentOptions {
    /** Look back N days from today (KST). Defaults to 31 days. */
    lookbackDays?: number;
    /** Optional explicit inclusive start date (YYYY-MM-DD) for backfill. */
    startDate?: string;
    /** Optional explicit inclusive end date (YYYY-MM-DD) for backfill. */
    endDate?: string;
    /** If true, process today even before 22:00 KST. */
    forceToday?: boolean;
}

export interface AutoAbsentResult {
    success: boolean;
    insertedCount: number;
    skippedHolidays: string[];
    processedDates: string[];
    message?: string;
}

interface ManualHoliday {
    date: string;
    isHoliday?: boolean;
}

interface AttendanceLogInput {
    memberId: string;
    date: string;
    status: string;
    course: string;
}

interface ExistingAttendanceRow {
    memberId: string;
    date: string;
    course?: string | null;
}

interface MemberRow {
    id: string;
    status?: string | null;
    course?: string | null;
    registeredDate?: string | null;
    notes?: string | null;
}

const EXIT_STATUSES = [']', 'exit', '종료출석', '마감출석'];
const ENTRY_STATUSES = ['[', 'entry', '첫출석', '진입출석'];

async function fetchAttendanceMarkersByStatus(statuses: string[]): Promise<Array<{ memberId: string; date: string; course?: string | null }>> {
    const out: Array<{ memberId: string; date: string; course?: string | null }> = [];
    let from = 0;
    const step = 1000;
    while (true) {
        const { data, error } = await supabase
            .from('attendance')
            .select('memberId,date,course,status')
            .in('status', statuses)
            .range(from, from + step - 1);
        if (error) throw error;
        if (!data || data.length === 0) break;
        out.push(...(data as Array<{ memberId: string; date: string; course?: string | null }>));
        if (data.length < step) break;
        from += step;
    }
    return out;
}

function extractLatestCompletedDate(notes?: string | null): string | null {
    if (!notes) return null;
    const matches = Array.from(String(notes).matchAll(/\[수료일:\s*(\d{4}-\d{2}-\d{2})\]/g));
    if (matches.length === 0) return null;
    return matches.map((m) => m[1]).sort().pop() || null;
}

export const AUTO_ABSENT_CUTOFF_HOUR_KST = 22;

function formatDateKST(date: Date): string {
    const yyyy = date.getFullYear();
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const dd = String(date.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
}

function getNowKST(): Date {
    return new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Seoul' }));
}

function parseDateParts(dateStr: string): Date {
    const [y, m, d] = dateStr.split('-').map(Number);
    return new Date(y, m - 1, d);
}

/**
 * Runs automatic absent processing for active members on class days
 * without any existing attendance record.
 *
 * Excludes:
 * - Sundays (dayOfWeek === 0)
 * - Korean statutory, substitute, election, and temporary public holidays (KOREAN_HOLIDAYS_MAP)
 * - Manual holidays stored in Supabase `settings.holidays`
 * - Today before 22:00 KST (unless `forceToday` is true)
 */
export async function runAutoAbsent(options: AutoAbsentOptions = {}): Promise<AutoAbsentResult> {
    const [timetableRes, holidaysRes, membersRes] = await Promise.all([
        supabase.from('settings').select('value').eq('key', 'timetable').maybeSingle(),
        supabase.from('settings').select('value').eq('key', 'holidays').maybeSingle(),
        supabase.from('members').select('id,status,course,registeredDate,notes'),
    ]);

    const timetableData = (timetableRes.data?.value || {}) as Record<string, number[]>;
    const holidaysData = (Array.isArray(holidaysRes.data?.value) ? holidaysRes.data?.value : []) as ManualHoliday[];
    const members = (Array.isArray(membersRes.data) ? membersRes.data : []) as MemberRow[];

    const INACTIVE_STATUSES = new Set([
        '수료', '환불', '퇴원', '휴학', '삭제', '휴지통',
        'completed', 'trash', 'delete', 'deleted', 'hold', 'inactive', 'refund', 'withdrawn',
    ]);
    const activeMembers = members.filter((m) => {
        const st = String(m.status || '').trim().toLowerCase();
        return !INACTIVE_STATUSES.has(st);
    });

    const now = getNowKST();
    const todayStr = formatDateKST(now);
    const currentHour = now.getHours();

    const manualHolidaySet = new Set(
        holidaysData.filter((h) => h && h.isHoliday && h.date).map((h) => h.date)
    );

    const targetDates: { date: string; dayOfWeek: number }[] = [];
    const skippedHolidays: string[] = [];

    const considerDate = (d: Date) => {
        const dateStr = formatDateKST(d);
        const dayOfWeek = d.getDay();

        // Do not process future dates
        if (dateStr > todayStr) return;

        // Skip today before 22:00 KST (밤 10시) unless forced
        if (dateStr === todayStr && !options.forceToday && currentHour < AUTO_ABSENT_CUTOFF_HOUR_KST) {
            return;
        }

        // Skip Sundays
        if (dayOfWeek === 0) return;

        // Skip Korean statutory/substitute holidays AND manual system holidays
        if (isKoreanStatutoryHoliday(dateStr) || manualHolidaySet.has(dateStr)) {
            skippedHolidays.push(dateStr);
            return;
        }

        targetDates.push({ date: dateStr, dayOfWeek });
    };

    if (options.startDate && options.endDate) {
        const cur = parseDateParts(options.startDate);
        const end = parseDateParts(options.endDate);
        while (cur <= end) {
            considerDate(cur);
            cur.setDate(cur.getDate() + 1);
        }
    } else {
        const lookbackDays = options.lookbackDays ?? 31;
        for (let i = 0; i <= lookbackDays; i++) {
            const d = new Date(now);
            d.setDate(d.getDate() - i);
            considerDate(d);
        }
    }

    if (targetDates.length === 0) {
        return {
            success: true,
            insertedCount: 0,
            skippedHolidays,
            processedDates: [],
            message: 'No target dates to process',
        };
    }

    const dateStrings = targetDates.map((td) => td.date);

    // Fetch existing attendance rows in pages (Supabase defaults to 1000-row limit)
    const attendanceData: ExistingAttendanceRow[] = [];
    let from = 0;
    const step = 1000;
    while (true) {
        const { data, error } = await supabase
            .from('attendance')
            .select('memberId,date,course')
            .in('date', dateStrings)
            .range(from, from + step - 1);

        if (error) throw error;
        if (!data || data.length === 0) break;
        attendanceData.push(...(data as ExistingAttendanceRow[]));
        if (data.length < step) break;
        from += step;
    }

    // Build fast lookup sets for existing records
    const existingExactSet = new Set<string>();
    const existingCanonicalSet = new Set<string>();
    const existingNoCourseSet = new Set<string>();
    for (const r of attendanceData) {
        if (!r.course) {
            existingNoCourseSet.add(`${r.memberId}_${r.date}`);
        } else {
            existingExactSet.add(`${r.memberId}_${r.date}_${r.course}`);
            const normalizedExisting = normalizeCourseName(r.course);
            existingExactSet.add(`${r.memberId}_${r.date}_${normalizedExisting}`);
            const mExist = normalizedExisting.match(/(.*?)\((.*?)\)/);
            const cleanExist = getCanonicalCourseBase(mExist ? mExist[1] : normalizedExisting);
            existingCanonicalSet.add(`${r.memberId}_${r.date}_${cleanExist}`);
        }
    }

    // Fetch 첫출석 (`[`) and 종료출석 (`]`) markers:
    // - Auto-absent ONLY runs starting the DAY AFTER the student's latest 첫출석 (`[`) marker (td.date > entryDate).
    // - If a student/course has NO active 첫출석 (`[`) marker (including re-enrolled students before new `[`), skip auto-absent completely.
    // - Auto-absent stops on/after 종료출석 (`]`) date through month-end before next-month auto-graduation.
    const [entryRows, exitRows] = await Promise.all([
        fetchAttendanceMarkersByStatus(ENTRY_STATUSES),
        fetchAttendanceMarkersByStatus(EXIT_STATUSES),
    ]);

    const lastCompletedByMember = new Map<string, string>();
    for (const m of activeMembers) {
        const lcd = extractLatestCompletedDate(m.notes);
        if (lcd) lastCompletedByMember.set(String(m.id), lcd);
    }

    const latestEntryGlobal = new Map<string, string>();
    const latestEntryByCourse = new Map<string, string>();
    for (const r of entryRows) {
        const mid = String(r.memberId || '').trim();
        const d = String(r.date || '').split('T')[0];
        if (!mid || !d) continue;
        const prevCompleted = lastCompletedByMember.get(mid);
        if (prevCompleted && d <= prevCompleted) continue; // ignore old entry markers before re-enrollment

        if (!r.course || r.course === 'ALL') {
            const prev = latestEntryGlobal.get(mid);
            if (!prev || d > prev) latestEntryGlobal.set(mid, d);
        } else {
            const base = getCanonicalCourseBase(normalizeCourseName(r.course).replace(/\(.*\)$/, '').trim());
            const key = `${mid}_${base}`;
            const prev = latestEntryByCourse.get(key);
            if (!prev || d > prev) latestEntryByCourse.set(key, d);
        }
    }

    const earliestExitGlobal = new Map<string, string>();
    const earliestExitByCourse = new Map<string, string>();
    for (const r of exitRows) {
        const mid = String(r.memberId || '').trim();
        const d = String(r.date || '').split('T')[0];
        if (!mid || !d) continue;
        const prevCompleted = lastCompletedByMember.get(mid);
        if (prevCompleted && d <= prevCompleted) continue; // ignore old exit markers before re-enrollment

        if (!r.course || r.course === 'ALL') {
            const prev = earliestExitGlobal.get(mid);
            if (!prev || d < prev) earliestExitGlobal.set(mid, d);
        } else {
            const base = getCanonicalCourseBase(normalizeCourseName(r.course).replace(/\(.*\)$/, '').trim());
            const key = `${mid}_${base}`;
            const prev = earliestExitByCourse.get(key);
            if (!prev || d < prev) earliestExitByCourse.set(key, d);
        }
    }

    const uniqueLogsMap = new Map<string, AttendanceLogInput>();

    for (const m of activeMembers) {
        if (!m.course) continue;
        const memberCourses = m.course
            .split(',')
            .map((c) => c.trim())
            .filter(Boolean);
        if (memberCourses.length === 0) continue;

        const globalEntryDate = latestEntryGlobal.get(String(m.id));
        const globalExitDate = earliestExitGlobal.get(String(m.id));

        for (const td of targetDates) {
            if (m.registeredDate && td.date < m.registeredDate) continue;

            for (const rawCourseScope of memberCourses) {
                // Skip individual courses marked finished/closed/changed in phonebook
                if (/\s+(수료|종료|변경)$/.test(rawCourseScope)) continue;
                const courseNameScope = normalizeCourseName(rawCourseScope);
                const match = courseNameScope.match(/(.*?)\((.*?)\)/);
                const cleanCourseName = getCanonicalCourseBase(match ? match[1] : courseNameScope);

                // Require an active 첫출석 (`[`) marker on this course (or global);
                // auto-absent starts the NEXT day after `[` (td.date > entryDate).
                const courseEntryDate = latestEntryByCourse.get(`${m.id}_${cleanCourseName}`);
                const effectiveEntryDate =
                    courseEntryDate && globalEntryDate
                        ? (courseEntryDate > globalEntryDate ? courseEntryDate : globalEntryDate)
                        : (courseEntryDate || globalEntryDate || null);
                if (!effectiveEntryDate || td.date <= effectiveEntryDate) continue;

                const courseExitDate = earliestExitByCourse.get(`${m.id}_${cleanCourseName}`);
                if (globalExitDate && globalExitDate >= effectiveEntryDate && td.date >= globalExitDate) continue;
                if (courseExitDate && courseExitDate >= effectiveEntryDate && td.date >= courseExitDate) continue;

                let courseAllowedDays: number[] = [];
                if (Array.isArray(timetableData[cleanCourseName])) {
                    courseAllowedDays = timetableData[cleanCourseName];
                } else if (Array.isArray(timetableData[courseNameScope])) {
                    courseAllowedDays = timetableData[courseNameScope];
                } else if (Array.isArray(timetableData[rawCourseScope])) {
                    courseAllowedDays = timetableData[rawCourseScope];
                }

                if (!courseAllowedDays.includes(td.dayOfWeek)) continue;

                const hasRecord =
                    existingNoCourseSet.has(`${m.id}_${td.date}`) ||
                    existingExactSet.has(`${m.id}_${td.date}_${rawCourseScope}`) ||
                    existingExactSet.has(`${m.id}_${td.date}_${courseNameScope}`) ||
                    existingExactSet.has(`${m.id}_${td.date}_${cleanCourseName}`) ||
                    existingCanonicalSet.has(`${m.id}_${td.date}_${cleanCourseName}`);

                if (!hasRecord) {
                    const key = `${m.id}_${td.date}_${courseNameScope}`;
                    uniqueLogsMap.set(key, {
                        memberId: m.id,
                        date: td.date,
                        status: 'absent',
                        course: courseNameScope,
                    });
                }
            }
        }
    }

    const uniqueLogs = Array.from(uniqueLogsMap.values());
    if (uniqueLogs.length > 0) {
        // Insert in chunks of 500 to avoid oversized requests
        const chunkSize = 500;
        for (let i = 0; i < uniqueLogs.length; i += chunkSize) {
            const chunk = uniqueLogs.slice(i, i + chunkSize);
            const { error: insErr } = await supabase.from('attendance').insert(chunk);
            if (insErr) throw insErr;
        }
    }

    return {
        success: true,
        insertedCount: uniqueLogs.length,
        skippedHolidays,
        processedDates: dateStrings,
        message: uniqueLogs.length === 0 ? 'No new absentees found' : undefined,
    };
}
