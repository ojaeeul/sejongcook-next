import { CourseRecruitContent } from '@/components/templates/CourseRecruitPopup';

export interface PopupItem {
    id: number;
    title: string;
    type?: 'image' | 'template';
    templateId?: string;
    imageUrl?: string;
    content?: CourseRecruitContent;
    link: string;
    startDate?: string;
    endDate?: string;
    isActive?: boolean;
    position: { top: number; left: number };
    size: { width: number; height: number };
}

/** Returns today's date as YYYY-MM-DD in local time. */
export function getLocalDateString(now = new Date()): string {
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

/** Filters popups to those that are active and valid for today's date range. */
export function getScheduledActivePopups<T extends Pick<PopupItem, 'id' | 'isActive' | 'startDate' | 'endDate'>>(
    popups: T[],
    now = new Date()
): T[] {
    if (!Array.isArray(popups)) return [];
    const currentDate = getLocalDateString(now);

    return popups
        .filter((p) => {
            if (!p?.isActive) return false;
            if (p.startDate && p.startDate > currentDate) return false;
            if (p.endDate && p.endDate < currentDate) return false;
            return true;
        })
        .sort((a, b) => Number(a.id) - Number(b.id));
}

/** Fetches active scheduled popups directly from the live popups API. */
export async function fetchActivePreviewPopups(): Promise<PopupItem[]> {
    try {
        const res = await fetch(`/api/admin/popups?_t=${Date.now()}`, {
            cache: 'no-store',
        });
        if (!res.ok) return [];
        const data = await res.json();
        return Array.isArray(data) ? getScheduledActivePopups(data) : [];
    } catch {
        return [];
    }
}
