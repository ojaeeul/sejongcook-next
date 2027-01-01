export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { supabase } from '@/lib/sejongDataHandler';

const SETTINGS_KEY = 'honor_data';
const DATA_FILE_PATH = path.join(process.cwd(), 'public', 'data', 'honor_data.json');

interface HonorItem {
    id: string | number;
    title?: string;
    author?: string;
    date?: string;
    hit?: string | number;
    content?: string;
    name?: string;
    stars?: number;
    textScale?: number;
    thumbnail?: string;
    category?: string;
    board_type?: string;
    [key: string]: unknown;
}

function readFallbackJson(): HonorItem[] {
    try {
        if (fs.existsSync(DATA_FILE_PATH)) {
            const parsed = JSON.parse(fs.readFileSync(DATA_FILE_PATH, 'utf8'));
            return Array.isArray(parsed) ? parsed : [];
        }
    } catch (e) {
        console.error('Failed to read fallback honor_data.json:', e);
    }
    return [];
}

async function readHonorItems(): Promise<HonorItem[]> {
    try {
        const { data, error } = await supabase
            .from('settings')
            .select('value')
            .eq('key', SETTINGS_KEY)
            .maybeSingle();

        if (!error && Array.isArray(data?.value)) {
            return data.value as HonorItem[];
        }
    } catch (e) {
        console.error('Failed to read honor_data from Supabase:', e);
    }
    return readFallbackJson();
}

async function writeHonorItems(items: HonorItem[]): Promise<void> {
    const { error } = await supabase
        .from('settings')
        .upsert({ key: SETTINGS_KEY, value: items }, { onConflict: 'key' });

    if (error) throw error;

    // Best-effort local JSON sync in dev environments (read-only on Vercel serverless)
    try {
        fs.mkdirSync(path.dirname(DATA_FILE_PATH), { recursive: true });
        fs.writeFileSync(DATA_FILE_PATH, JSON.stringify(items, null, 4), 'utf8');
    } catch {
        // Expected on read-only serverless filesystems
    }
}

export async function GET() {
    const items = await readHonorItems();
    return NextResponse.json(items, {
        headers: { 'Cache-Control': 'no-store' },
    });
}

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();

        if (Array.isArray(body)) {
            await writeHonorItems(body);
            return NextResponse.json({ success: true });
        }

        const items = await readHonorItems();

        if (body.id) {
            const index = items.findIndex((p) => String(p.id) === String(body.id));
            if (index !== -1) {
                items[index] = { ...items[index], ...body };
                await writeHonorItems(items);
                return NextResponse.json({ success: true, item: items[index] });
            }
        }

        const newId = items.length > 0
            ? String(Math.max(...items.map((item) => Number(item.id) || 0)) + 1)
            : '1';

        const newItem: HonorItem = {
            ...body,
            id: body.id || newId,
            date: body.date || new Date().toISOString().split('T')[0],
            hit: body.hit || '0',
        };

        items.unshift(newItem);
        await writeHonorItems(items);

        return NextResponse.json({ success: true, item: newItem });
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.error('POST /api/admin/data/honor error:', message);
        return NextResponse.json({ error: 'Failed to save honor data', details: message }, { status: 500 });
    }
}

export async function PUT(req: NextRequest) {
    try {
        const body = await req.json();
        if (!body.id) {
            return NextResponse.json({ error: 'Missing item ID' }, { status: 400 });
        }

        const items = await readHonorItems();
        const index = items.findIndex((item) => String(item.id) === String(body.id));

        if (index === -1) {
            return NextResponse.json({ error: 'Item not found' }, { status: 404 });
        }

        items[index] = { ...items[index], ...body };
        await writeHonorItems(items);

        return NextResponse.json({ success: true, item: items[index] });
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.error('PUT /api/admin/data/honor error:', message);
        return NextResponse.json({ error: 'Failed to update honor data', details: message }, { status: 500 });
    }
}

export async function DELETE(req: NextRequest) {
    try {
        const { searchParams } = new URL(req.url);
        const id = searchParams.get('id');

        if (!id) {
            return NextResponse.json({ error: 'Invalid request: missing id' }, { status: 400 });
        }

        const items = await readHonorItems();
        const nextItems = items.filter((item) => String(item.id) !== String(id));
        await writeHonorItems(nextItems);

        return NextResponse.json({ success: true });
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.error('DELETE /api/admin/data/honor error:', message);
        return NextResponse.json({ error: 'Failed to delete honor data', details: message }, { status: 500 });
    }
}
