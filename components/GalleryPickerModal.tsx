'use client';

import { useEffect, useState } from 'react';
import { X, Search, Check, Image as ImageIcon } from 'lucide-react';

export interface GalleryPhoto {
    id: string;
    name: string;
    url: string;
    source: 'baking' | 'cooking' | 'dessert' | 'home';
}

interface GalleryPickerModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSelect: (photo: { url: string; name: string }) => void;
}

type TabKey = 'all' | 'baking' | 'dessert' | 'cooking' | 'home';

function extractImagesFromHtml(html?: string): string[] {
    if (!html) return [];
    const results: string[] = [];
    const regex = /<img[^>]+src=["']([^"']+)["']/gi;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(html)) !== null) {
        if (match[1]) results.push(match[1]);
    }
    return results;
}

interface RawPost {
    id?: string | number;
    title?: string;
    content?: string;
    thumbnail?: string;
    name?: string;
    url?: string;
    path?: string;
}

function collectFromPosts(
    posts: unknown,
    source: 'baking' | 'cooking' | 'dessert'
): GalleryPhoto[] {
    if (!Array.isArray(posts)) return [];
    const out: GalleryPhoto[] = [];
    for (const raw of posts as RawPost[]) {
        const urls = new Set<string>();
        if (raw.thumbnail) urls.add(raw.thumbnail);
        for (const u of extractImagesFromHtml(raw.content)) {
            urls.add(u);
        }
        let idx = 0;
        for (const url of urls) {
            out.push({
                id: `${source}-${raw.id ?? 'x'}-${idx++}-${url}`,
                name: raw.title || raw.name || '갤러리 이미지',
                url,
                source,
            });
        }
    }
    return out;
}

function collectFromHomeGallery(items: unknown): GalleryPhoto[] {
    if (!Array.isArray(items)) return [];
    const out: GalleryPhoto[] = [];
    for (const raw of items as RawPost[]) {
        const url = raw?.url || raw?.path || '';
        if (!url) continue;
        out.push({
            id: `home-${raw.id ?? url}`,
            name: raw.name || raw.title || '홈페이지 갤러리',
            url,
            source: 'home',
        });
    }
    return out;
}

