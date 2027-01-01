import { createClient } from '@supabase/supabase-js';

const PLACEHOLDER_URL = 'https://placeholder.supabase.co';
const PLACEHOLDER_KEY = 'placeholder';

function isValidHttpUrl(value: string | null | undefined): value is string {
    if (!value) return false;
    const trimmed = value.trim();
    if (!/^https?:\/\/.+/i.test(trimmed)) return false;
    try {
        const parsed = new URL(trimmed);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
        return false;
    }
}

const getSupabaseConfig = () => {
    const envUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
    const envKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

    if (typeof window !== 'undefined') {
        const localUrl = localStorage.getItem('NEXT_PUBLIC_SUPABASE_URL');
        const localKey = localStorage.getItem('NEXT_PUBLIC_SUPABASE_ANON_KEY');
        if (localUrl && !isValidHttpUrl(localUrl)) {
            // Clear invalid autofilled values (e.g. saved username) that would crash createClient
            localStorage.removeItem('NEXT_PUBLIC_SUPABASE_URL');
            localStorage.removeItem('NEXT_PUBLIC_SUPABASE_ANON_KEY');
        } else if (isValidHttpUrl(localUrl) && localKey && localKey.trim().length > 10) {
            return {
                url: localUrl.trim(),
                key: localKey.trim(),
            };
        }
    }

    return {
        url: isValidHttpUrl(envUrl) ? envUrl.trim() : PLACEHOLDER_URL,
        key: envKey || PLACEHOLDER_KEY,
    };
};

const { url, key } = getSupabaseConfig();

export const supabase = createClient(url || PLACEHOLDER_URL, key || PLACEHOLDER_KEY);
