import { supabase } from '@/lib/sejongDataHandler';

export const CONSENT_KEY_PREFIX = 'consent:';
export const CURRENT_CONSENT_VERSION = '2027-01-v1';

export interface ConsentFlags {
    privacyRequired: boolean;
    academyPolicyRequired: boolean;
    biometricFace: boolean;
    marketingOptional: boolean;
    portraitOptional: boolean;
    minorGuardianConsent: boolean;
}

export interface StudentConsentRecord {
    memberId: string;
    memberName: string;
    birthDate: string;
    phone: string;
    guardianPhone: string;
    address: string;
    course: string;
    registeredDate: string;
    hasFaceData: boolean;
    isMinor: boolean;
    consents: ConsentFlags;
    guardianName: string;
    guardianRelation: string;
    signatureDataUrl: string;
    guardianSignatureDataUrl: string;
    consentVersion: string;
    signedAt: string;
    updatedAt: string;
    userAgent: string;
    marketingExpiredAt?: string;
    disposed?: boolean;
    disposedAt?: string;
    disposedReason?: string;
    retentionStage?: 'active' | '1y_disposed' | '3y_elapsed';
}

export type StudentConsentSummary = Omit<
    StudentConsentRecord,
    'signatureDataUrl' | 'guardianSignatureDataUrl'
> & {
    hasSignature: boolean;
    hasGuardianSignature: boolean;
};

export function toConsentSummary(record: StudentConsentRecord): StudentConsentSummary {
    const { signatureDataUrl, guardianSignatureDataUrl, ...rest } = record;
    return {
        ...rest,
        hasSignature: Boolean(signatureDataUrl),
        hasGuardianSignature: Boolean(guardianSignatureDataUrl),
    };
}

export function consentKey(memberId: string): string {
    return `${CONSENT_KEY_PREFIX}${String(memberId).trim()}`;
}

export async function getConsentByMemberId(memberId: string): Promise<StudentConsentRecord | null> {
    const { data, error } = await supabase
        .from('settings')
        .select('value')
        .eq('key', consentKey(memberId))
        .maybeSingle();

    if (error || !data?.value || typeof data.value !== 'object') {
        return null;
    }
    return data.value as StudentConsentRecord;
}

export async function listAllConsents(): Promise<StudentConsentRecord[]> {
    const { data, error } = await supabase
        .from('settings')
        .select('key, value')
        .like('key', `${CONSENT_KEY_PREFIX}%`);

    if (error) {
        console.error('listAllConsents Error:', error);
        return [];
    }

    const list: StudentConsentRecord[] = [];
    for (const row of data || []) {
        if (row?.value && typeof row.value === 'object') {
            list.push(row.value as StudentConsentRecord);
        }
    }
    list.sort((a, b) => String(b.signedAt || '').localeCompare(String(a.signedAt || '')));
    return list;
}

export async function saveConsentRecord(record: StudentConsentRecord): Promise<void> {
    const { error } = await supabase
        .from('settings')
        .upsert(
            { key: consentKey(record.memberId), value: record },
            { onConflict: 'key' }
        );
    if (error) throw error;
}

export async function deleteConsentRecord(memberId: string): Promise<void> {
    const { error } = await supabase
        .from('settings')
        .delete()
        .eq('key', consentKey(memberId));
    if (error) throw error;
}
