export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import path from 'path';
import { readSupabaseJson, writeSupabaseJson } from '@/lib/supabaseJsonStore';

const SETTINGS_KEY = 'schedule_data';
const FALLBACK_FILE = path.join(process.cwd(), 'public', 'data', 'schedule_data.json');

export async function GET() {
    const data = await readSupabaseJson(SETTINGS_KEY, FALLBACK_FILE, { content: '' });
    return NextResponse.json(data, {
        headers: { 'Cache-Control': 'no-store' },
    });
}

export async function POST(request: Request) {
    try {
        const body = await request.json();
        await writeSupabaseJson(SETTINGS_KEY, body, FALLBACK_FILE);
        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('Failed to save schedule data:', error);
        return NextResponse.json({ error: 'Failed to save data' }, { status: 500 });
    }
}
