export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { loadModeratorSettings, saveModeratorSettings } from '@/lib/moderatorSettings';

export async function GET() {
    try {
        const settings = await loadModeratorSettings();
        return NextResponse.json(settings, {
            headers: { 'Cache-Control': 'no-store' },
        });
    } catch (error: unknown) {
        const message = error instanceof Error ? error.message : String(error);
        return NextResponse.json({ error: '설정을 불러오지 못했습니다.', details: message }, { status: 500 });
    }
}

export async function POST(request: Request) {
    try {
        const body = await request.json();
        const saved = await saveModeratorSettings(body || {});
        return NextResponse.json({ success: true, settings: saved });
    } catch (error: unknown) {
        const message = error instanceof Error ? error.message : String(error);
        return NextResponse.json({ error: '설정을 저장하지 못했습니다.', details: message }, { status: 500 });
    }
}
