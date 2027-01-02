export const COURSE_BOARD_CATEGORIES = [
    '수업뉴스',
    '갤러리',
    '레시피',
    '진행중',
    '종료',
] as const;

export const COOKING_ENGLISH_CATEGORIES = [
    { value: 'overview', label: 'overview' },
    { value: 'korean', label: 'korean' },
    { value: 'western', label: 'western' },
    { value: 'chinese', label: 'chinese' },
    { value: 'japanese', label: 'japanese' },
    { value: 'puffer', label: 'puffer' },
    { value: 'industrial', label: 'industrial' },
    { value: 'brunch', label: 'brunch' },
    { value: 'life', label: 'life' },
] as const;

const COOKING_LABEL_MAP: Record<string, string> = Object.fromEntries(
    COOKING_ENGLISH_CATEGORIES.map((item) => [item.value, item.label])
);

export type CourseBoardCategory = (typeof COURSE_BOARD_CATEGORIES)[number];

export interface CourseCategoryOption {
    value: string;
    label: string;
}

export function getCourseCategoryLabel(category?: string): string {
    if (!category) return '수업뉴스';
    return COOKING_LABEL_MAP[category] || category;
}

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
        case 'korean':
            return 'bg-amber-800 text-white border-amber-800';
        case 'western':
            return 'bg-rose-700 text-white border-rose-700';
        case 'chinese':
            return 'bg-red-700 text-white border-red-700';
        case 'japanese':
            return 'bg-slate-700 text-white border-slate-700';
        case 'puffer':
            return 'bg-teal-700 text-white border-teal-700';
        case 'industrial':
            return 'bg-indigo-700 text-white border-indigo-700';
        case 'brunch':
            return 'bg-lime-700 text-white border-lime-700';
        case 'life':
            return 'bg-emerald-700 text-white border-emerald-700';
        case 'overview':
            return 'bg-stone-700 text-white border-stone-700';
        default:
            return 'bg-[#3e2723] text-white border-[#3e2723]';
    }
}

export function getCourseCategoryOptions(
    current?: string,
    includeCookingEnglish = false
): CourseCategoryOption[] {
    const options: CourseCategoryOption[] = COURSE_BOARD_CATEGORIES.map((c) => ({
        value: c,
        label: c,
    }));

    if (includeCookingEnglish) {
        for (const item of COOKING_ENGLISH_CATEGORIES) {
            options.push({ value: item.value, label: item.label });
        }
    }

    if (current && !options.some((o) => o.value === current)) {
        options.unshift({
            value: current,
            label: getCourseCategoryLabel(current),
        });
    }

    return options;
}
