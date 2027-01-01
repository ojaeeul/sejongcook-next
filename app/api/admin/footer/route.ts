export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import path from 'path';
import { readSupabaseJson, writeSupabaseJson } from '@/lib/supabaseJsonStore';

const SETTINGS_KEY = 'footer_data';
const FALLBACK_FILE = path.join(process.cwd(), 'public', 'data', 'footer_data.json');

const DEFAULT_FOOTER_DATA = [
    {
        id: '1',
        academyName: '세종요리제과기술학원',
        ceo: '오재을',
        address: '경기도 김포시 김포대로 841, 6층 (사우동,제우스프라자)',
        tel: '031-986-1933',
        fax: '031-986-1966',
        email: 'sejongcooking@naver.com',
        bizNum: '604-96-28050',
        copyright: 'Copyright © 2024 Sejong Culinary & Baking Academy. All rights reserved.',
    },
];

export async function GET() {
    const data = await readSupabaseJson(SETTINGS_KEY, FALLBACK_FILE, DEFAULT_FOOTER_DATA);
    return NextResponse.json(data, {
        headers: { 'Cache-Control': 'no-store' },
    });
}

export async function POST(request: Request) {
    try {
        const body = await request.json();
        const dataToSave = Array.isArray(body) ? body : [body];
        await writeSupabaseJson(SETTINGS_KEY, dataToSave, FALLBACK_FILE);
        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('Failed to save footer data:', error);
        return NextResponse.json({ error: 'Failed to save data' }, { status: 500 });
    }
}
