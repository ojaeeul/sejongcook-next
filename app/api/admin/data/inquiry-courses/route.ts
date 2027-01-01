export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import path from 'path';
import { readSupabaseJson, writeSupabaseJson } from '@/lib/supabaseJsonStore';

const SETTINGS_KEY = 'inquiry_courses_data';
const FALLBACK_FILE = path.join(process.cwd(), 'public', 'data', 'inquiry_courses.json');

const DEFAULT_DATA = [
    {
        category: '제과제빵 과정',
        icon: '🥐',
        courses: ['제과제빵기능사', '제과기능사', '제빵기능사', '떡기능사', '케이크디자인', '디저트'],
    },
    {
        category: '조리 과정',
        icon: '🍳',
        courses: ['한식조리', '양식조리', '중식조리', '일식조리', '복어조리', '가정요리', '브런치'],
    },
];

export async function GET() {
    const data = await readSupabaseJson(SETTINGS_KEY, FALLBACK_FILE, DEFAULT_DATA);
    return NextResponse.json(data, {
        headers: { 'Cache-Control': 'no-store' },
    });
}

export async function POST(request: Request) {
    try {
        const data = await request.json();
        await writeSupabaseJson(SETTINGS_KEY, data, FALLBACK_FILE);
        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('Save error:', error);
        return NextResponse.json({ error: 'Failed to save data' }, { status: 500 });
    }
}
