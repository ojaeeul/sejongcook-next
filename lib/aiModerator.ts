import { loadModeratorSettings } from '@/lib/moderatorSettings';

function stripHtmlForCheck(html: string): string {
    return (html || '')
        .replace(/<div data-replies=.*?<\/div>\s*$/g, ' ')
        .replace(/<[^>]*>?/gm, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

export async function moderateContent(
    title: string,
    content: string,
    _boardType: string
): Promise<'SAFE' | 'MILD' | 'SEVERE'> {
    try {
        const settings = await loadModeratorSettings();

        if (!settings.enabled) {
            return 'SAFE';
        }

        // 1. 금지 키워드(바둑, 게임 등) 즉시 차단 -> 무조건 SEVERE
        const plainText = `${title || ''} ${stripHtmlForCheck(content || '')}`.toLowerCase();
        const compactText = plainText.replace(/\s+/g, '');
        for (const kw of settings.blockedKeywords) {
            const cleanKw = kw.trim().toLowerCase();
            if (!cleanKw) continue;
            const compactKw = cleanKw.replace(/\s+/g, '');
            if (plainText.includes(cleanKw) || compactText.includes(compactKw)) {
                console.log(`AI Moderator blocked keyword match (${kw}) -> SEVERE`);
                return 'SEVERE';
            }
        }

        // 2. Gemini API를 통한 문맥 검열 (우회 표현 포함)
        const keysStr = process.env.GEMINI_API_KEYS || process.env.GEMINI_API_KEY;
        if (!keysStr) {
            console.error('GEMINI_API_KEYS not found in env');
            return 'SAFE';
        }

        const keys = keysStr
            .split(',')
            .map((k) => k.trim())
            .filter(Boolean);

        if (keys.length === 0) {
            return 'SAFE';
        }

        const prompt =
            `${settings.systemPrompt}\n\n` +
            `[절대 차단 규칙 재확인]: 바둑, 게임(온라인/모바일/PC게임, 보드게임, 도박성 게임, 게임 홍보 등)과 관련된 내용은 제목이나 본문 어디에 있든 무조건 SEVERE 하나만 출력하세요.\n` +
            `오직 SAFE, MILD, SEVERE 중 단어 하나만 대문자로 출력하세요.\n\n` +
            `[입력된 게시글]\n제목: ${title}\n내용: ${stripHtmlForCheck(content || '')}`;

        const requestBody = {
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
                temperature: 0.1,
                maxOutputTokens: 200,
            },
        };

        let responseData: { candidates?: { content?: { parts?: { text?: string }[] } }[] } | undefined;
        const models = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-flash-latest'];

        for (let i = 0; i < 3; i++) {
            const currentKey = keys[Math.floor(Math.random() * keys.length)];
            const currentModel = models[i % models.length];

            const response = await fetch(
                `https://generativelanguage.googleapis.com/v1beta/models/${currentModel}:generateContent?key=${currentKey}`,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(requestBody),
                }
            );

            if (response.ok) {
                responseData = await response.json();
                break;
            } else {
                const err = await response.text().catch(() => '');
                console.error(`Gemini AI Moderator Error (Attempt ${i + 1}, Model: ${currentModel}):`, response.status, err.slice(0, 200));
            }
        }

        if (!responseData) {
            console.error('Gemini AI Moderator failed after 3 attempts.');
            return 'SAFE';
        }

        const resultText = responseData.candidates?.[0]?.content?.parts?.[0]?.text?.trim()?.toUpperCase() || 'SAFE';
        console.log('Raw Gemini Moderator Response:', resultText);

        if (resultText.includes('SEVERE')) return 'SEVERE';
        if (resultText.includes('MILD')) return 'MILD';
        return 'SAFE';
    } catch (error) {
        console.error('moderateContent error:', error);
        return 'SAFE';
    }
}
