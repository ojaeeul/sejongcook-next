'use client';

import { useEffect, useState } from 'react';
import { X, Search, Check, Image as ImageIcon } from 'lucide-react';

export interface GalleryPhoto {
    id: string | number;
    name?: string;
    url?: string;
    path?: string;
    date?: string;
}

interface GalleryPickerModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSelect: (photo: { url: string; name: string }) => void;
}

export default function GalleryPickerModal({
    isOpen,
    onClose,
    onSelect,
}: GalleryPickerModalProps) {
    const [photos, setPhotos] = useState<GalleryPhoto[]>([]);
    const [fetchDone, setFetchDone] = useState(false);
    const [query, setQuery] = useState('');
    const [addedIds, setAddedIds] = useState<Record<string, boolean>>({});
    const [keepOpen, setKeepOpen] = useState(false);

    useEffect(() => {
        if (!isOpen) return;
        let active = true;
        fetch('/api/admin/data/gallery?_t=' + Date.now(), { cache: 'no-store' })
            .then((res) => (res.ok ? res.json() : []))
            .then((data) => {
                if (active && Array.isArray(data)) {
                    setPhotos(data.filter((item) => item && (item.url || item.path)));
                }
            })
            .catch((err) => {
                console.error('Failed to load gallery photos:', err);
                if (active) setPhotos([]);
            })
            .finally(() => {
                if (active) setFetchDone(true);
            });
        return () => {
            active = false;
        };
    }, [isOpen]);

    if (!isOpen) return null;
    const loading = !fetchDone;

    const normalizedQuery = query.trim().toLowerCase();
    const filtered = normalizedQuery
        ? photos.filter((p) => {
              const name = (p.name || '').toLowerCase();
              const url = (p.url || p.path || '').toLowerCase();
              return name.includes(normalizedQuery) || url.includes(normalizedQuery);
          })
        : photos;

    const handlePick = (photo: GalleryPhoto) => {
        const src = photo.url || photo.path || '';
        if (!src) return;
        const label = photo.name || '갤러리 이미지';
        onSelect({ url: src, name: label });
        const key = String(photo.id || src);
        setAddedIds((prev) => ({ ...prev, [key]: true }));
        if (!keepOpen) {
            onClose();
        }
    };

    return (
        <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
            onClick={onClose}
        >
            <div
                className="flex max-h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
                    <div className="flex items-center gap-2.5">
                        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
                            <ImageIcon size={20} />
                        </div>
                        <div>
                            <h3 className="text-lg font-bold text-gray-900">갤러리 사진 선택</h3>
                            <p className="text-xs text-gray-500">
                                사진을 클릭하면 본문에 바로 삽입됩니다. (총 {filtered.length}장)
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700 transition-colors cursor-pointer"
                        title="닫기"
                    >
                        <X size={20} />
                    </button>
                </div>

                {/* Search + Multi-pick option */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 bg-gray-50/70 px-6 py-3">
                    <div className="relative flex-1">
                        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input
                            type="text"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="사진 이름 검색 (예: 취미요리, 팝업, 복어, 제과...)"
                            className="w-full rounded-lg border border-gray-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-200"
                        />
                    </div>
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-gray-700 cursor-pointer select-none whitespace-nowrap">
                        <input
                            type="checkbox"
                            checked={keepOpen}
                            onChange={(e) => setKeepOpen(e.target.checked)}
                            className="h-4 w-4 accent-amber-500 cursor-pointer"
                        />
                        여러 장 연속 선택 (창 유지)
                    </label>
                </div>

                {/* Grid */}
                <div className="flex-1 overflow-y-auto p-5">
                    {loading ? (
                        <div className="py-16 text-center text-sm text-gray-500">
                            갤러리 사진을 불러오는 중입니다...
                        </div>
                    ) : filtered.length === 0 ? (
                        <div className="py-16 text-center text-sm text-gray-500">
                            표시할 갤러리 사진이 없습니다.
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
                            {filtered.map((photo) => {
                                const src = photo.url || photo.path || '';
                                const key = String(photo.id || src);
                                const isAdded = Boolean(addedIds[key]);
                                return (
                                    <button
                                        key={key}
                                        type="button"
                                        onClick={() => handlePick(photo)}
                                        className={`group relative flex flex-col overflow-hidden rounded-xl border text-left transition-all cursor-pointer ${
                                            isAdded
                                                ? 'border-emerald-500 ring-2 ring-emerald-200'
                                                : 'border-gray-200 hover:border-amber-400 hover:shadow-md'
                                        }`}
                                    >
                                        <div className="relative aspect-square w-full overflow-hidden bg-gray-100">
                                            {/* eslint-disable-next-line @next/next/no-img-element */}
                                            <img
                                                src={src}
                                                alt={photo.name || '갤러리 사진'}
                                                loading="lazy"
                                                className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                                            />
                                            {isAdded && (
                                                <div className="absolute inset-0 flex items-center justify-center bg-emerald-600/50 text-white">
                                                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-1 text-xs font-bold shadow">
                                                        <Check size={14} /> 삽입됨
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                        <div className="truncate bg-white px-2.5 py-2 text-xs font-medium text-gray-700">
                                            {photo.name || '이름 없음'}
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="flex items-center justify-end border-t border-gray-100 bg-gray-50 px-6 py-3">
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-lg bg-gray-800 px-5 py-2 text-sm font-bold text-white hover:bg-gray-900 transition-colors cursor-pointer"
                    >
                        닫기
                    </button>
                </div>
            </div>
        </div>
    );
}
