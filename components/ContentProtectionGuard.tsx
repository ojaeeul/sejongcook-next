'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import {
    ContentProtectionSettings,
    DEFAULT_CONTENT_PROTECTION,
    fetchContentProtectionSettings,
    normalizeContentProtection,
} from '@/lib/contentProtection';

const WATERMARK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200"><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" transform="rotate(-24 160 100)" fill="rgba(15,23,42,0.06)" font-family="sans-serif" font-size="14" font-weight="700">세종요리제과기술학원 · sejongcook.co.kr</text></svg>`;
const WATERMARK_BG = `url("data:image/svg+xml;utf8,${encodeURIComponent(WATERMARK_SVG)}")`;

function isEditableTarget(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    return Boolean(target.closest('input, textarea, select, option, [contenteditable="true"]'));
}

function hasAdminToken(): boolean {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('adminToken') === 'sejong_admin_token';
}

export default function ContentProtectionGuard() {
    const pathname = usePathname();
    const { isAdmin } = useAuth();
    const [settings, setSettings] = useState<ContentProtectionSettings>(DEFAULT_CONTENT_PROTECTION);
    const [adminDetected, setAdminDetected] = useState(false);
    const [isPrivacyShieldVisible, setIsPrivacyShieldVisible] = useState(false);

    const shieldTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const flashPrivacyShield = (durationMs = 1800) => {
        setIsPrivacyShieldVisible(true);
        if (shieldTimerRef.current) clearTimeout(shieldTimerRef.current);
        shieldTimerRef.current = setTimeout(() => {
            setIsPrivacyShieldVisible(false);
        }, durationMs);
    };

    useEffect(() => {
        const syncAdminState = () => {
            setAdminDetected(isAdmin || hasAdminToken());
        };
        syncAdminState();

        window.addEventListener('auth-change', syncAdminState);
        window.addEventListener('storage', syncAdminState);
        return () => {
            window.removeEventListener('auth-change', syncAdminState);
            window.removeEventListener('storage', syncAdminState);
        };
    }, [isAdmin]);

    useEffect(() => {
        let mounted = true;

        fetchContentProtectionSettings().then((loaded) => {
            if (mounted) setSettings(loaded);
        });

        const handleUpdated = (event: Event) => {
            const customEvent = event as CustomEvent<ContentProtectionSettings>;
            if (customEvent.detail) {
                setSettings(normalizeContentProtection(customEvent.detail));
            } else {
                fetchContentProtectionSettings().then((loaded) => {
                    if (mounted) setSettings(loaded);
                });
            }
        };

        window.addEventListener('content-protection-updated', handleUpdated);
        return () => {
            mounted = false;
            window.removeEventListener('content-protection-updated', handleUpdated);
        };
    }, []);

    const isAdminRoute = Boolean(pathname?.startsWith('/admin'));
    const isProtectionActive =
        settings.enabled &&
        !isAdminRoute &&
        !(settings.allowForAdmin && (isAdmin || adminDetected));

    useEffect(() => {
        const root = document.documentElement;
        if (!isProtectionActive) {
            root.classList.remove(
                'sejong-protect-select',
                'sejong-protect-touch-callout',
                'sejong-protect-print'
            );
            return;
        }

        root.classList.toggle('sejong-protect-select', settings.blockCopyAndSelect);
        root.classList.toggle(
            'sejong-protect-touch-callout',
            settings.blockRightClick || settings.blockCopyAndSelect
        );
        root.classList.toggle('sejong-protect-print', settings.blockPrintAndCapture);

        const handleContextMenu = (e: MouseEvent) => {
            if (!settings.blockRightClick) return;
            const target = e.target;
            const isImg = target instanceof HTMLElement && Boolean(target.closest('img, picture, video'));
            if (!isImg && isEditableTarget(target)) return;
            e.preventDefault();
        };

        const handleDragStart = (e: DragEvent) => {
            if (!settings.blockRightClick && !settings.blockCopyAndSelect) return;
            if (isEditableTarget(e.target)) return;
            e.preventDefault();
        };

        const handleSelectStart = (e: Event) => {
            if (!settings.blockCopyAndSelect) return;
            if (isEditableTarget(e.target)) return;
            e.preventDefault();
        };

        const handleCopyOrCut = (e: ClipboardEvent) => {
            if (!settings.blockCopyAndSelect) return;
            if (isEditableTarget(e.target)) return;
            e.preventDefault();
        };

        const handleKeyDown = (e: KeyboardEvent) => {
            const key = e.key.toLowerCase();
            const hasCtrlOrCmd = e.ctrlKey || e.metaKey;
            const editable = isEditableTarget(e.target);

            if (settings.blockPrintAndCapture && e.key === 'PrintScreen') {
                e.preventDefault();
                navigator.clipboard?.writeText?.('').catch(() => { });
                flashPrivacyShield();
                return;
            }

            if (
                settings.blockPrintAndCapture &&
                e.metaKey &&
                e.shiftKey &&
                ['3', '4', '5', '$', '%', '#'].includes(e.key)
            ) {
                flashPrivacyShield();
                return;
            }

            if (settings.blockPrintAndCapture && hasCtrlOrCmd && key === 'p') {
                e.preventDefault();
                return;
            }

            if (!settings.blockCopyAndSelect) return;

            const isDevToolsKey =
                e.key === 'F12' ||
                (hasCtrlOrCmd && e.shiftKey && ['i', 'j', 'c'].includes(key)) ||
                (e.metaKey && e.altKey && ['i', 'j', 'c', 'u'].includes(key));

            if (isDevToolsKey) {
                e.preventDefault();
                return;
            }

            if (hasCtrlOrCmd && ['s', 'u'].includes(key)) {
                e.preventDefault();
                return;
            }

            if (!editable && hasCtrlOrCmd && ['c', 'x', 'a'].includes(key)) {
                e.preventDefault();
            }
        };

        const handleVisibilityChange = () => {
            if (!settings.blockPrintAndCapture) return;
            if (document.hidden) {
                if (shieldTimerRef.current) clearTimeout(shieldTimerRef.current);
                setIsPrivacyShieldVisible(true);
            } else {
                shieldTimerRef.current = setTimeout(() => {
                    setIsPrivacyShieldVisible(false);
                }, 200);
            }
        };

        window.addEventListener('contextmenu', handleContextMenu, { capture: true });
        document.addEventListener('contextmenu', handleContextMenu, { capture: true });
        window.addEventListener('dragstart', handleDragStart, { capture: true });
        document.addEventListener('dragstart', handleDragStart, { capture: true });
        document.addEventListener('selectstart', handleSelectStart, { capture: true });
        window.addEventListener('copy', handleCopyOrCut, { capture: true });
        document.addEventListener('copy', handleCopyOrCut, { capture: true });
        window.addEventListener('cut', handleCopyOrCut, { capture: true });
        document.addEventListener('cut', handleCopyOrCut, { capture: true });
        window.addEventListener('keydown', handleKeyDown, { capture: true });
        document.addEventListener('visibilitychange', handleVisibilityChange);

        return () => {
            root.classList.remove(
                'sejong-protect-select',
                'sejong-protect-touch-callout',
                'sejong-protect-print'
            );
            window.removeEventListener('contextmenu', handleContextMenu, { capture: true });
            document.removeEventListener('contextmenu', handleContextMenu, { capture: true });
            window.removeEventListener('dragstart', handleDragStart, { capture: true });
            document.removeEventListener('dragstart', handleDragStart, { capture: true });
            document.removeEventListener('selectstart', handleSelectStart, { capture: true });
            window.removeEventListener('copy', handleCopyOrCut, { capture: true });
            document.removeEventListener('copy', handleCopyOrCut, { capture: true });
            window.removeEventListener('cut', handleCopyOrCut, { capture: true });
            document.removeEventListener('cut', handleCopyOrCut, { capture: true });
            window.removeEventListener('keydown', handleKeyDown, { capture: true });
            document.removeEventListener('visibilitychange', handleVisibilityChange);
        };
    }, [
        isProtectionActive,
        settings.blockRightClick,
        settings.blockCopyAndSelect,
        settings.blockPrintAndCapture,
    ]);

    if (!isProtectionActive) return null;

    return (
        <>
            {settings.showWatermark && (
                <div
                    aria-hidden="true"
                    className="fixed inset-0 pointer-events-none select-none z-[9990]"
                    style={{
                        backgroundImage: WATERMARK_BG,
                        backgroundRepeat: 'repeat',
                    }}
                />
            )}

            {isPrivacyShieldVisible && settings.blockPrintAndCapture && (
                <div
                    aria-hidden="true"
                    className="fixed inset-0 z-[99999] bg-slate-950/95 backdrop-blur-2xl flex flex-col items-center justify-center text-white px-6 text-center select-none"
                >
                    <ShieldAlert className="w-12 h-12 text-amber-400 mb-3" />
                    <p className="text-lg font-bold">세종요리제과기술학원 콘텐츠 보호</p>
                    <p className="text-sm text-slate-300 mt-1">
                        화면 캡처 및 무단 복사가 제한되어 있습니다.
                    </p>
                </div>
            )}
        </>
    );
}
