export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import path from 'path';
import { DEFAULT_HERO_DATA } from '../../data/defaultHeroData';
import { readSupabaseJson, writeSupabaseJson } from '@/lib/supabaseJsonStore';

const SETTINGS_KEY = 'hero_data';
const FALLBACK_FILE = path.join(process.cwd(), 'public', 'data', 'hero_data.json');

export async function GET() {
    const data = await readSupabaseJson(SETTINGS_KEY, FALLBACK_FILE, DEFAULT_HERO_DATA);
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
        console.error('Failed to save hero data:', error);
        return NextResponse.json({ error: 'Failed to save data' }, { status: 500 });
    }
}
