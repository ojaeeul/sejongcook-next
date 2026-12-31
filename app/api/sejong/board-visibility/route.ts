export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/sejongDataHandler';

const SETTINGS_KEY = 'board_meta_visibility';
const DEFAULT_VALUE = { hideDateAndHitsForPublic: true };

export async function GET() {
    try {
        const { data, error } = await supabase
            .from('settings')
            .select('value')
            .eq('key', SETTINGS_KEY)
            .maybeSingle();

        if (error) {
            console.error('GET board-visibility error:', error);
            return NextResponse.json(DEFAULT_VALUE, { headers: { 'Cache-Control': 'no-store' } });
        }

        const val = data?.value && typeof data.value === 'object' ? data.value : DEFAULT_VALUE;
        const hideDateAndHitsForPublic =
            typeof (val as { hideDateAndHitsForPublic?: unknown }).hideDateAndHitsForPublic === 'boolean'
                ? (val as { hideDateAndHitsForPublic: boolean }).hideDateAndHitsForPublic
                : true;

        return NextResponse.json(
            { hideDateAndHitsForPublic },
            { headers: { 'Cache-Control': 'no-store' } }
        );
    } catch (e) {
        console.error('GET board-visibility exception:', e);
        return NextResponse.json(DEFAULT_VALUE, { headers: { 'Cache-Control': 'no-store' } });
    }
}

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const hideDateAndHitsForPublic = Boolean(body?.hideDateAndHitsForPublic);

        const { error } = await supabase
            .from('settings')
            .upsert(
                { key: SETTINGS_KEY, value: { hideDateAndHitsForPublic } },
                { onConflict: 'key' }
            );

        if (error) throw error;

        return NextResponse.json({ success: true, hideDateAndHitsForPublic });
    } catch (e: unknown) {
        const message = e instanceof Error ? e.message : 'Unknown error';
        console.error('POST board-visibility error:', e);
        return NextResponse.json({ error: message }, { status: 500 });
    }
}
