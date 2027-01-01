export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import path from 'path';
import { readSupabaseJson, writeSupabaseJson } from '@/lib/supabaseJsonStore';

const SETTINGS_KEY = 'admin_panel_settings';
const FALLBACK_FILE = path.join(process.cwd(), 'public', 'data', 'settings.json');

const DEFAULT_SETTINGS = {
    showAuthLinks: true,
};

export async function GET() {
    const data = await readSupabaseJson(SETTINGS_KEY, FALLBACK_FILE, DEFAULT_SETTINGS);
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
        console.error('Failed to save settings:', error);
        return NextResponse.json({ error: 'Failed to save settings' }, { status: 500 });
    }
}
