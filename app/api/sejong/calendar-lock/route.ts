export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import {
    CALENDAR_LOCK_COOKIE,
    CALENDAR_UNLOCK_TTL_SECONDS,
    createUnlockCookieValue,
    isCalendarUnlocked,
    verifyCalendarPassword,
} from '@/lib/calendarLock';

export async function GET(req: NextRequest) {
    const unlocked = await isCalendarUnlocked(req);
    return NextResponse.json({ unlocked });
}

export async function POST(req: NextRequest) {
    try {
        const body = (await req.json()) as { action?: string; password?: string };

        if (body.action === 'lock') {
            const res = NextResponse.json({ unlocked: false });
            res.cookies.set(CALENDAR_LOCK_COOKIE, '', {
                httpOnly: true,
                sameSite: 'lax',
                path: '/',
                maxAge: 0,
            });
            return res;
        }

        const password = typeof body.password === 'string' ? body.password : '';
        if (!verifyCalendarPassword(password)) {
            return NextResponse.json(
                {
                    unlocked: false,
                    error: '비밀번호가 일치하지 않습니다. (힌트: 원장님 성함)',
                },
                { status: 401 }
            );
        }

        const res = NextResponse.json({ unlocked: true });
        res.cookies.set(CALENDAR_LOCK_COOKIE, createUnlockCookieValue(), {
            httpOnly: true,
            sameSite: 'lax',
            path: '/',
            maxAge: CALENDAR_UNLOCK_TTL_SECONDS,
        });
        return res;
    } catch (e: unknown) {
        const message = e instanceof Error ? e.message : 'Internal server error';
        return NextResponse.json({ error: message }, { status: 500 });
    }
}
