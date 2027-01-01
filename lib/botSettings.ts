import { promises as fs } from 'fs';
import path from 'path';
import { supabase } from '@/lib/sejongDataHandler';
import fallbackBotSettings from '@/public/data/bot_settings.json';
import {
    BotSettings,
    CoursePriceRule,
    ScheduleDocItem,
    DEFAULT_COURSE_PRICES,
    normalizeCoursePrices,
    normalizeScheduleDocs,
    resolveEffectiveCoursePrice,
    applyCoursePricesToText,
    syncPromptWithSettings,
    parsePriceDirectivesFromText,
    buildCourseAliases,
    normalizePriceText,
    detectCoursesInText,
    extractManwonDigits,
    formatManwonFromDigits,
} from '@/lib/botConfigHelpers';

export type { BotSettings, CoursePriceRule, ScheduleDocItem };
export {
    DEFAULT_COURSE_PRICES,
    normalizeCoursePrices,
    normalizeScheduleDocs,
    resolveEffectiveCoursePrice,
    applyCoursePricesToText,
    syncPromptWithSettings,
    parsePriceDirectivesFromText,
    buildCourseAliases,
    normalizePriceText,
    detectCoursesInText,
    extractManwonDigits,
    formatManwonFromDigits,
};

const BOT_SETTINGS_KEY = 'bot_settings';

export function normalizeBotSettings(raw: unknown): BotSettings {
    const obj = Array.isArray(raw) ? (raw[0] ?? {}) : (raw && typeof raw === 'object' ? raw : {});
    const data = obj as Partial<BotSettings>;
    const fallbackPrompt = (fallbackBotSettings as { systemPrompt?: string }).systemPrompt || '';
    const fallbackEnabled = typeof (fallbackBotSettings as { enabled?: boolean }).enabled === 'boolean'
        ? Boolean((fallbackBotSettings as { enabled?: boolean }).enabled)
        : true;

    return {
        enabled: typeof data.enabled === 'boolean' ? data.enabled : fallbackEnabled,
        systemPrompt: typeof data.systemPrompt === 'string' && data.systemPrompt.trim()
            ? data.systemPrompt
            : fallbackPrompt,
        scheduleDocs: normalizeScheduleDocs(data.scheduleDocs),
        coursePrices: normalizeCoursePrices(data.coursePrices),
        updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : undefined,
    };
}

export async function loadBotSettings(): Promise<BotSettings> {
    try {
        const { data, error } = await supabase
            .from('settings')
            .select('value')
            .eq('key', BOT_SETTINGS_KEY)
            .maybeSingle();

        if (!error && data?.value) {
            return normalizeBotSettings(data.value);
        }
    } catch (e) {
        console.warn('Supabase bot_settings read failed, falling back to local file:', e);
    }

    try {
        const filePath = path.join(process.cwd(), 'public', 'data', 'bot_settings.json');
        const fileContent = await fs.readFile(filePath, 'utf8');
        return normalizeBotSettings(JSON.parse(fileContent));
    } catch {
        return normalizeBotSettings(fallbackBotSettings);
    }
}

export async function saveBotSettings(settings: BotSettings): Promise<BotSettings> {
    const normalized: BotSettings = {
        ...normalizeBotSettings(settings),
        updatedAt: new Date().toISOString(),
    };

    const { error } = await supabase
        .from('settings')
        .upsert(
            { key: BOT_SETTINGS_KEY, value: normalized },
            { onConflict: 'key' }
        );

    if (error) {
        throw new Error(`Supabase settings save failed: ${error.message}`);
    }

    try {
        const filePath = path.join(process.cwd(), 'public', 'data', 'bot_settings.json');
        await fs.writeFile(filePath, JSON.stringify(normalized, null, 4), 'utf8');
    } catch {
        // Expected on read-only serverless environments (Vercel)
    }

    return normalized;
}

export function escapeHtml(str: string): string {
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

export function buildNoticeHtmlFromSchedule(doc: ScheduleDocItem): string {
    const lines = doc.aiSummary
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);

    const paragraphs = lines
        .map((line) => `<p style="margin:6px 0;line-height:1.7;">${escapeHtml(line)}</p>`)
        .join('');

    const fileLink = doc.fileUrl
        ? `<p style="margin-top:16px;"><a href="${escapeHtml(doc.fileUrl)}" target="_blank" rel="noopener noreferrer" style="color:#d97706;font-weight:bold;text-decoration:underline;">원본 일정 자료 보기</a></p>`
        : '';

    return `<div style="font-family:'Noto Sans KR',sans-serif;"><h3 style="font-size:18px;font-weight:bold;margin-bottom:12px;">${escapeHtml(doc.title)}</h3><div style="background:#fffbeb;border:1px solid #fde68a;border-radius:8px;padding:16px;">${paragraphs}${fileLink}</div><p style="margin-top:14px;color:#555;">자세한 수강·시험 안내는 학원(031-986-1933)으로 문의해 주세요.</p></div>`;
}

export function buildNoticeHtmlFromCoursePrices(coursePrices: CoursePriceRule[]): string {
    const rows = coursePrices
        .map((rule) => ({ rule, resolved: resolveEffectiveCoursePrice(rule) }))
        .filter(({ resolved }) => resolved.hasPrice)
        .map(({ rule, resolved }) => {
            const priceCell = resolved.isDiscount
                ? `<strong style="color:#dc2626;">${escapeHtml(resolved.price)}(할인가)</strong>` +
                  (resolved.regularPrice ? ` <span style="color:#9ca3af;text-decoration:line-through;font-size:12px;">${escapeHtml(resolved.regularPrice)}</span>` : '')
                : `<strong>${escapeHtml(resolved.price)}</strong>`;
            const noteCell = rule.note ? escapeHtml(rule.note) : '-';
            return `<tr><td style="border:1px solid #e5e7eb;padding:10px;font-weight:bold;">${escapeHtml(rule.courseName)}</td><td style="border:1px solid #e5e7eb;padding:10px;">${priceCell}</td><td style="border:1px solid #e5e7eb;padding:10px;color:#6b7280;">${noteCell}</td></tr>`;
        })
        .join('');

    return `<div style="font-family:'Noto Sans KR',sans-serif;"><h3 style="font-size:18px;font-weight:bold;margin-bottom:12px;">세종요리제과기술학원 수강료 및 할인 안내</h3><table style="width:100%;border-collapse:collapse;margin-bottom:16px;"><thead><tr style="background:#f9fafb;"><th style="border:1px solid #e5e7eb;padding:10px;text-align:left;">과정명</th><th style="border:1px solid #e5e7eb;padding:10px;text-align:left;">수강료</th><th style="border:1px solid #e5e7eb;padding:10px;text-align:left;">비고</th></tr></thead><tbody>${rows}</tbody></table><p style="color:#555;">수강 등록 및 상세 시간표 문의는 학원(031-986-1933)으로 연락해 주세요.</p></div>`;
}
