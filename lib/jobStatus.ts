export type JobRecruitStatus = 'recruiting' | 'ended';

const JOB_STATUS_REGEX = /<!--\s*JOB_STATUS:(recruiting|ended)\s*-->/i;

/** Reads recruitment status ('recruiting' | 'ended') from explicit value or HTML comment marker. Defaults to 'recruiting'. */
export function parseJobStatus(
    content?: string | null,
    explicitStatus?: string | null
): JobRecruitStatus {
    if (explicitStatus === 'ended' || explicitStatus === '종료') return 'ended';
    if (explicitStatus === 'recruiting' || explicitStatus === '모집중') return 'recruiting';
    if (typeof content === 'string') {
        const match = content.match(JOB_STATUS_REGEX);
        if (match) {
            return match[1].toLowerCase() === 'ended' ? 'ended' : 'recruiting';
        }
    }
    return 'recruiting';
}

/** Removes any embedded JOB_STATUS HTML comment marker from content. */
export function stripJobStatusMarker(content?: string | null): string {
    if (typeof content !== 'string') return '';
    return content.replace(/<!--\s*JOB_STATUS:(?:recruiting|ended)\s*-->/gi, '');
}

/** Injects JOB_STATUS marker safely before any trailing hidden replies block so reply parsing remains intact. */
export function applyJobStatusToContent(
    content: string | undefined | null,
    status: JobRecruitStatus
): string {
    const cleaned = stripJobStatusMarker(content || '');
    const marker = `<!-- JOB_STATUS:${status} -->`;
    const replyMatch = cleaned.match(/(<div data-replies=[\s\S]*?<\/div>\s*)$/);
    if (replyMatch) {
        const bodyPart = cleaned.slice(0, cleaned.length - replyMatch[1].length);
        return `${bodyPart}${marker}${replyMatch[1]}`;
    }
    return `${cleaned}${marker}`;
}
