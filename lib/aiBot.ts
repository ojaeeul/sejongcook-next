import {
    loadBotSettings,
    resolveEffectiveCoursePrice,
    applyCoursePricesToText,
    detectCoursesInText,
} from '@/lib/botSettings';

export async function generateQnaResponse(
    post: { title?: string; content?: string; author?: string },
    repliesHistory: { author?: string; content?: string }[] = [],
    board: string = 'qna'
) {
    try {
        // 1. Supabase 우선으로 봇 설정 로드 (로컬 fallback 포함)
        const settings = await loadBotSettings();

        if (!settings.enabled || !settings.systemPrompt) {
            return '[AI Bot Error] Bot is disabled or systemPrompt is empty.';
        }

        // 2. 환경 변수에서 Gemini API 키 가져오기
        const keysStr = process.env.GEMINI_API_KEYS || process.env.GEMINI_API_KEY;
        if (!keysStr) {
            console.error('GEMINI_API_KEYS not found in env');
            return '[AI Bot Error] GEMINI_API_KEYS not found in Vercel environment variables.';
        }

        const keys = keysStr
            .split(',')
            .map((k) => k.trim())
            .filter(Boolean);

        if (keys.length === 0) {
            console.error('No valid Gemini API key found');
            return '[AI Bot Error] No valid Gemini API key found.';
        }

        // 3. 프롬프트 구성
        const cleanContent = (post.content || '').replace(/<div data-replies=.*?<\/div>$/g, '');
        const authorName = post.author && post.author !== '작성자' ? post.author : '수강생';
        let prompt = `사용자의 다음 질문/게시글에 친절하고 정확하게 답변해 주세요.\n\n작성자 이름: ${authorName}\n게시글 제목: ${post.title}\n게시글 내용: ${cleanContent}\n\n[강력한 호칭 통제 규칙]: 글을 쓴 사람을 부를 때 **절대로 "쌤" 또는 "선생님"이라고 부르지 마세요.** 반드시 "${authorName}님"이라고만 호칭해야 합니다!`;

        if (repliesHistory && repliesHistory.length > 0) {
            prompt += `\n\n[이전 대화 내역 (댓글)]\n`;
            repliesHistory.forEach((r) => {
                prompt += `- ${r.author}: ${r.content}\n`;
            });
            prompt += `\n위 대화 내역을 참고하여, 마지막 댓글에 대해 'AI 매니저'로서 자연스럽게 이어서 답변해 주세요.`;
            prompt += `\n\n[중복 인사 절대 금지 (매우 중요)]: 이미 답변 내역이 있는 상태이므로 "어서오세요. ‘세종요리제과기술학원’입니다..." 와 같은 학원 첫인사 멘트는 절대로 다시 사용하지 마세요. 곧바로 본론에 대한 답변만 시작해야 합니다.`;
        }

        // 4. 수강료 및 할인 규칙 주입 (할인가 우선, 가격 미설정 시 강제 미적용)
        const activePriceRules = settings.coursePrices
            .map((rule) => ({ rule, resolved: resolveEffectiveCoursePrice(rule) }))
            .filter(({ resolved }) => resolved.hasPrice);

        if (activePriceRules.length > 0) {
            prompt += `\n\n[과정별 최신 수강료 및 할인 적용 규칙 - 최우선 준수]\n` +
                `- 아래 나열된 과정의 수강료를 안내할 때는 기본 지시사항 본문의 옛 금액보다 아래 최신 금액을 반드시 우선 사용하세요.\n` +
                `- 특히 할인가가 설정된 과정은 정가 대신 할인가를 우선 안내하고 반드시 "과정명 가격(할인가)" 형식(예: 한식 27만원(할인가))으로 표시하세요.\n` +
                `- "기능사"가 붙거나 붙지 않아도(예: 한식 / 한식기능사 / 한식조리기능사) 동일 과정으로 인식하세요.\n`;

            for (const { rule, resolved } of activePriceRules) {
                const regularNote = resolved.isDiscount && resolved.regularPrice ? ` (기존 정가 ${resolved.regularPrice})` : '';
                const note = rule.note ? ` [${rule.note}]` : '';
                prompt += `- ${resolved.displayLabel}${regularNote}${note}\n`;
            }
        }

        // 4-1. 게시글/댓글에서 자동 감지된 과정명 (기능사/조리기능사 유무 무관) 강조
        const allQuestionText = [
            post.title || '',
            cleanContent,
            ...(repliesHistory || []).map((r) => r.content || ''),
        ].join('\n');
        const detectedCourses = detectCoursesInText(allQuestionText, settings.coursePrices);
        if (detectedCourses.length > 0) {
            prompt += `\n[현재 게시글/댓글에서 자동 인식된 과정]\n`;
            for (const rule of detectedCourses) {
                const resolved = resolveEffectiveCoursePrice(rule);
                if (resolved.hasPrice) {
                    prompt += `- ${rule.courseName} → 반드시 "${resolved.displayLabel}" 기준으로 안내하세요.\n`;
                } else {
                    prompt += `- ${rule.courseName} → 별도 변경 가격이 입력되지 않았으므로 기본 지시사항 기준(또는 학원 문의)으로 자연스럽게 안내하세요.\n`;
                }
            }
        }

        if (board !== 'review' && /제과|제빵/.test(allQuestionText)) {
            prompt += `\n[제과·제빵 동시 수강(통합과정) 할인 강조 지침 - 필수 반영]\n` +
                `- 제과·제빵(제과제빵) 관련 문의입니다.\n` +
                `- 제과와 제빵을 **동시에(함께) 배우시면 35만원**이며, 각각 따로 수강하는 것보다 **할인폭이 매우 크다**는 점을 답변에서 꼭 분명하게 강조해 안내하세요!\n`;
        }

        // 5. 큐넷 시험 일정 주입 (관리자 업로드 PDF/JPG/텍스트 자료 최우선, 미등록 시 목요일 자동 추정)
        const activeSchedules = settings.scheduleDocs.filter((d) => d.active && d.aiSummary.trim());
        if (activeSchedules.length > 0) {
            prompt += `\n\n[관리자 등록 최신 큐넷(Q-Net) 시험 일정 자료 - 최우선 정확 안내]\n` +
                `- 아래는 관리자가 직접 업로드한 공식 큐넷 일정 자료입니다. 조리기능사(한식·양식·중식·일식·복어) 및 제과·제빵기능사 필기/실기 일정 질문 시 아래 자료의 실제 날짜를 정확히 안내하세요.\n`;
            for (const doc of activeSchedules) {
                prompt += `\n[${doc.year ? `${doc.year}년 ` : ''}${doc.title}]\n${doc.aiSummary.trim()}\n`;
            }
        } else {
            const today = new Date();
            const kstOffset = 9 * 60 * 60 * 1000;
            const now = new Date(today.getTime() + today.getTimezoneOffset() * 60000 + kstOffset);

            const thursdays: Date[] = [];
            const daysUntilThursday = (4 - now.getDay() + 7) % 7;
            const current = new Date(now);
            current.setDate(now.getDate() + daysUntilThursday);

            for (let i = 0; i < 8; i++) {
                thursdays.push(new Date(current));
                current.setDate(current.getDate() + 7);
            }

            const format = (d: Date) => `${d.getMonth() + 1}월 ${d.getDate()}일`;
            const writtenDates = thursdays.slice(0, 4).map(format).join(', ');
            const practicalDates = thursdays
                .filter((_, idx) => idx % 2 === 0)
                .slice(0, 3)
                .map(format)
                .join(', ');

            prompt += `\n\n[오토봇 실시간 데이터 연동: 큐넷 최근 상시검정 접수 일정]\n` +
                `- 현재 시각 기준, 시스템에서 실시간 달력을 기반으로 산출된 다가오는 시험 접수 일정입니다.\n` +
                `- 다가오는 필기 원서접수일 (매주 목요일): ${writtenDates}\n` +
                `- 다가오는 실기 원서접수일 (격주 목요일): ${practicalDates}\n` +
                `- 답변 작성 시 위 산출된 O월 O일 날짜를 바탕으로 친절하게 대답하세요.`;
        }

        if (board === 'review') {
            prompt += `\n\n[수강후기(Review) 답변 가이드라인]\n` +
                `- 이 게시물은 질문(QnA)이 아니라, 학생이 작성한 '수강후기' 게시판의 글입니다.\n` +
                `- 학생이 자격증 취득에 대한 감사글을 올렸다면, 그에 맞춰 진심으로 축하하는 글과 앞으로의 취업, 창업, 또는 전문 요리/제과제빵인으로서의 경력을 진심으로 응원하는 따뜻한 내용의 답글을 달아주세요.\n` +
                `- 학원 수강을 통해 성장한 부분을 칭찬해주고, 앞으로도 세종요리제과기술학원이 든든한 지원군이 되겠다는 멘트를 꼭 포함하세요.\n` +
                `- QnA 답변의 딱딱한 매뉴얼 어투(수강료 안내 등)는 전부 빼고, 학원 원장님이나 담당 선생님이 직접 제자에게 남겨주는 것처럼 아주 친근하고, 감동적이고, 따뜻한 어투로 작성해 주세요.\n` +
                `- [호칭 주의]: 글을 쓴 수강생을 부를 때 절대로 "쌤", "선생님"이라고 부르지 마세요! 수강생을 부를 때는 반드시 "${authorName}님"이라고 불러야 합니다.`;
        }

        const requestBody = {
            system_instruction: {
                parts: [{ text: settings.systemPrompt }],
            },
            contents: [
                {
                    parts: [{ text: prompt }],
                },
            ],
            generationConfig: {
                temperature: 0.2,
                topK: 40,
                topP: 0.95,
                maxOutputTokens: 4096,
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
                console.error(`Gemini API error (Attempt ${i + 1}, Model: ${currentModel}):`, response.status, err.slice(0, 200));
            }
        }

        if (!responseData) {
            console.error('Gemini API failed after 3 attempts.');
            return '[AI Bot Error] Gemini API failed after 3 attempts.';
        }

        const replyText = responseData.candidates?.[0]?.content?.parts?.[0]?.text;

        if (replyText) {
            // Post-process reply with configured prices/discounts so prices always match exact rules
            return board === 'review'
                ? replyText
                : applyCoursePricesToText(replyText, settings.coursePrices);
        }

        return '[AI Bot Error] No replyText generated. Data: ' + JSON.stringify(responseData);
    } catch (error: unknown) {
        console.error('generateQnaResponse error:', error);
        return `[AI Bot Error] Exception: ${error instanceof Error ? error.message : String(error)}`;
    }
}
