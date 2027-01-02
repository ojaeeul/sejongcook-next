export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/sejongDataHandler';
import { isCalendarUnlocked } from '@/lib/calendarLock';

const BACKUP_TABLES = [
    'members',
    'attendance',
    'payments',
    'settings',
    'inquiries',
    'notice',
    'qna',
    'review',
    'job_openings',
    'job_seekers',
    'popups',
    'teachers',
] as const;

async function fetchAllRows(tableName: string): Promise<{ rows: unknown[]; error?: string }> {
    const out: unknown[] = [];
    let from = 0;
    const step = 1000;

    while (true) {
        const { data, error } = await supabase
            .from(tableName)
            .select('*')
            .range(from, from + step - 1);

        if (error) {
            return { rows: out, error: error.message };
        }
        if (!data || data.length === 0) {
            break;
        }
        out.push(...data);
        if (data.length < step) {
            break;
        }
        from += step;
    }

    return { rows: out };
}

function getKstTimestampLabel(): string {
    const nowKst = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Seoul' }));
    const yyyy = nowKst.getFullYear();
    const mm = String(nowKst.getMonth() + 1).padStart(2, '0');
    const dd = String(nowKst.getDate()).padStart(2, '0');
    const hh = String(nowKst.getHours()).padStart(2, '0');
    const mi = String(nowKst.getMinutes()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}_${hh}${mi}`;
}

export async function GET(req: NextRequest) {
    const adminCookie = req.cookies.get('admin_auth')?.value;
    const unlocked = await isCalendarUnlocked(req);
    if (adminCookie !== 'true' && !unlocked) {
        return NextResponse.json({ error: '관리자 로그인 후 백업할 수 있습니다.' }, { status: 401 });
    }

    try {
        const tables: Record<string, unknown[]> = {};
        const counts: Record<string, number> = {};
        const warnings: Record<string, string> = {};

        for (const tableName of BACKUP_TABLES) {
            const { rows, error } = await fetchAllRows(tableName);
            tables[tableName] = rows;
            counts[tableName] = rows.length;
            if (error) warnings[tableName] = error;
        }

        const payload = {
            exportedAt: new Date().toISOString(),
            exportedAtKst: getKstTimestampLabel(),
            source: 'sejongcook-supabase-backup',
            counts,
            warnings: Object.keys(warnings).length > 0 ? warnings : undefined,
            tables,
        };

        const filename = `sejong-backup-${payload.exportedAtKst}.json`;
        const json = JSON.stringify(payload, null, 2);

        return new NextResponse(json, {
            status: 200,
            headers: {
                'Content-Type': 'application/json; charset=utf-8',
                'Content-Disposition': `attachment; filename="${filename}"`,
                'Cache-Control': 'no-store',
                'X-Backup-Counts': encodeURIComponent(JSON.stringify(counts)),
            },
        });
    } catch (e: unknown) {
        const message = e instanceof Error ? e.message : 'Internal server error';
        return NextResponse.json({ error: message }, { status: 500 });
    }
}
