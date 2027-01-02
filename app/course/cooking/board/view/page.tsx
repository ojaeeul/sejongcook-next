'use client';

import CookingCourseShell from "@/components/CookingCourseShell";
import ActionButtons from "@/components/ActionButtons";
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useEffect, useState, Suspense } from "react";
import { useAuth } from "@/context/AuthContext";
import { DEFAULT_BOARD_VISIBILITY, fetchBoardVisibilitySettings } from "@/lib/boardVisibility";
import { getCourseCategoryBadgeClass, getCourseCategoryLabel, getCourseCategoryOptions } from "@/lib/courseCategories";

interface Post {
    id: string;
    category: string;
    title: string;
    author: string;
    date: string;
    hit: string;
    content: string;
}

function CookingPostDetailContent() {
    const searchParams = useSearchParams();
    const router = useRouter();
    const { isAdmin } = useAuth();
    const idx = searchParams.get('id');
    const [post, setPost] = useState<Post | null>(null);
    const [loading, setLoading] = useState(true);
    const [savingCategory, setSavingCategory] = useState(false);
    const [hideMeta, setHideMeta] = useState(DEFAULT_BOARD_VISIBILITY.hideCourseBoardMetaForPublic);
    const showMeta = isAdmin || !hideMeta;

    const handleCategoryChange = async (nextCategory: string) => {
        if (!post) return;
        const prevCategory = post.category;
        setSavingCategory(true);
        setPost({ ...post, category: nextCategory });
        try {
            const res = await fetch('/api/admin/data/cooking', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id: post.id, category: nextCategory }),
            });
            if (!res.ok) throw new Error('분류 변경 실패');
        } catch {
            setPost((p) => (p ? { ...p, category: prevCategory } : p));
            alert('분류 변경에 실패했습니다.');
        } finally {
            setSavingCategory(false);
        }
    };

    useEffect(() => {
        const fetchPost = async () => {
            if (!idx) {
                setLoading(false);
                return;
            }
            try {
                const url = '/api/admin/data/cooking?_t=' + Date.now();
                const res = await fetch(url, { cache: 'no-store' });
                if (res.ok) {
                    const data: Post[] = await res.json();
                    const found = data.find(p => String(p.id) === String(idx));
                    if (found) setPost(found);
                }
            } catch (e) {
                console.error("Failed to load post:", e);
            } finally {
                setLoading(false);
            }
        };
        fetchPost();
        fetchBoardVisibilitySettings().then((s) => setHideMeta(s.hideCourseBoardMetaForPublic));
    }, [idx]);

    const handleDelete = async () => {
        if (!post) return;
        if (!confirm('정말 이 게시물을 삭제하시겠습니까?')) return;
        try {
            const res = await fetch(`/api/admin/data/cooking?id=${post.id}`, { method: 'DELETE' });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                throw new Error(err.error || '삭제 실패');
            }
            alert('삭제되었습니다.');
            router.push('/course/cooking/board');
        } catch (err) {
            alert(err instanceof Error ? err.message : '삭제 중 오류가 발생했습니다.');
        }
    };

    if (loading) return <div className="p-20 text-center">Loading...</div>;
    if (!post) return <div className="p-20 text-center">Post not found</div>;

    return (
        <div className="modern-container" style={{ padding: '40px 0' }}>
            <CookingCourseShell title="조리교육 소식 & 갤러리">
                <div className="w-full bg-white border border-gray-200 shadow-sm rounded-lg overflow-hidden">
                    {/* Post Header */}
                    <div className="p-6 md:p-10 border-b border-gray-100 bg-gray-50/50">
                        <div className="flex items-center gap-2 mb-4">
                            {isAdmin ? (
                                <select
                                    value={post.category || '수업뉴스'}
                                    disabled={savingCategory}
                                    onChange={(e) => handleCategoryChange(e.target.value)}
                                    title="분류 선택"
                                    className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border outline-none cursor-pointer ${getCourseCategoryBadgeClass(post.category)}`}
                                >
                                    {getCourseCategoryOptions(post.category, true).map((opt) => (
                                        <option key={opt.value} value={opt.value} className="bg-white text-gray-800">
                                            {opt.label}
                                        </option>
                                    ))}
                                </select>
                            ) : (
                                <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border tracking-wider ${getCourseCategoryBadgeClass(post.category)}`}>
                                    {getCourseCategoryLabel(post.category)}
                                </span>
                            )}
                            {showMeta && (
                                <>
                                    <span className="text-gray-400 text-sm">|</span>
                                    <span className="text-gray-500 text-sm">{post.date}</span>
                                </>
                            )}
                        </div>
                        <h1 className="text-2xl md:text-3xl font-extrabold text-gray-900 leading-tight">
                            {post.title}
                        </h1>
                        {showMeta && (
                            <div className="mt-6 flex items-center justify-between text-sm text-gray-500 border-t border-gray-100 pt-4">
                                <div className="flex items-center gap-4">
                                    <span>작성자: <span className="text-gray-900 font-medium">{post.author}</span></span>
                                </div>
                                <div className="flex items-center gap-4">
                                    <span>조회수: <span className="text-gray-900 font-medium">{post.hit}</span></span>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Post Content */}
                    <div className="p-6 md:p-10 min-h-[400px]">
                        <style dangerouslySetInnerHTML={{
                            __html: `
                            .info-box {
                                background: #f9fafb !important;
                                border: 1px solid #f3f4f6 !important;
                                border-radius: 12px !important;
                                padding: 1.5rem !important;
                                margin: 1.5rem 0 !important;
                            }
                            .info-box p {
                                margin: 0.5rem 0 !important;
                                color: #374151 !important;
                                font-size: 0.95rem !important;
                            }
                            .info-box strong {
                                color: #111827 !important;
                                display: inline-block !important;
                                width: 100px !important;
                            }
                            .menu-list {
                                background: #fffaf0 !important;
                                border: 1px solid #feebc8 !important;
                                border-radius: 12px !important;
                                padding: 1.5rem !important;
                                margin: 1.5rem 0 !important;
                            }
                            .menu-list ul {
                                list-style: disc !important;
                                padding-left: 1.5rem !important;
                                margin-top: 0.5rem !important;
                            }
                            .menu-list li {
                                color: #7b341e !important;
                                margin-bottom: 0.25rem !important;
                            }
                        ` }} />
                        <div
                            className="prose max-w-none text-gray-700 leading-relaxed"
                            dangerouslySetInnerHTML={{ __html: post.content }}
                        />
                    </div>

                    {/* Footer Nav / Buttons */}
                    <div className="px-6 md:px-10 pb-10">
                        <div className="border-t border-gray-100 pt-8 flex flex-col md:flex-row justify-between items-center gap-4">
                            <Link
                                href="/course/cooking/board"
                                className="inline-flex items-center px-6 py-2.5 bg-gray-100 text-gray-700 font-bold rounded-lg hover:bg-gray-200 transition-colors"
                            >
                                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
                                </svg>
                                목록으로
                            </Link>

                            <ActionButtons
                                listLink="/course/cooking/board"
                                editLink={`/admin/cooking-board/edit?id=${post.id}`}
                                onDelete={handleDelete}
                            />
                        </div>
                    </div>
                </div>
            </CookingCourseShell>
        </div>
    );
}

export default function CookingPostDetailPage() {
    return (
        <Suspense fallback={<div>Loading...</div>}>
            <CookingPostDetailContent />
        </Suspense>
    );
}
