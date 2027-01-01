export type JobRecruitStatus = 'recruiting' | 'ongoing' | 'ended';

const JOB_STATUS_REGEX = /<!--\s*JOB_STATUS:(recruiting|ongoing|ended)\s*-->/i;

/** Reads recruitment/notice status ('recruiting' | 'ongoing' | 'ended') from explicit value or HTML comment marker. Defaults to 'recruiting'. */
export function parseJobStatus(
    content?: string | null,
    explicitStatus?: string | null
): JobRecruitStatus {
    if (explicitStatus === 'ended' || explicitStatus === '종료') return 'ended';
    if (explicitStatus === 'ongoing' || explicitStatus === '진행중') return 'ongoing';
    if (explicitStatus === 'recruiting' || explicitStatus === '모집중') return 'recruiting';
    if (typeof content === 'string') {
        const match = content.match(JOB_STATUS_REGEX);
        if (match) {
            const val = match[1].toLowerCase();
            if (val === 'ended') return 'ended';
            if (val === 'ongoing') return 'ongoing';
            return 'recruiting';
        }
    }
    return 'recruiting';
}

export function getJobStatusLabel(status: JobRecruitStatus): string {
    if (status === 'ended') return '종료';
    if (status === 'ongoing') return '진행중';
    return '모집중';
}

export function getJobStatusBadgeClass(status: JobRecruitStatus, isSelect = false): string {
    if (status === 'ended') {
        return isSelect
            ? 'bg-gray-100 text-gray-600 border-gray-300'
            : 'bg-gray-100 text-gray-500 border-gray-300';
    }
    if (status === 'ongoing') {
        return 'bg-sky-50 text-sky-700 border-sky-300';
    }
    return 'bg-emerald-50 text-emerald-700 border-emerald-300';
}

/** Removes any embedded JOB_STATUS HTML comment marker from content. */
export function stripJobStatusMarker(content?: string | null): string {
    if (typeof content !== 'string') return '';
    return content.replace(/<!--\s*JOB_STATUS:(?:recruiting|ongoing|ended)\s*-->/gi, '');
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
