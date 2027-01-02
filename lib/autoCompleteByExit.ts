import { supabase } from '@/lib/sejongDataHandler';
import { getCanonicalCourseBase, normalizeCourseName } from '@/lib/courseNormalizer';

export const EXIT_ATTENDANCE_STATUSES = [']', 'exit', '종료출석', '마감출석'] as const;

const INACTIVE_STATUS_SET = new Set([
    '수료',
    '환불',
    '퇴원',
    '휴학',
    '삭제',
    '휴지통',
    'completed',
    'trash',
    'delete',
    'deleted',
    'hold',
    'inactive',
    'refund',
    'withdrawn',
]);

export function isExitAttendanceStatus(status: unknown): boolean {
    if (typeof status !== 'string') return false;
    const trimmed = status.trim();
    if (!trimmed) return false;
    if ((EXIT_ATTENDANCE_STATUSES as readonly string[]).includes(trimmed)) return true;
    return trimmed.includes('종료');
}

function isInactiveStatus(status: unknown): boolean {
    if (!status) return false;
    return INACTIVE_STATUS_SET.has(String(status).trim().toLowerCase());
}

export function getTodayKST(): string {
    const nowKST = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Seoul' }));
    const yyyy = nowKST.getFullYear();
    const mm = String(nowKST.getMonth() + 1).padStart(2, '0');
    const dd = String(nowKST.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
}

function cleanCourseBase(raw: string): string {
    const withoutTag = String(raw || '').trim().replace(/\s+(수료|종료|변경)$/, '').trim();
    const normalized = normalizeCourseName(withoutTag);
    const match = normalized.match(/^(.*?)\s*(\([^)]*\))?\s*$/);
    const base = (match && match[1] ? match[1] : normalized).trim();
    return getCanonicalCourseBase(base) || base;
}

function extractLatestCompletedDate(notes: string): string | null {
    const matches = Array.from(notes.matchAll(/\[수료일:\s*(\d{4}-\d{2}-\d{2})\]/g));
    if (matches.length === 0) return null;
    const dates = matches.map((m) => m[1]).sort();
    return dates[dates.length - 1] || null;
}

function getNextMonthLabel(dateStr: string): string {
    const [yStr, mStr] = dateStr.split('-');
    let y = Number(yStr);
    let m = Number(mStr) + 1;
    if (m > 12) {
        y += 1;
        m = 1;
    }
    return `${y}-${String(m).padStart(2, '0')}`;
}

export interface AutoCompleteSingleResult {
    completed: boolean;
    memberId: string;
    memberName?: string;
    completedDate?: string;
    scheduledMonth?: string;
    reason?: 'future_date' | 'waiting_next_month' | 'not_found' | 'already_inactive' | 'already_processed_exit' | 'partial_course' | 'updated';
}

export interface AutoCompleteBatchResult {
    success: boolean;
    checkedCount: number;
    completedCount: number;
    skippedPartialCount: number;
    completedMembers: Array<{ id: string; name: string; completedDate: string }>;
}

/**
 * Checks whether a single member has a 종료출석 (`]`) marker whose MONTH has ended
 * (todayYM > exitYM in KST).
 *
 * Example:
 * - 종료출석 on 2027-01-15:
 *   - 2027-01-15 ~ 2027-01-31 -> stays active in monthly sheet, ledger, tuition, member list
 *   - 2027-02-01 onwards      -> status becomes `completed`, `[수료일: 2027-01-15]` appended,
 *                                moved to 수료생 보관함 (all attendance/payment records preserved)
 */
