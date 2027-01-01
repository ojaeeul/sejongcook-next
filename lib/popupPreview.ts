import { CourseRecruitContent } from '@/components/templates/CourseRecruitPopup';

export type PreviewPostStatus = 'ongoing' | 'ended';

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
    showInPreview?: boolean;
    previewStatus?: PreviewPostStatus;
    previewOrder?: number;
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

/** Sorts popups consistently using explicit previewOrder when set, falling back to id. */
export function sortPopupsByOrder<T extends Pick<PopupItem, 'id' | 'previewOrder'>>(popups: T[]): T[] {
    return [...popups].sort((a, b) => {
        const orderA = typeof a.previewOrder === 'number' ? a.previewOrder : Number(a.id);
        const orderB = typeof b.previewOrder === 'number' ? b.previewOrder : Number(b.id);
        if (orderA !== orderB) return orderA - orderB;
        return Number(a.id) - Number(b.id);
    });
}

/** Resolves effective preview board status ('ongoing' | 'ended') for a popup. */
export function resolvePreviewStatus(
    popup: Pick<PopupItem, 'isActive' | 'endDate' | 'previewStatus'>,
    now = new Date()
): PreviewPostStatus {
    if (popup.previewStatus === 'ongoing' || popup.previewStatus === 'ended') {
        return popup.previewStatus;
    }
    const today = getLocalDateString(now);
    if (!popup.isActive) return 'ended';
    if (popup.endDate && popup.endDate < today) return 'ended';
    return 'ongoing';
}

export function getPreviewStatusLabel(status: PreviewPostStatus): string {
    return status === 'ended' ? '종료' : '상시 모집 진행 중';
}

/** Filters popups to those that should currently appear as floating popups on home. */
export function getScheduledActivePopups<
    T extends Pick<PopupItem, 'id' | 'isActive' | 'startDate' | 'endDate' | 'previewOrder'>
>(popups: T[], now = new Date()): T[] {
    if (!Array.isArray(popups)) return [];
    const currentDate = getLocalDateString(now);

    return sortPopupsByOrder(
        popups.filter((p) => {
            if (!p?.isActive) return false;
            if (p.startDate && p.startDate > currentDate) return false;
            if (p.endDate && p.endDate < currentDate) return false;
            return true;
        })
    );
}

/**
 * Filters popups for the 미리보기 board.
 * Keeps posts with showInPreview=true even after the popup is turned off or expired.
 */
export function getPreviewBoardPopups<
    T extends Pick<PopupItem, 'id' | 'isActive' | 'startDate' | 'endDate' | 'showInPreview' | 'previewOrder'>
>(popups: T[], now = new Date()): T[] {
    if (!Array.isArray(popups)) return [];
    const currentDate = getLocalDateString(now);

    return sortPopupsByOrder(
        popups.filter((p) => {
            if (!p) return false;
            if (p.showInPreview === false) return false;
            if (p.showInPreview === true) return true;
            // Default for legacy rows without explicit showInPreview flag:
            if (!p.isActive) return false;
            if (p.startDate && p.startDate > currentDate) return false;
            if (p.endDate && p.endDate < currentDate) return false;
            return true;
        })
    );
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

/** Fetches preview board poster posts (including kept/ended preview posts) from live API. */
export async function fetchPreviewBoardPopups(): Promise<PopupItem[]> {
    try {
        const res = await fetch(`/api/admin/popups?_t=${Date.now()}`, {
            cache: 'no-store',
        });
        if (!res.ok) return [];
        const data = await res.json();
        return Array.isArray(data) ? getPreviewBoardPopups(data) : [];
    } catch {
        return [];
    }
}
