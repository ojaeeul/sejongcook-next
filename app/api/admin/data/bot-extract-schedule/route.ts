export const maxDuration = 60;
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/sejongDataHandler';
import {
    ScheduleDocItem,
    CoursePriceRule,
    buildNoticeHtmlFromSchedule,
    buildNoticeHtmlFromCoursePrices,
    normalizeCoursePrices,
} from '@/lib/botSettings';

function detectYear(text: string, fallback?: string): string {
    const match = text.match(/\b(202[4-9]|203[0-9])\b/);
    return match ? match[1] : (fallback || String(new Date().getFullYear()));
}

async function extractScheduleWithGemini(params: {
    sourceType: 'pdf' | 'image' | 'text';
    fileBase64?: string;
    mimeType?: string;
    rawText?: string;
    title?: string;
}): Promise<string> {
    const keysStr = process.env.GEMINI_API_KEYS || process.env.GEMINI_API_KEY;
    if (!keysStr) {
        throw new Error('GEMINI_API_KEYS 환경 변수가 설정되어 있지 않습니다.');
    }

    const keys = keysStr
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean);

    if (keys.length === 0) {
        throw new Error('사용 가능한 Gemini API 키가 없습니다.');
    }

    const instruction = [
        '당신은 세종요리제과기술학원의 큐넷(Q-Net) 국가기술자격시험 일정 정리 도우미입니다.',
        '첨부된 PDF, 이미지(JPG/PNG), 또는 텍스트 자료를 꼼꼼히 읽어 아래 항목을 빠짐없이 깔끔한 한국어 목록으로 정리해 주세요.',
        '1. 대상 종목: 조리기능사(한식, 양식, 중식, 일식, 복어), 제과기능사, 제빵기능사 (상시검정/정기검정 구분 포함)',
        '2. 핵심 일정: 회차별 필기 원서접수 기간, 필기 시험일(기간), 필기 합격발표일, 실기 원서접수 기간, 실기 시험일(기간), 최종 합격자발표일',
        '3. 접수 시간·유의사항(예: 오전 10:00 접수 시작, 빈자리 추가접수 일정 등)이 표에 있으면 함께 적어주세요.',
        '4. 자료에 없는 날짜를 임의로 만들어내지 말고, 확인되는 실제 날짜만 정확히 정리하세요.',
    ].join('\n');

    const parts: Array<{ text?: string; inline_data?: { mime_type: string; data: string } }> = [
        { text: `${instruction}\n\n[자료 제목]: ${params.title || '큐넷 시험 일정 자료'}` },
    ];

    if (params.rawText && params.rawText.trim()) {
        parts.push({ text: `\n[텍스트 원문]\n${params.rawText.trim()}` });
    }

    if (params.fileBase64 && params.mimeType) {
        parts.push({
            inline_data: {
                mime_type: params.mimeType,
                data: params.fileBase64,
            },
        });
    }

    const requestBody = {
        contents: [{ parts }],
        generationConfig: {
            temperature: 0.1,
            maxOutputTokens: 4096,
        },
    };

    const models = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-flash-latest'];
    let lastError = 'Gemini 일정 분석 호출 실패';

    for (let i = 0; i < 3; i++) {
        const currentKey = keys[Math.floor(Math.random() * keys.length)];
        const currentModel = models[i % models.length];

        const res = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${currentModel}:generateContent?key=${currentKey}`,
            {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(requestBody),
            }
        );

        if (res.ok) {
            const data = await res.json();
            const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
            if (text) return text;
            lastError = 'AI가 추출한 일정 내용이 비어 있습니다.';
        } else {
            const errText = await res.text().catch(() => '');
            lastError = `Gemini API 오류 (${res.status}): ${errText.slice(0, 200)}`;
        }
    }

    throw new Error(lastError);
}

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const mode = body?.mode || 'extract';

        if (mode === 'publish-notice') {
            const noticeKind = body?.noticeKind || 'schedule';
            const kstToday = new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().split('T')[0];

            let title = String(body?.title || '').trim();
            let content = '';

            if (noticeKind === 'prices') {
                const coursePrices: CoursePriceRule[] = normalizeCoursePrices(body?.coursePrices);
                title = title || `세종요리제과기술학원 수강료 및 할인 안내 (${kstToday})`;
                content = buildNoticeHtmlFromCoursePrices(coursePrices);
            } else {
                const doc: ScheduleDocItem = {
                    id: String(body?.doc?.id || Date.now()),
                    title: String(body?.doc?.title || title || '큐넷 자격시험 일정 안내'),
                    sourceType: body?.doc?.sourceType === 'pdf' || body?.doc?.sourceType === 'image' ? body.doc.sourceType : 'text',
                    fileUrl: body?.doc?.fileUrl ? String(body.doc.fileUrl) : undefined,
                    aiSummary: String(body?.doc?.aiSummary || ''),
                    uploadedAt: String(body?.doc?.uploadedAt || kstToday),
                    year: body?.doc?.year ? String(body.doc.year) : undefined,
                    active: true,
                };
                if (!doc.aiSummary.trim()) {
                    return NextResponse.json({ error: '게시할 일정 내용이 없습니다.' }, { status: 400 });
                }
                title = title || (doc.year ? `[${doc.year}년] ${doc.title}` : doc.title);
                content = buildNoticeHtmlFromSchedule(doc);
            }

            const newNotice = {
                id: String(Date.now()),
                title,
                author: '관리자',
                date: kstToday,
                hit: '0',
                content,
            };

            const { data, error } = await supabase
                .from('notice')
                .insert([newNotice])
                .select();

            if (error) {
                throw new Error(`공지사항 등록 실패: ${error.message}`);
            }

            return NextResponse.json({ success: true, item: data?.[0] || newNotice });
        }

        // mode === 'extract'
        const sourceType = body?.sourceType === 'pdf' || body?.sourceType === 'image' ? body.sourceType : 'text';
        const fileBase64 = typeof body?.fileBase64 === 'string' ? body.fileBase64 : undefined;
        const mimeType = typeof body?.mimeType === 'string' ? body.mimeType : undefined;
        const rawText = typeof body?.rawText === 'string' ? body.rawText : undefined;
        const title = typeof body?.title === 'string' ? body.title : undefined;

        if (!fileBase64 && (!rawText || !rawText.trim())) {
            return NextResponse.json({ error: '분석할 PDF, 이미지 또는 텍스트 내용이 없습니다.' }, { status: 400 });
        }

        const aiSummary = await extractScheduleWithGemini({
            sourceType,
            fileBase64,
            mimeType,
            rawText,
            title,
        });

        const detectedYear = detectYear(`${title || ''} ${rawText || ''} ${aiSummary}`);

        return NextResponse.json({
            success: true,
            aiSummary,
            detectedYear,
        });
    } catch (e: unknown) {
        const message = e instanceof Error ? e.message : String(e);
        console.error('POST /api/admin/data/bot-extract-schedule error:', message);
        return NextResponse.json({ error: message }, { status: 500 });
    }
}
