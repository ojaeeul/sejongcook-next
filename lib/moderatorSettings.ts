import { promises as fs } from 'fs';
import path from 'path';
import { supabase } from '@/lib/sejongDataHandler';
import fallbackModeratorSettings from '@/public/data/moderator_settings.json';

export interface ModeratorSettings {
    enabled: boolean;
    systemPrompt: string;
    blockedKeywords: string[];
    updatedAt?: string;
}

const MODERATOR_SETTINGS_KEY = 'moderator_settings';

export const DEFAULT_BLOCKED_KEYWORDS = ['바둑', '게임'];

export const DEFAULT_MODERATOR_PROMPT = `[분류 기준]
1. SEVERE (심각한 위반 - 즉시 차단 및 삭제):
   - 도박, 성매매, 불법 사이트 홍보 등 범죄/불법 내용
   - **바둑, 게임 및 이와 관련된 모든 글** (바둑, 장기, 체스, 오목, 바둑이, 포커, 온라인게임, 모바일게임, PC게임, 게임 홍보, 게임 계정, 게임머니, 게임 사이트 등)은 절대 게시 불가 (무조건 SEVERE)
   - 심한 욕설 및 특정인 비방, 혐오 조장
2. MILD (가벼운 위반):
   - **정상적인 게시판 성격에 맞지 않는 모든 글**
   - 예: "ㅋㅋ", "ㅎㅎ", "테스트", 의미없는 문자열 나열
   - 단순 일반 광고나 스팸 홍보글
3. SAFE (정상):
   - 명확한 구인, 구직, 채용 문의, 수강 후기, 질문 등 정상적인 게시글
   - **결석, 출석, 지각, 등원, 하원 등 출결 통보 및 관련 내용**

[엄격한 룰]
- 바둑, 게임과 조금이라도 관련된 글이나 홍보·잡담은 예외 없이 무조건 **SEVERE**를 출력하세요.
- 그 외 게시글 내용이 학원 및 관련 활동(수강, 취업, 면접, 질문, 출결 통보 등)과 전혀 무관하다면 **무조건 MILD**를 출력하세요.

[예시]
제목: 불법 도박장 직원 구함 -> SEVERE
제목: 바둑 같이 두실 분 / 온라인 바둑 게임 추천 -> SEVERE
제목: 최신 모바일 게임 홍보합니다 -> SEVERE
제목: ㅋㅋㅋㅋ 내용: ㅎㅎㅎㅎ -> MILD
제목: 조리사 구합니다 -> SAFE
제목: 쌤 오늘 출석못해요 -> SAFE`;

function ensureBadukGameRule(prompt: string): string {
    const base = (prompt || '').trim();
    if (!base) return DEFAULT_MODERATOR_PROMPT;
    if (base.includes('바둑') && base.includes('게임')) return base;
    return `${base}\n\n[필수 절대 금지 규칙]\n- 바둑, 게임 및 이와 관련된 모든 글(바둑·장기·온라인/모바일/PC게임, 게임 홍보·사이트·잡담 등)은 절대 올리지 못하도록 무조건 SEVERE로 분류하세요.`;
}

export function normalizeBlockedKeywords(input: unknown): string[] {
    const merged = new Set<string>(DEFAULT_BLOCKED_KEYWORDS);
    if (Array.isArray(input)) {
        for (const item of input) {
            const k = String(item || '').trim();
            if (k) merged.add(k);
        }
    } else if (typeof input === 'string') {
        for (const item of input.split(/[\n,]+/)) {
            const k = item.trim();
            if (k) merged.add(k);
        }
    }
    return Array.from(merged);
}

export function normalizeModeratorSettings(raw: unknown): ModeratorSettings {
    const obj = raw && typeof raw === 'object' ? (raw as Partial<ModeratorSettings>) : {};
    const fallbackPrompt =
        (fallbackModeratorSettings as { systemPrompt?: string }).systemPrompt || DEFAULT_MODERATOR_PROMPT;

    return {
        enabled: typeof obj.enabled === 'boolean' ? obj.enabled : true,
        systemPrompt: ensureBadukGameRule(
            typeof obj.systemPrompt === 'string' && obj.systemPrompt.trim() ? obj.systemPrompt : fallbackPrompt
        ),
        blockedKeywords: normalizeBlockedKeywords(
            obj.blockedKeywords ?? (fallbackModeratorSettings as { blockedKeywords?: string[] }).blockedKeywords
        ),
        updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : undefined,
    };
}

export async function loadModeratorSettings(): Promise<ModeratorSettings> {
    try {
        const { data, error } = await supabase
            .from('settings')
            .select('value')
            .eq('key', MODERATOR_SETTINGS_KEY)
            .maybeSingle();

        if (!error && data?.value) {
            return normalizeModeratorSettings(data.value);
        }
    } catch (e) {
        console.warn('Supabase moderator_settings read failed, falling back to local file:', e);
    }

    try {
        const filePath = path.join(process.cwd(), 'public', 'data', 'moderator_settings.json');
        const fileContent = await fs.readFile(filePath, 'utf8');
        return normalizeModeratorSettings(JSON.parse(fileContent));
    } catch {
        return normalizeModeratorSettings(fallbackModeratorSettings);
    }
}

export async function saveModeratorSettings(raw: Partial<ModeratorSettings>): Promise<ModeratorSettings> {
    const normalized: ModeratorSettings = {
        ...normalizeModeratorSettings(raw),
        updatedAt: new Date().toISOString(),
    };

    const { error } = await supabase
        .from('settings')
        .upsert(
            { key: MODERATOR_SETTINGS_KEY, value: normalized },
            { onConflict: 'key' }
        );

    if (error) {
        throw new Error(`Supabase moderator settings save failed: ${error.message}`);
    }

    try {
        const filePath = path.join(process.cwd(), 'public', 'data', 'moderator_settings.json');
        await fs.writeFile(filePath, JSON.stringify(normalized, null, 2), 'utf8');
    } catch {
        // Expected on read-only serverless environments (Vercel)
    }

    return normalized;
}
