'use client';

import { useState, useEffect, useRef } from 'react';
import {
    Save,
    Bot,
    Upload,
    FileText,
    Image as ImageIcon,
    Trash2,
    Plus,
    Sparkles,
    Send,
    Tag,
    Calendar,
    CheckCircle2,
    AlertCircle,
    ExternalLink,
} from 'lucide-react';
import {
    ScheduleDocItem,
    CoursePriceRule,
    DEFAULT_COURSE_PRICES,
    buildCourseAliases,
    resolveEffectiveCoursePrice,
    parsePriceDirectivesFromText,
    syncPromptWithSettings,
    extractManwonDigits,
    formatManwonFromDigits,
} from '@/lib/botConfigHelpers';

function fileToBase64(file: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            const result = String(reader.result || '');
            const idx = result.indexOf(',');
            resolve(idx >= 0 ? result.slice(idx + 1) : result);
        };
        reader.onerror = () => reject(new Error('파일을 읽지 못했습니다.'));
        reader.readAsDataURL(file);
    });
}

async function compressImageIfNeeded(file: File): Promise<{ blob: File; mimeType: string }> {
    const maxDirectBytes = 2.4 * 1024 * 1024;
    if (!file.type.startsWith('image/') || file.size <= maxDirectBytes) {
        return { blob: file, mimeType: file.type || 'image/jpeg' };
    }

    const bitmap = await createImageBitmap(file);
    const maxDim = 2000;
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return { blob: file, mimeType: file.type || 'image/jpeg' };
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    const compressedBlob: Blob = await new Promise((resolve, reject) => {
        canvas.toBlob(
            (b) => (b ? resolve(b) : reject(new Error('이미지 압축 실패'))),
            'image/jpeg',
            0.85
        );
    });

    const compressedFile = new File([compressedBlob], file.name.replace(/\.[^.]+$/, '.jpg'), {
        type: 'image/jpeg',
    });
    return { blob: compressedFile, mimeType: 'image/jpeg' };
}

