export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/sejongDataHandler';
import {
    DEFAULT_CONTENT_PROTECTION,
    normalizeContentProtection,
} from '@/lib/contentProtection';

const SETTINGS_KEY = 'content_protection';

export async function GET() {
    try {
        const { data, error } = await supabase
            .from('settings')
            .select('value')
            .eq('key', SETTINGS_KEY)
            .maybeSingle();

        if (error) {
            console.error('GET content-protection error:', error);
            return NextResponse.json(DEFAULT_CONTENT_PROTECTION, {
                headers: { 'Cache-Control': 'no-store' },
            });
        }

        const settings = normalizeContentProtection(data?.value);
        return NextResponse.json(settings, {
            headers: { 'Cache-Control': 'no-store' },
        });
    } catch (e) {
        console.error('GET content-protection exception:', e);
        return NextResponse.json(DEFAULT_CONTENT_PROTECTION, {
            headers: { 'Cache-Control': 'no-store' },
        });
    }
}

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const settings = normalizeContentProtection(body);

        const { error } = await supabase
            .from('settings')
            .upsert({ key: SETTINGS_KEY, value: settings }, { onConflict: 'key' });

        if (error) throw error;

        return NextResponse.json(
            { success: true, settings },
            { headers: { 'Cache-Control': 'no-store' } }
        );
    } catch (e: unknown) {
        const message = e instanceof Error ? e.message : 'Unknown error';
        console.error('POST content-protection error:', e);
        return NextResponse.json({ error: message }, { status: 500 });
    }
}
