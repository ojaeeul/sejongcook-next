'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Lock } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

interface GalleryItem {
    id: string;
    name: string;
    url: string;
    path?: string;
}

function resolveImageSrc(rawUrl: string): string {
    if (!rawUrl) return '/img/no-image.png';
    if (rawUrl.startsWith('http://') || rawUrl.startsWith('https://') || rawUrl.startsWith('/')) {
        return rawUrl;
    }
    return `/${rawUrl}`;
}

export default function GalleryPage() {
    const { isAdmin } = useAuth();
    const [images, setImages] = useState<GalleryItem[]>([]);
    const [authChecked, setAuthChecked] = useState(false);
    const [hasAdminAccess, setHasAdminAccess] = useState(false);
    const [loading, setLoading] = useState(true);
    const [lightboxItem, setLightboxItem] = useState<GalleryItem | null>(null);

    useEffect(() => {
        let mounted = true;
        const verifyAdmin = async () => {
            const localAdmin =
                isAdmin ||
                (typeof window !== 'undefined' &&
                    localStorage.getItem('adminToken') === 'sejong_admin_token');

            if (localAdmin) {
                if (mounted) {
                    setHasAdminAccess(true);
                    setAuthChecked(true);
                }
                return;
            }

            try {
                const { supabase } = await import('@/lib/supabase');
                const { data: { session } } = await supabase.auth.getSession();
                if (mounted) {
                    setHasAdminAccess(Boolean(session));
                    setAuthChecked(true);
                    if (!session) setLoading(false);
                }
            } catch {
                if (mounted) {
                    setHasAdminAccess(false);
                    setAuthChecked(true);
                    setLoading(false);
                }
            }
        };

        verifyAdmin();
        return () => {
            mounted = false;
        };
    }, [isAdmin]);

    useEffect(() => {
        if (!authChecked || !hasAdminAccess) return;
        let mounted = true;
        const loadGallery = async () => {
            try {
                const res = await fetch('/api/admin/data/gallery?_t=' + Date.now(), {
                    cache: 'no-store',
                });
                if (res.ok) {
                    const data = await res.json();
                    if (mounted && Array.isArray(data)) {
                        setImages(data);
                        return;
                    }
                }
            } catch {
                // Fall through to static fallback
            }

            try {
                const fallbackRes = await fetch('/data/gallery_data.json?_t=' + Date.now());
                const fallbackData = await fallbackRes.json();
                if (mounted && Array.isArray(fallbackData)) {
                    setImages(fallbackData);
                }
            } catch (err) {
                console.error('Failed to load gallery:', err);
            }
        };

        loadGallery().finally(() => {
            if (mounted) setLoading(false);
        });

        return () => {
            mounted = false;
        };
    }, [authChecked, hasAdminAccess]);

    if (!authChecked) {
        return <div className="py-20 text-center text-gray-500">권한을 확인하는 중입니다...</div>;
    }

    if (!hasAdminAccess) {
        return (
            <div className="py-20 px-4 text-center">
                <div className="max-w-md mx-auto rounded-2xl border border-gray-200 bg-gray-50/70 p-8">
                    <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-slate-200 text-slate-700">
                        <Lock className="h-6 w-6" />
                    </div>
                    <h1 className="text-xl font-bold text-slate-800">관리자 전용 페이지</h1>
                    <p className="mt-2 text-sm text-gray-500">
                        커뮤니티 갤러리는 관리자 로그인 후에만 열람할 수 있습니다.
                    </p>
                    <div className="mt-6 flex items-center justify-center gap-3">
                        <Link
                            href="/admin/login?from=/community/gallery"
                            className="px-4 py-2.5 rounded-lg bg-slate-800 text-white text-sm font-bold hover:bg-slate-900 transition-colors"
                        >
                            관리자 로그인
                        </Link>
                        <Link
                            href="/community/notice"
                            className="px-4 py-2.5 rounded-lg border border-gray-300 text-gray-700 text-sm font-bold hover:bg-white transition-colors"
                        >
                            공지사항으로
                        </Link>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div>
            <div className="border-b-2 border-slate-800 pb-4 mb-6 flex flex-wrap justify-between items-end gap-2">
                <div className="flex items-center gap-2.5">
                    <h1 className="text-2xl sm:text-3xl font-bold text-slate-800">갤러리</h1>
                    <span className="px-2.5 py-0.5 rounded-full bg-slate-800 text-white text-xs font-bold">
                        관리자 전용
                    </span>
                </div>
                <span className="text-sm text-gray-500">학원의 다양한 모습을 만나보세요.</span>
            </div>

            {loading ? (
                <div className="py-20 text-center text-gray-500">로딩중...</div>
            ) : images.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {images.map((img, index) => {
                        const cleanTitle = (img.name || '').replace(/\.[^/.]+$/, '');
                        const src = resolveImageSrc(img.url || img.path || '');
                        return (
                            <div
                                key={img.id || index}
                                onClick={() => setLightboxItem(img)}
                                className="group cursor-pointer bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden hover:shadow-lg transition-all duration-300"
                            >
                                <div className="relative aspect-[4/3] overflow-hidden bg-gray-100">
                                    <Image
                                        src={src}
                                        alt={cleanTitle || '갤러리 이미지'}
                                        fill
                                        draggable={false}
                                        className="object-cover transition-transform duration-500 group-hover:scale-105"
                                        sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                                    />
                                    <div className="sejong-image-shield" aria-hidden="true" />
                                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/15 transition-colors pointer-events-none" />
                                </div>
                                <div className="p-4">
                                    <p className="text-gray-800 font-medium truncate group-hover:text-amber-600 transition-colors text-sm">
                                        {cleanTitle || '이미지'}
                                    </p>
                                </div>
                            </div>
                        );
                    })}
                </div>
            ) : (
                <div className="py-20 text-center bg-gray-50 rounded-lg text-gray-500 border border-dashed border-gray-200">
                    등록된 갤러리 이미지가 없습니다.
                </div>
            )}

            {lightboxItem && (
                <div
                    className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
                    onClick={() => setLightboxItem(null)}
                >
                    <div
                        className="relative max-w-4xl w-full bg-white rounded-2xl overflow-hidden shadow-2xl p-3 sm:p-4"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="relative w-full h-[65vh] bg-gray-100 rounded-xl overflow-hidden">
                            <Image
                                src={resolveImageSrc(lightboxItem.url || lightboxItem.path || '')}
                                alt={(lightboxItem.name || '').replace(/\.[^/.]+$/, '')}
                                fill
                                draggable={false}
                                className="object-contain"
                                unoptimized
                            />
                            <div className="sejong-image-shield" aria-hidden="true" />
                        </div>
                        <div className="mt-3 flex items-center justify-between gap-3 px-1">
                            <p className="text-sm font-bold text-gray-800 truncate">
                                {(lightboxItem.name || '').replace(/\.[^/.]+$/, '')}
                            </p>
                            <button
                                onClick={() => setLightboxItem(null)}
                                className="px-4 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-bold hover:bg-slate-900"
                            >
                                닫기
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