export default function BotSettingsPage() {
    const [enabled, setEnabled] = useState(true);
    const [systemPrompt, setSystemPrompt] = useState('');
    const [scheduleDocs, setScheduleDocs] = useState<ScheduleDocItem[]>([]);
    const [coursePrices, setCoursePrices] = useState<CoursePriceRule[]>(DEFAULT_COURSE_PRICES);
    const [applyToBoardsOnSave, setApplyToBoardsOnSave] = useState(true);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [extracting, setExtracting] = useState(false);
    const [publishingId, setPublishingId] = useState<string | null>(null);
    const [isDragging, setIsDragging] = useState(false);

    // Quick text schedule paste
    const [textDocTitle, setTextDocTitle] = useState('');
    const [textDocYear, setTextDocYear] = useState(String(new Date().getFullYear()));
    const [textDocBody, setTextDocBody] = useState('');
    const [autoPublishExtractedNotice, setAutoPublishExtractedNotice] = useState(false);

    // Quick course price text input
    const [priceInputText, setPriceInputText] = useState('');
    const [newCourseName, setNewCourseName] = useState('');

    // Feedback banner
    const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    useEffect(() => {
        const fetchSettings = async () => {
            try {
                const res = await fetch('/api/admin/data/bot-settings?_t=' + Date.now(), {
                    cache: 'no-store',
                });
                if (res.ok) {
                    const data = await res.json();
                    setEnabled(data.enabled ?? true);
                    setSystemPrompt(data.systemPrompt || '');
                    setScheduleDocs(Array.isArray(data.scheduleDocs) ? data.scheduleDocs : []);
                    setCoursePrices(
                        Array.isArray(data.coursePrices) && data.coursePrices.length > 0
                            ? data.coursePrices
                            : DEFAULT_COURSE_PRICES
                    );
                }
            } catch (err) {
                console.error('Failed to load bot settings', err);
                setFeedback({ type: 'error', message: '봇 설정을 불러오는 중 오류가 발생했습니다.' });
            } finally {
                setLoading(false);
            }
        };
        fetchSettings();
    }, []);

    const persistSettings = async (
        nextState?: {
            enabled?: boolean;
            systemPrompt?: string;
            scheduleDocs?: ScheduleDocItem[];
            coursePrices?: CoursePriceRule[];
            applyToBoards?: boolean;
        },
        customMessage?: string
    ) => {
        setSaving(true);
        try {
            const payload = {
                enabled: nextState?.enabled ?? enabled,
                systemPrompt: nextState?.systemPrompt ?? systemPrompt,
                scheduleDocs: nextState?.scheduleDocs ?? scheduleDocs,
                coursePrices: nextState?.coursePrices ?? coursePrices,
                applyToBoards: nextState?.applyToBoards ?? applyToBoardsOnSave,
                syncPrompt: true,
            };

            const res = await fetch('/api/admin/data/bot-settings', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            const data = await res.json();
            if (!res.ok) {
                throw new Error(data.details || data.error || '알 수 없는 오류');
            }

            if (data.settings) {
                setEnabled(data.settings.enabled);
                setSystemPrompt(data.settings.systemPrompt);
                setScheduleDocs(data.settings.scheduleDocs || []);
                setCoursePrices(data.settings.coursePrices || DEFAULT_COURSE_PRICES);
            }

            const noticeCount = data.boardUpdate?.noticeUpdated || 0;
            const qnaCount = data.boardUpdate?.qnaRepliesUpdated || 0;
            const boardMsg =
                noticeCount > 0 || qnaCount > 0
                    ? ` (게시판 공지 ${noticeCount}건, AI답변 ${qnaCount}건 반영됨)`
                    : '';

            setFeedback({
                type: 'success',
                message: (customMessage || '자동 봇 설정이 성공적으로 저장 및 적용되었습니다.') + boardMsg,
            });
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : '알 수 없는 오류';
            console.error(err);
            setFeedback({ type: 'error', message: `저장 실패: ${msg}` });
        } finally {
            setSaving(false);
        }
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        await persistSettings();
    };

    const publishScheduleToNotice = async (doc: ScheduleDocItem) => {
        setPublishingId(doc.id);
        try {
            const res = await fetch('/api/admin/data/bot-extract-schedule', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    mode: 'publish-notice',
                    noticeKind: 'schedule',
                    doc,
                }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || '공지사항 등록 실패');
            setFeedback({
                type: 'success',
                message: `"${doc.title}" 일정이 공지사항 게시판에 게시되었습니다.`,
            });
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : '공지사항 등록 오류';
            setFeedback({ type: 'error', message: msg });
        } finally {
            setPublishingId(null);
        }
    };

    const publishPricesToNotice = async () => {
        setPublishingId('prices');
        try {
            const res = await fetch('/api/admin/data/bot-extract-schedule', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    mode: 'publish-notice',
                    noticeKind: 'prices',
                    coursePrices,
                }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || '수강료 공지 등록 실패');
            setFeedback({
                type: 'success',
                message: '현재 설정된 과정별 수강료·할인가 표가 공지사항 게시판에 게시되었습니다.',
            });
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : '공지사항 등록 오류';
            setFeedback({ type: 'error', message: msg });
        } finally {
            setPublishingId(null);
        }
    };

    const processFiles = async (files: FileList | File[]) => {
        const list = Array.from(files);
        if (list.length === 0) return;

        setExtracting(true);
        setFeedback(null);

        try {
            let latestDocs = [...scheduleDocs];

            for (const originalFile of list) {
                const lower = originalFile.name.toLowerCase();
                const isPdf = originalFile.type === 'application/pdf' || lower.endsWith('.pdf');
                const isImage =
                    originalFile.type.startsWith('image/') ||
                    /\.(jpg|jpeg|png|webp)$/.test(lower);
                const isText =
                    originalFile.type.startsWith('text/') || lower.endsWith('.txt');

                if (!isPdf && !isImage && !isText) {
                    throw new Error(`지원하지 않는 파일 형식입니다: ${originalFile.name} (PDF, JPG/PNG, TXT만 가능)`);
                }

                if (isText) {
                    const txt = await originalFile.text();
                    const res = await fetch('/api/admin/data/bot-extract-schedule', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            mode: 'extract',
                            sourceType: 'text',
                            title: originalFile.name,
                            rawText: txt,
                        }),
                    });
                    const data = await res.json();
                    if (!res.ok) throw new Error(data.error || '텍스트 분석 실패');

                    const newDoc: ScheduleDocItem = {
                        id: `doc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                        title: originalFile.name,
                        sourceType: 'text',
                        rawText: txt,
                        aiSummary: data.aiSummary,
                        uploadedAt: new Date().toISOString().split('T')[0],
                        year: data.detectedYear,
                        active: true,
                    };
                    latestDocs = [newDoc, ...latestDocs];
                    if (autoPublishExtractedNotice) {
                        await publishScheduleToNotice(newDoc);
                    }
                    continue;
                }

                // PDF or Image
                const prepared = isImage
                    ? await compressImageIfNeeded(originalFile)
                    : { blob: originalFile, mimeType: 'application/pdf' };

                if (prepared.blob.size > 4.2 * 1024 * 1024) {
                    throw new Error(`${originalFile.name} 파일 크기가 4MB를 초과합니다. 4MB 이하로 줄여서 업로드해 주세요.`);
                }

                // Upload original file to Supabase storage for record link
                let fileUrl: string | undefined;
                try {
                    const form = new FormData();
                    form.append('file', prepared.blob);
                    const uploadRes = await fetch('/api/admin/upload', { method: 'POST', body: form });
                    if (uploadRes.ok) {
                        const uploadData = await uploadRes.json();
                        fileUrl = uploadData.url;
                    }
                } catch {
                    // Continue with AI extraction even if storage upload fails
                }

                const fileBase64 = await fileToBase64(prepared.blob);
                const extractRes = await fetch('/api/admin/data/bot-extract-schedule', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        mode: 'extract',
                        sourceType: isPdf ? 'pdf' : 'image',
                        title: originalFile.name,
                        fileBase64,
                        mimeType: prepared.mimeType,
                        fileUrl,
                    }),
                });

                const extractData = await extractRes.json();
                if (!extractRes.ok) {
                    throw new Error(extractData.error || `${originalFile.name} AI 분석 실패`);
                }

                const newDoc: ScheduleDocItem = {
                    id: `doc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                    title: originalFile.name,
                    sourceType: isPdf ? 'pdf' : 'image',
                    fileUrl,
                    aiSummary: extractData.aiSummary,
                    uploadedAt: new Date().toISOString().split('T')[0],
                    year: extractData.detectedYear,
                    active: true,
                };
                latestDocs = [newDoc, ...latestDocs];

                if (autoPublishExtractedNotice) {
                    await publishScheduleToNotice(newDoc);
                }
            }

            setScheduleDocs(latestDocs);
            await persistSettings(
                { scheduleDocs: latestDocs, applyToBoards: false },
                `큐넷 일정 자료 ${list.length}건을 AI로 분석해 반영 및 저장했습니다.`
            );
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : '업로드 및 분석 중 오류가 발생했습니다.';
            setFeedback({ type: 'error', message: msg });
        } finally {
            setExtracting(false);
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };

    const handleExtractTextSchedule = async () => {
        if (!textDocBody.trim()) {
            setFeedback({ type: 'error', message: '분석할 큐넷 시험 일정 텍스트 내용을 입력해 주세요.' });
            return;
        }
        setExtracting(true);
        setFeedback(null);
        try {
            const title = textDocTitle.trim() || `${textDocYear || new Date().getFullYear()}년 큐넷 시험 일정`;
            const res = await fetch('/api/admin/data/bot-extract-schedule', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    mode: 'extract',
                    sourceType: 'text',
                    title,
                    rawText: textDocBody,
                }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || '텍스트 AI 분석 실패');

            const newDoc: ScheduleDocItem = {
                id: `doc_${Date.now()}`,
                title,
                sourceType: 'text',
                rawText: textDocBody,
                aiSummary: data.aiSummary,
                uploadedAt: new Date().toISOString().split('T')[0],
                year: textDocYear.trim() || data.detectedYear,
                active: true,
            };

            const nextDocs = [newDoc, ...scheduleDocs];
            setScheduleDocs(nextDocs);
            setTextDocTitle('');
            setTextDocBody('');

            if (autoPublishExtractedNotice) {
                await publishScheduleToNotice(newDoc);
            }

            await persistSettings(
                { scheduleDocs: nextDocs, applyToBoards: false },
                `"${title}" 텍스트 일정을 AI로 분석해 저장했습니다.`
            );
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : '텍스트 분석 중 오류가 발생했습니다.';
            setFeedback({ type: 'error', message: msg });
        } finally {
            setExtracting(false);
        }
    };

    const handleDeleteScheduleDoc = async (docId: string) => {
        if (!confirm('이 시험 일정 자료를 삭제하시겠습니까? (지난 자료 정리 시 AI 답변에서도 즉시 제외됩니다)')) {
            return;
        }
        const nextDocs = scheduleDocs.filter((d) => d.id !== docId);
        setScheduleDocs(nextDocs);
        await persistSettings(
            { scheduleDocs: nextDocs, applyToBoards: false },
            '선택한 시험 일정 자료를 삭제하고 저장했습니다.'
        );
    };

    const handleParsePriceText = () => {
        if (!priceInputText.trim()) {
            setFeedback({ type: 'error', message: '자동 인식할 과정명·가격 문구를 입력해 주세요.' });
            return;
        }
        const { updatedRules, matchedCount, matchedSummary } = parsePriceDirectivesFromText(
            priceInputText,
            coursePrices
        );
        if (matchedCount === 0) {
            setFeedback({
                type: 'error',
                message: '인식된 과정/가격이 없습니다. 예: "한식 30만원, 양식 30만원, 한식할인 27만원"',
            });
            return;
        }
        setCoursePrices(updatedRules);
        const syncedPrompt = syncPromptWithSettings(systemPrompt, updatedRules, scheduleDocs);
        setSystemPrompt(syncedPrompt);
        setFeedback({
            type: 'success',
            message: `${matchedCount}건 자동 인식 완료 (${matchedSummary.join(', ')}). 아래 [저장 및 적용]을 누르면 실제 사이트·답변에 반영됩니다.`,
        });
    };

    const updateCourseRule = (id: string, field: 'regularPrice' | 'discountPrice' | 'note', value: string) => {
        const nextVal =
            field === 'regularPrice' || field === 'discountPrice'
                ? formatManwonFromDigits(value)
                : value;
        setCoursePrices((prev) =>
            prev.map((rule) => (rule.id === id ? { ...rule, [field]: nextVal } : rule))
        );
    };

    const handleAddCourse = () => {
        const clean = newCourseName.trim();
        if (!clean) return;
        const exists = coursePrices.some((c) => c.courseName === clean);
        if (exists) {
            setFeedback({ type: 'error', message: `"${clean}" 과정은 이미 등록되어 있습니다.` });
            return;
        }
        const newRule: CoursePriceRule = {
            id: `custom_${Date.now()}`,
            courseName: clean,
            aliases: buildCourseAliases(clean),
            regularPrice: '',
            discountPrice: '',
            note: '',
        };
        setCoursePrices((prev) => [...prev, newRule]);
        setNewCourseName('');
    };

    const handleResetOrRemoveCourse = (rule: CoursePriceRule) => {
        const isDefault = DEFAULT_COURSE_PRICES.some((d) => d.id === rule.id);
        if (isDefault) {
            setCoursePrices((prev) =>
                prev.map((r) => (r.id === rule.id ? { ...r, regularPrice: '', discountPrice: '' } : r))
            );
        } else {
            setCoursePrices((prev) => prev.filter((r) => r.id !== rule.id));
        }
    };

    if (loading) return <div className="p-10 text-center">Loading...</div>;

    return (
        <div className="max-w-5xl mx-auto py-8 px-4">
            {/* Page Header */}
            <div className="flex flex-wrap items-center justify-between gap-4 mb-6 pb-4 border-b border-gray-200">
                <div className="flex items-center gap-3">
                    <div className="p-3 bg-amber-100 rounded-lg text-amber-600">
                        <Bot size={28} />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold text-gray-800">Q&amp;A 자동 봇 &amp; 일정·수강료 AI 관리</h1>
                        <p className="text-sm text-gray-500">
                            큐넷 시험 일정(PDF/JPG/텍스트)과 과정별 수강료·할인가를 등록하면 AI 답변 및 게시판에 자동 반영됩니다.
                        </p>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={() => persistSettings()}
                    disabled={saving}
                    className="flex items-center gap-2 px-6 py-2.5 bg-amber-500 text-white font-bold rounded-lg hover:bg-amber-600 transition-colors shadow-md disabled:opacity-50"
                >
                    <Save size={18} />
                    {saving ? '저장 중...' : '저장 및 적용'}
                </button>
            </div>

            {/* Feedback Banner */}
            {feedback && (
                <div
                    className={`mb-6 p-4 rounded-lg border flex items-start gap-3 ${
                        feedback.type === 'success'
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                            : 'bg-red-50 border-red-200 text-red-900'
                    }`}
                >
                    {feedback.type === 'success' ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
                    ) : (
                        <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                    )}
                    <div className="text-sm font-medium flex-1">{feedback.message}</div>
                    <button
                        type="button"
                        onClick={() => setFeedback(null)}
                        className="text-xs text-gray-500 hover:text-gray-800"
                    >
                        닫기
                    </button>
                </div>
            )}

            <form onSubmit={handleSave} className="space-y-8">
                {/* 0. Bot Toggle + Board Propagation Option */}
                <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex flex-wrap items-center gap-6">
                        <span className="text-base font-bold text-gray-800">AI 자동 봇 사용 여부</span>
                        <div className="flex items-center gap-4">
                            <label className="flex items-center gap-2 cursor-pointer">
                                <input
                                    type="radio"
                                    name="bot_enabled"
                                    checked={enabled === true}
                                    onChange={() => setEnabled(true)}
                                    className="w-4 h-4 accent-amber-500"
                                />
                                <span className="text-gray-700 font-medium">사용함</span>
                            </label>
                            <label className="flex items-center gap-2 cursor-pointer">
                                <input
                                    type="radio"
                                    name="bot_enabled"
                                    checked={enabled === false}
                                    onChange={() => setEnabled(false)}
                                    className="w-4 h-4 accent-red-500"
                                />
                                <span className="text-gray-700 font-medium">사용 안함</span>
                            </label>
                        </div>
                    </div>

                    <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer bg-amber-50 px-3 py-2 rounded-lg border border-amber-200">
                        <input
                            type="checkbox"
                            checked={applyToBoardsOnSave}
                            onChange={(e) => setApplyToBoardsOnSave(e.target.checked)}
                            className="w-4 h-4 accent-amber-500"
                        />
                        <span className="font-medium">저장 시 기존 게시판(공지 · Q&amp;A AI답변) 가격 문구도 자동 업데이트</span>
                    </label>
                </div>

                {/* 1. Q-Net Exam Schedule Drag & Drop + Text Upload */}
                <section className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-4">
                        <div className="flex items-center gap-2">
                            <Calendar className="text-amber-600" size={22} />
                            <div>
                                <h2 className="text-lg font-bold text-gray-800">
                                    1. 큐넷 시험 일정 자료 업로드 (조리기능사 · 제과 · 제빵 필기/실기)
                                </h2>
                                <p className="text-xs text-gray-500">
                                    PDF, JPG/PNG, 텍스트 자료를 드래그 업로드하면 AI가 날짜를 읽어 Q&amp;A 답변과 공지사항에 반영합니다.
                                </p>
                            </div>
                        </div>

                        <label className="flex items-center gap-2 text-xs text-gray-600 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={autoPublishExtractedNotice}
                                onChange={(e) => setAutoPublishExtractedNotice(e.target.checked)}
                                className="w-4 h-4 accent-amber-500"
                            />
                            <span>업로드 분석 후 공지사항 게시판에도 바로 올리기</span>
                        </label>
                    </div>

                    {/* Drag & Drop Zone */}
                    <div
                        onDragOver={(e) => {
                            e.preventDefault();
                            setIsDragging(true);
                        }}
                        onDragLeave={() => setIsDragging(false)}
                        onDrop={(e) => {
                            e.preventDefault();
                            setIsDragging(false);
                            if (e.dataTransfer.files?.length) {
                                processFiles(e.dataTransfer.files);
                            }
                        }}
                        onClick={() => fileInputRef.current?.click()}
                        className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors ${
                            isDragging
                                ? 'border-amber-500 bg-amber-50'
                                : 'border-gray-300 hover:border-amber-400 hover:bg-gray-50'
                        }`}
                    >
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept=".pdf,.jpg,.jpeg,.png,.webp,.txt,application/pdf,image/*,text/plain"
                            multiple
                            className="hidden"
                            onChange={(e) => {
                                if (e.target.files?.length) {
                                    processFiles(e.target.files);
                                }
                            }}
                        />
                        <Upload className="mx-auto mb-3 text-amber-500" size={34} />
                        <p className="font-bold text-gray-700">
                            {extracting
                                ? 'AI가 자료에서 시험 일정을 읽어 정리하는 중입니다...'
                                : 'PDF, JPG/PNG, TXT 파일을 여기에 드래그하거나 클릭하여 업로드'}
                        </p>
                        <p className="text-xs text-gray-400 mt-1">
                            큐넷 발표 PDF 표나 캡처 이미지(JPG/PNG)를 올리면 조리·제과·제빵 필기/실기 날짜를 자동 인식합니다. (PDF 4MB 이하 권장)
                        </p>
                    </div>

                    {/* Text Schedule Direct Paste Box */}
                    <div className="bg-gray-50 rounded-lg border border-gray-200 p-4 space-y-3">
                        <div className="flex flex-wrap gap-2 items-center">
                            <span className="text-sm font-bold text-gray-700 flex items-center gap-1.5">
                                <FileText size={16} className="text-amber-600" />
                                텍스트 글 직접 붙여넣기:
                            </span>
                            <input
                                type="text"
                                placeholder="연도 (예: 2027)"
                                value={textDocYear}
                                onChange={(e) => setTextDocYear(e.target.value)}
                                className="w-24 px-2.5 py-1.5 text-sm border border-gray-300 rounded bg-white"
                            />
                            <input
                                type="text"
                                placeholder="자료 제목 (예: 2027년 큐넷 상시검정 일정)"
                                value={textDocTitle}
                                onChange={(e) => setTextDocTitle(e.target.value)}
                                className="flex-1 min-w-[200px] px-3 py-1.5 text-sm border border-gray-300 rounded bg-white"
                            />
                        </div>
                        <textarea
                            rows={4}
                            placeholder="큐넷 홈페이지에서 복사한 필기/실기 원서접수 및 시험 일정 텍스트를 그대로 붙여넣으세요..."
                            value={textDocBody}
                            onChange={(e) => setTextDocBody(e.target.value)}
                            className="w-full p-3 text-sm border border-gray-300 rounded bg-white focus:ring-2 focus:ring-amber-500 outline-none"
                        />
                        <div className="flex justify-end">
                            <button
                                type="button"
                                disabled={extracting}
                                onClick={handleExtractTextSchedule}
                                className="flex items-center gap-1.5 px-4 py-2 bg-slate-800 text-white text-sm font-bold rounded-lg hover:bg-slate-700 disabled:opacity-50"
                            >
                                <Sparkles size={16} />
                                {extracting ? 'AI 분석 중...' : '텍스트 AI 분석 및 일정 추가'}
                            </button>
                        </div>
                    </div>

                    {/* Uploaded Schedule Docs List */}
                    <div className="space-y-3">
                        <div className="flex items-center justify-between">
                            <h3 className="text-sm font-bold text-gray-700">
                                등록된 일정 자료 ({scheduleDocs.length}건) — 지난 자료는 삭제하거나 체크 해제로 비활성화하세요
                            </h3>
                        </div>

                        {scheduleDocs.length === 0 ? (
                            <div className="text-center py-8 bg-gray-50 rounded-lg border border-dashed border-gray-200 text-sm text-gray-500">
                                아직 등록된 큐넷 일정 자료가 없습니다. 위에서 PDF, JPG 또는 텍스트 일정을 올려주세요.
                            </div>
                        ) : (
                            <div className="space-y-4">
                                {scheduleDocs.map((doc) => (
                                    <div
                                        key={doc.id}
                                        className={`rounded-lg border p-4 space-y-3 transition-colors ${
                                            doc.active ? 'bg-amber-50/30 border-amber-200' : 'bg-gray-50 border-gray-200 opacity-70'
                                        }`}
                                    >
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-bold bg-slate-800 text-white">
                                                    {doc.sourceType === 'image' ? (
                                                        <ImageIcon size={12} />
                                                    ) : (
                                                        <FileText size={12} />
                                                    )}
                                                    {doc.sourceType.toUpperCase()}
                                                </span>
                                                {doc.year && (
                                                    <span className="px-2 py-0.5 rounded text-xs font-bold bg-amber-100 text-amber-800">
                                                        {doc.year}년
                                                    </span>
                                                )}
                                                <input
                                                    type="text"
                                                    value={doc.title}
                                                    onChange={(e) =>
                                                        setScheduleDocs((prev) =>
                                                            prev.map((d) =>
                                                                d.id === doc.id ? { ...d, title: e.target.value } : d
                                                            )
                                                        )
                                                    }
                                                    className="font-bold text-sm text-gray-800 bg-white border border-gray-200 rounded px-2 py-1 flex-1 min-w-[180px]"
                                                />
                                                <span className="text-xs text-gray-400">{doc.uploadedAt}</span>
                                                {doc.fileUrl && (
                                                    <a
                                                        href={doc.fileUrl}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline"
                                                    >
                                                        원본 <ExternalLink size={12} />
                                                    </a>
                                                )}
                                            </div>

                                            <div className="flex items-center gap-2">
                                                <label className="flex items-center gap-1.5 text-xs font-medium text-gray-700 cursor-pointer bg-white px-2.5 py-1.5 rounded border border-gray-200">
                                                    <input
                                                        type="checkbox"
                                                        checked={doc.active}
                                                        onChange={(e) =>
                                                            setScheduleDocs((prev) =>
                                                                prev.map((d) =>
                                                                    d.id === doc.id ? { ...d, active: e.target.checked } : d
                                                                )
                                                            )
                                                        }
                                                        className="accent-amber-500"
                                                    />
                                                    답변 반영
                                                </label>

                                                <button
                                                    type="button"
                                                    disabled={publishingId === doc.id}
                                                    onClick={() => publishScheduleToNotice(doc)}
                                                    className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
                                                >
                                                    <Send size={12} />
                                                    {publishingId === doc.id ? '등록 중...' : '공지사항 올리기'}
                                                </button>

                                                <button
                                                    type="button"
                                                    onClick={() => handleDeleteScheduleDoc(doc.id)}
                                                    className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold bg-red-50 text-red-600 border border-red-200 rounded hover:bg-red-100"
                                                >
                                                    <Trash2 size={12} />
                                                    삭제
                                                </button>
                                            </div>
                                        </div>

                                        <textarea
                                            rows={5}
                                            value={doc.aiSummary}
                                            onChange={(e) =>
                                                setScheduleDocs((prev) =>
                                                    prev.map((d) =>
                                                        d.id === doc.id ? { ...d, aiSummary: e.target.value } : d
                                                    )
                                                )
                                            }
                                            className="w-full p-3 text-xs font-mono leading-relaxed bg-white border border-gray-200 rounded focus:ring-2 focus:ring-amber-500 outline-none"
                                        />
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </section>

                {/* 2. Course Name Auto Recognition + Price & Discount Management */}
                <section className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-4">
                        <div className="flex items-center gap-2">
                            <Tag className="text-amber-600" size={22} />
                            <div>
                                <h2 className="text-lg font-bold text-gray-800">
                                    2. 과정별 수강료 · 할인 자동 인식 및 게시판 적용
                                </h2>
                                <p className="text-xs text-gray-500">
                                    &ldquo;기능사&rdquo;를 붙이거나 떼어도 자동 인식합니다. 할인가가 입력되면 정가보다 우선 적용되어{' '}
                                    <strong>과정명 OO만원(할인가)</strong>으로 표시되며, 가격이 비어 있으면 적용하지 않습니다.
                                </p>
                            </div>
                        </div>

                        <button
                            type="button"
                            disabled={publishingId === 'prices'}
                            onClick={publishPricesToNotice}
                            className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                        >
                            <Send size={14} />
                            {publishingId === 'prices' ? '등록 중...' : '수강료표 공지사항에 새 글 올리기'}
                        </button>
                    </div>

                    {/* Quick Text Parser */}
                    <div className="bg-amber-50/60 border border-amber-200 rounded-lg p-4 space-y-3">
                        <label className="block text-sm font-bold text-gray-800">
                            글로 한 번에 가격·할인 입력 (자동 인식)
                        </label>
                        <textarea
                            rows={3}
                            placeholder={'예:\n한식 30, 양식 30, 중식기능사 32\n한식할인 27, 제과할인 23 (만원 단위는 자동 입력됩니다)'}
                            value={priceInputText}
                            onChange={(e) => setPriceInputText(e.target.value)}
                            className="w-full p-3 text-sm border border-amber-200 rounded bg-white focus:ring-2 focus:ring-amber-500 outline-none"
                        />
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs text-gray-500">
                                지원 과정: 한식 · 양식 · 중식 · 일식 · 복어 · 복어실기 · 원데이 · 가정요리 · 취미요리 · 제과 · 제빵 (&ldquo;기능사&rdquo; 생략 가능)
                            </span>
                            <button
                                type="button"
                                onClick={handleParsePriceText}
                                className="flex items-center gap-1.5 px-4 py-2 bg-amber-600 text-white text-sm font-bold rounded-lg hover:bg-amber-700"
                            >
                                <Sparkles size={16} />
                                글에서 과정·가격 자동 인식
                            </button>
                        </div>
                    </div>

                    {/* Structured Course Prices Table */}
                    <div className="overflow-x-auto border border-gray-200 rounded-lg">
                        <table className="w-full text-sm">
                            <thead className="bg-gray-50 text-gray-700 border-b border-gray-200">
                                <tr>
                                    <th className="p-3 text-left font-bold">과정명 (자동 인식)</th>
                                    <th className="p-3 text-left font-bold">정가</th>
                                    <th className="p-3 text-left font-bold">할인가 (정가보다 우선)</th>
                                    <th className="p-3 text-left font-bold">메모</th>
                                    <th className="p-3 text-left font-bold">실제 적용 미리보기</th>
                                    <th className="p-3 text-center font-bold">관리</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {coursePrices.map((rule) => {
                                    const resolved = resolveEffectiveCoursePrice(rule);
                                    return (
                                        <tr key={rule.id} className="hover:bg-gray-50/70">
                                            <td className="p-3">
                                                <div className="font-bold text-gray-800">{rule.courseName}</div>
                                                <div className="text-[11px] text-gray-400">
                                                    {(rule.aliases || []).slice(0, 3).join(', ')}
                                                </div>
                                            </td>
                                            <td className="p-3">
                                                <div className="inline-flex items-center border border-gray-300 rounded bg-white focus-within:ring-2 focus-within:ring-amber-400">
                                                    <input
                                                        type="text"
                                                        inputMode="numeric"
                                                        pattern="[0-9]*"
                                                        placeholder="예: 30"
                                                        value={extractManwonDigits(rule.regularPrice)}
                                                        onChange={(e) =>
                                                            updateCourseRule(rule.id, 'regularPrice', e.target.value)
                                                        }
                                                        className="w-16 px-2.5 py-1.5 text-sm text-right bg-transparent outline-none"
                                                    />
                                                    <span className="pr-2.5 text-xs font-bold text-gray-500 select-none">만원</span>
                                                </div>
                                            </td>
                                            <td className="p-3">
                                                <div className="inline-flex items-center border border-red-200 rounded bg-red-50/30 focus-within:border-red-400 focus-within:ring-2 focus-within:ring-red-200">
                                                    <input
                                                        type="text"
                                                        inputMode="numeric"
                                                        pattern="[0-9]*"
                                                        placeholder="예: 27"
                                                        value={extractManwonDigits(rule.discountPrice)}
                                                        onChange={(e) =>
                                                            updateCourseRule(rule.id, 'discountPrice', e.target.value)
                                                        }
                                                        className="w-16 px-2.5 py-1.5 text-sm text-right bg-transparent outline-none"
                                                    />
                                                    <span className="pr-2.5 text-xs font-bold text-red-500 select-none">만원</span>
                                                </div>
                                            </td>
                                            <td className="p-3">
                                                <input
                                                    type="text"
                                                    placeholder="선택 메모"
                                                    value={rule.note || ''}
                                                    onChange={(e) => updateCourseRule(rule.id, 'note', e.target.value)}
                                                    className="w-28 px-2.5 py-1.5 border border-gray-200 rounded text-xs bg-white"
                                                />
                                            </td>
                                            <td className="p-3">
                                                {resolved.hasPrice ? (
                                                    resolved.isDiscount ? (
                                                        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-red-100 text-red-700">
                                                            {resolved.displayLabel}
                                                        </span>
                                                    ) : (
                                                        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                                                            {resolved.displayLabel}
                                                        </span>
                                                    )
                                                ) : (
                                                    <span className="text-xs text-gray-400">가격 없음 (미적용)</span>
                                                )}
                                            </td>
                                            <td className="p-3 text-center">
                                                <button
                                                    type="button"
                                                    onClick={() => handleResetOrRemoveCourse(rule)}
                                                    className="text-xs text-gray-500 hover:text-red-600 px-2 py-1 rounded hover:bg-red-50"
                                                >
                                                    {DEFAULT_COURSE_PRICES.some((d) => d.id === rule.id)
                                                        ? '초기화'
                                                        : '삭제'}
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>

                    {/* Add Custom Course */}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                            <input
                                type="text"
                                placeholder="새 과정명 추가 (예: 바리스타)"
                                value={newCourseName}
                                onChange={(e) => setNewCourseName(e.target.value)}
                                className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
                            />
                            <button
                                type="button"
                                onClick={handleAddCourse}
                                className="flex items-center gap-1 px-3 py-2 bg-gray-800 text-white text-sm font-bold rounded-lg hover:bg-gray-700"
                            >
                                <Plus size={16} />
                                과정 추가
                            </button>
                        </div>

                        <button
                            type="button"
                            disabled={saving}
                            onClick={() =>
                                persistSettings(
                                    { applyToBoards: true },
                                    '과정별 수강료·할인가를 지시사항과 게시판에 즉시 반영했습니다.'
                                )
                            }
                            className="flex items-center gap-2 px-5 py-2.5 bg-emerald-600 text-white text-sm font-bold rounded-lg hover:bg-emerald-700 disabled:opacity-50"
                        >
                            <Sparkles size={16} />
                            지시사항 · 게시판에 가격 즉시 반영 저장
                        </button>
                    </div>
                </section>

                {/* 3. System Prompt Textarea */}
                <section className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-4">
                    <h2 className="text-lg font-semibold text-gray-800 border-l-4 border-amber-500 pl-3">
                        3. AI 매니저 기본 지시사항 (프롬프트)
                    </h2>
                    <p className="text-sm text-gray-500">
                        AI가 고객의 질문을 읽고 참고할 학원 기본 정보와 응대 지침입니다. 저장 시 위에서 설정한 과정별 수강료·할인가와 큐넷 일정 자료가 자동으로 동기화됩니다.
                    </p>

                    <textarea
                        className="w-full p-4 border border-gray-300 rounded-lg focus:ring-2 focus:ring-amber-500 outline-none transition-all font-mono text-sm leading-relaxed"
                        rows={22}
                        value={systemPrompt}
                        onChange={(e) => setSystemPrompt(e.target.value)}
                        required
                    />

                    <div className="pt-4 border-t border-gray-100 flex items-center justify-end gap-4">
                        <button
                            type="submit"
                            disabled={saving}
                            className="flex items-center gap-2 px-8 py-3 bg-amber-500 text-white font-bold rounded-lg hover:bg-amber-600 transition-colors shadow-md disabled:opacity-50"
                        >
                            <Save size={20} />
                            {saving ? '저장 중...' : '저장 및 적용'}
                        </button>
                    </div>
                </section>
            </form>
        </div>
    );
}
