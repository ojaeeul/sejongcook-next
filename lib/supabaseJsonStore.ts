import fs from 'fs';
import path from 'path';
import { supabase } from '@/lib/sejongDataHandler';

const KEY_PREFIX_MAP: Record<string, string> = {
    honor: 'honor_data',
    baking: 'baking_posts_data',
    cooking: 'cooking_posts_data',
    dessert: 'dessert_posts_data',
    cake: 'cake_posts_data',
    gallery: 'gallery_data',
    sites: 'sites_data',
    footer: 'footer_data',
    settings: 'admin_panel_settings',
    members: 'admin_members_data',
    hero: 'hero_data',
    'inquiry-courses': 'inquiry_courses_data',
    timetable: 'timetable_page_data',
    schedule: 'schedule_data',
};

export function getSettingsKeyForBoard(board: string): string {
    return KEY_PREFIX_MAP[board] || `${board.replace(/-/g, '_')}_data`;
}

export function readFallbackJsonFile<T>(filePath: string, fallback: T): T {
    try {
        if (fs.existsSync(filePath)) {
            const raw = fs.readFileSync(filePath, 'utf8');
            if (raw.trim()) {
                return JSON.parse(raw) as T;
            }
        }
    } catch (e) {
        console.error(`Failed to read fallback JSON (${filePath}):`, e);
    }
    return fallback;
}

export async function readSupabaseJson<T>(
    settingsKey: string,
    fallbackFilePath: string | null,
    defaultValue: T
): Promise<T> {
    try {
        const { data, error } = await supabase
            .from('settings')
            .select('value')
            .eq('key', settingsKey)
            .maybeSingle();

        if (!error && data && data.value !== null && typeof data.value !== 'undefined') {
            return data.value as T;
        }
    } catch (e) {
        console.error(`Failed to read settings key "${settingsKey}" from Supabase:`, e);
    }

    if (fallbackFilePath) {
        return readFallbackJsonFile<T>(fallbackFilePath, defaultValue);
    }
    return defaultValue;
}

export async function writeSupabaseJson<T>(
    settingsKey: string,
    value: T,
    localFilePath?: string | null
): Promise<void> {
    const { error } = await supabase
        .from('settings')
        .upsert({ key: settingsKey, value }, { onConflict: 'key' });

    if (error) {
        throw error;
    }

    // Best-effort local JSON sync in local dev environments.
    // On Vercel serverless, filesystem is read-only (EROFS) so failure here is expected.
    if (localFilePath) {
        try {
            fs.mkdirSync(path.dirname(localFilePath), { recursive: true });
            fs.writeFileSync(localFilePath, JSON.stringify(value, null, 2), 'utf8');
        } catch {
            // Expected in read-only serverless production
        }
    }
}
