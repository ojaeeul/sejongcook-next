export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/sejongDataHandler';

const SETTINGS_KEY = 'board_meta_visibility';
const DEFAULT_VALUE = {
    hideDateAndHitsForPublic: true,
    hideAuthorForPublic: true,
    hideHomeNewsDateForPublic: true,
    hideJobSeekersForPublic: true,
    jobOpeningsAdminOnlyReplies: true,
    noticeAdminOnlyReplies: true,
    hideQnaForPublic: true,
    qnaAdminOnlyReplies: true,
    hideReviewForPublic: true,
    reviewAdminOnlyReplies: true,
    hideSitesForPublic: true,
    hideCourseBoardMetaForPublic: true,
};

function normalizeSettings(raw: unknown) {
    const val = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
    return {
        hideDateAndHitsForPublic:
            typeof val.hideDateAndHitsForPublic === 'boolean'
                ? val.hideDateAndHitsForPublic
                : DEFAULT_VALUE.hideDateAndHitsForPublic,
        hideAuthorForPublic:
            typeof val.hideAuthorForPublic === 'boolean'
                ? val.hideAuthorForPublic
                : DEFAULT_VALUE.hideAuthorForPublic,
        hideHomeNewsDateForPublic:
            typeof val.hideHomeNewsDateForPublic === 'boolean'
                ? val.hideHomeNewsDateForPublic
                : DEFAULT_VALUE.hideHomeNewsDateForPublic,
        hideJobSeekersForPublic:
            typeof val.hideJobSeekersForPublic === 'boolean'
                ? val.hideJobSeekersForPublic
                : DEFAULT_VALUE.hideJobSeekersForPublic,
        jobOpeningsAdminOnlyReplies:
            typeof val.jobOpeningsAdminOnlyReplies === 'boolean'
                ? val.jobOpeningsAdminOnlyReplies
                : DEFAULT_VALUE.jobOpeningsAdminOnlyReplies,
        noticeAdminOnlyReplies:
            typeof val.noticeAdminOnlyReplies === 'boolean'
                ? val.noticeAdminOnlyReplies
                : DEFAULT_VALUE.noticeAdminOnlyReplies,
        hideQnaForPublic:
            typeof val.hideQnaForPublic === 'boolean'
                ? val.hideQnaForPublic
                : DEFAULT_VALUE.hideQnaForPublic,
        qnaAdminOnlyReplies:
            typeof val.qnaAdminOnlyReplies === 'boolean'
                ? val.qnaAdminOnlyReplies
                : DEFAULT_VALUE.qnaAdminOnlyReplies,
        hideReviewForPublic:
            typeof val.hideReviewForPublic === 'boolean'
                ? val.hideReviewForPublic
                : DEFAULT_VALUE.hideReviewForPublic,
        reviewAdminOnlyReplies:
            typeof val.reviewAdminOnlyReplies === 'boolean'
                ? val.reviewAdminOnlyReplies
                : DEFAULT_VALUE.reviewAdminOnlyReplies,
        hideSitesForPublic:
            typeof val.hideSitesForPublic === 'boolean'
                ? val.hideSitesForPublic
                : DEFAULT_VALUE.hideSitesForPublic,
        hideCourseBoardMetaForPublic:
            typeof val.hideCourseBoardMetaForPublic === 'boolean'
                ? val.hideCourseBoardMetaForPublic
                : DEFAULT_VALUE.hideCourseBoardMetaForPublic,
    };
}

export async function GET() {
    try {
        const { data, error } = await supabase
            .from('settings')
            .select('value')
            .eq('key', SETTINGS_KEY)
            .maybeSingle();

        if (error) {
            console.error('GET board-visibility error:', error);
            return NextResponse.json(DEFAULT_VALUE, { headers: { 'Cache-Control': 'no-store' } });
        }

        const normalized = normalizeSettings(data?.value);

        return NextResponse.json(normalized, { headers: { 'Cache-Control': 'no-store' } });
    } catch (e) {
        console.error('GET board-visibility exception:', e);
        return NextResponse.json(DEFAULT_VALUE, { headers: { 'Cache-Control': 'no-store' } });
    }
}

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();

        const { data: existing } = await supabase
            .from('settings')
            .select('value')
            .eq('key', SETTINGS_KEY)
            .maybeSingle();

        const current = normalizeSettings(existing?.value);
        const nextValue = {
            hideDateAndHitsForPublic:
                typeof body?.hideDateAndHitsForPublic === 'boolean'
                    ? body.hideDateAndHitsForPublic
                    : current.hideDateAndHitsForPublic,
            hideAuthorForPublic:
                typeof body?.hideAuthorForPublic === 'boolean'
                    ? body.hideAuthorForPublic
                    : current.hideAuthorForPublic,
            hideHomeNewsDateForPublic:
                typeof body?.hideHomeNewsDateForPublic === 'boolean'
                    ? body.hideHomeNewsDateForPublic
                    : current.hideHomeNewsDateForPublic,
            hideJobSeekersForPublic:
                typeof body?.hideJobSeekersForPublic === 'boolean'
                    ? body.hideJobSeekersForPublic
                    : current.hideJobSeekersForPublic,
            jobOpeningsAdminOnlyReplies:
                typeof body?.jobOpeningsAdminOnlyReplies === 'boolean'
                    ? body.jobOpeningsAdminOnlyReplies
                    : current.jobOpeningsAdminOnlyReplies,
            noticeAdminOnlyReplies:
                typeof body?.noticeAdminOnlyReplies === 'boolean'
                    ? body.noticeAdminOnlyReplies
                    : current.noticeAdminOnlyReplies,
            hideQnaForPublic:
                typeof body?.hideQnaForPublic === 'boolean'
                    ? body.hideQnaForPublic
                    : current.hideQnaForPublic,
            qnaAdminOnlyReplies:
                typeof body?.qnaAdminOnlyReplies === 'boolean'
                    ? body.qnaAdminOnlyReplies
                    : current.qnaAdminOnlyReplies,
            hideReviewForPublic:
                typeof body?.hideReviewForPublic === 'boolean'
                    ? body.hideReviewForPublic
                    : current.hideReviewForPublic,
            reviewAdminOnlyReplies:
                typeof body?.reviewAdminOnlyReplies === 'boolean'
                    ? body.reviewAdminOnlyReplies
                    : current.reviewAdminOnlyReplies,
            hideSitesForPublic:
                typeof body?.hideSitesForPublic === 'boolean'
                    ? body.hideSitesForPublic
                    : current.hideSitesForPublic,
            hideCourseBoardMetaForPublic:
                typeof body?.hideCourseBoardMetaForPublic === 'boolean'
                    ? body.hideCourseBoardMetaForPublic
                    : current.hideCourseBoardMetaForPublic,
        };

        const { error } = await supabase
            .from('settings')
            .upsert(
                { key: SETTINGS_KEY, value: nextValue },
                { onConflict: 'key' }
            );

        if (error) throw error;

        return NextResponse.json({ success: true, ...nextValue });
    } catch (e: unknown) {
        const message = e instanceof Error ? e.message : 'Unknown error';
        console.error('POST board-visibility error:', e);
        return NextResponse.json({ error: message }, { status: 500 });
    }
}