export async function completeMemberIfExitDue(
    memberId: string,
    exitDate: string,
    exitCourse?: string | null
): Promise<AutoCompleteSingleResult> {
    const todayKST = getTodayKST();
    const todayYM = todayKST.slice(0, 7);
    const normalizedDate = String(exitDate || '').split('T')[0];

    if (!normalizedDate || normalizedDate > todayKST) {
        return {
            completed: false,
            memberId,
            scheduledMonth: normalizedDate ? getNextMonthLabel(normalizedDate) : undefined,
            reason: 'future_date',
        };
    }

    const exitYM = normalizedDate.slice(0, 7);
    if (todayYM <= exitYM) {
        return {
            completed: false,
            memberId,
            completedDate: normalizedDate,
            scheduledMonth: getNextMonthLabel(normalizedDate),
            reason: 'waiting_next_month',
        };
    }

    const { data: member, error: memberErr } = await supabase
        .from('members')
        .select('id,name,status,course,notes')
        .eq('id', memberId)
        .maybeSingle();

    if (memberErr) throw memberErr;
    if (!member) {
        return { completed: false, memberId, reason: 'not_found' };
    }
    if (isInactiveStatus(member.status)) {
        return { completed: false, memberId, memberName: member.name || undefined, reason: 'already_inactive' };
    }

    // Re-enrollment (`재수강` / `retaking`) protection:
    // If an older `[수료일: YYYY-MM-DD]` is already recorded in notes, ignore any `]` marker
    // on or before that previous completion date so the Cron never re-archives a retaking student.
    const existingNotes = String(member.notes || '');
    const latestCompletedDate = extractLatestCompletedDate(existingNotes);
    if (latestCompletedDate && normalizedDate <= latestCompletedDate) {
        return { completed: false, memberId, memberName: member.name || undefined, reason: 'already_processed_exit' };
    }

    const activeCourses = String(member.course || '')
        .split(',')
        .map((c) => c.trim())
        .filter((c) => c && !c.includes('[삭제]') && !/\s+(수료|종료|변경)$/.test(c));

    // If member has multiple active courses and exitCourse targets only one of them,
    // wait until ALL active courses have a due exit marker before archiving the whole student.
    if (activeCourses.length > 1 && exitCourse && exitCourse !== 'ALL') {
        const { data: memberExitRows, error: exitErr } = await supabase
            .from('attendance')
            .select('date,course,status')
            .eq('memberId', memberId)
            .in('status', [...EXIT_ATTENDANCE_STATUSES])
            .lte('date', todayKST);

        if (exitErr) throw exitErr;

        const relevantExitRows = (memberExitRows || []).filter((r) => {
            const d = String(r.date || '').split('T')[0];
            if (!d || d.slice(0, 7) >= todayYM) return false; // only courses whose exit month has ended
            return !latestCompletedDate || d > latestCompletedDate;
        });

        const hasGlobalExit = relevantExitRows.some((r) => !r.course || r.course === 'ALL');
        if (!hasGlobalExit) {
            const exitedBases = new Set(
                relevantExitRows
                    .map((r) => cleanCourseBase(String(r.course || '')))
                    .filter(Boolean)
            );
            const targetBase = cleanCourseBase(exitCourse);
            if (targetBase) exitedBases.add(targetBase);

            const allCoursesExited = activeCourses.every((c) => exitedBases.has(cleanCourseBase(c)));
            if (!allCoursesExited) {
                return { completed: false, memberId, memberName: member.name || undefined, reason: 'partial_course' };
            }
        }
    }

    const markerTag = `[수료일: ${normalizedDate}]`;
    const updatedNotes = existingNotes.includes(markerTag)
        ? existingNotes
        : `${existingNotes}${existingNotes ? '\n' : ''}${markerTag}`;

    const { error: updErr } = await supabase
        .from('members')
        .update({
            status: 'completed',
            notes: updatedNotes,
        })
        .eq('id', memberId);

    if (updErr) throw updErr;

    return {
        completed: true,
        memberId,
        memberName: member.name || undefined,
        completedDate: normalizedDate,
        reason: 'updated',
    };
}

/**
 * Batch runner invoked by daily Cron: graduates every active member who has
 * a 종료출석 (`]`) marker from a PREVIOUS month (exitYM < todayYM in KST),
 * keeping their full exit month visible across all ledgers until the 1st of the next month.
 */
export async function runAutoCompleteByExit(): Promise<AutoCompleteBatchResult> {
    const todayKST = getTodayKST();
    const todayYM = todayKST.slice(0, 7);
    const firstOfThisMonth = `${todayYM}-01`;

    const { data: exitRows, error } = await supabase
        .from('attendance')
        .select('memberId,date,course,status')
        .in('status', [...EXIT_ATTENDANCE_STATUSES])
        .lt('date', firstOfThisMonth)
        .order('date', { ascending: true });

    if (error) throw error;

    const latestByMember = new Map<string, { date: string; course: string | null }>();
    for (const row of exitRows || []) {
        const mid = String(row.memberId || '').trim();
        const dateStr = String(row.date || '').split('T')[0];
        if (!mid || !dateStr || dateStr > todayKST) continue;
        latestByMember.set(mid, { date: dateStr, course: row.course || null });
    }

    let completedCount = 0;
    let skippedPartialCount = 0;
    const completedMembers: Array<{ id: string; name: string; completedDate: string }> = [];

    for (const [memberId, info] of latestByMember.entries()) {
        const res = await completeMemberIfExitDue(memberId, info.date, info.course);
        if (res.completed) {
            completedCount += 1;
            completedMembers.push({
                id: memberId,
                name: res.memberName || memberId,
                completedDate: res.completedDate || info.date,
            });
        } else if (res.reason === 'partial_course') {
            skippedPartialCount += 1;
        }
    }

    return {
        success: true,
        checkedCount: latestByMember.size,
        completedCount,
        skippedPartialCount,
        completedMembers,
    };
}
