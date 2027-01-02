export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/sejongDataHandler';
import { calendarLockedResponse, isCalendarUnlocked } from '@/lib/calendarLock';


export async function GET() {
    const { data, error } = await supabase.from('settings').select('value').eq('key', 'holidays').maybeSingle();

    if (error) {
        console.error("GET Holidays Error:", error);
    }

    return NextResponse.json(data?.value || []);
}

export async function POST(req: NextRequest) {
    try {
        if (!(await isCalendarUnlocked(req))) {
            return calendarLockedResponse();
        }
        const payload = await req.json(); // { date, isHoliday }

        // Fetch current
        const { data } = await supabase.from('settings').select('value').eq('key', 'holidays').maybeSingle();
        let holidays: { date: string; isHoliday: boolean }[] = data?.value || [];

        // Remove existing for date
        holidays = holidays.filter((h) => h.date !== payload.date);

        if (payload.isHoliday) {
            holidays.push(payload);
            
            // 임시휴일 지정 시, 해당 일자의 모든 출석 기록을 삭제
            const { error: delError } = await supabase
                .from('attendance')
                .delete()
                .eq('date', payload.date);
            if (delError) console.error("Error deleting attendance for holiday:", delError);
        }

        // Upsert back
        const { error } = await supabase.from('settings').upsert({ key: 'holidays', value: holidays }, { onConflict: 'key' });
        if (error) throw error;

        return NextResponse.json({ success: true });
    } catch (e: unknown) {
        console.error("POST Holidays Error:", e);
        return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
    }
}