export default function GalleryPickerModal({
    isOpen,
    onClose,
    onSelect,
}: GalleryPickerModalProps) {
    const [photos, setPhotos] = useState<GalleryPhoto[]>([]);
    const [fetchDone, setFetchDone] = useState(false);
    const [activeTab, setActiveTab] = useState<TabKey>('all');
    const [query, setQuery] = useState('');
    const [addedIds, setAddedIds] = useState<Record<string, boolean>>({});
    const [keepOpen, setKeepOpen] = useState(false);

    useEffect(() => {
        if (!isOpen) return;
        let active = true;
        const t = Date.now();

        const safeJson = async (endpoint: string) => {
            try {
                const res = await fetch(`${endpoint}?_t=${t}`, { cache: 'no-store' });
                if (!res.ok) return [];
                return await res.json();
            } catch {
                return [];
            }
        };

        Promise.all([
            safeJson('/api/admin/data/baking'),
            safeJson('/api/admin/data/dessert'),
            safeJson('/api/admin/data/cake'),
            safeJson('/api/admin/data/cooking'),
            safeJson('/api/admin/data/gallery'),
        ])
            .then(([baking, dessert, cake, cooking, gallery]) => {
                if (!active) return;
                const combined: GalleryPhoto[] = [
                    ...collectFromPosts(baking, 'baking'),
                    ...collectFromPosts(dessert, 'dessert'),
                    ...collectFromPosts(cake, 'dessert'),
                    ...collectFromPosts(cooking, 'cooking'),
                    ...collectFromHomeGallery(gallery),
                ];
                // Deduplicate identical URLs while preserving the most specific source first
                const seen = new Set<string>();
                const deduped: GalleryPhoto[] = [];
                for (const item of combined) {
                    if (seen.has(item.url)) continue;
                    seen.add(item.url);
                    deduped.push(item);
                }
                setPhotos(deduped);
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

    const counts: Record<TabKey, number> = {
        all: photos.length,
        baking: photos.filter((p) => p.source === 'baking').length,
        dessert: photos.filter((p) => p.source === 'dessert').length,
        cooking: photos.filter((p) => p.source === 'cooking').length,
        home: photos.filter((p) => p.source === 'home').length,
    };

    const tabFiltered = activeTab === 'all' ? photos : photos.filter((p) => p.source === activeTab);
    const normalizedQuery = query.trim().toLowerCase();
    const filtered = normalizedQuery
        ? tabFiltered.filter(
              (p) =>
                  p.name.toLowerCase().includes(normalizedQuery) ||
                  p.url.toLowerCase().includes(normalizedQuery)
          )
        : tabFiltered;

    const handlePick = (photo: GalleryPhoto) => {
        onSelect({ url: photo.url, name: photo.name });
        setAddedIds((prev) => ({ ...prev, [photo.id]: true }));
        if (!keepOpen) {
            onClose();
        }
    };

    const tabs: { key: TabKey; label: string }[] = [
        { key: 'all', label: `전체 (${counts.all})` },
        { key: 'baking', label: `제과제빵 갤러리 (${counts.baking})` },
        { key: 'dessert', label: `디저트·케이크 (${counts.dessert})` },
        { key: 'cooking', label: `조리 (${counts.cooking})` },
        { key: 'home', label: `요리·홈페이지 (${counts.home})` },
    ];

    const badgeLabel: Record<GalleryPhoto['source'], string> = {
        baking: '제과제빵',
        dessert: '디저트·케이크',
        cooking: '조리',
        home: '갤러리',
    };

    const badgeColor: Record<GalleryPhoto['source'], string> = {
        baking: 'bg-amber-700/85',
        dessert: 'bg-pink-700/85',
        cooking: 'bg-orange-700/85',
        home: 'bg-slate-700/85',
    };

    return (
        <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
            onClick={onClose}
        >
            <div
                className="flex max-h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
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
                                제과제빵 갤러리 · 디저트/케이크 · 조리 · 홈페이지 갤러리 사진을 클릭하면 본문에 바로 삽입됩니다.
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

                {/* Category Tabs */}
                <div className="flex flex-wrap items-center gap-2 border-b border-gray-100 bg-white px-6 py-3">
                    {tabs.map((tab) => (
                        <button
                            key={tab.key}
                            type="button"
                            onClick={() => setActiveTab(tab.key)}
                            className={`rounded-full px-3.5 py-1.5 text-xs font-bold border transition-colors cursor-pointer ${
                                activeTab === tab.key
                                    ? 'bg-amber-600 text-white border-amber-600'
                                    : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                            }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>

                {/* Search + Multi-pick option */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 bg-gray-50/70 px-6 py-3">
                    <div className="relative flex-1">
                        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input
                            type="text"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="사진 이름 검색 (예: 마카롱, 소보로, 취미요리, 팝업, 복어...)"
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
                            제과제빵·요리 갤러리 사진을 불러오는 중입니다...
                        </div>
                    ) : filtered.length === 0 ? (
                        <div className="py-16 text-center text-sm text-gray-500">
                            표시할 갤러리 사진이 없습니다.
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
                            {filtered.map((photo) => {
                                const isAdded = Boolean(addedIds[photo.id]);
                                return (
                                    <button
                                        key={photo.id}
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
                                                src={photo.url}
                                                alt={photo.name}
                                                loading="lazy"
                                                className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                                            />
                                            <span
                                                className={`absolute top-2 left-2 rounded px-1.5 py-0.5 text-[10px] font-bold text-white shadow ${badgeColor[photo.source]}`}
                                            >
                                                {badgeLabel[photo.source]}
                                            </span>
                                            {isAdded && (
                                                <div className="absolute inset-0 flex items-center justify-center bg-emerald-600/50 text-white">
                                                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-1 text-xs font-bold shadow">
                                                        <Check size={14} /> 삽입됨
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                        <div className="truncate bg-white px-2.5 py-2 text-xs font-medium text-gray-700">
                                            {photo.name}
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
