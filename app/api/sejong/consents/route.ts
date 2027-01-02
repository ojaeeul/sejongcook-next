export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import {
    CURRENT_CONSENT_VERSION,
    deleteConsentRecord,
    getConsentByMemberId,
    listAllConsents,
    PENDING_MEMBER_PREFIX,
    saveConsentRecord,
    StudentConsentRecord,
    toConsentSummary,
} from '@/lib/consents';

export async function GET(req: NextRequest) {
    try {
        const { searchParams } = new URL(req.url);
        const memberId = searchParams.get('memberId')?.trim();
        const summary = searchParams.get('summary') === 'true';

        if (memberId) {
            const consent = await getConsentByMemberId(memberId);
            return NextResponse.json({ consent });
        }

        const consents = await listAllConsents();
        if (summary) {
            return NextResponse.json({ consents: consents.map(toConsentSummary) });
        }
        return NextResponse.json({ consents });
    } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : 'Server error';
        console.error('GET /api/sejong/consents Error:', e);
        return NextResponse.json({ error: msg }, { status: 500 });
    }
}

export async function POST(req: NextRequest) {
    try {
        const body = (await req.json()) as Partial<StudentConsentRecord>;
        const isPending =
            Boolean(body.isPending) ||
            String(body.memberId || '').startsWith(PENDING_MEMBER_PREFIX);
        const memberId = isPending
            ? (String(body.memberId || '').startsWith(PENDING_MEMBER_PREFIX)
                ? String(body.memberId).trim()
                : `${PENDING_MEMBER_PREFIX}${Date.now()}`)
            : String(body.memberId || '').trim();
        const memberName = String(body.memberName || '').trim();

        if (!memberId || !memberName) {
            return NextResponse.json(
                { error: '수강생 성명이 필요합니다.' },
                { status: 400 }
            );
        }

        const consents = body.consents || {
            privacyRequired: false,
            academyPolicyRequired: false,
            biometricFace: false,
            marketingOptional: false,
            portraitOptional: false,
            qnetOptional: false,
            minorGuardianConsent: false,
        };

        if (!consents.privacyRequired || !consents.academyPolicyRequired) {
            return NextResponse.json(
                { error: '필수 동의 항목에 모두 체크해 주세요.' },
                { status: 400 }
            );
        }

        const signatureDataUrl = String(body.signatureDataUrl || '');
        if (!signatureDataUrl.startsWith('data:image/')) {
            return NextResponse.json(
                { error: '수강생 전자서명이 필요합니다.' },
                { status: 400 }
            );
        }

        if (signatureDataUrl.length > 400_000) {
            return NextResponse.json(
                { error: '서명 이미지 용량이 너무 큽니다. 다시 서명해 주세요.' },
                { status: 400 }
            );
        }

        const isMinor = Boolean(body.isMinor);
        const guardianName = String(body.guardianName || '').trim();
        const guardianRelation = String(body.guardianRelation || '').trim();
        const guardianSignatureDataUrl = String(body.guardianSignatureDataUrl || '');

        if (isMinor) {
            if (!consents.minorGuardianConsent || !guardianName || !guardianSignatureDataUrl.startsWith('data:image/')) {
                return NextResponse.json(
                    { error: '만 14세 미만 수강생은 법정대리인(보호자) 성명·동의·서명이 필요합니다.' },
                    { status: 400 }
                );
            }
        }

        const existing = await getConsentByMemberId(memberId);
        const nowIso = new Date().toISOString();
        const userAgent = req.headers.get('user-agent')?.slice(0, 240) || '';

        const record: StudentConsentRecord = {
            memberId,
            memberName,
            birthDate: String(body.birthDate || '').trim(),
            phone: String(body.phone || '').trim(),
            guardianPhone: String(body.guardianPhone || '').trim(),
            address: String(body.address || '').trim(),
            course: String(body.course || '').trim(),
            registeredDate: String(body.registeredDate || '').trim(),
            hasFaceData: Boolean(body.hasFaceData),
            isMinor,
            consents: {
                privacyRequired: Boolean(consents.privacyRequired),
                academyPolicyRequired: Boolean(consents.academyPolicyRequired),
                biometricFace: Boolean(consents.biometricFace),
                marketingOptional: Boolean(consents.marketingOptional),
                portraitOptional: Boolean(consents.portraitOptional),
                qnetOptional: Boolean(consents.qnetOptional),
                minorGuardianConsent: isMinor ? Boolean(consents.minorGuardianConsent) : false,
            },
            guardianName,
            guardianRelation,
            signatureDataUrl,
            guardianSignatureDataUrl: isMinor ? guardianSignatureDataUrl : '',
            consentVersion: CURRENT_CONSENT_VERSION,
            signedAt: existing?.signedAt || nowIso,
            updatedAt: nowIso,
            userAgent,
            isPending,
        };

        await saveConsentRecord(record);
        return NextResponse.json({ success: true, consent: record });
    } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : 'Server error';
        console.error('POST /api/sejong/consents Error:', e);
        return NextResponse.json({ error: msg }, { status: 500 });
    }
}

export async function DELETE(req: NextRequest) {
    try {
        const { searchParams } = new URL(req.url);
        const memberId = searchParams.get('memberId')?.trim();
        if (!memberId) {
            return NextResponse.json({ error: 'Missing memberId' }, { status: 400 });
        }
        await deleteConsentRecord(memberId);
        return NextResponse.json({ success: true });
    } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : 'Server error';
        console.error('DELETE /api/sejong/consents Error:', e);
        return NextResponse.json({ error: msg }, { status: 500 });
    }
}
