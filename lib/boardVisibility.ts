const JOB_AND_COMMUNITY_BOARDS = new Set([
    'openings',
    'seekers',
    'notice',
    'review',
    'qna',
    'sites',
    'honor',
]);

/** Returns true if a board belongs to 취업정보 (/job) or 커뮤니티 (/community). */
export function isJobOrCommunityBoard(boardCode: string, basePath?: string): boolean {
    return basePath === '/job' || basePath === '/community' || JOB_AND_COMMUNITY_BOARDS.has(boardCode);
}

/** Fetches the global board date/hits visibility setting from Supabase settings API. */
export async function fetchBoardMetaVisibility(): Promise<boolean> {
    try {
        const res = await fetch('/api/sejong/board-visibility?_t=' + Date.now(), { cache: 'no-store' });
        if (!res.ok) return true;
        const data = await res.json();
        return typeof data?.hideDateAndHitsForPublic === 'boolean'
            ? data.hideDateAndHitsForPublic
            : true;
    } catch {
        return true;
    }
}

/** Updates the global board date/hits visibility setting via Supabase settings API. */
export async function saveBoardMetaVisibility(hideDateAndHitsForPublic: boolean): Promise<boolean> {
    const res = await fetch('/api/sejong/board-visibility?_t=' + Date.now(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hideDateAndHitsForPublic }),
    });
    if (!res.ok) {
        throw new Error('Failed to save board visibility setting');
    }
    const data = await res.json();
    return Boolean(data?.hideDateAndHitsForPublic);
}
