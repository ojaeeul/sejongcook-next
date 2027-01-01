import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
const supabase = createClient(supabaseUrl, supabaseKey);

export const dynamic = 'force-dynamic';

interface PopupRecord {
    id: number;
    content?: Record<string, unknown> | null;
    startDate?: string;
    endDate?: string;
    showInPreview?: boolean;
    previewStatus?: string;
    previewOrder?: number;
    [key: string]: unknown;
}

function hydratePopupMeta(p: PopupRecord): PopupRecord {
    const content = p.content && typeof p.content === 'object' ? p.content : null;
    if (content) {
        p.startDate = typeof content.startDate === 'string' ? content.startDate : undefined;
        p.endDate = typeof content.endDate === 'string' ? content.endDate : undefined;
        if (typeof content.showInPreview === 'boolean') {
            p.showInPreview = content.showInPreview;
        }
        if (content.previewStatus === 'ongoing' || content.previewStatus === 'ended') {
            p.previewStatus = content.previewStatus;
        }
        if (typeof content.previewOrder === 'number') {
            p.previewOrder = content.previewOrder;
        }
    }
    return p;
}

function serializePopupMeta(p: PopupRecord): PopupRecord {
    const copy: PopupRecord = { ...p };
    const content: Record<string, unknown> =
        copy.content && typeof copy.content === 'object' ? { ...copy.content } : {};

    if (copy.startDate) content.startDate = copy.startDate;
    else delete content.startDate;

    if (copy.endDate) content.endDate = copy.endDate;
    else delete content.endDate;

    if (typeof copy.showInPreview === 'boolean') content.showInPreview = copy.showInPreview;
    else delete content.showInPreview;

    if (copy.previewStatus === 'ongoing' || copy.previewStatus === 'ended') {
        content.previewStatus = copy.previewStatus;
    } else {
        delete content.previewStatus;
    }

    if (typeof copy.previewOrder === 'number') content.previewOrder = copy.previewOrder;
    else delete content.previewOrder;

    copy.content = content;
    delete copy.startDate;
    delete copy.endDate;
    delete copy.showInPreview;
    delete copy.previewStatus;
    delete copy.previewOrder;
    return copy;
}

export async function GET() {
    try {
        const { data, error } = await supabase.from('popups').select('*').order('id', { ascending: true });
        if (error) throw error;

        const mappedData = (data || []).map((p) => hydratePopupMeta({ ...p }));
        mappedData.sort((a, b) => {
            const orderA = typeof a.previewOrder === 'number' ? a.previewOrder : a.id;
            const orderB = typeof b.previewOrder === 'number' ? b.previewOrder : b.id;
            if (orderA !== orderB) return orderA - orderB;
            return a.id - b.id;
        });

        return NextResponse.json(mappedData, { headers: { 'Cache-Control': 'no-store' } });
    } catch (error) {
        console.error('Error reading popups data:', error);
        return NextResponse.json({ error: 'Failed to fetch data' }, { status: 500 });
    }
}

export async function POST(request: Request) {
    try {
        const data = (await request.json()) as PopupRecord[];
        const mappedData = data.map((p) => serializePopupMeta(p));

        const { error } = await supabase.from('popups').upsert(mappedData);
        if (error) throw error;

        const { data: existing } = await supabase.from('popups').select('id');
        if (existing) {
            const incomingIds = mappedData.map((p) => p.id).filter(Boolean);
            const toDelete = existing.filter((p) => !incomingIds.includes(p.id)).map((p) => p.id);
            if (toDelete.length > 0) {
                await supabase.from('popups').delete().in('id', toDelete);
            }
        }
        return NextResponse.json({ success: true, message: 'Popups updated successfully' });
    } catch (error) {
        console.error('Error replacing popups data:', error);
        return NextResponse.json({ error: 'Failed to replace data' }, { status: 500 });
    }
}

export async function PUT(request: Request) {
    try {
        const item = (await request.json()) as PopupRecord;
        const mappedItem = serializePopupMeta(item);

        const { error } = await supabase.from('popups').upsert(mappedItem);
        if (error) throw error;
        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('Error updating popup:', error);
        return NextResponse.json({ error: 'Failed to update data' }, { status: 500 });
    }
}

export async function DELETE(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const id = searchParams.get('id');
        if (!id) return NextResponse.json({ error: 'ID required' }, { status: 400 });

        const { error } = await supabase.from('popups').delete().eq('id', id);
        if (error) throw error;
        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('Error deleting popup:', error);
        return NextResponse.json({ error: 'Failed to delete data' }, { status: 500 });
    }
}
