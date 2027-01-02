export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { readSupabaseJson, writeSupabaseJson } from '@/lib/supabaseJsonStore';

const ALLOWED_KEYS: Record<string, string> = {
    baking: 'course_baking_sections',
    cooking_license: 'course_cooking_license_sections',
    cake: 'course_cake_content',
    hobby: 'course_hobby_content',
    job: 'course_job_content',
    info_guide: 'info_guide_content',
    info_highschool: 'info_highschool_content',
    info_university: 'info_university_content',
};

export async function GET(req: NextRequest) {
    const { searchParams } = new URL(req.url);
    const course = searchParams.get('course') || '';
    const settingsKey = ALLOWED_KEYS[course];

    if (!settingsKey) {
        return NextResponse.json({ error: 'Invalid course key' }, { status: 400 });
    }

    const data = await readSupabaseJson<Record<string, string>>(settingsKey, null, {});
    return NextResponse.json(data && typeof data === 'object' ? data : {}, {
        headers: { 'Cache-Control': 'no-store' },
    });
}

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const course = String(body?.course || '');
        const tab = String(body?.tab || '');
        const content = body?.content;
        const settingsKey = ALLOWED_KEYS[course];

        if (!settingsKey || !tab || typeof content !== 'string') {
            return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
        }

        const current = await readSupabaseJson<Record<string, string>>(settingsKey, null, {});
        const next = {
            ...(current && typeof current === 'object' ? current : {}),
            [tab]: content,
        };

        await writeSupabaseJson(settingsKey, next, null);
        return NextResponse.json({ success: true, data: next });
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.error('POST /api/admin/data/course-content error:', message);
        return NextResponse.json({ error: 'Failed to save course content', details: message }, { status: 500 });
    }
}
