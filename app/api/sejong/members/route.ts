export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/sejongDataHandler';
import { normalizeCourseList } from '@/lib/courseNormalizer';
import { upsertPhonebookArchiveEntry } from '@/lib/phonebookArchive';
import { autoLinkPendingConsentForMember } from '@/lib/consents';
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

function sanitizeResidentNumToBirthDate(raw: unknown): string {
    const str = String(raw || '').trim();
    if (!str) return '';
    // Keep standard YYYY-MM-DD / YYYY.MM.DD birthdates as-is
    const ymd = str.match(/^(\d{4})[-./](\d{1,2})[-./](\d{1,2})$/);
    if (ymd) {
        return `${ymd[1]}-${ymd[2].padStart(2, '0')}-${ymd[3].padStart(2, '0')}`;
    }
    // Never store trailing 7 RRN digits (개인정보 보호법 제24조의2)
    const digits = str.replace(/[^0-9]/g, '');
    if (digits.length >= 7) {
        const yy = digits.slice(0, 2);
        const mm = digits.slice(2, 4);
        const dd = digits.slice(4, 6);
        const genderDigit = digits[6];
        const century = ['3', '4', '7', '8'].includes(genderDigit) ? '20' : '19';
        const mmNum = Number(mm);
        const ddNum = Number(dd);
        if (mmNum >= 1 && mmNum <= 12 && ddNum >= 1 && ddNum <= 31) {
            return `${century}${yy}-${mm}-${dd}`;
        }
        return digits.slice(0, 6);
    }
    return str;
}

export async function POST(req: NextRequest) {
    let payload: any = null;
    try {
        const data = await req.json();
        if (typeof data.course === 'string') {
            data.course = normalizeCourseList(data.course);
        }
        if (data.resident_num !== undefined) {
            data.resident_num = sanitizeResidentNumToBirthDate(data.resident_num);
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

        // Auto-link any pre-registration consent signed by this student before enrollment
        let consentLink: { linked: boolean; fromPendingId?: string; ambiguousCount?: number } = { linked: false };
        try {
            consentLink = await autoLinkPendingConsentForMember(data);
        } catch (linkErr) {
            console.error('Auto-link pending consent failed:', linkErr);
        }

        return NextResponse.json({ success: true, data, consentLink });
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
