export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import {
    PhonebookArchiveEntry,
    readPhonebookArchive,
    upsertPhonebookArchiveEntry,
} from '@/lib/phonebookArchive';

export async function GET() {
    const list = await readPhonebookArchive();
    return NextResponse.json(list);
}

export async function POST(req: NextRequest) {
    try {
        const body = (await req.json()) as PhonebookArchiveEntry;
        if (!body || !body.id || !body.name) {
            return NextResponse.json({ error: 'Missing id or name' }, { status: 400 });
        }
        await upsertPhonebookArchiveEntry(body);
        return NextResponse.json({ success: true });
    } catch (e: unknown) {
        console.error('POST phonebook_archive Error:', e);
        const message = e instanceof Error ? e.message : 'Internal server error';
        return NextResponse.json({ error: message }, { status: 500 });
    }
}
