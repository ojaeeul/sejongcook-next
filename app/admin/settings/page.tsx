'use client';

import { useState, useEffect } from 'react';
import { Settings, Save, EyeOff, Eye, ShieldCheck, Lock, Download } from 'lucide-react';
import {
    BoardVisibilitySettings,
    DEFAULT_BOARD_VISIBILITY,
    fetchBoardVisibilitySettings,
    saveBoardVisibilitySettings,
} from '@/lib/boardVisibility';
import {
    ContentProtectionSettings,
    DEFAULT_CONTENT_PROTECTION,
    fetchContentProtectionSettings,
    saveContentProtectionSettings,
} from '@/lib/contentProtection';

export default function SettingsPage() {
    const [url, setUrl] = useState(() => {
        if (typeof window !== 'undefined') {
            const saved = localStorage.getItem('NEXT_PUBLIC_SUPABASE_URL') || '';
            return /^https?:\/\/.+/i.test(saved.trim()) ? saved.trim() : '';
        }
        return '';
    });
    const [key, setKey] = useState(() => {
        if (typeof window !== 'undefined') {
            const savedUrl = localStorage.getItem('NEXT_PUBLIC_SUPABASE_URL') || '';
            return /^https?:\/\/.+/i.test(savedUrl.trim())
                ? localStorage.getItem('NEXT_PUBLIC_SUPABASE_ANON_KEY') || ''
                : '';
        }
        return '';
    });

    const [boardVisibility, setBoardVisibility] = useState<BoardVisibilitySettings>(
        DEFAULT_BOARD_VISIBILITY
    );
    const [savingBoardMeta, setSavingBoardMeta] = useState(false);

    const [contentProtection, setContentProtection] = useState<ContentProtectionSettings>(
        DEFAULT_CONTENT_PROTECTION
    );
    const [savingProtection, setSavingProtection] = useState(false);
    const [protectionStatus, setProtectionStatus] = useState('');

    const [hideAuthLinks, setHideAuthLinks] = useState(false);
    const [savingAuthLinks, setSavingAuthLinks] = useState(false);
    const [rawSiteSettingsObj, setRawSiteSettingsObj] = useState<Record<string, unknown>>({ id: '1', autoApprove: false, showAuthLinks: true });
    const [authUnlockModalOpen, setAuthUnlockModalOpen] = useState(false);
    const [authPassword, setAuthPassword] = useState('');
    const [showAuthPassword, setShowAuthPassword] = useState(false);
    const [authPasswordError, setAuthPasswordError] = useState('');
    const [verifyingAuthPassword, setVerifyingAuthPassword] = useState(false);

    const [downloadingBackup, setDownloadingBackup] = useState(false);
    const [backupStatus, setBackupStatus] = useState('');

    const handleDownloadBackup = async () => {
        setDownloadingBackup(true);
        setBackupStatus('');
        try {
            const res = await fetch('/api/sejong/backup?_t=' + Date.now(), { cache: 'no-store' });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                throw new Error(err.error || '백업 다운로드에 실패했습니다.');
            }
            const blob = await res.blob();
            const disposition = res.headers.get('Content-Disposition') || '';
            const match = disposition.match(/filename="([^"]+)"/);
            const filename = match ? match[1] : `sejong-backup-${new Date().toISOString().slice(0, 10)}.json`;

            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(url);

            let summary = `백업 완료 (${filename})`;
            const rawCounts = res.headers.get('X-Backup-Counts');
            if (rawCounts) {
                const c = JSON.parse(decodeURIComponent(rawCounts));
                summary = `백업 완료: 수강생 ${c.members ?? 0}명 · 출석 ${c.attendance ?? 0}건 · 납부 ${c.payments ?? 0}건 · 설정/동의서 ${c.settings ?? 0}건 (${filename})`;
            }
            setBackupStatus(summary);
        } catch (e: unknown) {
            alert(e instanceof Error ? e.message : '백업 다운로드 중 오류가 발생했습니다.');
        } finally {
            setDownloadingBackup(false);
        }
    };

    useEffect(() => {
        fetchBoardVisibilitySettings().then(setBoardVisibility);
        fetchContentProtectionSettings().then(setContentProtection);
        fetch('/api/admin/data/settings?_t=' + Date.now(), { cache: 'no-store' })
            .then((res) => (res.ok ? res.json() : null))
            .then((items) => {
                const data = Array.isArray(items) && items.length > 0 ? items[0] : items;
                if (data && typeof data === 'object') {
                    setRawSiteSettingsObj(data as Record<string, unknown>);
                    if (typeof data.showAuthLinks === 'boolean') {
                        setHideAuthLinks(!data.showAuthLinks);
                    }
                }
            })
            .catch(() => {});
    }, []);

    const persistHideAuthLinks = async (shouldHide: boolean) => {
        setHideAuthLinks(shouldHide);
        setSavingAuthLinks(true);
        try {
            const payload = {
                ...rawSiteSettingsObj,
                id: '1',
                showAuthLinks: !shouldHide,
            };
            const res = await fetch('/api/admin/data/settings', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify([payload]),
            });
            if (!res.ok) throw new Error('Save failed');
            setRawSiteSettingsObj(payload);
        } catch {
            setHideAuthLinks(!shouldHide);
            alert('로그인/회원가입 표시 설정 저장에 실패했습니다.');
        } finally {
            setSavingAuthLinks(false);
        }
    };

    const handleUpdateHideAuthLinks = async (shouldHide: boolean) => {
        // Require Korean password verification (`오재을`, checked server-side) to unhide (`숨김 중` -> `표시 중`)
        if (!shouldHide && hideAuthLinks) {
            setAuthPassword('');
            setShowAuthPassword(false);
            setAuthPasswordError('');
            setAuthUnlockModalOpen(true);
            return;
        }
        await persistHideAuthLinks(shouldHide);
    };

    const handleSubmitAuthUnlock = async () => {
        const trimmed = authPassword.normalize('NFC').replace(/\s+/g, '');
        if (!trimmed) {
            setAuthPasswordError('비밀번호를 입력해 주세요.');
            return;
        }
        setVerifyingAuthPassword(true);
        setAuthPasswordError('');
        try {
            const res = await fetch('/api/sejong/calendar-lock', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ password: trimmed }),
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok || !json.unlocked) {
                setAuthPasswordError(json.error || '비밀번호가 일치하지 않습니다.');
                return;
            }
            setAuthUnlockModalOpen(false);
            setAuthPassword('');
            setShowAuthPassword(false);
            await persistHideAuthLinks(false);
        } catch {
            setAuthPasswordError('비밀번호 확인 중 오류가 발생했습니다.');
        } finally {
            setVerifyingAuthPassword(false);
        }
    };

    const handleUpdateProtection = async (patch: Partial<ContentProtectionSettings>) => {
        const next = { ...contentProtection, ...patch };
        setContentProtection(next);
        setSavingProtection(true);
        setProtectionStatus('');
        try {
            const saved = await saveContentProtectionSettings(next);
            setContentProtection(saved);
            setProtectionStatus(saved.enabled ? '보호 기능이 활성화되었습니다.' : '보호 기능이 해제되었습니다.');
            setTimeout(() => setProtectionStatus(''), 3000);
        } catch {
            alert('콘텐츠 보호 설정 저장에 실패했습니다.');
        } finally {
            setSavingProtection(false);
        }
    };

    const handleUpdateBoardVisibility = async (patch: Partial<BoardVisibilitySettings>) => {
        setSavingBoardMeta(true);
        try {
            const saved = await saveBoardVisibilitySettings(patch);
            setBoardVisibility(saved);
        } catch {
            alert('게시판 공개 설정 저장에 실패했습니다.');
        } finally {
            setSavingBoardMeta(false);
        }
    };

    const handleSave = (e: React.FormEvent) => {
        e.preventDefault();

        const trimmedUrl = url.trim();
        if (!/^https?:\/\/.+/i.test(trimmedUrl)) {
            alert('Project URL은 https:// 로 시작하는 올바른 주소여야 합니다.');
            return;
        }

        localStorage.setItem('NEXT_PUBLIC_SUPABASE_URL', trimmedUrl);
        localStorage.setItem('NEXT_PUBLIC_SUPABASE_ANON_KEY', key.trim());

        // Reload to apply changes after a short delay
        setTimeout(() => {
            alert('설정이 저장되었습니다. 페이지를 새로고침합니다.');
            window.location.reload();
        }, 500);
    };

    const handleReset = () => {
        if (confirm('설정을 초기화하시겠습니까? 기본 환경변수값이 사용됩니다.')) {
            localStorage.removeItem('NEXT_PUBLIC_SUPABASE_URL');
            localStorage.removeItem('NEXT_PUBLIC_SUPABASE_ANON_KEY');
            alert('초기화되었습니다. 페이지를 새로고침합니다.');
            window.location.reload();
        }
    };

    return (
        <div className="max-w-4xl mx-auto py-8">
            <div className="flex items-center gap-3 mb-8 pb-4 border-b border-gray-200">
                <div className="p-3 bg-indigo-100 rounded-lg text-indigo-600">
                    <Settings size={28} />
                </div>
                <div>
                    <h1 className="text-2xl font-bold text-gray-800">환경 설정</h1>
                    <p className="text-gray-500">Supabase 연결 설정을 관리합니다.</p>
                </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-emerald-200 p-6 mb-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h2 className="text-lg font-semibold text-gray-800 border-l-4 border-emerald-500 pl-3 flex items-center gap-2">
                            <Download size={18} className="text-emerald-600" />
                            원클릭 전체 데이터 백업 (로컬 저장)
                        </h2>
                        <p className="text-sm text-gray-500 mt-1.5">
                            수강생 · 출석 · 수강료 납부 · 매출/지출 · 개인정보 동의서 · 전화번호부 · 게시판 · 설정 전체를
                            <strong> JSON 파일 1개</strong>로 내 컴퓨터(다운로드 폴더)에 즉시 저장합니다.
                        </p>
                        {backupStatus && (
                            <p className="text-xs font-bold text-emerald-700 mt-2 bg-emerald-50 inline-block px-3 py-1 rounded-md border border-emerald-200">
                                {backupStatus}
                            </p>
                        )}
                    </div>
                    <button
                        type="button"
                        disabled={downloadingBackup}
                        onClick={handleDownloadBackup}
                        className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-sm transition-colors disabled:opacity-60 flex-shrink-0 cursor-pointer"
                    >
                        <Download size={17} />
                        {downloadingBackup ? '백업 만드는 중...' : '전체 데이터 백업 내려받기'}
                    </button>
                </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-8 mb-6">
                <div>
                    <h2 className="text-lg font-semibold text-gray-800 border-l-4 border-amber-500 pl-3 flex items-center gap-2">
                        <EyeOff size={18} className="text-amber-600" />
                        홈페이지 · 게시판 표시 설정
                    </h2>
                    <p className="text-sm text-gray-500 mt-2">
                        홈페이지 하단 <strong>새로운 소식</strong> 날짜와 <strong>취업정보 · 커뮤니티 게시판</strong>의 이름(작성자), 날짜·조회수를
                        로그인한 관리자에게만 표시할지 또는 전체 방문자에게 공개할지 각각 설정합니다.
                    </p>
                </div>

                <div className="mt-5 space-y-3 pt-4 border-t border-gray-100">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-lg border border-amber-200 bg-amber-50/70">
                        <div>
                            <div className="text-sm font-bold text-gray-800 flex items-center gap-1.5">
                                <Lock size={14} className="text-amber-600" />
                                홈페이지 상단 &apos;로그인 · 회원가입&apos; 표시
                            </div>
                            <div className="text-xs text-gray-500 mt-0.5">
                                체크하면 메인 오른쪽 상단의 &apos;로그인 · 회원가입&apos; 글자가 숨겨집니다. 숨김 해제 시 비밀번호가 필요합니다. (숨겨도 /admin/login 또는 /login 주소로 로그인 가능)
                            </div>
                        </div>
                        <label className="inline-flex items-center gap-2.5 px-4 py-2 rounded-lg border border-gray-200 bg-white cursor-pointer select-none flex-shrink-0">
                            <input
                                type="checkbox"
                                checked={hideAuthLinks}
                                disabled={savingAuthLinks}
                                onChange={(e) => handleUpdateHideAuthLinks(e.target.checked)}
                                className="w-4 h-4 accent-indigo-600 cursor-pointer"
                            />
                            <span className="text-sm font-bold text-gray-800">
                                {hideAuthLinks ? '숨김 중' : '표시 중'}
                            </span>
                        </label>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-lg border border-gray-200 bg-gray-50/70">
                        <div>
                            <div className="text-sm font-bold text-gray-800">홈페이지 하단 &apos;새로운 소식&apos; 날짜 표시</div>
                            <div className="text-xs text-gray-500 mt-0.5">
                                메인 화면 새로운 소식(공지사항 · 질문오토봇 · 취업정보)의 작성 날짜 표시 여부
                            </div>
                        </div>
                        <label className="inline-flex items-center gap-2.5 px-4 py-2 rounded-lg border border-gray-200 bg-white cursor-pointer select-none flex-shrink-0">
                            <input
                                type="checkbox"
                                checked={boardVisibility.hideHomeNewsDateForPublic}
                                disabled={savingBoardMeta}
                                onChange={(e) =>
                                    handleUpdateBoardVisibility({ hideHomeNewsDateForPublic: e.target.checked })
                                }
                                className="w-4 h-4 accent-indigo-600 cursor-pointer"
                            />
                            <span className="text-sm font-bold text-gray-800">
                                {boardVisibility.hideHomeNewsDateForPublic ? '관리자만 보기 (숨김 중)' : '전체 공개'}
                            </span>
                        </label>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-lg border border-gray-200 bg-gray-50/70">
                        <div>
                            <div className="text-sm font-bold text-gray-800">취업정보 · 커뮤니티 게시판 &apos;이름(작성자)&apos; 표시</div>
                            <div className="text-xs text-gray-500 mt-0.5">
                                구인·구직 및 공지사항·수강후기·질문오토봇·관련사이트·명예의 전당 목록/상세의 이름 표시 여부
                            </div>
                        </div>
                        <label className="inline-flex items-center gap-2.5 px-4 py-2 rounded-lg border border-gray-200 bg-white cursor-pointer select-none flex-shrink-0">
                            <input
                                type="checkbox"
                                checked={boardVisibility.hideAuthorForPublic}
                                disabled={savingBoardMeta}
                                onChange={(e) =>
                                    handleUpdateBoardVisibility({ hideAuthorForPublic: e.target.checked })
                                }
                                className="w-4 h-4 accent-indigo-600 cursor-pointer"
                            />
                            <span className="text-sm font-bold text-gray-800">
                                {boardVisibility.hideAuthorForPublic ? '관리자만 보기 (숨김 중)' : '전체 공개 (지금처럼 표시)'}
                            </span>
                        </label>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-lg border border-gray-200 bg-gray-50/70">
                        <div>
                            <div className="text-sm font-bold text-gray-800">취업정보 · 커뮤니티 게시판 &apos;날짜 · 조회수&apos; 표시</div>
                            <div className="text-xs text-gray-500 mt-0.5">
                                구인·구직 및 커뮤니티 게시판의 날짜와 조회수 표시 여부
                            </div>
                        </div>
                        <label className="inline-flex items-center gap-2.5 px-4 py-2 rounded-lg border border-gray-200 bg-white cursor-pointer select-none flex-shrink-0">
                            <input
                                type="checkbox"
                                checked={boardVisibility.hideDateAndHitsForPublic}
                                disabled={savingBoardMeta}
                                onChange={(e) =>
                                    handleUpdateBoardVisibility({ hideDateAndHitsForPublic: e.target.checked })
                                }
                                className="w-4 h-4 accent-indigo-600 cursor-pointer"
                            />
                            <span className="text-sm font-bold text-gray-800">
                                {boardVisibility.hideDateAndHitsForPublic ? '관리자만 보기 (숨김 중)' : '전체 공개'}
                            </span>
                        </label>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-lg border border-gray-200 bg-gray-50/70">
                        <div>
                            <div className="text-sm font-bold text-gray-800">취업정보 &apos;구직정보&apos; 게시판 숨김 설정</div>
                            <div className="text-xs text-gray-500 mt-0.5">
                                상단 메뉴·사이드바·페이지에서 구직정보 게시판을 일반 방문자에게 숨기고 관리자만 볼 수 있도록 설정
                            </div>
                        </div>
                        <label className="inline-flex items-center gap-2.5 px-4 py-2 rounded-lg border border-gray-200 bg-white cursor-pointer select-none flex-shrink-0">
                            <input
                                type="checkbox"
                                checked={boardVisibility.hideJobSeekersForPublic}
                                disabled={savingBoardMeta}
                                onChange={(e) =>
                                    handleUpdateBoardVisibility({ hideJobSeekersForPublic: e.target.checked })
                                }
                                className="w-4 h-4 accent-indigo-600 cursor-pointer"
                            />
                            <span className="text-sm font-bold text-gray-800">
                                {boardVisibility.hideJobSeekersForPublic ? '관리자만 보기 (숨김 중)' : '전체 공개'}
                            </span>
                        </label>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-lg border border-gray-200 bg-gray-50/70">
                        <div>
                            <div className="text-sm font-bold text-gray-800">구인정보 &apos;답변/댓글&apos; 표시 설정</div>
                            <div className="text-xs text-gray-500 mt-0.5">
                                구인정보 게시글 상세 화면의 답변/댓글 영역을 숨겨 관리자만 보이도록 하거나 전체 공개로 설정
                            </div>
                        </div>
                        <label className="inline-flex items-center gap-2.5 px-4 py-2 rounded-lg border border-gray-200 bg-white cursor-pointer select-none flex-shrink-0">
                            <input
                                type="checkbox"
                                checked={boardVisibility.jobOpeningsAdminOnlyReplies}
                                disabled={savingBoardMeta}
                                onChange={(e) =>
                                    handleUpdateBoardVisibility({ jobOpeningsAdminOnlyReplies: e.target.checked })
                                }
                                className="w-4 h-4 accent-indigo-600 cursor-pointer"
                            />
                            <span className="text-sm font-bold text-gray-800">
                                {boardVisibility.jobOpeningsAdminOnlyReplies ? '관리자만 보기 (숨김 중)' : '전체 공개'}
                            </span>
                        </label>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-lg border border-gray-200 bg-gray-50/70">
                        <div>
                            <div className="text-sm font-bold text-gray-800">공지사항 &apos;답변/댓글&apos; 표시 설정</div>
                            <div className="text-xs text-gray-500 mt-0.5">
                                공지사항 게시글 상세 화면의 답변/댓글 영역을 숨겨 관리자만 보이도록 하거나 전체 공개로 설정
                            </div>
                        </div>
                        <label className="inline-flex items-center gap-2.5 px-4 py-2 rounded-lg border border-gray-200 bg-white cursor-pointer select-none flex-shrink-0">
                            <input
                                type="checkbox"
                                checked={boardVisibility.noticeAdminOnlyReplies}
                                disabled={savingBoardMeta}
                                onChange={(e) =>
                                    handleUpdateBoardVisibility({ noticeAdminOnlyReplies: e.target.checked })
                                }
                                className="w-4 h-4 accent-indigo-600 cursor-pointer"
                            />
                            <span className="text-sm font-bold text-gray-800">
                                {boardVisibility.noticeAdminOnlyReplies ? '관리자만 보기 (숨김 중)' : '전체 공개'}
                            </span>
                        </label>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-lg border border-gray-200 bg-gray-50/70">
                        <div>
                            <div className="text-sm font-bold text-gray-800">커뮤니티 &apos;질문오토봇(QnA)&apos; 게시판 숨김 설정</div>
                            <div className="text-xs text-gray-500 mt-0.5">
                                상단 메뉴·사이드바·홈페이지·페이지에서 질문오토봇 게시판을 일반 방문자에게 숨기고 관리자만 볼 수 있도록 설정
                            </div>
                        </div>
                        <label className="inline-flex items-center gap-2.5 px-4 py-2 rounded-lg border border-gray-200 bg-white cursor-pointer select-none flex-shrink-0">
                            <input
                                type="checkbox"
                                checked={boardVisibility.hideQnaForPublic}
                                disabled={savingBoardMeta}
                                onChange={(e) =>
                                    handleUpdateBoardVisibility({ hideQnaForPublic: e.target.checked })
                                }
                                className="w-4 h-4 accent-indigo-600 cursor-pointer"
                            />
                            <span className="text-sm font-bold text-gray-800">
                                {boardVisibility.hideQnaForPublic ? '관리자만 보기 (숨김 중)' : '전체 공개'}
                            </span>
                        </label>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-lg border border-gray-200 bg-gray-50/70">
                        <div>
                            <div className="text-sm font-bold text-gray-800">질문오토봇(QnA) &apos;답변/댓글&apos; 표시 설정</div>
                            <div className="text-xs text-gray-500 mt-0.5">
                                질문오토봇 게시글 상세 화면의 답변/댓글 영역을 숨겨 관리자만 보이도록 하거나 전체 공개로 설정
                            </div>
                        </div>
                        <label className="inline-flex items-center gap-2.5 px-4 py-2 rounded-lg border border-gray-200 bg-white cursor-pointer select-none flex-shrink-0">
                            <input
                                type="checkbox"
                                checked={boardVisibility.qnaAdminOnlyReplies}
                                disabled={savingBoardMeta}
                                onChange={(e) =>
                                    handleUpdateBoardVisibility({ qnaAdminOnlyReplies: e.target.checked })
                                }
                                className="w-4 h-4 accent-indigo-600 cursor-pointer"
                            />
                            <span className="text-sm font-bold text-gray-800">
                                {boardVisibility.qnaAdminOnlyReplies ? '관리자만 보기 (숨김 중)' : '전체 공개'}
                            </span>
                        </label>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-lg border border-gray-200 bg-gray-50/70">
                        <div>
                            <div className="text-sm font-bold text-gray-800">커뮤니티 &apos;수강후기&apos; 게시판 숨김 설정</div>
                            <div className="text-xs text-gray-500 mt-0.5">
                                상단 메뉴·사이드바·페이지에서 수강후기 게시판을 일반 방문자에게 숨기고 관리자만 볼 수 있도록 설정
                            </div>
                        </div>
                        <label className="inline-flex items-center gap-2.5 px-4 py-2 rounded-lg border border-gray-200 bg-white cursor-pointer select-none flex-shrink-0">
                            <input
                                type="checkbox"
                                checked={boardVisibility.hideReviewForPublic}
                                disabled={savingBoardMeta}
                                onChange={(e) =>
                                    handleUpdateBoardVisibility({ hideReviewForPublic: e.target.checked })
                                }
                                className="w-4 h-4 accent-indigo-600 cursor-pointer"
                            />
                            <span className="text-sm font-bold text-gray-800">
                                {boardVisibility.hideReviewForPublic ? '관리자만 보기 (숨김 중)' : '전체 공개'}
                            </span>
                        </label>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-lg border border-gray-200 bg-gray-50/70">
                        <div>
                            <div className="text-sm font-bold text-gray-800">수강후기 &apos;답변/댓글&apos; 표시 설정</div>
                            <div className="text-xs text-gray-500 mt-0.5">
                                수강후기 게시글 상세 화면의 답변/댓글 영역을 숨겨 관리자만 보이도록 하거나 전체 공개로 설정
                            </div>
                        </div>
                        <label className="inline-flex items-center gap-2.5 px-4 py-2 rounded-lg border border-gray-200 bg-white cursor-pointer select-none flex-shrink-0">
                            <input
                                type="checkbox"
                                checked={boardVisibility.reviewAdminOnlyReplies}
                                disabled={savingBoardMeta}
                                onChange={(e) =>
                                    handleUpdateBoardVisibility({ reviewAdminOnlyReplies: e.target.checked })
                                }
                                className="w-4 h-4 accent-indigo-600 cursor-pointer"
                            />
                            <span className="text-sm font-bold text-gray-800">
                                {boardVisibility.reviewAdminOnlyReplies ? '관리자만 보기 (숨김 중)' : '전체 공개'}
                            </span>
                        </label>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-lg border border-gray-200 bg-gray-50/70">
                        <div>
                            <div className="text-sm font-bold text-gray-800">커뮤니티 &apos;관련사이트&apos; 게시판 숨김 설정</div>
                            <div className="text-xs text-gray-500 mt-0.5">
                                상단 메뉴·사이드바·페이지에서 관련사이트 게시판을 일반 방문자에게 숨기고 관리자만 볼 수 있도록 설정
                            </div>
                        </div>
                        <label className="inline-flex items-center gap-2.5 px-4 py-2 rounded-lg border border-gray-200 bg-white cursor-pointer select-none flex-shrink-0">
                            <input
                                type="checkbox"
                                checked={boardVisibility.hideSitesForPublic}
                                disabled={savingBoardMeta}
                                onChange={(e) =>
                                    handleUpdateBoardVisibility({ hideSitesForPublic: e.target.checked })
                                }
                                className="w-4 h-4 accent-indigo-600 cursor-pointer"
                            />
                            <span className="text-sm font-bold text-gray-800">
                                {boardVisibility.hideSitesForPublic ? '관리자만 보기 (숨김 중)' : '전체 공개'}
                            </span>
                        </label>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-lg border border-gray-200 bg-gray-50/70">
                        <div>
                            <div className="text-sm font-bold text-gray-800">제과제빵 · 조리 · 디저트 · 케이크 게시판 &apos;이름 · 날짜 · 조회수&apos; 표시</div>
                            <div className="text-xs text-gray-500 mt-0.5">
                                제과제빵·조리·디저트·케이크 게시판의 이름·날짜·조회수 표시 여부
                            </div>
                        </div>
                        <label className="inline-flex items-center gap-2.5 px-4 py-2 rounded-lg border border-gray-200 bg-white cursor-pointer select-none flex-shrink-0">
                            <input
                                type="checkbox"
                                checked={boardVisibility.hideCourseBoardMetaForPublic}
                                disabled={savingBoardMeta}
                                onChange={(e) =>
                                    handleUpdateBoardVisibility({ hideCourseBoardMetaForPublic: e.target.checked })
                                }
                                className="w-4 h-4 accent-indigo-600 cursor-pointer"
                            />
                            <span className="text-sm font-bold text-gray-800">
                                {boardVisibility.hideCourseBoardMetaForPublic ? '관리자만 보기 (숨김 중)' : '전체 공개'}
                            </span>
                        </label>
                    </div>
                </div>
            </div>

            <div
                id="content-protection"
                className="bg-white rounded-xl shadow-sm border border-gray-100 p-8 mb-6"
            >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div>
                        <h2 className="text-lg font-semibold text-gray-800 border-l-4 border-indigo-600 pl-3 flex items-center gap-2">
                            <ShieldCheck size={18} className="text-indigo-600" />
                            홈페이지 복사 · 우클릭 · 캡처/촬영 방지 설정
                        </h2>
                        <p className="text-sm text-gray-500 mt-2">
                            방문자의 마우스 오른쪽 클릭, 텍스트/이미지 복사, 모바일 사진 길게 눌러 저장, 인쇄 및 화면 캡처 시도를 설정하거나 해제할 수 있습니다.
                        </p>
                    </div>
                    <label className="inline-flex items-center gap-2.5 px-4 py-2.5 rounded-lg border border-gray-200 bg-gray-50 cursor-pointer select-none flex-shrink-0">
                        <input
                            type="checkbox"
                            checked={contentProtection.enabled}
                            disabled={savingProtection}
                            onChange={(e) => handleUpdateProtection({ enabled: e.target.checked })}
                            className="w-4 h-4 accent-indigo-600 cursor-pointer"
                        />
                        <span className="text-sm font-bold text-gray-800">
                            {contentProtection.enabled ? '보호 설정됨 (차단 중)' : '보호 해제됨 (허용)'}
                        </span>
                    </label>
                </div>

                <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-3 pt-4 border-t border-gray-100">
                    <label className="flex items-start gap-2.5 p-3 rounded-lg border border-gray-200 bg-gray-50/70 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={contentProtection.blockRightClick}
                            disabled={savingProtection || !contentProtection.enabled}
                            onChange={(e) => handleUpdateProtection({ blockRightClick: e.target.checked })}
                            className="w-4 h-4 mt-0.5 accent-indigo-600 cursor-pointer"
                        />
                        <div>
                            <div className="text-sm font-semibold text-gray-800">오른쪽 마우스 · 모바일 사진 저장 금지</div>
                            <div className="text-xs text-gray-500 mt-0.5">우클릭 메뉴 및 스마트폰 이미지 길게 누르기 저장 차단</div>
                        </div>
                    </label>

                    <label className="flex items-start gap-2.5 p-3 rounded-lg border border-gray-200 bg-gray-50/70 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={contentProtection.blockCopyAndSelect}
                            disabled={savingProtection || !contentProtection.enabled}
                            onChange={(e) => handleUpdateProtection({ blockCopyAndSelect: e.target.checked })}
                            className="w-4 h-4 mt-0.5 accent-indigo-600 cursor-pointer"
                        />
                        <div>
                            <div className="text-sm font-semibold text-gray-800">복사 · 드래그 · 소스보기 단축키 금지</div>
                            <div className="text-xs text-gray-500 mt-0.5">텍스트 선택/복사(Ctrl+C/Cmd+C), 저장(Ctrl+S), F12 차단</div>
                        </div>
                    </label>

                    <label className="flex items-start gap-2.5 p-3 rounded-lg border border-gray-200 bg-gray-50/70 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={contentProtection.blockPrintAndCapture}
                            disabled={savingProtection || !contentProtection.enabled}
                            onChange={(e) => handleUpdateProtection({ blockPrintAndCapture: e.target.checked })}
                            className="w-4 h-4 mt-0.5 accent-indigo-600 cursor-pointer"
                        />
                        <div>
                            <div className="text-sm font-semibold text-gray-800">인쇄(PDF) · 화면 전환 캡처 가림</div>
                            <div className="text-xs text-gray-500 mt-0.5">인쇄/PrintScreen 차단 및 스마트폰 앱 전환 시 미리보기 가림</div>
                        </div>
                    </label>

                    <label className="flex items-start gap-2.5 p-3 rounded-lg border border-gray-200 bg-gray-50/70 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={contentProtection.showWatermark}
                            disabled={savingProtection || !contentProtection.enabled}
                            onChange={(e) => handleUpdateProtection({ showWatermark: e.target.checked })}
                            className="w-4 h-4 mt-0.5 accent-indigo-600 cursor-pointer"
                        />
                        <div>
                            <div className="text-sm font-semibold text-gray-800">화면 보안 워터마크 표시</div>
                            <div className="text-xs text-gray-500 mt-0.5">화면/사진 위 옅은 학원명·도메인 워터마크 표시 (촬영 억제)</div>
                        </div>
                    </label>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-gray-100">
                    <label className="inline-flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={contentProtection.allowForAdmin}
                            disabled={savingProtection || !contentProtection.enabled}
                            onChange={(e) => handleUpdateProtection({ allowForAdmin: e.target.checked })}
                            className="w-4 h-4 accent-indigo-600 cursor-pointer"
                        />
                        <span className="font-medium">관리자 로그인 시 홈페이지에서도 예외 허용 (체크 시 본인 화면은 차단 안 됨)</span>
                    </label>
                    {protectionStatus && (
                        <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full">
                            {protectionStatus}
                        </span>
                    )}
                </div>

                <div className="mt-4 p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed">
                    <strong>안내:</strong> 웹 브라우저의 우클릭·드래그 복사·이미지 길게 눌러 저장·인쇄·화면 전환 캡처는 즉시 차단됩니다.
                    다만, 스마트폰 자체 물리 버튼 스크린샷(전원+볼륨 버튼)이나 다른 휴대폰 카메라로 모니터를 직접 촬영하는 행위는
                    모든 일반 웹 브라우저 정책상 하드웨어 차단이 불가하므로, 위의 <strong>화면 보안 워터마크</strong>를 함께 켜두시는 것을 권장합니다.
                </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-8">
                <form onSubmit={handleSave} autoComplete="off" className="space-y-6">
                    <div className="space-y-4">
                        <h2 className="text-lg font-semibold text-gray-800 border-l-4 border-indigo-500 pl-3">
                            Supabase 연결 정보
                        </h2>
                        <p className="text-sm text-gray-500 bg-gray-50 p-4 rounded-lg">
                            ⚠️ 이곳에 입력된 정보는 브라우저(localStorage)에 저장되며, 배포된 환경변수보다 우선순위를 가집니다.
                            API Key는 반드시 <strong>Anon (Public) Key</strong>만 입력해주세요.
                        </p>

                        <div>
                            <label className="block text-sm font-bold text-gray-700 mb-2">Project URL</label>
                            <input
                                type="url"
                                name="supabase_project_url"
                                autoComplete="off"
                                className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none transition-all font-mono text-sm"
                                placeholder="https://your-project.supabase.co"
                                value={url}
                                onChange={(e) => setUrl(e.target.value)}
                                required
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-bold text-gray-700 mb-2">Publishable API Key (Anon)</label>
                            <div className="relative">
                                <input
                                    type="password"
                                    name="supabase_anon_key"
                                    autoComplete="new-password"
                                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none transition-all font-mono text-sm pr-10"
                                    placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                                    value={key}
                                    onChange={(e) => setKey(e.target.value)}
                                    required
                                />
                            </div>
                            <p className="text-xs text-gray-400 mt-1">보안을 위해 마스킹 처리됩니다.</p>
                        </div>
                    </div>

                    <div className="pt-6 border-t border-gray-100 flex items-center justify-between gap-4">
                        <button
                            type="button"
                            onClick={handleReset}
                            className="px-6 py-3 text-red-600 font-bold hover:bg-red-50 rounded-lg transition-colors text-sm"
                        >
                            설정 초기화
                        </button>
                        <button
                            type="submit"
                            className="flex items-center gap-2 px-8 py-3 bg-indigo-600 text-white font-bold rounded-lg hover:bg-indigo-700 transition-colors shadow-md hover:shadow-lg transform active:scale-95 duration-200"
                        >
                            <Save size={20} />
                            저장 및 적용
                        </button>
                    </div>
                </form>
            </div>

            {authUnlockModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4">
                    <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-2xl border border-gray-200">
                        <div className="flex items-center gap-2 text-gray-900 font-bold text-lg mb-1">
                            <Lock size={20} className="text-amber-600" />
                            숨김 해제 비밀번호 확인
                        </div>
                        <p className="text-xs text-gray-500 mb-4">
                            &apos;로그인 · 회원가입&apos; 표시 숨김을 해제하려면 비밀번호를 입력해 주세요.
                        </p>

                        <div className="relative flex items-center">
                            <input
                                type="text"
                                autoFocus
                                autoComplete="off"
                                value={authPassword}
                                onChange={(e) => {
                                    setAuthPassword(e.target.value);
                                    if (authPasswordError) setAuthPasswordError('');
                                }}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                                        e.preventDefault();
                                        handleSubmitAuthUnlock();
                                    } else if (e.key === 'Escape') {
                                        setAuthUnlockModalOpen(false);
                                    }
                                }}
                                placeholder="비밀번호 입력"
                                style={
                                    {
                                        WebkitTextSecurity: showAuthPassword ? 'none' : 'disc',
                                    } as React.CSSProperties
                                }
                                className="w-full rounded-lg border border-gray-300 px-3.5 py-2.5 pr-20 text-sm text-gray-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                            />
                            <button
                                type="button"
                                onClick={() => setShowAuthPassword((prev) => !prev)}
                                className="absolute right-2 inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-gray-600 hover:bg-gray-100 hover:text-gray-900"
                                title={showAuthPassword ? '비밀번호 숨기기' : '비밀번호 보기'}
                            >
                                {showAuthPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                                {showAuthPassword ? '숨기기' : '보기'}
                            </button>
                        </div>

                        {authPasswordError && (
                            <p className="mt-2 text-xs font-semibold text-red-600">{authPasswordError}</p>
                        )}

                        <div className="mt-5 flex justify-end gap-2">
                            <button
                                type="button"
                                disabled={verifyingAuthPassword}
                                onClick={() => {
                                    setAuthUnlockModalOpen(false);
                                    setAuthPassword('');
                                    setShowAuthPassword(false);
                                    setAuthPasswordError('');
                                }}
                                className="rounded-lg border border-gray-200 bg-gray-100 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-200"
                            >
                                취소
                            </button>
                            <button
                                type="button"
                                disabled={verifyingAuthPassword}
                                onClick={handleSubmitAuthUnlock}
                                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                            >
                                {verifyingAuthPassword ? '확인 중...' : '해제 확인'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
