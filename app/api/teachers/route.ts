export const dynamic = "force-dynamic";
import { NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';
import { supabase } from '@/lib/sejongDataHandler';

export async function GET() {
    try {
        const { data, error } = await supabase
            .from('teachers')
            .select('*')
            .order('order', { ascending: true });

        if (!error && Array.isArray(data)) {
            return NextResponse.json(data, {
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
