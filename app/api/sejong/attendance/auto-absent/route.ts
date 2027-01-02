export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { runAutoAbsent } from '@/lib/autoAbsent';
import { calendarLockedResponse, isCalendarUnlocked } from '@/lib/calendarLock';

export async function POST(req: NextRequest) {
    try {
        let body: { startDate?: string; endDate?: string; lookbackDays?: number } = {};
        try {
            const text = await req.text();
            if (text) body = JSON.parse(text);
        } catch {
            // Optional JSON body
        }

        // Manual date-range backfill requires unlock password; automatic Cron/daily checks run freely
        if ((body.startDate || body.endDate) && !(await isCalendarUnlocked(req))) {
            return calendarLockedResponse();
        }

        const result = await runAutoAbsent({
            startDate: body.startDate,
            endDate: body.endDate,
            lookbackDays: typeof body.lookbackDays === 'number' ? body.lookbackDays : 31,
        });

        return NextResponse.json(result);
    } catch (e: unknown) {
        console.error('POST Auto Absent Error:', e);
        const message = e instanceof Error ? e.message : 'Internal server error';
        return NextResponse.json({ error: message }, { status: 500 });
    }
}
