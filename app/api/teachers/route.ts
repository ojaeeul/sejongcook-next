export const dynamic = "force-dynamic";
import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';
import { supabase } from '@/lib/sejongDataHandler';

export async function GET() {
    try {
        const [{ data, error }, { data: hiddenSetting }] = await Promise.all([
            supabase.from('teachers').select('*').order('order', { ascending: true }),
            supabase.from('settings').select('value').eq('key', 'hidden_teachers').maybeSingle()
        ]);

        if (!error && Array.isArray(data)) {
            const hiddenIds = new Set<number>(
                Array.isArray(hiddenSetting?.value)
                    ? hiddenSetting.value.map((id: any) => Number(id))
                    : []
            );
            const visibleTeachers = data.filter((teacher: any) => !hiddenIds.has(Number(teacher.id)));
            return NextResponse.json(visibleTeachers, {
                headers: { 'Cache-Control': 'no-store' }
            });
        }
        if (error) {
            console.warn('Supabase teachers fetch failed, falling back to JSON:', error.message);
        }

        const filePath = path.join(process.cwd(), 'public', 'data', 'teachers.json');
        const fileContent = await fs.readFile(filePath, 'utf8');
        const fallbackData = JSON.parse(fileContent);

        return NextResponse.json(fallbackData, {
            headers: { 'Cache-Control': 'no-store' }
        });
    } catch (error) {
        console.error('Error reading teachers data:', error);
        return NextResponse.json({ error: 'Failed to fetch data' }, { status: 500 });
    }
}
