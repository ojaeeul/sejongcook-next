export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/sejongDataHandler';
import {
    loadBotSettings,
    saveBotSettings,
    normalizeBotSettings,
    syncPromptWithSettings,
    applyCoursePricesToText,
    CoursePriceRule,
} from '@/lib/botSettings';

/**
 * Updates existing notice posts and AI Manager Q&A replies in Supabase so
 * newly configured course prices / discount labels take effect immediately.
 */
async function propagatePricesToBoards(coursePrices: CoursePriceRule[]) {
    let noticeUpdated = 0;
    let qnaRepliesUpdated = 0;

    // 1. Update notice board posts containing course prices
    try {
        const { data: noticeRows } = await supabase
            .from('notice')
            .select('id, content');

        if (Array.isArray(noticeRows)) {
            for (const row of noticeRows) {
                if (!row?.content || typeof row.content !== 'string') continue;
                const nextContent = applyCoursePricesToText(row.content, coursePrices);
                if (nextContent !== row.content) {
                    const { error } = await supabase
                        .from('notice')
                        .update({ content: nextContent })
                        .eq('id', row.id);
                    if (!error) noticeUpdated++;
                }
            }
        }
    } catch (e) {
        console.error('Failed to propagate prices to notice board:', e);
    }

    // 2. Update AI Manager replies inside Q&A board posts
    try {
        const { data: qnaRows } = await supabase
            .from('qna')
            .select('id, content');

        if (Array.isArray(qnaRows)) {
            for (const row of qnaRows) {
                if (!row?.content || typeof row.content !== 'string') continue;
                const match = row.content.match(/<div data-replies='(.*?)' style="display:none"><\/div>\s*$/);
                if (!match) continue;

                try {
                    const rawReplies = match[1].replace(/&#39;/g, "'").replace(/&quot;/g, '"');
                    const replies = JSON.parse(rawReplies);
                    if (!Array.isArray(replies)) continue;

                    let changed = false;
                    const updatedReplies = replies.map((r: { author?: string; content?: string }) => {
                        if (r?.author === 'AI 매니저' && typeof r.content === 'string') {
                            const updatedText = applyCoursePricesToText(r.content, coursePrices);
                            if (updatedText !== r.content) {
                                changed = true;
                                qnaRepliesUpdated++;
                                return { ...r, content: updatedText };
                            }
                        }
                        return r;
                    });

                    if (changed) {
                        const encoded = JSON.stringify(updatedReplies).replace(/'/g, '&#39;');
                        const cleanBody = row.content.replace(/<div data-replies=.*?<\/div>\s*$/, '');
                        const finalContent = `${cleanBody}<div data-replies='${encoded}' style="display:none"></div>`;
                        await supabase
                            .from('qna')
                            .update({ content: finalContent })
                            .eq('id', row.id);
                    }
                } catch {
                    // Skip malformed reply blocks
                }
            }
        }
    } catch (e) {
        console.error('Failed to propagate prices to qna replies:', e);
    }

    return { noticeUpdated, qnaRepliesUpdated };
}

export async function GET() {
    try {
        const settings = await loadBotSettings();
        return NextResponse.json(settings, {
            headers: { 'Cache-Control': 'no-store' },
        });
    } catch (e: unknown) {
        const message = e instanceof Error ? e.message : String(e);
        console.error('GET /api/admin/data/bot-settings error:', message);
        return NextResponse.json({ error: '설정을 불러오지 못했습니다.', details: message }, { status: 500 });
    }
}

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const payload = Array.isArray(body) ? (body[0] ?? {}) : (body || {});
        const applyToBoards = Boolean(payload?.applyToBoards);
        const syncPrompt = payload?.syncPrompt !== false;

        const normalized = normalizeBotSettings(payload);
        if (syncPrompt) {
            normalized.systemPrompt = syncPromptWithSettings(
                normalized.systemPrompt,
                normalized.coursePrices,
                normalized.scheduleDocs
            );
        }

        const saved = await saveBotSettings(normalized);
        const boardUpdate = applyToBoards
            ? await propagatePricesToBoards(saved.coursePrices)
            : { noticeUpdated: 0, qnaRepliesUpdated: 0 };

        return NextResponse.json({
            success: true,
            settings: saved,
            boardUpdate,
        });
    } catch (e: unknown) {
        const message = e instanceof Error ? e.message : String(e);
        console.error('POST /api/admin/data/bot-settings error:', message);
        return NextResponse.json({ error: '설정 저장 중 오류가 발생했습니다.', details: message }, { status: 500 });
    }
}
