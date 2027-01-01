'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import CourseRecruitPopup, { CourseRecruitContent } from './templates/CourseRecruitPopup';
import CourseRecruitPopupV2 from './templates/CourseRecruitPopupV2';
import { getScheduledActivePopups } from '@/lib/popupPreview';

export interface Popup {
    id: number;
    title: string;
    type?: 'image' | 'template';
    templateId?: string;
    imageUrl?: string;
    content?: CourseRecruitContent;
    link: string;
    startDate?: string; // YYYY-MM-DD
    endDate?: string;   // YYYY-MM-DD
    isActive?: boolean;
    position: { top: number; left: number };
    size: { width: number; height: number };
}

export default function MainPopup() {
    const [popups, setPopups] = useState<Popup[]>([]);
    // Prevent hydration mismatch by waiting for mount
    const [mounted, setMounted] = useState(false);
    const [headerOffset, setHeaderOffset] = useState<number>(131);
    const pathname = usePathname();

    useEffect(() => {
        const updateHeaderOffset = () => {
            const headerEl = document.querySelector('header');
            const isDesktop = window.innerWidth >= 1024;
            if (headerEl) {
                const rect = headerEl.getBoundingClientRect();
                // Keep popup cleanly below the yellow nav bar (50px sticky on desktop)
                const minSticky = isDesktop ? 50 : 0;
                setHeaderOffset(Math.max(minSticky, Math.ceil(rect.bottom)));
            } else {
                setHeaderOffset(isDesktop ? 131 : 81);
            }
        };

        updateHeaderOffset();
        window.addEventListener('resize', updateHeaderOffset);
        window.addEventListener('scroll', updateHeaderOffset, { passive: true });
        return () => {
            window.removeEventListener('resize', updateHeaderOffset);
            window.removeEventListener('scroll', updateHeaderOffset);
        };
    }, []);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setMounted(true);
        fetch(`/api/admin/popups?t=${Date.now()}`, { cache: 'no-store' })
            .then(res => res.json())
            .then(data => {
                if (Array.isArray(data)) {
                    const scheduledPopups = getScheduledActivePopups(data as Popup[]);

                    // Then filter out ones hidden by user "don't show today"
                    const visiblePopups = scheduledPopups.filter((p: Popup) => {
                        const hiddenUntil = localStorage.getItem(`popup_hidden_${p.id}`);
                        if (hiddenUntil) {
                            const nowInfo = new Date().getTime();
                            if (nowInfo < parseInt(hiddenUntil)) {
                                return false;
                            }
                        }
                        return true;
                    });

                    // Sort popups: Image popups (like 여름방학) come first, newest image first. Template popups keep their original order.
                    const sortedPopups = visiblePopups.sort((a: Popup, b: Popup) => {
                        if (a.type === 'image' && b.type !== 'image') return -1;
                        if (a.type !== 'image' && b.type === 'image') return 1;
                        if (a.type === 'image' && b.type === 'image') return b.id - a.id;
                        return a.id - b.id;
                    });

                    setPopups(sortedPopups);
                }
            })
            .catch(err => console.error(err));
    }, []);

    const closePopup = (id: number, dontShowToday: boolean) => {
        if (dontShowToday) {
            // Set expire time to 24 hours from now
            const expireTime = new Date().getTime() + 24 * 60 * 60 * 1000;
            localStorage.setItem(`popup_hidden_${id}`, expireTime.toString());
        }
        setPopups(prev => prev.filter(p => p.id !== id));
    };

    if (!mounted || popups.length === 0 || pathname !== '/') return null;

    return (
        <>
            <style dangerouslySetInnerHTML={{__html: `
                .popup-wrapper {
                    position: fixed;
                    top: var(--popup-top-offset, 131px);
                    left: 0;
                    right: 0;
                    bottom: 0;
                    z-index: 9999;
                    pointer-events: none;
                    display: grid;
                    align-items: start;
                    justify-items: center;
                    padding: 12px 16px 16px;
                }
                .popup-container-responsive {
                    grid-area: 1 / 1;
                    pointer-events: auto;
                    position: relative !important;
                    width: min(var(--popup-width), 92vw, calc((100dvh - var(--popup-top-offset, 131px) - 28px) * var(--popup-aspect-ratio))) !important;
                    max-width: var(--popup-width) !important;
                    height: auto !important;
                    aspect-ratio: var(--popup-aspect-ratio) !important;
                    max-height: calc(100dvh - var(--popup-top-offset, 131px) - 28px) !important;
                    display: flex !important;
                    flex-direction: column !important;
                    flex-shrink: 0;
                }
                .popup-image-mode {
                    height: auto !important;
                    aspect-ratio: auto !important;
                    width: min(var(--popup-width), 92vw, calc((100dvh - var(--popup-top-offset, 131px) - 68px) * var(--popup-aspect-ratio))) !important;
                    max-width: min(var(--popup-width), 92vw, calc((100dvh - var(--popup-top-offset, 131px) - 68px) * var(--popup-aspect-ratio))) !important;
                }
            `}} />
            
            {/* Backdrop starting right below the yellow navigation bar so header stays bright and clickable */}
            <div 
                className="fixed left-0 right-0 bottom-0 z-[9998] bg-black/50 transition-opacity"
                style={{ top: `${headerOffset}px` }}
                aria-hidden="true" 
                onClick={() => {
                    if (popups.length > 0) {
                        closePopup(popups[0].id, false);
                    }
                }}
            />

            <div
                className="popup-wrapper"
                style={{ '--popup-top-offset': `${headerOffset}px` } as React.CSSProperties}
            >
                {popups.length > 0 && [popups[0]].map((popup, index) => (
                    <div
                        key={popup.id}
                        style={{
                            '--popup-width': `${popup.size.width}px`,
                            '--popup-height': `${popup.size.height}px`,
                            '--popup-aspect-ratio': popup.size.height ? popup.size.width / popup.size.height : 1,
                            boxShadow: '0 4px 25px rgba(0,0,0,0.5)',
                            backgroundColor: 'white',
                            border: '1px solid #ddd',
                            borderRadius: '8px',
                            overflow: 'hidden'
                        } as React.CSSProperties}
                        className={`popup-container-responsive popup-container ${popup.type !== 'template' ? 'popup-image-mode' : ''}`}
                    >
                    {popup.type === 'template' && popup.content ? (
                        popup.templateId === 'course_recruit_v2' ? (
                            <CourseRecruitPopupV2
                                content={popup.content}
                                onClose={(dontShowToday) => closePopup(popup.id, dontShowToday)}
                                link={popup.link}
                            />
                        ) : (
                            <CourseRecruitPopup
                                content={popup.content}
                                onClose={(dontShowToday) => closePopup(popup.id, dontShowToday)}
                                link={popup.link}
                            />
                        )
                    ) : (
                        // Fallback/Default Image Popup
                        <>
                            <div className="relative flex-1 overflow-hidden bg-white">
                                    <div 
                                        className="cursor-pointer" 
                                        onClick={() => closePopup(popup.id, false)}
                                        title="클릭하면 닫힙니다"
                                    >
                                        {popup.imageUrl ? (
                                            <Image
                                                src={popup.imageUrl}
                                                alt={popup.title}
                                                width={popup.size?.width || 500}
                                                height={popup.size?.height || 500}
                                                sizes="100vw"
                                                style={{
                                                    width: '100%',
                                                    height: 'auto',
                                                    display: 'block'
                                                }}
                                            />
                                        ) : (
                                            <div style={{ width: '100%', height: '200px', backgroundColor: '#f3f4f6', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                                <span className="text-gray-400 font-bold">이미지가 없습니다</span>
                                            </div>
                                        )}
                                    </div>
                            </div>
                            <div className="bg-gray-800 text-white text-xs p-2 flex justify-between items-center print:hidden">
                                <label className="flex items-center gap-2 cursor-pointer hover:text-gray-200">
                                    <input
                                        type="checkbox"
                                        onChange={(e) => {
                                            if (e.target.checked) {
                                                closePopup(popup.id, true);
                                            }
                                        }}
                                        className="accent-gray-500 w-4 h-4"
                                    />
                                    24시간 동안 열지 않음
                                </label>
                                <button
                                    onClick={() => closePopup(popup.id, false)}
                                    className="font-bold border px-2 py-0.5 rounded hover:bg-gray-700 transition-colors"
                                >
                                    닫기 [X]
                                </button>
                            </div>
                        </>
                    )}
                </div>
            ))}
            </div>
        </>
    );
}
