'use client';

import Link from "next/link";
import Image from "next/image";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";

// Mock data type, eventually replaced by API data
export interface Post {
    id: string | number;
    category?: string;
    title: string;
    author: string;
    date: string;
    hit: string | number;
    content?: string;
    thumbnail?: string;
    recruitStatus?: JobRecruitStatus;
}

import { useAuth } from "@/context/AuthContext";
import {
    BoardVisibilitySettings,
    DEFAULT_BOARD_VISIBILITY,
    isJobOrCommunityBoard,
    fetchBoardVisibilitySettings,
    saveBoardVisibilitySettings,
} from "@/lib/boardVisibility";
import { JobRecruitStatus, parseJobStatus } from "@/lib/jobStatus";

export default function BoardList({ boardCode, boardName, posts, basePath = '/community', showWriteButton = true }: { boardCode: string, boardName: string, posts: Post[], basePath?: string, showWriteButton?: boolean }) {
    const router = useRouter();
    const { isAdmin } = useAuth();
    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);
    const [myPosts, setMyPosts] = useState<string[]>([]);
    const [dynamicHits, setDynamicHits] = useState<Record<string, number>>({});
    const [visibility, setVisibility] = useState<BoardVisibilitySettings>(DEFAULT_BOARD_VISIBILITY);
    const [savingVisibility, setSavingVisibility] = useState(false);
    const [statusOverrides, setStatusOverrides] = useState<Record<string, JobRecruitStatus>>({});
    const [statusFilter, setStatusFilter] = useState<'all' | JobRecruitStatus>('all');
    const [savingStatusId, setSavingStatusId] = useState<string | null>(null);
    const [movingPostId, setMovingPostId] = useState<string | null>(null);

    const isJobOpenings = boardCode === 'openings';
    const isJobSeekers = boardCode === 'seekers';
    const isJobBoard = isJobOpenings || isJobSeekers;
    const managedVisibilityBoard = isJobOrCommunityBoard(boardCode, basePath);
    const showDateAndHits = !managedVisibilityBoard || isAdmin || !visibility.hideDateAndHitsForPublic;
    const showAuthor = !managedVisibilityBoard || isAdmin || !visibility.hideAuthorForPublic;

    const handleJobMove = async (e: React.MouseEvent, postId: string | number) => {
        e.stopPropagation();
        if (!isJobBoard || movingPostId) return;
        const fromBoard = isJobOpenings ? 'job-openings' : 'job-seekers';
        const toBoard = isJobOpenings ? 'job-seekers' : 'job-openings';
        const toLabel = isJobOpenings ? '구직정보' : '구인정보';
        if (!confirm(`이 게시글을 '${toLabel}' 게시판으로 이동하시겠습니까?`)) return;

        setMovingPostId(String(postId));
        try {
            const res = await fetch('/api/admin/data/job-move', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id: postId, fromBoard, toBoard }),
            });
            const result = await res.json();
            if (!res.ok) throw new Error(result?.error || '이동에 실패했습니다.');
            alert(`'${toLabel}' 게시판으로 이동되었습니다.`);
            if (typeof window !== 'undefined') window.location.reload();
        } catch (err) {
            alert(err instanceof Error ? err.message : '게시판 이동 중 오류가 발생했습니다.');
        } finally {
            setMovingPostId(null);
        }
    };

    const getPostStatus = (post: Post): JobRecruitStatus => {
        const key = String(post.id);
        if (statusOverrides[key]) return statusOverrides[key];
        return post.recruitStatus || parseJobStatus(post.content);
    };

    const handleJobStatusChange = async (
        e: React.ChangeEvent<HTMLSelectElement>,
        postId: string | number
    ) => {
        e.stopPropagation();
        const nextStatus = e.target.value as JobRecruitStatus;
        const key = String(postId);
        setSavingStatusId(key);
        setStatusOverrides((prev) => ({ ...prev, [key]: nextStatus }));
        try {
            const res = await fetch('/api/admin/data/job-openings', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id: postId, recruitStatus: nextStatus }),
            });
            if (!res.ok) throw new Error('Failed to update status');
        } catch {
            alert('모집상태 변경에 실패했습니다.');
            setStatusOverrides((prev) => {
                const copy = { ...prev };
                delete copy[key];
                return copy;
            });
        } finally {
            setSavingStatusId(null);
        }
    };

    useEffect(() => {
        if (typeof window !== 'undefined') {
            setMyPosts(JSON.parse(localStorage.getItem('my_posts') || '[]').map(String));
        }
        fetch(`/api/sejong/board-hits?boardCode=${boardCode}`)
            .then(res => res.json())
            .then(data => setDynamicHits(data))
            .catch(e => console.error(e));
        if (managedVisibilityBoard) {
            fetchBoardVisibilitySettings().then(setVisibility);
        }
    }, [boardCode, managedVisibilityBoard]);

    const handleToggleVisibility = async (
        field: 'hideDateAndHitsForPublic' | 'hideAuthorForPublic' | 'hideJobSeekersForPublic' | 'jobOpeningsAdminOnlyReplies'
    ) => {
        if (savingVisibility) return;
        const nextVal = !visibility[field];
        setSavingVisibility(true);
        try {
            const saved = await saveBoardVisibilitySettings({ [field]: nextVal });
            setVisibility(saved);
        } catch {
            alert('설정 저장에 실패했습니다.');
        } finally {
            setSavingVisibility(false);
        }
    };

    // Calculate pagination logic
    const filteredPosts = isJobOpenings && statusFilter !== 'all'
        ? posts.filter((p) => getPostStatus(p) === statusFilter)
        : posts;
    const totalPages = Math.ceil(filteredPosts.length / itemsPerPage);
    const startIndex = (currentPage - 1) * itemsPerPage;
    const currentPosts = filteredPosts.slice(startIndex, startIndex + itemsPerPage);

    const handlePageChange = (page: number) => {
        if (page >= 1 && page <= totalPages) {
            setCurrentPage(page);
        }
    };

    const handleItemsPerPageChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        setItemsPerPage(Number(e.target.value));
        setCurrentPage(1); // Reset to first page when changing limit
    };

    const handleRowClick = (postId: string | number) => {
        // Use query param for static export compatibility
        const url = `${basePath ? basePath : ''}/${boardCode}/view?id=${postId}`;
        router.push(url);
    };

    const handleAdminEdit = (e: React.MouseEvent, postId: string | number) => {
        e.stopPropagation(); // Prevent row click

        let adminSection = boardCode;
        if (boardCode === 'seekers') adminSection = 'job-seekers';
        if (boardCode === 'cooking') adminSection = 'cooking-board';
        if (boardCode === 'baking') adminSection = 'baking-board';
        if (boardCode === 'honor') adminSection = 'honor'; // matches

        // Use query param for admin edit as well
        router.push(`/admin/${adminSection}/edit?id=${postId}`);
    };

    const handleAdminDelete = async (e: React.MouseEvent, postId: string | number) => {
        e.stopPropagation();
        if (!confirm("정말 삭제하시겠습니까? 삭제된 데이터는 복구할 수 없습니다.")) return;

        try {
            // Determine API Endpoint
            // Determine API Endpoint
            // Simplified: api.php uses 'board' param which matches our boardCode mostly, 
            // but let's be careful. api.php map: 
            // 'job-openings' key exists. 'job-seekers' key exists. 'cooking', 'baking' exist.

            // Re-map for api.php specifically
            let apiBoardName = boardCode;
            if (boardCode === 'seekers') apiBoardName = 'job-seekers';
            if (boardCode === 'openings') apiBoardName = 'job-openings';

            const url = `/api/admin/data/${apiBoardName}?id=${postId}`;

            // DELETE request
            const res = await fetch(url, { method: 'DELETE' });

            if (res.ok) {
                alert("삭제되었습니다.");
                // Refresh logic
                if (typeof window !== 'undefined') window.location.reload();
            } else {
                // Fallback for local static export limitations
                if (!isProd && res.status === 405) {
                    alert("로컬 환경(정적 모드)에서는 삭제가 제한될 수 있습니다. 프로덕션에서 확인해주세요.");
                } else {
                    const err = await res.json();
                    alert("삭제 실패: " + (err.error || "알 수 없는 오류"));
                }
            }
        } catch (error) {
            console.error("Delete error:", error);
            alert("삭제 중 오류가 발생했습니다.");
        }
    };

    // Determine Write Link
    const getWriteLink = () => {
        if (showWriteButton) return `${basePath ? basePath + '/' : ''}${boardCode}/write`;
        // If restricted board (showWriteButton=false) and Admin:
        let adminSection = boardCode;
        if (boardCode === 'seekers') adminSection = 'job-seekers';
        if (boardCode === 'cooking') adminSection = 'cooking-board';
        if (boardCode === 'baking') adminSection = 'baking-board';
        return `/admin/${adminSection}/new`;
    };

    return (
        <div className="w-full px-4 md:px-0">


            {/* Header Area */}
            <div className="flex justify-between items-end mb-4 border-b-2 border-black pb-2">
                <div>
                    <h1 className="text-2xl md:text-3xl font-bold text-black whitespace-nowrap"><Link href={`${basePath}/${boardCode}`}>{boardName}</Link></h1>
                </div>
                {/* Search, Write, and Limit Selector */}
                <div className="flex gap-3 md:gap-4 text-gray-400 items-center flex-wrap justify-end">
                    {isAdmin && managedVisibilityBoard && (
                        <>
                            {isJobOpenings && (
                                <button
                                    type="button"
                                    onClick={() => handleToggleVisibility('jobOpeningsAdminOnlyReplies')}
                                    disabled={savingVisibility}
                                    title="구인정보 답변/댓글 작성 권한 전환 (관리자만 vs 전체)"
                                    className={`text-xs font-bold px-2.5 py-1 rounded border transition-colors cursor-pointer ${
                                        visibility.jobOpeningsAdminOnlyReplies
                                            ? 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'
                                            : 'bg-gray-100 text-gray-600 border-gray-300 hover:bg-gray-200'
                                    }`}
                                >
                                    {visibility.jobOpeningsAdminOnlyReplies ? '🔒 댓글 관리자만 작성' : '💬 댓글 전체 허용중'}
                                </button>
                            )}
                            {isJobSeekers && (
                                <button
                                    type="button"
                                    onClick={() => handleToggleVisibility('hideJobSeekersForPublic')}
                                    disabled={savingVisibility}
                                    title="구직정보 게시판 공개 여부 전환 (관리자만 보기 vs 전체 공개)"
                                    className={`text-xs font-bold px-2.5 py-1 rounded border transition-colors cursor-pointer ${
                                        visibility.hideJobSeekersForPublic
                                            ? 'bg-rose-50 text-rose-700 border-rose-300 hover:bg-rose-100'
                                            : 'bg-gray-100 text-gray-600 border-gray-300 hover:bg-gray-200'
                                    }`}
                                >
                                    {visibility.hideJobSeekersForPublic ? '🔒 구직정보 관리자만 보기' : '👁 구직정보 전체 공개중'}
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => handleToggleVisibility('hideAuthorForPublic')}
                                disabled={savingVisibility}
                                title="취업정보·커뮤니티 모든 게시판의 이름(작성자) 공개 여부 전환"
                                className={`text-xs font-bold px-2.5 py-1 rounded border transition-colors cursor-pointer ${
                                    visibility.hideAuthorForPublic
                                        ? 'bg-indigo-50 text-indigo-700 border-indigo-300 hover:bg-indigo-100'
                                        : 'bg-gray-100 text-gray-600 border-gray-300 hover:bg-gray-200'
                                }`}
                            >
                                {visibility.hideAuthorForPublic ? '🔒 이름 관리자만 보기' : '👁 이름 전체 공개중'}
                            </button>
                            <button
                                type="button"
                                onClick={() => handleToggleVisibility('hideDateAndHitsForPublic')}
                                disabled={savingVisibility}
                                title="취업정보·커뮤니티 모든 게시판의 날짜/조회수 공개 여부 전환"
                                className={`text-xs font-bold px-2.5 py-1 rounded border transition-colors cursor-pointer ${
                                    visibility.hideDateAndHitsForPublic
                                        ? 'bg-indigo-50 text-indigo-700 border-indigo-300 hover:bg-indigo-100'
                                        : 'bg-gray-100 text-gray-600 border-gray-300 hover:bg-gray-200'
                                }`}
                            >
                                {visibility.hideDateAndHitsForPublic ? '🔒 날짜·조회수 관리자만 보기' : '👁 날짜·조회수 전체 공개중'}
                            </button>
                        </>
                    )}
                    <select
                        value={itemsPerPage}
                        onChange={handleItemsPerPageChange}
                        className="text-sm border border-gray-300 rounded px-2 py-1 outline-none focus:border-blue-500 text-gray-600"
                    >
                        <option value={10}>10개씩</option>
                        <option value={15}>15개씩</option>
                        <option value={20}>20개씩</option>
                        <option value={30}>30개씩</option>
                        <option value={50}>50개씩</option>
                    </select>

                    <button className="hover:text-gray-600 transition-colors" title="검색">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                        </svg>
                    </button>
                    {(showWriteButton || isAdmin) && (
                        <Link href={getWriteLink()} className={`hover:text-gray-600 transition-colors ${!showWriteButton && isAdmin ? 'text-red-500' : ''}`} title={!showWriteButton && isAdmin ? "관리자 글쓰기" : "글쓰기"}>
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                            </svg>
                        </Link>
                    )}
                </div>
            </div>

            {/* Job Openings Status Filter */}
            {isJobOpenings && (
                <div className="flex items-center gap-2 mb-3 flex-wrap">
                    {([
                        { key: 'all', label: `전체 (${posts.length})` },
                        { key: 'recruiting', label: `모집중 (${posts.filter((p) => getPostStatus(p) === 'recruiting').length})` },
                        { key: 'ended', label: `종료 (${posts.filter((p) => getPostStatus(p) === 'ended').length})` },
                    ] as const).map((tab) => (
                        <button
                            key={tab.key}
                            type="button"
                            onClick={() => {
                                setStatusFilter(tab.key);
                                setCurrentPage(1);
                            }}
                            className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                                statusFilter === tab.key
                                    ? tab.key === 'recruiting'
                                        ? 'bg-emerald-600 text-white border-emerald-600'
                                        : tab.key === 'ended'
                                        ? 'bg-gray-700 text-white border-gray-700'
                                        : 'bg-black text-white border-black'
                                    : 'bg-white text-gray-600 border-gray-300 hover:bg-gray-50'
                            }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>
            )}

            {/* Board Table */}
            <div className="w-full border-t border-gray-300">
                <table className="w-full text-center text-sm">
                    <thead>
                        <tr className="bg-[#f5f5f5] text-gray-700 font-bold border-b border-gray-300">
                            <th className="py-3 w-[80px] hidden md:table-cell">번호</th>
                            <th className="py-3 px-2">제목</th>
                            {showAuthor && <th className="py-3 w-[100px] hidden md:table-cell">이름</th>}
                            {showDateAndHits && <th className="py-3 w-[120px] hidden md:table-cell">날짜</th>}
                            {showDateAndHits && <th className="py-3 w-[80px] hidden md:table-cell">조회수</th>}
                            {isAdmin && <th className={`py-3 ${isJobBoard ? 'w-[125px]' : 'w-[60px]'}`}>관리</th>}
                        </tr>
                    </thead>
                    <tbody>
                        {currentPosts.length === 0 ? (
                            <tr><td colSpan={2 + (showAuthor ? 1 : 0) + (showDateAndHits ? 2 : 0) + (isAdmin ? 1 : 0)} className="py-10 text-gray-500">게시물이 없습니다.</td></tr>
                        ) : (
                            currentPosts.map((post, index) => (
                                <tr
                                    key={post.id}
                                    className="border-b border-gray-200 hover:bg-gray-50 transition-colors cursor-pointer"
                                    onClick={() => handleRowClick(post.id)}
                                >
                                    <td className="py-4 hidden md:table-cell">
                                        <span className="text-gray-500">{filteredPosts.length - ((currentPage - 1) * itemsPerPage) - index}</span>
                                    </td>
                                    <td className="py-4 text-left pl-2 md:pl-4">
                                        <div className="flex items-center gap-4">
                                            {/* Thumbnail Start */}
                                            {post.thumbnail && (
                                                <div className="relative w-16 h-12 flex-shrink-0 bg-gray-100 rounded overflow-hidden border border-gray-200">
                                                    <Image
                                                        src={post.thumbnail}
                                                        alt="preview"
                                                        fill
                                                        className="object-cover"
                                                        unoptimized
                                                    />
                                                </div>
                                            )}
                                            {/* Thumbnail End */}

                                            <div className="block">
                                                <div className="flex items-center gap-2 mb-1 flex-wrap">
                                                    {isJobOpenings && (
                                                        isAdmin ? (
                                                            <select
                                                                value={getPostStatus(post)}
                                                                disabled={savingStatusId === String(post.id)}
                                                                onClick={(e) => e.stopPropagation()}
                                                                onChange={(e) => handleJobStatusChange(e, post.id)}
                                                                title="모집중 / 종료 선택"
                                                                className={`text-[11px] font-bold px-2 py-0.5 rounded-full border outline-none cursor-pointer flex-shrink-0 ${
                                                                    getPostStatus(post) === 'recruiting'
                                                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                                                                        : 'bg-gray-100 text-gray-600 border-gray-300'
                                                                }`}
                                                            >
                                                                <option value="recruiting">모집중</option>
                                                                <option value="ended">종료</option>
                                                            </select>
                                                        ) : (
                                                            <span
                                                                className={`text-[11px] font-bold px-2 py-0.5 rounded-full border flex-shrink-0 ${
                                                                    getPostStatus(post) === 'recruiting'
                                                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                                                                        : 'bg-gray-100 text-gray-500 border-gray-300'
                                                                }`}
                                                            >
                                                                {getPostStatus(post) === 'recruiting' ? '모집중' : '종료'}
                                                            </span>
                                                        )
                                                    )}
                                                    {post.category && (
                                                        <span className="bg-[#3e2723] text-white text-[10px] font-bold px-1.5 py-0.5 rounded uppercase leading-none">
                                                            {post.category}
                                                        </span>
                                                    )}
                                                    <span className={`font-medium text-[15px] block break-words flex items-center ${isJobOpenings && getPostStatus(post) === 'ended' ? 'text-gray-400' : 'text-gray-700'}`}>
                                                        {post.title.includes("[비밀글]") && <span className="text-amber-600 mr-1" title="비밀글">🔒</span>}
                                                        {post.title.includes("[비밀글]") && !isAdmin && !myPosts.includes(String(post.id)) 
                                                            ? "비밀글로 보호된 게시물입니다." 
                                                            : post.title.replace("[비밀글]", "").trim()}
                                                    </span>
                                                </div>
                                                {/* Mobile-only Meta Info */}
                                                {(showAuthor || showDateAndHits) && (
                                                    <div className="md:hidden text-xs text-gray-400 mt-1 flex gap-2 flex-wrap">
                                                        {showAuthor && (
                                                            <span>{isAdmin ? post.author : (post.author && post.author.length > 1 ? post.author[0] + '**' : post.author)}</span>
                                                        )}
                                                        {showDateAndHits && (
                                                            <>
                                                                {showAuthor && <span>|</span>}
                                                                <span>{post.date}</span>
                                                                <span>|</span>
                                                                <span>조회 {Number(post.hit) + (dynamicHits[post.id] || 0)}</span>
                                                            </>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </td>
                                    {showAuthor && (
                                        <td className="py-4 text-gray-500 hidden md:table-cell">{isAdmin ? post.author : (post.author && post.author.length > 1 ? post.author[0] + '**' : post.author)}</td>
                                    )}
                                    {showDateAndHits && <td className="py-4 text-gray-500 font-sans hidden md:table-cell">{post.date}</td>}
                                    {showDateAndHits && <td className="py-4 text-gray-500 font-sans hidden md:table-cell">{Number(post.hit) + (dynamicHits[post.id] || 0)}</td>}
                                    {isAdmin && (
                                        <td className="py-4 text-gray-500">
                                            <div className="flex justify-center items-center gap-1.5">
                                                {isJobBoard && (
                                                    <button
                                                        type="button"
                                                        disabled={movingPostId === String(post.id)}
                                                        onClick={(e) => handleJobMove(e, post.id)}
                                                        className="text-[11px] font-bold px-2 py-0.5 rounded border border-sky-300 bg-sky-50 text-sky-700 hover:bg-sky-100 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                                                        title={isJobOpenings ? '구직정보 게시판으로 이동' : '구인정보 게시판으로 이동'}
                                                    >
                                                        {isJobOpenings ? '구직이동' : '구인이동'}
                                                    </button>
                                                )}
                                                <button
                                                    onClick={(e) => handleAdminEdit(e, post.id)}
                                                    className="text-gray-400 hover:text-blue-600 transition-colors p-1"
                                                    title="수정"
                                                >
                                                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                                                        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                                                    </svg>
                                                </button>
                                                <button
                                                    onClick={(e) => handleAdminDelete(e, post.id)}
                                                    className="text-gray-400 hover:text-red-600 transition-colors p-1"
                                                    title="삭제"
                                                >
                                                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                        <polyline points="3 6 5 6 21 6"></polyline>
                                                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                                                    </svg>
                                                </button>
                                            </div>
                                        </td>
                                    )}
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
                <div className="flex justify-center mt-10 gap-1 text-sm text-gray-500">
                    <button
                        onClick={() => handlePageChange(currentPage - 1)}
                        disabled={currentPage === 1}
                        className="w-8 h-8 flex items-center justify-center hover:bg-gray-100 rounded disabled:opacity-30 disabled:hover:bg-transparent"
                    >
                        &lt;
                    </button>

                    {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                        <button
                            key={page}
                            onClick={() => handlePageChange(page)}
                            className={`w-8 h-8 flex items-center justify-center rounded ${currentPage === page
                                ? 'bg-gray-600 text-white font-bold'
                                : 'hover:bg-gray-100'
                                }`}
                        >
                            {page}
                        </button>
                    ))}

                    <button
                        onClick={() => handlePageChange(currentPage + 1)}
                        disabled={currentPage === totalPages}
                        className="w-8 h-8 flex items-center justify-center hover:bg-gray-100 rounded disabled:opacity-30 disabled:hover:bg-transparent"
                    >
                        &gt;
                    </button>
                </div>
            )}
        </div>
    );
}
