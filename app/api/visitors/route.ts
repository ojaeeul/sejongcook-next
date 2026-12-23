export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { supabase } from '@/lib/sejongDataHandler';

interface VisitorStats {
    date: string;
    today: number;
    total: number;
}

const DATA_FILE = path.join(process.cwd(), 'public', 'data', 'visitors.json');
const SETTINGS_KEY = 'site_visitors';

function getCurrentKstDate(): string {
    return new Date().toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul' });
}

function readLocalSeed(currentDate: string): VisitorStats {
    try {
        if (fs.existsSync(DATA_FILE)) {
            const content = fs.readFileSync(DATA_FILE, 'utf-8');
            if (content.trim()) {
                const parsed = JSON.parse(content);
                return {
                    date: typeof parsed.date === 'string' ? parsed.date : currentDate,
                    today: Number(parsed.today) || 0,
                    total: Number(parsed.total) || 0,
                };
            }
        }
    } catch (e) {
        console.warn('Failed to read local visitors seed:', e);
    }
    return { date: currentDate, today: 0, total: 0 };
}

function tryWriteLocalFile(stats: VisitorStats): void {
    try {
        const dir = path.dirname(DATA_FILE);
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
        fs.writeFileSync(DATA_FILE, JSON.stringify(stats, null, 2), 'utf-8');
    } catch {
        // Ignore read-only filesystem errors (e.g. Vercel serverless)
    }
}

async function loadVisitors(currentDate: string): Promise<VisitorStats> {
    const { data, error } = await supabase
        .from('settings')
        .select('value')
        .eq('key', SETTINGS_KEY)
        .maybeSingle();

    if (!error && data?.value && typeof data.value === 'object') {
        const val = data.value as Partial<VisitorStats>;
        return {
            date: typeof val.date === 'string' ? val.date : currentDate,
            today: Number(val.today) || 0,
            total: Number(val.total) || 0,
        };
    }

    const seed = readLocalSeed(currentDate);
    if (seed.date !== currentDate) {
        seed.date = currentDate;
        seed.today = 0;
    }

    if (!error) {
        await supabase
            .from('settings')
            .upsert({ key: SETTINGS_KEY, value: seed }, { onConflict: 'key' });
    }

    return seed;
}

async function saveVisitors(stats: VisitorStats): Promise<void> {
    const { error } = await supabase
        .from('settings')
        .upsert({ key: SETTINGS_KEY, value: stats }, { onConflict: 'key' });

    if (error) {
        console.error('Supabase saveVisitors error:', error);
        tryWriteLocalFile(stats);
    }
}

export async function GET() {
    try {
        const currentDate = getCurrentKstDate();
        const data = await loadVisitors(currentDate);

        if (data.date !== currentDate) {
            data.date = currentDate;
            data.today = 0;
            await saveVisitors(data);
        }

        return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } });
    } catch (e: unknown) {
        const message = e instanceof Error ? e.message : 'Failed to load visitors';
        return NextResponse.json({ error: message }, { status: 500 });
    }
}

export async function POST() {
    try {
        const currentDate = getCurrentKstDate();
        const data = await loadVisitors(currentDate);

        if (data.date !== currentDate) {
            data.date = currentDate;
            data.today = 1;
            data.total += 1;
        } else {
            data.today += 1;
            data.total += 1;
        }

        await saveVisitors(data);
        return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } });
    } catch (e: unknown) {
        const message = e instanceof Error ? e.message : 'Failed to update visitors';
        return NextResponse.json({ error: message }, { status: 500 });
    }
}
