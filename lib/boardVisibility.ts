export interface BoardVisibilitySettings {
    hideDateAndHitsForPublic: boolean;
    hideAuthorForPublic: boolean;
    hideHomeNewsDateForPublic: boolean;
}

export const DEFAULT_BOARD_VISIBILITY: BoardVisibilitySettings = {
    hideDateAndHitsForPublic: true,
    hideAuthorForPublic: true,
    hideHomeNewsDateForPublic: true,
};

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

/** Fetches all board & homepage news visibility settings from Supabase settings API. */
export async function fetchBoardVisibilitySettings(): Promise<BoardVisibilitySettings> {
    try {
        const res = await fetch('/api/sejong/board-visibility?_t=' + Date.now(), { cache: 'no-store' });
        if (!res.ok) return DEFAULT_BOARD_VISIBILITY;
        const data = await res.json();
        return {
            hideDateAndHitsForPublic:
                typeof data?.hideDateAndHitsForPublic === 'boolean'
                    ? data.hideDateAndHitsForPublic
                    : DEFAULT_BOARD_VISIBILITY.hideDateAndHitsForPublic,
            hideAuthorForPublic:
                typeof data?.hideAuthorForPublic === 'boolean'
                    ? data.hideAuthorForPublic
                    : DEFAULT_BOARD_VISIBILITY.hideAuthorForPublic,
            hideHomeNewsDateForPublic:
                typeof data?.hideHomeNewsDateForPublic === 'boolean'
                    ? data.hideHomeNewsDateForPublic
                    : DEFAULT_BOARD_VISIBILITY.hideHomeNewsDateForPublic,
        };
    } catch {
        return DEFAULT_BOARD_VISIBILITY;
    }
}

/** Updates one or more board & homepage news visibility settings via Supabase settings API. */
export async function saveBoardVisibilitySettings(
    patch: Partial<BoardVisibilitySettings>
): Promise<BoardVisibilitySettings> {
    const res = await fetch('/api/sejong/board-visibility?_t=' + Date.now(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
    });
    if (!res.ok) {
        throw new Error('Failed to save board visibility setting');
    }
    const data = await res.json();
    return {
        hideDateAndHitsForPublic: Boolean(data?.hideDateAndHitsForPublic),
        hideAuthorForPublic: Boolean(data?.hideAuthorForPublic),
        hideHomeNewsDateForPublic: Boolean(data?.hideHomeNewsDateForPublic),
    };
}

/** Fetches the global board date/hits visibility setting from Supabase settings API. */
export async function fetchBoardMetaVisibility(): Promise<boolean> {
    const settings = await fetchBoardVisibilitySettings();
    return settings.hideDateAndHitsForPublic;
}

/** Updates the global board date/hits visibility setting via Supabase settings API. */
export async function saveBoardMetaVisibility(hideDateAndHitsForPublic: boolean): Promise<boolean> {
    const saved = await saveBoardVisibilitySettings({ hideDateAndHitsForPublic });
    return saved.hideDateAndHitsForPublic;
}
