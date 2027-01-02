import { supabase } from '@/lib/sejongDataHandler';
import { normalizeCourseList } from '@/lib/courseNormalizer';

export interface PhonebookArchiveEntry {
    id: string;
    name: string;
    phone?: string;
    phone_guardian?: string;
    phone_home?: string;
    course?: string;
    registeredDate?: string;
    status?: string;
    archivedAt?: string;
    __archived?: boolean;
}

export const PHONEBOOK_ARCHIVE_KEY = 'phonebook_archive';

export async function readPhonebookArchive(): Promise<PhonebookArchiveEntry[]> {
    const { data, error } = await supabase
        .from('settings')
        .select('value')
        .eq('key', PHONEBOOK_ARCHIVE_KEY)
        .maybeSingle();

    if (error) {
        console.error('GET phonebook_archive Error:', error);
        return [];
    }
    return Array.isArray(data?.value) ? (data.value as PhonebookArchiveEntry[]) : [];
}

export async function upsertPhonebookArchiveEntry(entry: PhonebookArchiveEntry): Promise<void> {
    const list = await readPhonebookArchive();
    const idStr = String(entry.id);
    const normalized: PhonebookArchiveEntry = {
        ...entry,
        id: idStr,
        course: entry.course ? normalizeCourseList(entry.course) : '',
        status: entry.status || '삭제',
        archivedAt: entry.archivedAt || new Date().toISOString(),
        __archived: true,
    };

    const idx = list.findIndex((item) => String(item.id) === idStr);
    if (idx !== -1) {
        list[idx] = { ...list[idx], ...normalized };
    } else {
        list.push(normalized);
    }

    const { error } = await supabase
        .from('settings')
        .upsert({ key: PHONEBOOK_ARCHIVE_KEY, value: list }, { onConflict: 'key' });
    if (error) throw error;
}
