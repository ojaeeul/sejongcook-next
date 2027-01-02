export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/sejongDataHandler';
import { normalizeCourseList } from '@/lib/courseNormalizer';
import { upsertPhonebookArchiveEntry } from '@/lib/phonebookArchive';
import fs from 'fs';


export async function GET(req: NextRequest) {
    const { searchParams } = new URL(req.url);
    const includePhonebook = searchParams.get('includePhonebook');

    const { data: list, error } = await supabase.from('members').select('*');
    if (error) {
        console.error("GET Members Error:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
    
    let filteredList = (list || []).map((m) => ({
        ...m,
        course: m.course ? normalizeCourseList(m.course) : m.course,
    }));
    if (includePhonebook !== 'true') {
        filteredList = filteredList.filter(m => m.course !== '전화번호부 업로드');
    }
    
    return NextResponse.json(filteredList);
}

export async function POST(req: NextRequest) {
    let payload: any = null;
    try {
        const data = await req.json();
        if (typeof data.course === 'string') {
            data.course = normalizeCourseList(data.course);
        }
        payload = data;

        // 1. Assign ID if missing
        if (!data.id) {
            data.id = String(Date.now());
        }

        // 2. Assign registeredDate if missing
        if (!data.registeredDate) {
            const today = new Date();
            const yyyy = today.getFullYear();
            const mm = String(today.getMonth() + 1).padStart(2, '0');
            const dd = String(today.getDate()).padStart(2, '0');
            data.registeredDate = `${yyyy}-${mm}-${dd}`;
        }

        const { error } = await supabase.from('members').upsert(data);
        if (error) throw error;

        return NextResponse.json({ success: true, data });
    } catch (e: any) {
        console.error("POST Members Error:", e);
        try { fs.writeFileSync('/tmp/sejong_error.log', JSON.stringify({ error: e.message, data: payload }, null, 2)); } catch(err){}
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}

export async function DELETE(req: NextRequest) {
    try {
        const { searchParams } = new URL(req.url);
        let memberId = searchParams.get('id');

        if (!memberId) {
            try {
                const body = await req.json();
                memberId = body.id;
            } catch { }
        }

        if (!memberId) {
            return NextResponse.json({ error: 'Missing member ID' }, { status: 400 });
        }

        // Preserve phonebook record permanently before deleting from `members`
        try {
            const { data: existingMember } = await supabase
                .from('members')
                .select('id,name,phone,phone_guardian,phone_home,course,registeredDate')
                .eq('id', memberId)
                .maybeSingle();
            if (existingMember && existingMember.name) {
                await upsertPhonebookArchiveEntry({
                    id: String(existingMember.id),
                    name: String(existingMember.name),
                    phone: existingMember.phone || '',
                    phone_guardian: existingMember.phone_guardian || '',
                    phone_home: existingMember.phone_home || '',
                    course: existingMember.course || '',
                    registeredDate: existingMember.registeredDate || '',
                    status: '삭제',
                });
            }
        } catch (archErr) {
            console.error('Phonebook archive backup failed:', archErr);
        }

        const { error } = await supabase.from('members').delete().eq('id', memberId);
        if (error) throw error;

        return NextResponse.json({ success: true });
    } catch (e: any) {
        console.error("DELETE Members Error:", e);
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}
