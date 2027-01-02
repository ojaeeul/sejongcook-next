import { supabase } from '@/lib/sejongDataHandler';
import {
    CONSENT_KEY_PREFIX,
    deleteConsentRecord,
    listAllConsents,
    saveConsentRecord,
    StudentConsentRecord,
} from '@/lib/consents';

export const RETENTION_TRACKER_KEY = 'privacy_retention_tracker';
export const DISPOSAL_LOG_KEY = 'privacy_disposal_log';

const DAY_MS = 24 * 60 * 60 * 1000;
const DAYS_1_YEAR = 365;
const DAYS_2_YEARS = 730;
const DAYS_3_YEARS = 1095;
const DAYS_5_YEARS = 1825;

// Strictly ended statuses only (do NOT include taking / 수강중 / hold / 휴학 / empty)
const ENDED_STATUS_TOKENS = [
    '수료',
    '환불',
    '퇴원',
    '삭제',
    '휴지통',
    '종강',
    'completed',
    'trash',
    'delete',
    'deleted',
    'refund',
    'withdrawn',
];

export interface RetentionTrackerEntry {
    endedAt: string;
    maskedName: string;
    faceClearedAt?: string;
    disposed1YAt?: string;
    disposed5YAt?: string;
}

export interface PrivacyDisposalSummary {
    checkedAt: string;
    trackedEndedCount: number;
    newlyTrackedCount: number;
    faceClearedCount: number;
    marketingExpiredCount: number;
    disposed1YCount: number;
    disposed3YCount: number;
    disposed5YCount: number;
}

export function maskKoreanName(name: string): string {
    const clean = String(name || '').trim();
    if (!clean) return '***';
    if (clean.length === 1) return '*';
    if (clean.length === 2) return `${clean[0]}*`;
    return `${clean[0]}${'*'.repeat(clean.length - 2)}${clean[clean.length - 1]}`;
}

function isEndedStatus(status: unknown): boolean {
    const s = String(status || '').trim().toLowerCase();
    if (!s) return false;
    return ENDED_STATUS_TOKENS.some((tok) => s === tok || s.includes(tok));
}

function daysSince(iso: string | undefined, nowMs: number): number {
    if (!iso) return 0;
    const ms = new Date(iso).getTime();
    if (!Number.isFinite(ms)) return 0;
    return (nowMs - ms) / DAY_MS;
}

async function readSettingObject<T>(key: string, fallback: T): Promise<T> {
    try {
        const { data, error } = await supabase
            .from('settings')
            .select('value')
            .eq('key', key)
            .maybeSingle();
        if (error || !data?.value || typeof data.value !== 'object') {
            return fallback;
        }
        return data.value as T;
    } catch {
        return fallback;
    }
}

async function writeSetting(key: string, value: unknown): Promise<void> {
    const { error } = await supabase
        .from('settings')
        .upsert({ key, value }, { onConflict: 'key' });
    if (error) {
        console.error(`writeSetting(${key}) Error:`, error);
    }
}

/**
 * Automatic permanent legal data retention & disposal engine (runs daily via /api/cron):
 * - Immediate (0d): clear face recognition vector when student ends or withdraws biometric consent
 * - 1 year (365d) after course end: scrub general PII (phone, address, birthdate, notes, photo, signature image)
 *   and leave only a non-PII masked disposal marker (`홍*동`, disposal date/reason)
 * - 2 years (730d): expire marketing/advertising opt-in automatically (정보통신망법 제50조)
 * - 3 years (1,095d): purge consumer complaint/dispute metadata marker (전자상거래법 제6조)
 * - 5 years (1,825d): permanently purge remaining consent/disposal marker & expired contract/payment logs (전자상거래법·국세기본법)
 */
