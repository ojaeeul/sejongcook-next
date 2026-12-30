export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
const supabase = createClient(supabaseUrl, supabaseKey);

export async function GET() {
    try {
        const [{ data, error }, { data: hiddenSetting }] = await Promise.all([
            supabase.from('teachers').select('*').order('order', { ascending: true }),
            supabase.from('settings').select('value').eq('key', 'hidden_teachers').maybeSingle()
        ]);
        if (error) throw error;

        const hiddenIds = new Set<number>(
            Array.isArray(hiddenSetting?.value)
                ? hiddenSetting.value.map((id: any) => Number(id))
                : []
        );

        const enriched = (data || []).map((teacher: any) => ({
            ...teacher,
            isHidden: hiddenIds.has(Number(teacher.id))
        }));

        return NextResponse.json(enriched, {
            headers: { 'Cache-Control': 'no-store' }
        });
    } catch (error) {
        console.error('Error reading teachers data:', error);
        return NextResponse.json({ error: 'Failed to fetch data' }, { status: 500 });
    }
}

export async function POST(request: Request) {
    try {
        const data = await request.json(); // Array of teachers
        const list = Array.isArray(data) ? data : [];

        const hiddenIds = list
            .filter((t: any) => !!t.isHidden)
            .map((t: any) => Number(t.id));

        // Strip isHidden before upserting into teachers table so schema stays compatible
        const cleanRows = list.map(({ isHidden: _isHidden, ...rest }: any) => rest);

        if (cleanRows.length > 0) {
            const { error } = await supabase.from('teachers').upsert(cleanRows);
            if (error) throw error;
        }

        // Delete removed teachers
        const { data: existing } = await supabase.from('teachers').select('id');
        if (existing) {
            const incomingIds = cleanRows.map((t: any) => t.id);
            const toDelete = existing.filter((t: any) => !incomingIds.includes(t.id)).map(t => t.id);
            if (toDelete.length > 0) {
                await supabase.from('teachers').delete().in('id', toDelete);
            }
        }

        // Save hidden teacher IDs in settings table
        const { error: settingsError } = await supabase
            .from('settings')
            .upsert({ key: 'hidden_teachers', value: hiddenIds }, { onConflict: 'key' });
        if (settingsError) throw settingsError;

        return NextResponse.json({ success: true, message: 'Teachers updated successfully' });
    } catch (error) {
        console.error('Error saving teachers data:', error);
        return NextResponse.json({ error: 'Failed to save data' }, { status: 500 });
    }
}
