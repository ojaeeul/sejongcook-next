'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';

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
    const [images, setImages] = useState<GalleryItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [lightboxItem, setLightboxItem] = useState<GalleryItem | null>(null);

    useEffect(() => {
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
    }, []);

    return (
        <div>
            <div className="border-b-2 border-slate-800 pb-4 mb-6 flex flex-wrap justify-between items-end gap-2">
                <h1 className="text-2xl sm:text-3xl font-bold text-slate-800">갤러리</h1>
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
