export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/sejongDataHandler';

const KEY = 'kiosk_consent_visible';
const AUTO_HIDE_MS = 3 * 60 * 1000; // 3분 후 자동 숨김(해제)

export async function GET() {
    try {
        const { data, error } = await supabase
            .from('settings')
            .select('value')
            .eq('key', KEY)
            .maybeSingle();

        if (error || !data?.value || typeof data.value !== 'object') {
            return NextResponse.json({ visible: false, expiresAt: null, remainingSeconds: 0 });
        }
        const raw = data.value as { visible?: boolean; expiresAt?: number | null };
        const now = Date.now();
        const expiresAt = typeof raw.expiresAt === 'number' ? raw.expiresAt : null;
        const stillActive = Boolean(raw.visible) && (!expiresAt || now < expiresAt);
        const remainingSeconds = stillActive && expiresAt ? Math.max(0, Math.ceil((expiresAt - now) / 1000)) : 0;

        if (raw.visible && expiresAt && now >= expiresAt) {
            // Persist auto-off cleanly once expired
            await supabase
                .from('settings')
                .upsert(
                    { key: KEY, value: { visible: false, expiresAt: null, updatedAt: new Date(now).toISOString() } },
                    { onConflict: 'key' }
                );
        }

        return NextResponse.json({
            visible: stillActive,
            expiresAt: stillActive ? expiresAt : null,
            remainingSeconds,
        });
    } catch {
        return NextResponse.json({ visible: false, expiresAt: null, remainingSeconds: 0 });
    }
}

export async function POST(req: NextRequest) {
    try {
        const body = (await req.json()) as { visible?: boolean };
        const visible = Boolean(body.visible);
        const now = Date.now();
        const expiresAt = visible ? now + AUTO_HIDE_MS : null;
        const { error } = await supabase
            .from('settings')
            .upsert(
                { key: KEY, value: { visible, expiresAt, updatedAt: new Date(now).toISOString() } },
                { onConflict: 'key' }
            );
        if (error) throw error;
        return NextResponse.json({
            success: true,
            visible,
            expiresAt,
            remainingSeconds: visible ? Math.ceil(AUTO_HIDE_MS / 1000) : 0,
        });
    } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : 'Server error';
        return NextResponse.json({ error: msg }, { status: 500 });
    }
}
