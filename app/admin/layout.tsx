
'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
    LayoutDashboard,
    FileText,
    MessageSquare,
    Briefcase,
    Image as ImageIcon,
    LogOut,
    Menu,
    X,
    Settings,
    Link as LinkIcon,
    Layers,
    Users
} from 'lucide-react';
import { useState, useEffect } from 'react';
import type { SupabaseClient, Session } from '@supabase/supabase-js';

export default function AdminLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const pathname = usePathname();
    const router = useRouter();
    const [isSidebarOpen, setIsSidebarOpen] = useState(true);
    const [authorized, setAuthorized] = useState(false);

    // Normalize pathname to handle trailingSlash: true config
    const normalizedPath = pathname?.replace(/\/$/, '') || '';
    const isLoginPage = normalizedPath === '/admin/login';

    const [supabase, setSupabase] = useState<SupabaseClient | null>(null);
    const [supabaseLoadFailed, setSupabaseLoadFailed] = useState(false);

    useEffect(() => {
        import('@/lib/supabase')
            .then(mod => {
                setSupabase(mod.supabase);
            })
            .catch(err => {
                console.error('Failed to initialize Supabase in AdminLayout:', err);
                setSupabaseLoadFailed(true);
            });
    }, []);

    useEffect(() => {
        // 🟢 Check for local backdoor token first
        const localToken = localStorage.getItem('adminToken');
        if (localToken === 'sejong_admin_token') {
            setAuthorized(true);
            return; // Skip Supabase check if local token exists
        }

        if (supabaseLoadFailed) {
            if (!isLoginPage) {
                router.replace('/admin/login');
            }
            return;
        }

        if (!supabase) return;

        let cancelled = false;
        const fallbackTimer = setTimeout(() => {
            if (!cancelled && !isLoginPage) {
                router.replace('/admin/login');
            }
        }, 4000);

        const checkAuth = async () => {
            try {
                const { data: { session } } = await supabase.auth.getSession();
                if (cancelled) return;
                clearTimeout(fallbackTimer);
                if (!session) {
                    if (!isLoginPage) {
                        router.replace('/admin/login');
                    }
                } else {
                    setAuthorized(true);
                }
            } catch (err) {
                console.error('Admin auth check failed:', err);
                clearTimeout(fallbackTimer);
                if (!cancelled && !isLoginPage) {
                    router.replace('/admin/login');
                }
            }
        };
        checkAuth();

        const { data: { subscription } } = supabase.auth.onAuthStateChange((_event: string, session: Session | null) => {
            // Re-check local token on auth state change just in case
            if (localStorage.getItem('adminToken') === 'sejong_admin_token') {
                setAuthorized(true);
                return;
            }

            if (!session) {
                if (!isLoginPage) {
                    router.replace('/admin/login');
                }
                setAuthorized(false);
            } else {
                setAuthorized(true);
            }
        });

        return () => {
            cancelled = true;
            clearTimeout(fallbackTimer);
            subscription.unsubscribe();
        };
    }, [supabase, supabaseLoadFailed, router, pathname, isLoginPage]);

    const handleLogout = async () => {
        try {
            if (supabase) {
                await supabase.auth.signOut();
            }
            document.cookie = "admin_auth=; path=/; max-age=0"; // Clear cookie
            localStorage.removeItem('adminToken'); // Clear backdoor token
            router.push('/admin/login');
        } catch (error) {
            console.error('Logout failed', error);
        }
    };

    // If on login page, don't show the admin layout shell
    if (isLoginPage) {
        return <>{children}</>;
    }

    if (!authorized) {
        return <div className="min-h-screen flex items-center justify-center">Loading auth...</div>;
    }

    const menuItems = [
        { name: '대시보드', href: '/admin', icon: LayoutDashboard },
        { name: '출석 대시보드(NEW)', href: '/admin/attendance-dashboard', icon: Users },
        { name: '공지사항', href: '/admin/notice', icon: FileText },
        { name: '제과제빵 게시판', href: '/admin/baking-board', icon: FileText },
        { name: '조리 게시판', href: '/admin/cooking-board', icon: FileText },
        { name: '수강후기', href: '/admin/review', icon: MessageSquare }, // Using MessageSquare for reviews
        { name: '구인구직', href: '/admin/job-openings', icon: Briefcase },
        { name: '문의사항', href: '/admin/qna', icon: MessageSquare },
        { name: '상담/수강신청 관리', href: '/admin/inquiry', icon: MessageSquare }, // Adding inquiry admin
        { name: '수강신청 설정', href: '/admin/inquiry-settings', icon: Settings }, // Adding inquiry settings
        { name: '팝업 관리', href: '/admin/popups', icon: Layers }, // Using Layers icon for popups
        { name: '갤러리', href: '/admin/gallery', icon: ImageIcon },
        { name: '명예의 전당', href: '/admin/honor', icon: ImageIcon }, // Re-using ImageIcon or similar
        { name: '사이트 링크', href: '/admin/links', icon: LinkIcon },
        { name: '하단 정보 (Footer)', href: '/admin/footer', icon: FileText },
        { name: '아이디/비밀번호', href: '/admin/account', icon: Settings },
        { name: '환경 설정', href: '/admin/settings', icon: Settings },
    ];

    return (
        <div className="flex h-screen bg-gray-50">
            {/* Sidebar */}
            <aside
                className={`bg-white shadow-xl z-20 transition-all duration-300 ease-in-out fixed inset-y-0 left-0 md:relative ${isSidebarOpen ? 'w-64 translate-x-0' : 'w-0 -translate-x-full md:w-0 md:translate-x-0 overflow-hidden'
                    } ${!isSidebarOpen && 'hidden md:block md:w-0'}`}
            >
                <div className={`h-full flex flex-col ${!isSidebarOpen ? 'hidden' : 'flex'}`}>
                    <div className="p-6 border-b border-gray-100 flex items-center justify-between">
                        <h1 className="text-xl font-bold text-indigo-600">관리자 패널</h1>
                        <button onClick={() => setIsSidebarOpen(false)} className="md:hidden text-gray-400">
                            <X size={24} />
                        </button>
                    </div>

                    <nav className="flex-1 overflow-y-auto py-4">
                        <ul className="space-y-1 px-3">
                            {menuItems.map((item) => {
                                const Icon = item.icon;
                                const isActive = pathname === item.href;
                                return (
                                    <li key={item.name}>
                                        <Link
                                            href={item.href}
                                            className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${isActive
                                                ? 'bg-indigo-50 text-indigo-600 font-medium'
                                                : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                                                }`}
                                        >
                                            <Icon size={20} />
                                            <span>{item.name}</span>
                                        </Link>
                                    </li>
                                );
                            })}
                        </ul>
                    </nav>

                    <div className="p-4 border-t border-gray-100 flex flex-col gap-2">
                        <button
                            onClick={handleLogout}
                            className="flex items-center gap-3 w-full px-4 py-3 text-red-600 rounded-lg hover:bg-red-50 transition-colors"
                        >
                            <LogOut size={20} />
                            <span>로그아웃</span>
                        </button>
                        <a
                            href="/sejong/index.html"
                            className="flex items-center gap-3 w-full px-4 py-3 text-blue-600 rounded-lg hover:bg-blue-50 transition-colors font-medium"
                        >
                            <Users size={20} />
                            <span>출석관리</span>
                        </a>
                    </div>
                </div>
            </aside>

            {/* Main Content */}
            <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
                {/* Mobile Header */}
                <header className="bg-white shadow-sm z-10 p-4 flex items-center md:hidden">
                    <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="text-gray-600 mr-4">
                        <Menu size={24} />
                    </button>
                    <span className="font-semibold text-gray-800">메뉴</span>
                </header>

                <main className="flex-1 overflow-y-auto p-4 md:p-8">
                    {children}
                </main>
            </div>
        </div>
    );
}
