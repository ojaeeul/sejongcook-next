'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Calendar, ChevronRight, Sparkles } from 'lucide-react';
import PopupPosterRenderer from '@/components/PopupPosterRenderer';
import {
    fetchPreviewBoardPopups,
    getPreviewStatusLabel,
    PopupItem,
    resolvePreviewStatus,
} from '@/lib/popupPreview';

export default function PreviewBoardPage() {
    const [popups, setPopups] = useState<PopupItem[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let mounted = true;
        fetchPreviewBoardPopups().then((items) => {
            if (mounted) {
                setPopups(items);
                setLoading(false);
            }
        });
        return () => {
            mounted = false;
        };
    }, []);

    return (
        <div className="modern-container py-10 md:py-14">
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 md:p-10">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-gray-100 pb-6 mb-8">
                    <div>
                        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 text-amber-700 text-xs font-bold mb-2">
                            <Sparkles className="w-3.5 h-3.5" />
                            개강 · 모집 안내 미리보기
                        </div>
                        <h1 className="text-2xl md:text-3xl font-extrabold text-gray-900">
                            미리보기 포스터 게시판
                        </h1>
                        <p className="text-sm text-gray-500 mt-1">
                            홈페이지 팝업으로 안내된 과정별 개강 포스터를 순서대로 언제든 다시 보실 수 있습니다.
                        </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs font-semibold text-gray-500 bg-gray-100 px-3 py-1.5 rounded-full">
                            전체 {popups.length}건
                        </span>
                        <Link
                            href="/inquiry"
                            className="px-4 py-2 rounded-lg bg-[#f5a623] !text-white text-sm font-bold hover:bg-[#e09316] transition-colors"
                            style={{ color: '#ffffff' }}
                        >
                            온라인 수강 · 상담 신청
                        </Link>
                    </div>
                </div>

                {loading ? (
                    <div className="py-20 text-center text-gray-400 text-sm">
                        미리보기 포스터를 불러오는 중입니다...
                    </div>
                ) : popups.length === 0 ? (
                    <div className="py-20 text-center">
                        <p className="text-gray-500 font-medium">현재 등록된 미리보기 포스터가 없습니다.</p>
                        <Link
                            href="/"
                            className="inline-block mt-4 px-5 py-2.5 rounded-lg bg-gray-800 !text-white text-sm font-bold hover:bg-gray-900 transition-colors"
                            style={{ color: '#ffffff' }}
                        >
                            홈으로 돌아가기
                        </Link>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        {popups.map((popup) => {
                            const status = resolvePreviewStatus(popup);
                            const statusLabel = getPreviewStatusLabel(status);
                            const isEnded = status === 'ended';
                            const periodLabel =
                                popup.startDate || popup.endDate
                                    ? `${popup.startDate || ''} ~ ${popup.endDate || ''}`.trim()
                                    : '';

                            return (
                                <article
                                    key={popup.id}
                                    className="group flex flex-col rounded-2xl border border-gray-200 bg-gray-50/50 p-5 hover:border-amber-300 hover:bg-white hover:shadow-md transition-all"
                                >
                                    <Link
                                        href={`/preview/view?id=${popup.id}`}
                                        className="block w-full"
                                    >
                                        <PopupPosterRenderer popup={popup} maxWidth={420} />
                                    </Link>

                                    <div className="mt-5 flex items-center justify-between gap-3">
                                        <div className="min-w-0">
                                            <Link
                                                href={`/preview/view?id=${popup.id}`}
                                                className="flex items-center gap-2 text-lg font-extrabold text-gray-900 group-hover:text-[#d97706] transition-colors min-w-0"
                                            >
                                                <span
                                                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold border flex-shrink-0 ${
                                                        isEnded
                                                            ? 'bg-gray-100 text-gray-500 border-gray-300'
                                                            : 'bg-emerald-50 text-emerald-700 border-emerald-300'
                                                    }`}
                                                >
                                                    {statusLabel}
                                                </span>
                                                <span className={`truncate ${isEnded ? 'text-gray-400' : ''}`}>
                                                    {popup.title}
                                                </span>
                                            </Link>
                                            {periodLabel && (
                                                <div className="flex flex-wrap items-center gap-2 mt-1.5">
                                                    <span className="inline-flex items-center gap-1 text-xs text-gray-500">
                                                        <Calendar className="w-3.5 h-3.5" />
                                                        {periodLabel}
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                        <Link
                                            href={`/preview/view?id=${popup.id}`}
                                            className="inline-flex items-center gap-1 px-4 py-2 rounded-lg bg-slate-800 !text-white text-xs font-bold hover:bg-slate-900 transition-colors shrink-0"
                                            style={{ color: '#ffffff' }}
                                        >
                                            포스터 보기
                                            <ChevronRight className="w-3.5 h-3.5" />
                                        </Link>
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
}
