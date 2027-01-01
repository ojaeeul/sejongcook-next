'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Lock } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { DEFAULT_BOARD_VISIBILITY, fetchBoardVisibilitySettings } from '@/lib/boardVisibility';

/**
 * Guards /job/seekers pages so they are visible only to logged-in admins
 * when hideJobSeekersForPublic is enabled in board visibility settings.
 */
export default function JobSeekersGuard({ children }: { children: React.ReactNode }) {
    const { isAdmin } = useAuth();
    const [checked, setChecked] = useState(false);
    const [allowed, setAllowed] = useState(false);

    useEffect(() => {
        let mounted = true;
        const verify = async () => {
            const localAdmin =
                isAdmin ||
                (typeof window !== 'undefined' &&
                    localStorage.getItem('adminToken') === 'sejong_admin_token');

            if (localAdmin) {
                if (mounted) {
                    setAllowed(true);
                    setChecked(true);
                }
                return;
            }

            try {
                const settings = await fetchBoardVisibilitySettings();
                const hideForPublic =
                    typeof settings?.hideJobSeekersForPublic === 'boolean'
                        ? settings.hideJobSeekersForPublic
                        : DEFAULT_BOARD_VISIBILITY.hideJobSeekersForPublic;
                if (mounted) {
                    setAllowed(!hideForPublic);
                    setChecked(true);
                }
            } catch {
                if (mounted) {
                    setAllowed(false);
                    setChecked(true);
                }
            }
        };

        verify();
        return () => {
            mounted = false;
        };
    }, [isAdmin]);

    if (!checked) {
        return <div className="py-20 text-center text-gray-500 text-sm">권한을 확인하는 중입니다...</div>;
    }

    if (!allowed) {
        return (
            <div className="py-20 px-4 text-center">
                <div className="max-w-md mx-auto rounded-2xl border border-gray-200 bg-gray-50/70 p-8">
                    <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-slate-200 text-slate-700">
                        <Lock className="h-6 w-6" />
                    </div>
                    <h2 className="text-xl font-bold text-gray-900 mb-2">관리자 전용 게시판입니다</h2>
                    <p className="text-sm text-gray-600 mb-6">
                        구직정보 게시판은 현재 숨김 처리되어 관리자만 확인할 수 있습니다.
                    </p>
                    <Link
                        href="/job/openings"
                        className="inline-block px-5 py-2.5 rounded-lg bg-slate-800 !text-white text-sm font-bold hover:bg-slate-700 transition-colors"
                        style={{ color: '#ffffff' }}
                    >
                        구인정보로 이동
                    </Link>
                </div>
            </div>
        );
    }

    return <>{children}</>;
}
