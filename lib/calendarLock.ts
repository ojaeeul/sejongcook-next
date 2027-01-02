import crypto from 'crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';

// SHA-256 hash of the configured calendar/holiday lock password (overridable via env)
const DEFAULT_PASSWORD_HASH = '7fa58789d2d7d01174d573c68a66f82f602f65e012c3756778fd57e839387091';
export const CALENDAR_LOCK_COOKIE = 'sejong_cal_unlock';
export const CALENDAR_UNLOCK_TTL_SECONDS = 60 * 30; // 30 minutes

function getExpectedHash(): string {
    return (process.env.SEJONG_CALENDAR_LOCK_HASH || DEFAULT_PASSWORD_HASH).trim().toLowerCase();
}

function getHmacSecret(): string {
    return (
        process.env.SEJONG_CALENDAR_LOCK_SECRET ||
        process.env.SUPABASE_SERVICE_ROLE_KEY ||
        getExpectedHash()
    );
}

function sha256Hex(value: string): string {
    return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

function signExpiry(expiryMs: number): string {
    return crypto
        .createHmac('sha256', getHmacSecret())
        .update(String(expiryMs), 'utf8')
        .digest('hex');
}

function safeEqualHex(a: string, b: string): boolean {
    if (a.length !== b.length) return false;
    try {
        return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
    } catch {
        return false;
    }
}

export function verifyCalendarPassword(password: string): boolean {
    if (!password || typeof password !== 'string') return false;
    const normalized = password.normalize('NFC').replace(/\s+/g, '');
    if (!normalized) return false;
    const actualHash = sha256Hex(normalized);
    return safeEqualHex(actualHash, getExpectedHash());
}

export function createUnlockCookieValue(): string {
    const expiryMs = Date.now() + CALENDAR_UNLOCK_TTL_SECONDS * 1000;
    const signature = signExpiry(expiryMs);
    return `${expiryMs}.${signature}`;
}

export function verifyUnlockCookieValue(token: string | undefined): boolean {
    if (!token || !token.includes('.')) return false;
    const [expiryStr, sig] = token.split('.');
    const expiryMs = Number(expiryStr);
    if (!Number.isFinite(expiryMs) || Date.now() > expiryMs) return false;
    const expectedSig = signExpiry(expiryMs);
    return safeEqualHex(sig, expectedSig);
}

export async function isCalendarUnlocked(req?: Request): Promise<boolean> {
    // Allow explicit header check (for CLI/API use)
    if (req) {
        const headerPw = req.headers.get('x-calendar-lock-password');
        if (headerPw) {
            return verifyCalendarPassword(decodeURIComponent(headerPw));
        }
        const cookieHeader = req.headers.get('cookie') || '';
        const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${CALENDAR_LOCK_COOKIE}=([^;]+)`));
        if (match && verifyUnlockCookieValue(decodeURIComponent(match[1]))) {
            return true;
        }
    }

    try {
        const store = await cookies();
        const token = store.get(CALENDAR_LOCK_COOKIE)?.value;
        return verifyUnlockCookieValue(token);
    } catch {
        return false;
    }
}

export function calendarLockedResponse() {
    return NextResponse.json(
        {
            success: false,
            locked: true,
            error: '비밀번호 잠금이 필요합니다. (힌트: 원장님 성함)',
        },
        { status: 401 }
    );
}
