export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/sejongDataHandler';

type JobBoardKey = 'job-openings' | 'job-seekers';

const BOARD_TABLE_MAP: Record<JobBoardKey, string> = {
    'job-openings': 'job_openings',
    'job-seekers': 'job_seekers',
};

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const id = body?.id !== undefined && body?.id !== null ? String(body.id) : '';
        const fromBoard = body?.fromBoard as JobBoardKey;
        const toBoard = body?.toBoard as JobBoardKey;

        if (!id || !BOARD_TABLE_MAP[fromBoard] || !BOARD_TABLE_MAP[toBoard] || fromBoard === toBoard) {
            return NextResponse.json(
                { error: '유효하지 않은 게시판 이동 요청입니다.' },
                { status: 400 }
            );
        }

        const fromTable = BOARD_TABLE_MAP[fromBoard];
        const toTable = BOARD_TABLE_MAP[toBoard];

        // 1. Fetch source row
        const { data: sourceRow, error: fetchError } = await supabase
            .from(fromTable)
            .select('*')
            .eq('id', id)
            .maybeSingle();

        if (fetchError || !sourceRow) {
            return NextResponse.json(
                { error: '이동할 게시글을 찾을 수 없습니다.' },
                { status: 404 }
            );
        }

        // 2. Check if target already has the same ID; if so generate a fresh unique ID
        const { data: existingTarget } = await supabase
            .from(toTable)
            .select('id')
            .eq('id', id)
            .maybeSingle();

        const targetId = existingTarget ? String(Date.now()) : String(sourceRow.id);

        const newRow = {
            id: targetId,
            title: sourceRow.title || '',
            author: sourceRow.author || '',
            date: sourceRow.date || new Date().toISOString().split('T')[0],
            hits: Number(sourceRow.hits ?? sourceRow.hit ?? 0) || 0,
            content: sourceRow.content || '',
        };

        // 3. Insert into destination table
        const { data: insertedRows, error: insertError } = await supabase
            .from(toTable)
            .insert([newRow])
            .select();

        if (insertError) {
            console.error('Job move insert error:', insertError);
            return NextResponse.json(
                { error: '대상 게시판 저장에 실패했습니다.', details: insertError.message },
                { status: 500 }
            );
        }

        // 4. Delete from source table only after successful insert
        const { error: deleteError } = await supabase
            .from(fromTable)
            .delete()
            .eq('id', id);

        if (deleteError) {
            console.error('Job move source delete error:', deleteError);
            // Rollback inserted row so we don't duplicate
            await supabase.from(toTable).delete().eq('id', targetId);
            return NextResponse.json(
                { error: '원본 게시글 삭제에 실패했습니다.', details: deleteError.message },
                { status: 500 }
            );
        }

        return NextResponse.json({
            success: true,
            fromBoard,
            toBoard,
            movedId: targetId,
            data: insertedRows?.[0] || newRow,
        });
    } catch (e: unknown) {
        const message = e instanceof Error ? e.message : 'Unknown error';
        console.error('POST job-move exception:', e);
        return NextResponse.json({ error: message }, { status: 500 });
    }
}
