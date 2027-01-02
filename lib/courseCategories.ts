export const COURSE_BOARD_CATEGORIES = [
    '수업뉴스',
    '갤러리',
    '레시피',
    '진행중',
    '종료',
] as const;

export type CourseBoardCategory = (typeof COURSE_BOARD_CATEGORIES)[number];

export function getCourseCategoryBadgeClass(category?: string): string {
    switch (category) {
        case '수업뉴스':
            return 'bg-[#3e2723] text-white border-[#3e2723]';
        case '갤러리':
            return 'bg-[#5d4037] text-white border-[#5d4037]';
        case '레시피':
            return 'bg-orange-700 text-white border-orange-700';
        case '진행중':
            return 'bg-sky-600 text-white border-sky-600';
        case '종료':
            return 'bg-gray-500 text-white border-gray-500';
        default:
            return 'bg-[#3e2723] text-white border-[#3e2723]';
    }
}

export function getCourseCategoryOptions(current?: string): string[] {
    const base: string[] = [...COURSE_BOARD_CATEGORIES];
    if (current && !base.includes(current)) {
        return [current, ...base];
    }
    return base;
}
