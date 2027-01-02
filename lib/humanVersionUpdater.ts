import { supabase } from '@/lib/sejongDataHandler';

export const HUMAN_VERSION_KEY = 'human_ai_version';
export const DEFAULT_HUMAN_VERSION = '3.4.1';
export const DEFAULT_MAJOR_LINE = 3;
export const CHECK_INTERVAL_DAYS = 120; // 4개월(약 120일)마다 자동 점검 · 업그레이드

export interface HumanVersionState {
    currentVersion: string;
    majorLine: number;
    lastCheckedAt: string;
    lastUpgradedAt: string;
    latestAvailableVersion: string;
    pendingMajorVersion?: string | null;
    upgradeHistory: { from: string; to: string; upgradedAt: string }[];
}

export interface HumanVersionCheckResult {
    checked: boolean;
    upgraded: boolean;
    state: HumanVersionState;
    reason?: string;
}

function parseSemver(v: string): [number, number, number] | null {
    const m = String(v || '').trim().match(/^(\d+)\.(\d+)\.(\d+)/);
    if (!m) return null;
    return [Number(m[1]), Number(m[2]), Number(m[3])];
}

function isNewerSemver(candidate: string, current: string): boolean {
    const a = parseSemver(candidate);
    const b = parseSemver(current);
    if (!a || !b) return false;
    if (a[0] !== b[0]) return a[0] > b[0];
    if (a[1] !== b[1]) return a[1] > b[1];
    return a[2] > b[2];
}

export async function readHumanVersionState(): Promise<{ state: HumanVersionState; exists: boolean }> {
    const nowIso = new Date().toISOString();
    const fallback: HumanVersionState = {
        currentVersion: DEFAULT_HUMAN_VERSION,
        majorLine: DEFAULT_MAJOR_LINE,
        lastCheckedAt: nowIso,
        lastUpgradedAt: nowIso,
        latestAvailableVersion: DEFAULT_HUMAN_VERSION,
        pendingMajorVersion: null,
        upgradeHistory: [],
    };

    try {
        const { data, error } = await supabase
            .from('settings')
            .select('value')
            .eq('key', HUMAN_VERSION_KEY)
            .maybeSingle();
        if (error || !data?.value || typeof data.value !== 'object') {
            return { state: fallback, exists: false };
        }
        const raw = data.value as Partial<HumanVersionState>;
        return {
            exists: true,
            state: {
                currentVersion: raw.currentVersion || DEFAULT_HUMAN_VERSION,
                majorLine: typeof raw.majorLine === 'number' ? raw.majorLine : DEFAULT_MAJOR_LINE,
                lastCheckedAt: raw.lastCheckedAt || nowIso,
                lastUpgradedAt: raw.lastUpgradedAt || nowIso,
                latestAvailableVersion: raw.latestAvailableVersion || raw.currentVersion || DEFAULT_HUMAN_VERSION,
                pendingMajorVersion: raw.pendingMajorVersion ?? null,
                upgradeHistory: Array.isArray(raw.upgradeHistory) ? raw.upgradeHistory : [],
            },
        };
    } catch {
        return { state: fallback, exists: false };
    }
}

export async function getHumanVersionState(): Promise<HumanVersionState> {
    const { state } = await readHumanVersionState();
    return state;
}

export function getNextCheckIso(lastCheckedAt: string): string {
    const ms = new Date(lastCheckedAt).getTime();
    if (!Number.isFinite(ms)) return new Date(Date.now() + CHECK_INTERVAL_DAYS * 86400 * 1000).toISOString();
    return new Date(ms + CHECK_INTERVAL_DAYS * 86400 * 1000).toISOString();
}

export function buildHumanAssetUrls(version: string) {
    const safeVersion = parseSemver(version) ? version.trim() : DEFAULT_HUMAN_VERSION;
    return {
        scriptUrl: `https://cdn.jsdelivr.net/npm/@vladmandic/human@${safeVersion}/dist/human.js`,
        modelBasePath: `https://cdn.jsdelivr.net/npm/@vladmandic/human@${safeVersion}/models/`,
    };
}

/**
 * Checks npm registry for `@vladmandic/human` every 4 months (120 days).
 * - Automatically upgrades within the SAME major line (e.g., 3.4.1 -> 3.5.0)
 *   so saved 1024-d face embeddings never break.
 * - Verifies jsDelivr CDN availability (HTTP 200) before promoting.
 * - Logs breaking major upgrades (e.g., 4.x.x) as `pendingMajorVersion` without breaking live kiosks.
 */
export async function checkAndAutoUpgradeHumanVersion(force = false): Promise<HumanVersionCheckResult> {
    const { state, exists } = await readHumanVersionState();
    const now = Date.now();
    const lastMs = new Date(state.lastCheckedAt).getTime();
    const elapsedDays = Number.isFinite(lastMs) ? (now - lastMs) / (1000 * 60 * 60 * 24) : CHECK_INTERVAL_DAYS;

    if (!force && exists && elapsedDays < CHECK_INTERVAL_DAYS) {
        return {
            checked: false,
            upgraded: false,
            state,
            reason: `Next auto-check in ${Math.ceil(CHECK_INTERVAL_DAYS - elapsedDays)} days`,
        };
    }

    const nowIso = new Date().toISOString();
    try {
        const regRes = await fetch('https://registry.npmjs.org/@vladmandic/human/latest', {
            headers: { Accept: 'application/json' },
            cache: 'no-store',
        });
        if (!regRes.ok) {
            return { checked: false, upgraded: false, state, reason: `npm HTTP ${regRes.status}` };
        }
        const regJson = (await regRes.json()) as { version?: string };
        const latestVersion = String(regJson.version || '').trim();
        const latestParsed = parseSemver(latestVersion);
        if (!latestParsed) {
            return { checked: false, upgraded: false, state, reason: 'Invalid npm version' };
        }

        const nextState: HumanVersionState = {
            ...state,
            lastCheckedAt: nowIso,
            latestAvailableVersion: latestVersion,
        };

        let upgraded = false;
        let reason = 'Already up to date';

        if (latestParsed[0] > state.majorLine) {
            // Breaking major version -> flag safely without breaking existing student faces
            nextState.pendingMajorVersion = latestVersion;
            reason = `Major version ${latestVersion} available (kept v${state.currentVersion} for face compatibility)`;
        } else if (latestParsed[0] === state.majorLine && isNewerSemver(latestVersion, state.currentVersion)) {
            // Same major line -> verify CDN asset responds 200 before promoting
            const { scriptUrl } = buildHumanAssetUrls(latestVersion);
            const cdnRes = await fetch(scriptUrl, { method: 'HEAD', cache: 'no-store' });
            if (cdnRes.ok) {
                nextState.upgradeHistory = [
                    { from: state.currentVersion, to: latestVersion, upgradedAt: nowIso },
                    ...state.upgradeHistory,
                ].slice(0, 20);
                nextState.currentVersion = latestVersion;
                nextState.lastUpgradedAt = nowIso;
                nextState.pendingMajorVersion = null;
                upgraded = true;
                reason = `Upgraded ${state.currentVersion} -> ${latestVersion}`;
            } else {
                reason = `CDN verification failed (HTTP ${cdnRes.status}) for ${latestVersion}`;
            }
        }

        await supabase
            .from('settings')
            .upsert({ key: HUMAN_VERSION_KEY, value: nextState }, { onConflict: 'key' });

        return { checked: true, upgraded, state: nextState, reason };
    } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : 'Unknown error';
        return { checked: false, upgraded: false, state, reason: msg };
    }
}
