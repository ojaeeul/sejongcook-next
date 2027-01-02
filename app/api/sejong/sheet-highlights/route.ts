export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/sejongDataHandler';

const SETTINGS_KEY = 'sheet_highlights';

export async function GET() {
    try {
        const { data, error } = await supabase
            .from('settings')
            .select('value')
            .eq('key', SETTINGS_KEY)
            .maybeSingle();
        if (error) throw error;
        const val = data?.value && typeof data.value === 'object' && !Array.isArray(data.value)
            ? data.value
            : {};
        return NextResponse.json(val);
    } catch (e: unknown) {
        const message = e instanceof Error ? e.message : 'Internal server error';
        return NextResponse.json({ error: message }, { status: 500 });
    }
}

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const safeMap: Record<string, string> = {};
        if (body && typeof body === 'object' && !Array.isArray(body)) {
            for (const [k, v] of Object.entries(body)) {
                if (typeof k === 'string' && typeof v === 'string' && /^rgba?\([0-9.,\s]+\)$|^#[0-9a-fA-F]{3,8}$/.test(v.trim())) {
                    safeMap[k] = v.trim();
                }
            }
        }
        const { error } = await supabase
            .from('settings')
            .upsert({ key: SETTINGS_KEY, value: safeMap }, { onConflict: 'key' });
        if (error) throw error;
        return NextResponse.json({ success: true, count: Object.keys(safeMap).length });
    } catch (e: unknown) {
        const message = e instanceof Error ? e.message : 'Internal server error';
        return NextResponse.json({ error: message }, { status: 500 });
    }
}
