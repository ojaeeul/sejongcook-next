const STORAGE_KEY = 'sejong_lead_source';

/**
 * Detects whether the current visitor arrived from Instagram (via query param,
 * referrer, or Instagram in-app browser UA) and persists the source in sessionStorage.
 */
export function detectAndStoreLeadSource(): string | null {
    if (typeof window === 'undefined') return null;

    try {
        const params = new URLSearchParams(window.location.search);
        const sourceParam = (params.get('source') || params.get('utm_source') || '').toLowerCase();
        const referrer = (document.referrer || '').toLowerCase();
        const ua = (navigator.userAgent || '').toLowerCase();

        const isInsta =
            sourceParam.includes('insta') ||
            referrer.includes('instagram.com') ||
            referrer.includes('instagram-six-psi.vercel.app') ||
            ua.includes('instagram');

        if (isInsta) {
            sessionStorage.setItem(STORAGE_KEY, 'insta');
            return 'insta';
        }

        return sessionStorage.getItem(STORAGE_KEY);
    } catch {
        return null;
    }
}
