export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/sejongDataHandler';
import { calendarLockedResponse, isCalendarUnlocked } from '@/lib/calendarLock';

const KEY = 'kiosk_consent_visible';

export async function GET() {
    try {
        const { data, error } = await supabase
            .from('settings')
            .select('value')
            .eq('key', KEY)
            .maybeSingle();

        if (error || !data?.value || typeof data.value !== 'object') {
            return NextResponse.json({ visible: true });
        }
        const raw = data.value as { visible?: boolean };
        return NextResponse.json({ visible: raw.visible !== false });
    } catch {
        return NextResponse.json({ visible: true });
    }
}

export async function POST(req: NextRequest) {
    try {
        const unlocked = await isCalendarUnlocked(req);
        if (!unlocked) {
            return calendarLockedResponse();
        }
        const body = (await req.json()) as { visible?: boolean };
        const visible = Boolean(body.visible);
        const { error } = await supabase
            .from('settings')
            .upsert(
                { key: KEY, value: { visible, updatedAt: new Date().toISOString() } },
                { onConflict: 'key' }
            );
        if (error) throw error;
        return NextResponse.json({ success: true, visible });
    } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : 'Server error';
        return NextResponse.json({ error: msg }, { status: 500 });
    }
}