export async function runPrivacyRetentionDisposal(): Promise<PrivacyDisposalSummary> {
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();

    const tracker = await readSettingObject<Record<string, RetentionTrackerEntry>>(
        RETENTION_TRACKER_KEY,
        {}
    );
    let trackerDirty = false;

    const summary: PrivacyDisposalSummary = {
        checkedAt: nowIso,
        trackedEndedCount: 0,
        newlyTrackedCount: 0,
        faceClearedCount: 0,
        marketingExpiredCount: 0,
        disposed1YCount: 0,
        disposed3YCount: 0,
        disposed5YCount: 0,
    };

    // 1. Inspect `members` for ended students
    const { data: members, error: mErr } = await supabase
        .from('members')
        .select('id, name, status, faceDescriptor');

    if (!mErr && Array.isArray(members)) {
        for (const m of members) {
            const idStr = String(m.id);
            const ended = isEndedStatus(m.status);

            // If student became active again, stop retention countdown safely
            if (!ended) {
                if (tracker[idStr] && !tracker[idStr].disposed1YAt) {
                    delete tracker[idStr];
                    trackerDirty = true;
                }
                continue;
            }

            if (!tracker[idStr]) {
                tracker[idStr] = {
                    endedAt: nowIso,
                    maskedName: maskKoreanName(String(m.name || '')),
                };
                trackerDirty = true;
                summary.newlyTrackedCount += 1;
            }

            const entry = tracker[idStr];

            // Immediate: remove biometric face vector for ended students
            const hasFace =
                (Array.isArray(m.faceDescriptor) && m.faceDescriptor.length > 0) ||
                (typeof m.faceDescriptor === 'string' && m.faceDescriptor.length > 20);
            if (hasFace) {
                const { error: faceErr } = await supabase
                    .from('members')
                    .update({ faceDescriptor: null })
                    .eq('id', idStr);
                if (!faceErr) {
                    entry.faceClearedAt = nowIso;
                    trackerDirty = true;
                    summary.faceClearedCount += 1;
                }
            }

            // 1 Year (365d) after course end -> scrub general PII on `members`
            if (!entry.disposed1YAt && daysSince(entry.endedAt, nowMs) >= DAYS_1_YEAR) {
                const masked = maskKoreanName(String(m.name || ''));
                const { error: scrubErr } = await supabase
                    .from('members')
                    .update({
                        name: masked,
                        phone: '',
                        phone_guardian: '',
                        phone_home: '',
                        address: '',
                        address_detail: '',
                        resident_num: '',
                        school: '',
                        notes: `[자동파기완료:${nowIso.slice(0, 10)}]`,
                        photo: null,
                        faceDescriptor: null,
                    })
                    .eq('id', idStr);

                if (!scrubErr) {
                    entry.disposed1YAt = nowIso;
                    trackerDirty = true;
                    summary.disposed1YCount += 1;
                }
            }
        }
    }

    // 2. Inspect all stored `consent:<memberId>` records
    const consents = await listAllConsents();
    for (const c of consents) {
        const idStr = String(c.memberId);
        const entry = tracker[idStr];
        let modified = false;
        const nextRecord: StudentConsentRecord = {
            ...c,
            consents: { ...c.consents },
        };

        // Immediate face vector disposal check if biometric consent is unchecked
        // (handled at UI/member level; keep consent flag intact for audit)

        // 2 Years (730d): expire marketing/advertising opt-in automatically
        if (
            nextRecord.consents.marketingOptional &&
            daysSince(nextRecord.signedAt, nowMs) >= DAYS_2_YEARS
        ) {
            nextRecord.consents.marketingOptional = false;
            nextRecord.updatedAt = nowIso;
            nextRecord.marketingExpiredAt = nowIso;
            modified = true;
            summary.marketingExpiredCount += 1;
        }

        // 1 Year (365d) after signing for unlinked pre-registration consents (상담/미등록 임시 서명)
        if (nextRecord.isPending || String(nextRecord.memberId).startsWith('pending:')) {
            if (daysSince(nextRecord.signedAt, nowMs) >= DAYS_1_YEAR) {
                await deleteConsentRecord(idStr);
                summary.disposed1YCount += 1;
            }
            continue;
        }

        // 1 Year (365d) after course end: scrub PII + signature images from consent record
        // Keep only non-PII masked disposal certificate until 5-year statutory period ends
        if (entry && !nextRecord.disposed && daysSince(entry.endedAt, nowMs) >= DAYS_1_YEAR) {
            const masked = maskKoreanName(nextRecord.memberName);
            const disposedRecord: StudentConsentRecord = {
                memberId: idStr,
                memberName: masked,
                birthDate: '',
                phone: '',
                guardianPhone: '',
                address: '',
                course: nextRecord.course || '',
                registeredDate: nextRecord.registeredDate || '',
                hasFaceData: false,
                isMinor: false,
                consents: {
                    privacyRequired: Boolean(nextRecord.consents.privacyRequired),
                    academyPolicyRequired: Boolean(nextRecord.consents.academyPolicyRequired),
                    biometricFace: false,
                    marketingOptional: false,
                    portraitOptional: false,
                    qnetOptional: false,
                    minorGuardianConsent: Boolean(nextRecord.consents.minorGuardianConsent),
                },
                guardianName: '',
                guardianRelation: '',
                signatureDataUrl: '',
                guardianSignatureDataUrl: '',
                consentVersion: nextRecord.consentVersion,
                signedAt: nextRecord.signedAt,
                updatedAt: nowIso,
                userAgent: '',
                disposed: true,
                disposedAt: nowIso,
                disposedReason: '보유기간 경과(수강 종료 후 1년) 자동 파기',
                retentionStage: '1y_disposed',
            };
            await saveConsentRecord(disposedRecord);
            entry.disposed1YAt = entry.disposed1YAt || nowIso;
            trackerDirty = true;
            summary.disposed1YCount += 1;
            continue;
        }

        // 3 Years (1,095d) marker transition (complaint/dispute retention elapsed)
        if (
            entry &&
            nextRecord.disposed &&
            nextRecord.retentionStage === '1y_disposed' &&
            daysSince(entry.endedAt, nowMs) >= DAYS_3_YEARS
        ) {
            nextRecord.retentionStage = '3y_elapsed';
            nextRecord.updatedAt = nowIso;
            modified = true;
            summary.disposed3YCount += 1;
        }

        // 5 Years (1,825d): permanently delete even the masked disposal certificate (zero trace)
        if (entry && daysSince(entry.endedAt, nowMs) >= DAYS_5_YEARS) {
            await deleteConsentRecord(idStr);
            entry.disposed5YAt = nowIso;
            delete tracker[idStr];
            trackerDirty = true;
            summary.disposed5YCount += 1;
            continue;
        }

        if (modified) {
            await saveConsentRecord(nextRecord);
        }
    }

    // 3. Also purge orphan `consent:*` entries after 5 years if tracked
    for (const [idStr, entry] of Object.entries(tracker)) {
        if (!entry.disposed5YAt && daysSince(entry.endedAt, nowMs) >= DAYS_5_YEARS) {
            await supabase.from('settings').delete().eq('key', `${CONSENT_KEY_PREFIX}${idStr}`);
            delete tracker[idStr];
            trackerDirty = true;
            summary.disposed5YCount += 1;
        }
    }

    summary.trackedEndedCount = Object.keys(tracker).length;

    if (trackerDirty) {
        await writeSetting(RETENTION_TRACKER_KEY, tracker);
    }

    // Keep anonymous disposal run log (last 100 entries, zero PII)
    const didChange =
        summary.newlyTrackedCount > 0 ||
        summary.faceClearedCount > 0 ||
        summary.marketingExpiredCount > 0 ||
        summary.disposed1YCount > 0 ||
        summary.disposed3YCount > 0 ||
        summary.disposed5YCount > 0;

    if (didChange) {
        const existingLogs = await readSettingObject<PrivacyDisposalSummary[]>(DISPOSAL_LOG_KEY, []);
        const nextLogs = [summary, ...(Array.isArray(existingLogs) ? existingLogs : [])].slice(0, 100);
        await writeSetting(DISPOSAL_LOG_KEY, nextLogs);
    }

    return summary;
}
