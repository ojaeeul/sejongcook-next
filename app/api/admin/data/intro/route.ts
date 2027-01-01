export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { supabase } from '@/lib/sejongDataHandler';

const SETTINGS_KEY = 'intro_pages_data';
const dataFilePath = path.join(process.cwd(), 'public', 'data', 'intro_data.json');

function readFallbackJson(): Record<string, string> {
    try {
        if (fs.existsSync(dataFilePath)) {
            return JSON.parse(fs.readFileSync(dataFilePath, 'utf8'));
        }
    } catch (e) {
        console.error('Failed to read fallback intro_data.json:', e);
    }
    return {};
}

export async function GET() {
    try {
        const fallback = readFallbackJson();
        const { data, error } = await supabase
            .from('settings')
            .select('value')
            .eq('key', SETTINGS_KEY)
            .maybeSingle();

        if (!error && data?.value && typeof data.value === 'object') {
            return NextResponse.json(
                { ...fallback, ...(data.value as Record<string, string>) },
                { headers: { 'Cache-Control': 'no-store' } }
            );
        }

        return NextResponse.json(fallback, { headers: { 'Cache-Control': 'no-store' } });
    } catch (error) {
        console.error('Error reading intro data:', error);
        return NextResponse.json(readFallbackJson(), { headers: { 'Cache-Control': 'no-store' } });
    }
}

export async function POST(request: Request) {
    try {
        const newData = await request.json();

        if (!newData.pageKey || typeof newData.content === 'undefined') {
            return NextResponse.json({ error: 'Invalid data format' }, { status: 400 });
        }

        const fallback = readFallbackJson();
        const { data: existingRow } = await supabase
            .from('settings')
            .select('value')
            .eq('key', SETTINGS_KEY)
            .maybeSingle();

        const current =
            existingRow?.value && typeof existingRow.value === 'object'
                ? { ...fallback, ...(existingRow.value as Record<string, string>) }
                : { ...fallback };

        current[newData.pageKey] = newData.content;

        const { error: upsertErr } = await supabase
            .from('settings')
            .upsert({ key: SETTINGS_KEY, value: current }, { onConflict: 'key' });

        if (upsertErr) throw upsertErr;

        // Best-effort local JSON sync in dev environments
        try {
            fs.writeFileSync(dataFilePath, JSON.stringify(current, null, 2));
        } catch {
            // Read-only filesystem in serverless production is expected
        }

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('Error saving intro data:', error);
        return NextResponse.json({ error: 'Failed to save intro data' }, { status: 500 });
    }
}
