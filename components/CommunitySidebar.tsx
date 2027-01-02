'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { DEFAULT_BOARD_VISIBILITY, fetchBoardVisibilitySettings } from '@/lib/boardVisibility';

export default function CommunitySidebar() {
    const pathname = usePathname();
    const { isAdmin } = useAuth();
    const [isOpen, setIsOpen] = useState(false);
    const [hideQnaForPublic, setHideQnaForPublic] = useState(
        DEFAULT_BOARD_VISIBILITY.hideQnaForPublic
    );
    const [hideReviewForPublic, setHideReviewForPublic] = useState(
        DEFAULT_BOARD_VISIBILITY.hideReviewForPublic
    );
    const [hideSitesForPublic, setHideSitesForPublic] = useState(
        DEFAULT_BOARD_VISIBILITY.hideSitesForPublic
    );

    useEffect(() => {
        fetchBoardVisibilitySettings().then((s) => {
            setHideQnaForPublic(s.hideQnaForPublic);
            setHideReviewForPublic(s.hideReviewForPublic);
            setHideSitesForPublic(s.hideSitesForPublic);
        });
    }, []);

    const menuItems = [
        { name: '공지사항', path: '/community/notice' },
        ...(isAdmin || !hideReviewForPublic ? [{ name: '수강후기', path: '/community/review' }] : []),
        ...(isAdmin || !hideQnaForPublic ? [{ name: '질문오토봇', path: '/community/qna' }] : []),
        ...(isAdmin || !hideSitesForPublic ? [{ name: '관련사이트', path: '/community/sites' }] : []),
        { name: '명예의 전당', path: '/community/honor' },
    ];

    // Community: Trust Blue (#0984E3) - Matching Intro/Info sections for consistency
    const theme = {
        borderColor: 'border-[#0984E3]',
        textColor: 'text-[#0984E3]',
        activeBg: 'bg-[#0984E3]/10',
        accentColor: 'text-[#0984E3]',
        phoneColor: 'text-[#0984E3]'
    };

    return (
        <div className="w-full">
            {/* Header - Minimalist Style with Mobile Toggle */}
            <div
                className={`bg-white ${theme.textColor} text-xl font-bold p-6 text-center rounded-t-lg border-b-2 ${theme.borderColor} cursor-pointer xl:cursor-default flex justify-between xl:justify-center items-center gap-2`}
                onClick={() => setIsOpen(!isOpen)}
            >
                커뮤니티
                <div className="xl:hidden flex items-center gap-1 text-sm font-medium">
                    <span>MENU</span>
                    {/* Mobile Hamburger (3-line) */}
                    <svg
                        xmlns="http://www.w3.org/2000/svg"
                        fill="none"
                        viewBox="0 0 24 24"
                        strokeWidth={2}
                        stroke="currentColor"
                        className={`w-6 h-6 transition-transform duration-200 ${isOpen ? 'rotate-90' : ''}`}
                    >
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
                    </svg>
                </div>
            </div>

            {/* Menu List - Collapsible on Mobile, Always Visible on Desktop */}
            <ul className={`border-x border-b border-gray-100 rounded-b-lg overflow-hidden bg-white transition-all duration-300 ease-in-out xl:max-h-none xl:opacity-100 ${isOpen ? 'max-h-[500px] opacity-100 block' : 'max-h-0 opacity-0 xl:block hidden'
                }`}>
                {menuItems.map((item) => {
                    const isActive = pathname === item.path || pathname?.startsWith(item.path + '/');
                    return (
                        <li key={item.path} className="border-b last:border-b-0 border-gray-50">
                            <Link
                                href={item.path}
                                className={`block px-6 py-4 transition-all font-medium hover:bg-gray-50 flex justify-between items-center ${isActive
                                    ? `text-gray-900 ${theme.activeBg} font-bold`
                                    : 'text-gray-600 hover:text-gray-900'
                                    }`}
                            >
                                {item.name}
                                {isActive && <span className={`${theme.accentColor} text-lg font-bold`}>›</span>}
                            </Link>
                        </li>
                    );
                })}
            </ul>

            {/* Inquiry Box - Desktop Only */}
            <div className="hidden xl:block mt-8 bg-white p-6 rounded-lg text-center border border-gray-100 shadow-sm">
                <h3 className="text-lg font-bold text-gray-800 mb-2">상담문의</h3>
                <p className={`${theme.phoneColor} font-bold text-2xl mb-4`}>031-986-1933</p>
                <p className="text-sm text-gray-500 mb-4">
                    평일 09:00 ~ 22:00<br />
                    주말 09:00 ~ 18:00
                </p>
                <Link href="/inquiry" className="block w-full bg-[#1F2937] text-white py-3 rounded font-bold hover:bg-slate-700 transition-colors shadow-sm" style={{ color: '#fff' }}>
                    온라인 상담신청
                </Link>
            </div>
        </div>
    );
}
