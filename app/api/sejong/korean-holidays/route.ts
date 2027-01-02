export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { getKoreanHolidaysForYear, getKoreanHolidaysRange } from '@/lib/koreanHolidays';

export async function GET(req: NextRequest) {
    try {
        const { searchParams } = new URL(req.url);
        const nowYear = new Date(
            new Date().toLocaleString('en-US', { timeZone: 'Asia/Seoul' })
        ).getFullYear();

        const yearParam = searchParams.get('year');
        if (yearParam) {
            const year = parseInt(yearParam, 10);
            if (Number.isNaN(year) || year < 1950 || year > 2150) {
                return NextResponse.json({ error: 'Invalid year' }, { status: 400 });
            }
            return NextResponse.json({
                year,
                holidays: getKoreanHolidaysForYear(year),
            });
        }

        const fromParam = parseInt(searchParams.get('from') || String(nowYear - 1), 10);
        const toParam = parseInt(searchParams.get('to') || String(nowYear + 5), 10);
        const fromYear = Math.max(1950, Math.min(2150, Number.isNaN(fromParam) ? nowYear - 1 : fromParam));
        const toYear = Math.max(fromYear, Math.min(2150, Number.isNaN(toParam) ? nowYear + 5 : toParam));

        return NextResponse.json({
            fromYear,
            toYear,
            currentYear: nowYear,
            holidays: getKoreanHolidaysRange(fromYear, toYear),
        });
    } catch (e: unknown) {
        console.error('GET Korean Holidays Error:', e);
        const message = e instanceof Error ? e.message : 'Internal server error';
        return NextResponse.json({ error: message }, { status: 500 });
    }
}
