'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, Calendar, List, MessageCircle, Sparkles } from 'lucide-react';
import PopupPosterRenderer from '@/components/PopupPosterRenderer';
import {
    fetchPreviewBoardPopups,
    getPreviewStatusLabel,
    PopupItem,
    resolvePreviewStatus,
} from '@/lib/popupPreview';

function PreviewDetailContent() {
    const searchParams = useSearchParams();
    const requestedId = searchParams.get('id');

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

    if (loading) {
        return (
            <div className="modern-container py-16 text-center text-gray-500 text-sm">
                포스터 게시물을 불러오는 중입니다...
            </div>
        );
    }

    if (popups.length === 0) {
        return (
            <div className="modern-container py-16 text-center">
                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-10 max-w-xl mx-auto">
                    <p className="text-gray-600 font-medium">현재 등록된 미리보기 포스터가 없습니다.</p>
                    <Link
                        href="/"
                        className="inline-flex items-center gap-1.5 mt-5 px-5 py-2.5 rounded-lg bg-slate-800 !text-white text-sm font-bold hover:bg-slate-900"
                        style={{ color: '#ffffff' }}
                    >
                        <ArrowLeft className="w-4 h-4" />
                        홈으로 돌아가기
                    </Link>
                </div>
            </div>
        );
    }

    const currentPopup =
        popups.find((p) => String(p.id) === String(requestedId)) || popups[0];

    const status = resolvePreviewStatus(currentPopup);
    const statusLabel = getPreviewStatusLabel(status);
    const isEnded = status === 'ended';

    const schedules = [
        currentPopup.content?.scheduleA,
        currentPopup.content?.scheduleB,
        currentPopup.content?.scheduleC,
    ].filter((s) => s && (s.label || s.period));

    const dateRange =
        currentPopup.startDate || currentPopup.endDate
            ? `${currentPopup.startDate || ''} ~ ${currentPopup.endDate || ''}`.trim()
            : '';

    return (
        <div className="modern-container py-8 md:py-12">
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 md:p-10">
                {/* Switcher Tabs across all preview poster posts in configured order */}
                <div className="flex flex-wrap items-center justify-between gap-3 pb-5 mb-6 border-b border-gray-100">
                    <div className="flex flex-wrap items-center gap-2">
                        {popups.map((item) => {
                            const isSelected = item.id === currentPopup.id;
                            return (
                                <Link
                                    key={item.id}
                                    href={`/preview/view?id=${item.id}`}
                                    className={`px-4 py-2 rounded-full text-sm font-bold transition-colors ${
                                        isSelected
                                            ? 'bg-[#f5a623] !text-white shadow-sm'
                                            : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                                    }`}
                                    style={isSelected ? { color: '#ffffff' } : undefined}
                                >
                                    {item.title}
                                </Link>
                            );
                        })}
                    </div>

                    <Link
                        href="/preview"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-gray-200 text-gray-700 text-xs font-bold hover:bg-gray-50 transition-colors"
                    >
                        <List className="w-4 h-4" />
                        포스터 전체보기
                    </Link>
                </div>

                {/* Post Header */}
                <div className="mb-8">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 text-amber-700 text-xs font-bold mb-2">
                        <Sparkles className="w-3.5 h-3.5" />
                        {currentPopup.content?.badgeText || '개강 · 모집 포스터'}
                    </div>
                    <h1 className="text-2xl md:text-3xl font-extrabold text-gray-900">
                        {currentPopup.title}
                    </h1>
                    <div className="flex flex-wrap items-center gap-2.5 text-sm text-gray-500 mt-2">
                        <span>게시 상태:</span>
                        <span
                            className={`inline-flex items-center px-3 py-0.5 rounded-full text-xs font-bold ${
                                isEnded
                                    ? 'bg-gray-200 text-gray-700'
                                    : 'bg-emerald-100 text-emerald-700'
                            }`}
                        >
                            {statusLabel}
                        </span>
                        {dateRange && (
                            <span className="inline-flex items-center gap-1 text-xs text-gray-500">
                                <Calendar className="w-3.5 h-3.5" />
                                {dateRange}
                            </span>
                        )}
                    </div>
                </div>

                {/* Poster + Details */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                    <div className="lg:col-span-6">
                        <PopupPosterRenderer popup={currentPopup} maxWidth={480} />
                    </div>

                    <div className="lg:col-span-6 flex flex-col gap-6">
                        <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-6">
                            <h2 className="text-lg font-bold text-gray-900 mb-3">
                                {currentPopup.content?.title?.replace(/\n/g, ' ') || currentPopup.title}
                            </h2>
                            {currentPopup.content?.subText && (
                                <p className="text-sm text-gray-600 mb-5 whitespace-pre-line">
                                    {currentPopup.content.subText}
                                </p>
                            )}

                            {schedules.length > 0 && (
                                <div className="space-y-3 border-t border-gray-200 pt-4">
                                    {schedules.map((sch, idx) => (
                                        <div key={idx} className="flex items-start gap-3 text-sm">
                                            <span className="min-w-[80px] font-bold text-[#0369a1] shrink-0">
                                                {sch?.label}
                                            </span>
                                            <div className="text-gray-800 space-y-0.5">
                                                {sch?.period && (
                                                    <div
                                                        className="font-bold"
                                                        dangerouslySetInnerHTML={{ __html: sch.period }}
                                                    />
                                                )}
                                                {sch?.time && (
                                                    <div
                                                        className="text-gray-600 text-xs sm:text-sm"
                                                        dangerouslySetInnerHTML={{ __html: sch.time }}
                                                    />
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}

                            <div className="mt-6 pt-4 border-t border-gray-200 text-sm text-gray-600 space-y-1">
                                <p className="font-bold text-gray-800">세종요리제과기술학원</p>
                                <p>상담 문의: 031-986-1933</p>
                                <p>위치: 경기도 김포시 김포대로 841, 6층 (사우동)</p>
                            </div>
                        </div>

                        <div className="flex flex-wrap gap-3">
                            <a
                                href="https://open.kakao.com/o/gw4q3s9h"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#FEE500] !text-[#3A1D1D] text-sm font-bold hover:bg-[#f5dc00] transition-colors border border-[#e5d000]"
                                style={{ color: '#3A1D1D' }}
                            >
                                <MessageCircle className="w-4 h-4" />
                                카카오톡상담
                            </a>
                            <Link
                                href="/inquiry"
                                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#f5a623] !text-white text-sm font-bold hover:bg-[#e09316] transition-colors"
                                style={{ color: '#ffffff' }}
                            >
                                온라인 수강 · 상담 신청
                            </Link>
                            <Link
                                href="/"
                                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-gray-300 text-gray-700 text-sm font-bold hover:bg-gray-50 transition-colors"
                            >
                                <ArrowLeft className="w-4 h-4" />
                                홈으로
                            </Link>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default function PreviewDetailPage() {
    return (
        <Suspense
            fallback={
                <div className="modern-container py-16 text-center text-gray-500 text-sm">
                    포스터 게시물을 불러오는 중입니다...
                </div>
            }
        >
            <PreviewDetailContent />
        </Suspense>
    );
}
