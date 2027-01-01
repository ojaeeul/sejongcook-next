export interface ContentProtectionSettings {
    enabled: boolean;
    blockRightClick: boolean;
    blockCopyAndSelect: boolean;
    blockPrintAndCapture: boolean;
    showWatermark: boolean;
    allowForAdmin: boolean;
}

export const DEFAULT_CONTENT_PROTECTION: ContentProtectionSettings = {
    enabled: true,
    blockRightClick: true,
    blockCopyAndSelect: true,
    blockPrintAndCapture: true,
    showWatermark: true,
    allowForAdmin: false,
};

/** Normalizes partial or untyped content-protection settings into strict booleans. */
export function normalizeContentProtection(raw: unknown): ContentProtectionSettings {
    const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
    return {
        enabled: typeof obj.enabled === 'boolean' ? obj.enabled : DEFAULT_CONTENT_PROTECTION.enabled,
        blockRightClick:
            typeof obj.blockRightClick === 'boolean'
                ? obj.blockRightClick
                : DEFAULT_CONTENT_PROTECTION.blockRightClick,
        blockCopyAndSelect:
            typeof obj.blockCopyAndSelect === 'boolean'
                ? obj.blockCopyAndSelect
                : DEFAULT_CONTENT_PROTECTION.blockCopyAndSelect,
        blockPrintAndCapture:
            typeof obj.blockPrintAndCapture === 'boolean'
                ? obj.blockPrintAndCapture
                : DEFAULT_CONTENT_PROTECTION.blockPrintAndCapture,
        showWatermark:
            typeof obj.showWatermark === 'boolean'
                ? obj.showWatermark
                : DEFAULT_CONTENT_PROTECTION.showWatermark,
        allowForAdmin:
            typeof obj.allowForAdmin === 'boolean'
                ? obj.allowForAdmin
                : DEFAULT_CONTENT_PROTECTION.allowForAdmin,
    };
}

/** Fetches the global content-protection configuration from Supabase settings API. */
export async function fetchContentProtectionSettings(): Promise<ContentProtectionSettings> {
    try {
        const res = await fetch('/api/sejong/content-protection?_t=' + Date.now(), {
            cache: 'no-store',
        });
        if (!res.ok) return DEFAULT_CONTENT_PROTECTION;
        const data = await res.json();
        return normalizeContentProtection(data);
    } catch {
        return DEFAULT_CONTENT_PROTECTION;
    }
}

/** Persists the global content-protection configuration and notifies active guards. */
export async function saveContentProtectionSettings(
    settings: ContentProtectionSettings
): Promise<ContentProtectionSettings> {
    const normalized = normalizeContentProtection(settings);
    const res = await fetch('/api/sejong/content-protection?_t=' + Date.now(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(normalized),
    });
    if (!res.ok) {
        throw new Error('Failed to save content protection settings');
    }
    const data = await res.json();
    const saved = normalizeContentProtection(data?.settings ?? normalized);
    if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('content-protection-updated', { detail: saved }));
    }
    return saved;
}
