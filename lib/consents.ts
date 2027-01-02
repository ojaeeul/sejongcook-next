import { supabase } from '@/lib/sejongDataHandler';

export const CONSENT_KEY_PREFIX = 'consent:';
export const PENDING_MEMBER_PREFIX = 'pending:';
export const CURRENT_CONSENT_VERSION = '2027-01-v1';

export interface ConsentFlags {
    privacyRequired: boolean;
    academyPolicyRequired: boolean;
    biometricFace: boolean;
    marketingOptional: boolean;
    portraitOptional: boolean;
    qnetOptional?: boolean;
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
    isPending?: boolean;
    linkedAt?: string;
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

export interface AutoLinkMemberInput {
    id?: string | number;
    name?: string;
    resident_num?: string;
    birth_date?: string;
    phone?: string;
    phone_guardian?: string;
    address?: string;
    address_detail?: string;
    course?: string;
    registeredDate?: string;
}

export interface AutoLinkResult {
    linked: boolean;
    fromPendingId?: string;
    ambiguousCount?: number;
}

function normalizeNameForMatch(name: unknown): string {
    return String(name || '').normalize('NFC').replace(/\s+/g, '').toLowerCase();
}

function digitsOnly(val: unknown): string {
    return String(val || '').replace(/[^0-9]/g, '');
}

/**
 * Automatically matches and merges a pre-registration consent (`consent:pending:*`)
 * when a student is registered via `POST /api/sejong/members`.
 * - Priority 1: exact normalized name + matching full phone OR trailing 4 digits
 * - Priority 2: unique normalized name match when pending consent omitted phone
 * - Homonym guard: if multiple pending entries match ambiguously, do NOT guess
 */
export async function autoLinkPendingConsentForMember(
    member: AutoLinkMemberInput
): Promise<AutoLinkResult> {
    const targetId = String(member.id || '').trim();
    const targetNameNorm = normalizeNameForMatch(member.name);
    if (!targetId || !targetNameNorm) return { linked: false };

    // Do not overwrite an already-signed consent for this member
    const alreadyLinked = await getConsentByMemberId(targetId);
    if (alreadyLinked && !alreadyLinked.isPending && !alreadyLinked.disposed) {
        return { linked: false };
    }

    const { data, error } = await supabase
        .from('settings')
        .select('key, value')
        .like('key', `${CONSENT_KEY_PREFIX}${PENDING_MEMBER_PREFIX}%`);

    if (error || !Array.isArray(data) || data.length === 0) {
        return { linked: false };
    }

    const pendings: StudentConsentRecord[] = [];
    for (const row of data) {
        if (row?.value && typeof row.value === 'object') {
            pendings.push(row.value as StudentConsentRecord);
        }
    }

    const nameMatches = pendings.filter(
        (p) => normalizeNameForMatch(p.memberName) === targetNameNorm
    );
    if (nameMatches.length === 0) return { linked: false };

    const memberPhoneDigits = digitsOnly(member.phone);
    const memberGuardianDigits = digitsOnly(member.phone_guardian);

    // Priority 1: name + phone (full or last 4 digits)
    const phoneMatches = nameMatches.filter((p) => {
        const pd = digitsOnly(p.phone);
        if (pd.length < 4) return false;
        const last4 = pd.slice(-4);
        return (
            (memberPhoneDigits.length >= 4 &&
                (memberPhoneDigits === pd || memberPhoneDigits.endsWith(last4))) ||
            (memberGuardianDigits.length >= 4 &&
                (memberGuardianDigits === pd || memberGuardianDigits.endsWith(last4)))
        );
    });

    let chosen: StudentConsentRecord | null = null;
    if (phoneMatches.length === 1) {
        chosen = phoneMatches[0];
    } else if (phoneMatches.length > 1) {
        return { linked: false, ambiguousCount: phoneMatches.length };
    } else {
        // Priority 2: pending entry with NO phone given, unique by name
        const nameOnlyMatches = nameMatches.filter((p) => digitsOnly(p.phone).length < 4);
        if (nameOnlyMatches.length === 1) {
            chosen = nameOnlyMatches[0];
        } else if (nameOnlyMatches.length > 1) {
            return { linked: false, ambiguousCount: nameOnlyMatches.length };
        }
    }

    if (!chosen) return { linked: false };

    const nowIso = new Date().toISOString();
    const fullAddr = [member.address, member.address_detail].filter(Boolean).join(' ').trim();
    const merged: StudentConsentRecord = {
        ...chosen,
        memberId: targetId,
        memberName: String(member.name || chosen.memberName).trim(),
        birthDate: String(member.birth_date || member.resident_num || chosen.birthDate || '').trim(),
        phone: String(member.phone || chosen.phone || '').trim(),
        guardianPhone: String(member.phone_guardian || chosen.guardianPhone || '').trim(),
        address: fullAddr || chosen.address || '',
        course: String(member.course || chosen.course || '').trim(),
        registeredDate: String(member.registeredDate || chosen.registeredDate || '').trim(),
        isPending: false,
        linkedAt: nowIso,
        updatedAt: nowIso,
    };

    await saveConsentRecord(merged);
    await deleteConsentRecord(chosen.memberId);

    return { linked: true, fromPendingId: chosen.memberId };
}
