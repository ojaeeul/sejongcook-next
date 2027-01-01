'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import SuccessModal from '@/components/SuccessModal';
import CourseRecruitPopup, { CourseRecruitContent, hexToRgba } from '@/components/templates/CourseRecruitPopup';
import CourseRecruitPopupV2 from '@/components/templates/CourseRecruitPopupV2';
import { exportPopupToPdf, printPosterFullBleed, PosterPaperSize, PosterDpi } from '@/utils/posterPdfExporter';

const TEXT_COLOR_PRESETS = [
    { name: '흰색', color: '#ffffff' },
    { name: '노란색', color: '#fde047' },
    { name: '검정', color: '#111827' },
    { name: '파랑', color: '#0369a1' },
    { name: '주황', color: '#ea580c' },
    { name: '빨강', color: '#dc2626' },
];

const BOX_BG_PRESETS = [
    { name: '투명 (0%)', backgroundColor: '#ffffff', opacity: 0 },
    { name: '반투명 흰색', backgroundColor: '#ffffff', opacity: 40 },
    { name: '흰색', backgroundColor: '#ffffff', opacity: 95 },
    { name: '노란색', backgroundColor: '#fef08a', opacity: 85 },
    { name: '반투명 노랑', backgroundColor: '#fef08a', opacity: 45 },
    { name: '반투명 검정', backgroundColor: '#000000', opacity: 55 },
    { name: '하늘색', backgroundColor: '#e0f2fe', opacity: 85 },
];

interface Popup {
    id: number;
    title: string;
    type?: 'image' | 'template';
    templateId?: string;
    imageUrl?: string;
    content?: CourseRecruitContent;
    link: string;
    isActive: boolean;
    showInPreview?: boolean;
    previewStatus?: 'ongoing' | 'ended';
    previewOrder?: number;
    position: { top: number; left: number };
    size: { width: number; height: number };
    startDate?: string;
    endDate?: string;
}

export default function AdminPopupsPage() {
    const [popups, setPopups] = useState<Popup[]>([]);
    const [loading, setLoading] = useState(true);
    const [uploading, setUploading] = useState(false); // New uploading state
    const [editingId, setEditingId] = useState<number | null>(null);
    const [editForm, setEditForm] = useState<Popup | null>(null);
    const [resetText, setResetText] = useState('🔄 내 브라우저 24시간 안보기 해제');
    const [posterPopup, setPosterPopup] = useState<Popup | null>(null);
    const [posterPaperSize, setPosterPaperSize] = useState<PosterPaperSize>('A4');
    const [posterDpi, setPosterDpi] = useState<PosterDpi>(600);
    const [posterFit, setPosterFit] = useState<'cover' | 'contain'>('cover');
    const [isExportingPdf, setIsExportingPdf] = useState(false);
    const [previewOrderNotice, setPreviewOrderNotice] = useState('');

    const handleDownloadPosterPdf = async (targetPopup: Popup, paperSize: PosterPaperSize) => {
        if (isExportingPdf) return;
        setIsExportingPdf(true);
        try {
            await exportPopupToPdf(targetPopup, paperSize, posterFit, posterDpi);
        } catch (err) {
            console.error('Poster PDF export error:', err);
            alert('고화질 PDF 생성 중 오류가 발생했습니다: ' + (err instanceof Error ? err.message : '알 수 없는 오류'));
        } finally {
            setIsExportingPdf(false);
        }
    };

    const handlePrintPoster = async () => {
        if (!posterPopup || isExportingPdf) return;
        setIsExportingPdf(true);
        try {
            await printPosterFullBleed(posterPopup, posterPaperSize, posterFit, posterDpi);
        } catch (err) {
            console.error('Poster print error:', err);
            alert('인쇄 준비 중 오류가 발생했습니다.');
        } finally {
            setIsExportingPdf(false);
        }
    };

    useEffect(() => {
        fetchPopups();
    }, []);

    const fetchPopups = async () => {
        try {
            const url = `/api/admin/popups?_t=${Date.now()}`;
            const res = await fetch(url, { cache: 'no-store' });
            if (res.ok) {
                const data = await res.json();
                setPopups(data);
            }
        } catch (error) {
            console.error('Failed to fetch popups', error);
        } finally {
            setLoading(false);
        }
    };

    const handleToggleActive = async (id: number, currentStatus: boolean) => {
        const nextActive = !currentStatus;
        const updatedPopups = popups.map(p =>
            p.id === id
                ? {
                    ...p,
                    isActive: nextActive,
                    // Keep popup in 미리보기 board even when popup window is turned off
                    showInPreview: nextActive ? true : (p.showInPreview ?? true),
                    previewStatus: p.previewStatus || (nextActive ? 'ongoing' : 'ended'),
                }
                : p
        );
        setPopups(updatedPopups);
        await savePopups(updatedPopups);
    };

    const handleToggleShowInPreview = async (id: number, currentShow: boolean) => {
        const updatedPopups = popups.map(p =>
            p.id === id ? { ...p, showInPreview: !currentShow } : p
        );
        setPopups(updatedPopups);
        await savePopups(updatedPopups);
    };

    const handleChangePreviewStatus = async (id: number, nextStatus: 'ongoing' | 'ended') => {
        const updatedPopups = popups.map(p =>
            p.id === id
                ? {
                    ...p,
                    showInPreview: p.showInPreview ?? true,
                    previewStatus: nextStatus,
                }
                : p
        );
        setPopups(updatedPopups);
        await savePopups(updatedPopups);
    };

    const addNewImagePopup = async () => {
        const newId = popups.length > 0 ? Math.max(...popups.map(p => p.id)) + 1 : 1;
        const newPopup: Popup = {
            id: newId,
            title: `새 이미지 팝업 ${newId}`,
            type: 'image',
            imageUrl: '',
            link: '/',
            isActive: false,
            showInPreview: true,
            previewStatus: 'ongoing',
            position: { top: 100, left: 100 },
            size: { width: 400, height: 600 }
        };
        const updatedPopups = [newPopup, ...popups];
        setPopups(updatedPopups);
        await savePopups(updatedPopups);
        startEdit(newPopup);
    };

    const addNewTemplatePopupV2 = async () => {
        const newId = popups.length > 0 ? Math.max(...popups.map(p => p.id)) + 1 : 1;
        const newPopup: Popup = {
            id: newId,
            title: `새 포스터 템플릿 ${newId}`,
            type: 'template',
            templateId: 'course_recruit_v2',
            link: '/',
            isActive: false,
            showInPreview: true,
            previewStatus: 'ongoing',
            position: { top: 100, left: 100 },
            size: { width: 500, height: 750 },
            content: {
                textVisible: true,
                badgeText: '기초부터 확실하게!',
                title: '주말(토요일)\n제과·제빵 정규반',
                subText: '세종요리제과기술학원만의 특별한 노하우 전수',
                mainImage: '',
                scheduleA: { label: '모집기간', period: '상시모집! 언제든 신청 가능', time: '' },
                scheduleB: { label: '수업시간', period: '매주 토요일 진행', time: '제과(오전 10:00) / 제빵(오후 진행)' },
                scheduleC: { label: '수업내용', period: '제과기능사 / 제빵기능사 실기 품목', time: '매주 2가지씩 집중 실습' },
                footerContact: '',
                titleStyle: {},
                subTextStyle: {}
            }
        };
        const updatedPopups = [newPopup, ...popups];
        setPopups(updatedPopups);
        await savePopups(updatedPopups);
        startEdit(newPopup);
    };

    const deletePopup = async (id: number) => {
        if (!confirm('정말 삭제하시겠습니까?')) return;
        const updatedPopups = popups.filter(p => p.id !== id);
        setPopups(updatedPopups);
        await savePopups(updatedPopups);
    };

    const movePreviewBoardItem = async (popupId: number, direction: 'up' | 'down') => {
        const previewList = popups.filter(p => (p.showInPreview ?? p.isActive));
        const idx = previewList.findIndex(p => p.id === popupId);
        if (idx === -1) return;
        const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
        if (swapIdx < 0 || swapIdx >= previewList.length) return;

        const reorderedPreview = [...previewList];
        [reorderedPreview[idx], reorderedPreview[swapIdx]] = [reorderedPreview[swapIdx], reorderedPreview[idx]];

        const orderMap = new Map<number, number>();
        reorderedPreview.forEach((item, i) => orderMap.set(item.id, i + 1));
        const nonPreviewItems = popups.filter(p => !(p.showInPreview ?? p.isActive));
        nonPreviewItems.forEach((item, i) => orderMap.set(item.id, reorderedPreview.length + i + 1));

        const updatedPopups = popups
            .map(p => ({ ...p, previewOrder: orderMap.get(p.id) ?? p.id }))
            .sort((a, b) => (a.previewOrder ?? a.id) - (b.previewOrder ?? b.id));

        setPopups(updatedPopups);
        await savePopups(updatedPopups);
        setPreviewOrderNotice('✅ 미리보기 게시물 순서가 저장되었습니다.');
        setTimeout(() => setPreviewOrderNotice(''), 2500);
    };

    const movePopup = async (index: number, direction: 'up' | 'down') => {
        const newPopups = [...popups];
        if (direction === 'up' && index > 0) {
            [newPopups[index - 1], newPopups[index]] = [newPopups[index], newPopups[index - 1]];
        } else if (direction === 'down' && index < newPopups.length - 1) {
            [newPopups[index + 1], newPopups[index]] = [newPopups[index], newPopups[index + 1]];
        } else {
            return;
        }
        const reordered = newPopups.map((p, idx) => ({
            ...p,
            previewOrder: idx + 1,
        }));
        setPopups(reordered);
        await savePopups(reordered);
    };

    const savePopups = async (data: Popup[]) => {
        try {
            const url = '/api/admin/popups?_t=' + Date.now();
            const res = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data),
            });
            if (!res.ok) throw new Error('Save failed');
        } catch (error) {
            console.error('Failed to save', error);
            alert('저장 실패');
        }
    };

    // New Image Upload Handler
    const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>, targetField: string) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setUploading(true);
        const formData = new FormData();
        formData.append('file', file);

        try {
            const url = '/api/admin/upload?_t=' + Date.now();
            const res = await fetch(url, {
                method: 'POST',
                body: formData,
            });

            if (!res.ok) throw new Error('Upload failed');

            const data = await res.json();
            handleEditChange(targetField, data.url); // Update the specific field with the new URL
        } catch (error) {
            console.error('Upload error', error);
            alert('이미지 업로드에 실패했습니다.');
        } finally {
            setUploading(false);
            // Reset input value to allow re-uploading same file if needed
            e.target.value = '';
        }
    };

    const startEdit = (popup: Popup) => {
        setEditingId(popup.id);
        // Deep copy needed for nested content
        // Initialize default empty styles if they don't exist
        const form = JSON.parse(JSON.stringify(popup));
        if (form.content) {
            if (!form.content.titleStyle) form.content.titleStyle = {};
            if (!form.content.subTextStyle) form.content.subTextStyle = {};
            if (!form.content.scheduleBoxStyle) form.content.scheduleBoxStyle = {};
            if (!form.content.scheduleTextStyle) form.content.scheduleTextStyle = {};
        }
        setEditForm(form);
    };

    const cancelEdit = () => {
        setEditingId(null);
        setEditForm(null);
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const handleEditChange = (field: string, value: any) => {
        if (!editForm) return;

        if (field.includes('.')) {
            const parts = field.split('.');
            // Handle simple nested (position.top) or deeper (content.scheduleA.time)
            setEditForm(prev => {
                const newState = JSON.parse(JSON.stringify(prev)); // deep copy
                let current = newState;
                for (let i = 0; i < parts.length - 1; i++) {
                    // Create object if it doesn't exist (for deep nesting like content.titleStyle.color)
                    if (!current[parts[i]]) current[parts[i]] = {};
                    current = current[parts[i]];
                }
                current[parts[parts.length - 1]] = value;
                return newState;
            });
        } else {
            setEditForm({ ...editForm, [field]: value });
        }
    };

    const [showSuccess, setShowSuccess] = useState(false);

    const saveEdit = async () => {
        if (!editForm) return;
        const updatedPopups = popups.map(p => p.id === editForm.id ? editForm : p);
        setPopups(updatedPopups);
        await savePopups(updatedPopups);
        setEditingId(null);
        setEditForm(null);
        setShowSuccess(true);
    };

    if (loading) return <div className="p-8">Loading...</div>;

    return (
        <div className="p-8 bg-gray-50 min-h-screen font-sans">
            <div className="flex justify-between items-center mb-8 border-b pb-4">
                <div className="flex items-center gap-4">
                    <h1 className="text-3xl font-extrabold text-gray-900">팝업 관리자</h1>
                    <button 
                        onClick={() => {
                            const keysToRemove = [];
                            for (let i = 0; i < localStorage.length; i++) {
                                const key = localStorage.key(i);
                                if (key && key.startsWith('popup_hidden_')) {
                                    keysToRemove.push(key);
                                }
                            }
                            keysToRemove.forEach(k => localStorage.removeItem(k));
                            setResetText('✅ 해제되었습니다!');
                            setTimeout(() => {
                                setResetText('🔄 내 브라우저 24시간 안보기 해제');
                            }, 3000);
                        }}
                        className="text-xs bg-gray-200 text-gray-700 px-3 py-1.5 rounded hover:bg-gray-300 font-bold transition-colors"
                    >
                        {resetText}
                    </button>
                </div>
                <div className="flex gap-2">
                    <button onClick={addNewImagePopup} className="bg-indigo-600 text-white px-4 py-2.5 rounded-lg shadow font-bold hover:bg-indigo-700 transition-colors flex items-center gap-2 text-sm">
                        <span>➕</span> 이미지 팝업 추가
                    </button>
                    <button onClick={addNewTemplatePopupV2} className="bg-purple-600 text-white px-4 py-2.5 rounded-lg shadow font-bold hover:bg-purple-700 transition-colors flex items-center gap-2 text-sm">
                        <span>➕</span> 포스터 템플릿(V2) 추가
                    </button>
                </div>
            </div>

            <div className="bg-blue-50 border-l-4 border-blue-500 p-4 mb-6 rounded shadow-sm">
                <p className="text-sm text-blue-800 font-bold">
                    💡 팝업 노출 순서 안내: 목록의 가장 <b>위에 있는 팝업</b>이 방문자의 화면에서 <b>제일 앞(위)에</b> 표시됩니다.
                </p>
            </div>

            {/* Dedicated Preview Board Order & Status Manager */}
            {(() => {
                const previewItems = popups.filter(p => (p.showInPreview ?? p.isActive));
                return (
                    <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-5 mb-8 shadow-sm">
                        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                            <div>
                                <h2 className="text-base font-extrabold text-gray-900">
                                    📋 미리보기 게시판 순서 및 상태 설정 ({previewItems.length}건)
                                </h2>
                                <p className="text-xs text-gray-600 mt-0.5">
                                    메인 <strong>미리보기</strong>와 <strong>/preview 포스터 게시판</strong>에 표시되는 순서와 <strong>상시 모집 진행 중 / 종료</strong> 상태를 바로 바꿀 수 있습니다.
                                </p>
                            </div>
                            {previewOrderNotice && (
                                <span className="text-xs font-bold text-emerald-700 bg-emerald-100 px-3 py-1 rounded-full">
                                    {previewOrderNotice}
                                </span>
                            )}
                        </div>
                        {previewItems.length === 0 ? (
                            <p className="text-xs text-gray-500 py-2">현재 미리보기 게시판에 등록된 항목이 없습니다. 아래 목록에서 &quot;미리보기 게시 ON&quot;을 눌러 추가하세요.</p>
                        ) : (
                            <div className="divide-y divide-amber-100 bg-white rounded-lg border border-amber-200 overflow-hidden">
                                {previewItems.map((item, idx) => (
                                    <div key={item.id} className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
                                        <div className="flex items-center gap-3 min-w-0">
                                            <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-amber-500 text-white text-xs font-extrabold shrink-0">
                                                {idx + 1}
                                            </span>
                                            <span className="font-bold text-sm text-gray-800 truncate">{item.title}</span>
                                            <span className={`text-[11px] px-2 py-0.5 rounded-full font-bold ${item.isActive ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                                                {item.isActive ? '팝업 ON' : '팝업 OFF'}
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-2 shrink-0">
                                            <select
                                                value={item.previewStatus || (item.isActive ? 'ongoing' : 'ended')}
                                                onChange={(e) => handleChangePreviewStatus(item.id, e.target.value as 'ongoing' | 'ended')}
                                                className={`px-2 py-1 rounded text-xs font-bold border cursor-pointer ${(item.previewStatus || (item.isActive ? 'ongoing' : 'ended')) === 'ended' ? 'bg-gray-100 text-gray-700 border-gray-300' : 'bg-emerald-50 text-emerald-700 border-emerald-300'}`}
                                            >
                                                <option value="ongoing">상시 모집 진행 중</option>
                                                <option value="ended">종료</option>
                                            </select>
                                            <button
                                                onClick={() => movePreviewBoardItem(item.id, 'up')}
                                                disabled={idx === 0}
                                                className={`px-2.5 py-1 rounded text-xs font-bold border ${idx === 0 ? 'text-gray-300 border-gray-100 cursor-not-allowed' : 'text-gray-700 border-gray-300 hover:bg-gray-50'}`}
                                            >
                                                ⬆️
                                            </button>
                                            <button
                                                onClick={() => movePreviewBoardItem(item.id, 'down')}
                                                disabled={idx === previewItems.length - 1}
                                                className={`px-2.5 py-1 rounded text-xs font-bold border ${idx === previewItems.length - 1 ? 'text-gray-300 border-gray-100 cursor-not-allowed' : 'text-gray-700 border-gray-300 hover:bg-gray-50'}`}
                                            >
                                                ⬇️
                                            </button>
                                            <button
                                                onClick={() => handleToggleShowInPreview(item.id, true)}
                                                className="px-2.5 py-1 rounded text-xs font-bold text-red-600 border border-red-200 hover:bg-red-50"
                                            >
                                                제외
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                );
            })()}

            <div className="space-y-8">
                {popups.map((popup, index) => (
                    <div key={popup.id} className="bg-white rounded-xl shadow-sm overflow-hidden border border-gray-200 ring-1 ring-black/5 hover:ring-blue-400 transition-all">
                        {/* Header */}
                        <div className="bg-gradient-to-r from-gray-50 to-white px-6 py-4 border-b flex justify-between items-center">
                            <div className="flex items-center gap-4">
                                <span className="bg-gray-200 text-gray-700 px-2 py-1 rounded text-xs font-mono font-bold">ID: {popup.id}</span>
                                <h3 className="font-bold text-xl text-gray-800">{popup.title}</h3>
                                <span className={`text-xs px-2.5 py-1 rounded-full font-bold uppercase tracking-wider ${popup.type === 'template' ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'}`}>
                                    {popup.type === 'template' ? (popup.templateId === 'course_recruit_v2' ? 'TEMPLATE V2' : 'TEMPLATE V1') : 'IMAGE'}
                                </span>
                            </div>
                            <div className="flex items-center gap-3">
                                <div className="flex items-center gap-1 mr-4 border-r pr-4">
                                    <button 
                                        onClick={() => movePopup(index, 'up')}
                                        disabled={index === 0}
                                        className={`px-2 py-1 rounded text-xs font-bold transition-colors ${index === 0 ? 'text-gray-300 cursor-not-allowed' : 'text-gray-600 hover:bg-gray-100 bg-white border'}`}
                                        title="순서 위로 올리기"
                                    >
                                        ⬆️ 위로
                                    </button>
                                    <button 
                                        onClick={() => movePopup(index, 'down')}
                                        disabled={index === popups.length - 1}
                                        className={`px-2 py-1 rounded text-xs font-bold transition-colors ${index === popups.length - 1 ? 'text-gray-300 cursor-not-allowed' : 'text-gray-600 hover:bg-gray-100 bg-white border'}`}
                                        title="순서 아래로 내리기"
                                    >
                                        ⬇️ 아래로
                                    </button>
                                </div>
                                <button
                                    onClick={() => handleToggleActive(popup.id, popup.isActive)}
                                    className={`px-4 py-1.5 rounded-full text-xs font-extrabold transition-all shadow-sm ${popup.isActive ? 'bg-green-500 text-white hover:bg-green-600' : 'bg-gray-200 text-gray-500 hover:bg-gray-300'}`}
                                    title="홈페이지 첫 화면 팝업창 자동 띄우기 ON/OFF (꺼도 미리보기 게시물은 유지됩니다)"
                                >
                                    {popup.isActive ? '팝업창 ON' : '팝업창 OFF'}
                                </button>
                                <button
                                    onClick={() => handleToggleShowInPreview(popup.id, popup.showInPreview ?? popup.isActive)}
                                    className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all ${(popup.showInPreview ?? popup.isActive) ? 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100' : 'bg-white text-gray-400 border-gray-200 hover:bg-gray-100'}`}
                                    title="미리보기 게시판에 이 포스터 게시물 유지/숨김"
                                >
                                    {(popup.showInPreview ?? popup.isActive) ? '미리보기 게시 ON' : '미리보기 숨김'}
                                </button>
                                <select
                                    value={popup.previewStatus || (popup.isActive ? 'ongoing' : 'ended')}
                                    onChange={(e) => handleChangePreviewStatus(popup.id, e.target.value as 'ongoing' | 'ended')}
                                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${(popup.previewStatus || (popup.isActive ? 'ongoing' : 'ended')) === 'ended' ? 'bg-gray-100 text-gray-700 border-gray-300' : 'bg-emerald-50 text-emerald-700 border-emerald-300'}`}
                                    title="미리보기 게시판에 표시될 모집/게시 상태 선택"
                                >
                                    <option value="ongoing">상시 모집 진행 중</option>
                                    <option value="ended">종료</option>
                                </select>
                                {editingId !== popup.id && (
                                    <>
                                        <button
                                            onClick={() => {
                                                setPosterPopup(popup);
                                                setPosterPaperSize('A4');
                                                setPosterFit('cover');
                                            }}
                                            className="bg-emerald-600 text-white border border-emerald-600 px-3.5 py-1.5 rounded text-xs hover:bg-emerald-700 font-bold shadow-sm transition-colors flex items-center gap-1"
                                            title="A4/A3 초고화질 실사 PDF 저장 및 여백 없는 인쇄"
                                        >
                                            🖨️ 포스터 인쇄/PDF
                                        </button>
                                        <button onClick={() => startEdit(popup)} className="bg-blue-600 text-white border border-blue-600 px-4 py-1.5 rounded text-xs hover:bg-blue-700 font-bold shadow-sm transition-colors">
                                            수정하기
                                        </button>
                                        <button onClick={() => deletePopup(popup.id)} className="bg-red-500 text-white px-4 py-1.5 rounded text-xs hover:bg-red-600 font-bold shadow-sm transition-colors">
                                            삭제
                                        </button>
                                    </>
                                )}
                            </div>
                        </div>

                        {/* Content / Edit Form */}
                        <div className="p-6">
                            {editingId === popup.id && editForm ? (
                                <div className="space-y-8 animate-fadeIn">
                                    {/* 1. Basic Settings */}
                                    <div className="bg-gray-50 p-5 rounded-lg border border-gray-200">
                                        <h4 className="text-sm font-black text-gray-500 uppercase mb-4 tracking-wide">기본 설정 (Basic Settings)</h4>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                                            <div>
                                                <label className="block text-sm font-bold text-gray-700 mb-1">팝업 제목 (관리자용)</label>
                                                <input type="text" value={editForm.title} onChange={(e) => handleEditChange('title', e.target.value)} className="w-full border p-2.5 rounded shadow-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-bold text-gray-700 mb-1">링크 URL (클릭 시 이동)</label>
                                                <input type="text" value={editForm.link} onChange={(e) => handleEditChange('link', e.target.value)} className="w-full border p-2.5 rounded shadow-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
                                            </div>
                                        </div>

                                        {/* Date Scheduling & Preview Board Settings */}
                                        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 p-4 bg-white rounded border border-gray-200">
                                            <div>
                                                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">📅 게시 시작일 (Start Date)</label>
                                                <input
                                                    type="date"
                                                    value={editForm.startDate || ''}
                                                    onChange={(e) => handleEditChange('startDate', e.target.value)}
                                                    className="w-full border p-2 rounded shadow-sm focus:ring-blue-500 text-sm font-mono"
                                                />
                                                <p className="text-[10px] text-gray-400 mt-1">* 설정 안하면 즉시 노출</p>
                                            </div>
                                            <div>
                                                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">📅 게시 종료일 (End Date)</label>
                                                <input
                                                    type="date"
                                                    value={editForm.endDate || ''}
                                                    onChange={(e) => handleEditChange('endDate', e.target.value)}
                                                    className="w-full border p-2 rounded shadow-sm focus:ring-blue-500 text-sm font-mono"
                                                />
                                                <p className="text-[10px] text-gray-400 mt-1">* 설정 안하면 계속 노출</p>
                                            </div>
                                            <div>
                                                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">📌 미리보기 게시판 상태</label>
                                                <select
                                                    value={editForm.previewStatus || (editForm.isActive ? 'ongoing' : 'ended')}
                                                    onChange={(e) => handleEditChange('previewStatus', e.target.value)}
                                                    className="w-full border p-2 rounded shadow-sm focus:ring-blue-500 text-sm font-bold"
                                                >
                                                    <option value="ongoing">상시 모집 진행 중</option>
                                                    <option value="ended">종료</option>
                                                </select>
                                                <p className="text-[10px] text-gray-400 mt-1">* 팝업을 꺼도 미리보기에 상태 표시</p>
                                            </div>
                                            <div>
                                                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">🔢 미리보기 게시 순서</label>
                                                <input
                                                    type="number"
                                                    min={1}
                                                    value={editForm.previewOrder ?? ''}
                                                    onChange={(e) => {
                                                        const n = parseInt(e.target.value, 10);
                                                        handleEditChange('previewOrder', Number.isNaN(n) ? undefined : n);
                                                    }}
                                                    placeholder={`기본 (${popup.id})`}
                                                    className="w-full border p-2 rounded shadow-sm focus:ring-blue-500 text-sm font-mono"
                                                />
                                                <label className="inline-flex items-center gap-1.5 text-xs text-gray-600 mt-1.5 cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        checked={editForm.showInPreview ?? editForm.isActive}
                                                        onChange={(e) => handleEditChange('showInPreview', e.target.checked)}
                                                        className="w-3.5 h-3.5 accent-amber-500"
                                                    />
                                                    미리보기 게시판에 유지
                                                </label>
                                            </div>
                                        </div>

                                        {/* Positioning Sliders for "Mouse Control" feel */}
                                        <div className="mt-8 bg-slate-100 p-6 rounded-xl border border-slate-200 shadow-inner">
                                            <h5 className="flex items-center gap-2 text-sm font-black text-slate-700 mb-5 uppercase tracking-wider border-b border-slate-200 pb-2">
                                                <span>🎛️ 레이아웃 정밀 제어 (Layout Control)</span>
                                            </h5>
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">

                                                {/* Position Control Group */}
                                                <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-200 transition-shadow hover:shadow-md">
                                                    <div className="flex items-center justify-between mb-4">
                                                        <span className="text-xs font-bold text-slate-500 uppercase flex items-center gap-1">📍 위치 (Position)</span>
                                                        <span className="text-xs font-mono text-blue-600 bg-blue-50 px-2 py-1 rounded font-bold border border-blue-100">
                                                            X: {editForm.position.left} / Y: {editForm.position.top}
                                                        </span>
                                                    </div>
                                                    <div className="space-y-6">
                                                        <div className="relative pt-1">
                                                            <div className="flex justify-between text-xs mb-2 font-bold text-slate-600">
                                                                <span>가로 이동 (Left)</span>
                                                                <span>{editForm.position.left}px</span>
                                                            </div>
                                                            <input
                                                                type="range"
                                                                min="0"
                                                                max="1600"
                                                                step="10"
                                                                value={editForm.position.left}
                                                                onChange={(e) => handleEditChange('position.left', Number(e.target.value))}
                                                                className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600 hover:accent-blue-500 touch-none"
                                                            />
                                                            <div className="flex justify-between text-[10px] text-slate-400 mt-1">
                                                                <span>0</span>
                                                                <span>1600</span>
                                                            </div>
                                                        </div>
                                                        <div className="relative pt-1">
                                                            <div className="flex justify-between text-xs mb-2 font-bold text-slate-600">
                                                                <span>세로 이동 (Top)</span>
                                                                <span>{editForm.position.top}px</span>
                                                            </div>
                                                            <input
                                                                type="range"
                                                                min="0"
                                                                max="1000"
                                                                step="10"
                                                                value={editForm.position.top}
                                                                onChange={(e) => handleEditChange('position.top', Number(e.target.value))}
                                                                className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600 hover:accent-blue-500 touch-none"
                                                            />
                                                            <div className="flex justify-between text-[10px] text-slate-400 mt-1">
                                                                <span>0</span>
                                                                <span>1000</span>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Size Control Group */}
                                                <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-200 transition-shadow hover:shadow-md">
                                                    <div className="flex items-center justify-between mb-4">
                                                        <span className="text-xs font-bold text-slate-500 uppercase flex items-center gap-1">📐 크기 (Size)</span>
                                                        <span className="text-xs font-mono text-purple-600 bg-purple-50 px-2 py-1 rounded font-bold border border-purple-100">
                                                            {editForm.size.width} x {editForm.size.height}
                                                        </span>
                                                    </div>
                                                    <div className="grid grid-cols-2 gap-4">
                                                        <div>
                                                            <label className="text-xs block mb-2 font-bold text-slate-600">너비 (Width)</label>
                                                            <div className="flex items-center gap-2 relative">
                                                                <input
                                                                    type="number"
                                                                    value={editForm.size.width}
                                                                    onChange={(e) => handleEditChange('size.width', Number(e.target.value))}
                                                                    className="w-full border-2 border-slate-100 p-2.5 rounded-lg text-center font-black text-slate-700 focus:border-purple-400 focus:ring-0 outline-none text-lg transition-colors"
                                                                />
                                                            </div>
                                                        </div>
                                                        <div>
                                                            <label className="text-xs block mb-2 font-bold text-slate-600">높이 (Height)</label>
                                                            <div className="flex items-center gap-2 relative">
                                                                <input
                                                                    type="number"
                                                                    value={editForm.size.height}
                                                                    onChange={(e) => handleEditChange('size.height', Number(e.target.value))}
                                                                    className="w-full border-2 border-slate-100 p-2.5 rounded-lg text-center font-black text-slate-700 focus:border-purple-400 focus:ring-0 outline-none text-lg transition-colors"
                                                                />
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <div className="mt-4 text-center">
                                                        <p className="text-[11px] text-slate-400 bg-slate-50 py-2 rounded-lg">
                                                            px 단위로 입력하세요 (기본: 500x500)
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* 2. Content Editing */}
                                    {editForm.type === 'template' && editForm.content ? (
                                        <div className="bg-yellow-50/50 p-6 rounded-lg border border-yellow-200 ring-1 ring-yellow-100">
                                            <div className="flex justify-between items-center mb-4 border-b border-yellow-200 pb-2">
                                                <h4 className="text-sm font-black text-yellow-800 uppercase tracking-wide">템플릿 내용 상세 수정</h4>
                                                <label className="flex items-center gap-2 cursor-pointer bg-white px-3 py-1 rounded-full border border-yellow-300 shadow-sm hover:bg-yellow-100 transition-colors">
                                                    <input
                                                        type="checkbox"
                                                        checked={editForm.content.textVisible !== false}
                                                        onChange={(e) => handleEditChange('content.textVisible', e.target.checked)}
                                                        className="w-4 h-4 text-orange-600 rounded focus:ring-orange-500"
                                                    />
                                                    <span className="text-xs font-bold text-gray-800">텍스트(제목/내용) 표시하기</span>
                                                </label>
                                            </div>

                                            <div className="grid md:grid-cols-2 gap-6 mb-6">
                                                <div>
                                                    <label className="block text-xs font-bold text-gray-600 mb-1">메인 타이틀 (큰 제목)</label>
                                                    <input type="text" value={editForm.content.title} onChange={(e) => handleEditChange('content.title', e.target.value)} className="w-full border p-2 rounded focus:ring-2 focus:ring-yellow-400 outline-none" />
                                                </div>
                                                <div>
                                                    <label className="block text-xs font-bold text-gray-600 mb-1">뱃지 텍스트 (좌측 상단)</label>
                                                    <input type="text" value={editForm.content.badgeText} onChange={(e) => handleEditChange('content.badgeText', e.target.value)} className="w-full border p-2 rounded focus:ring-2 focus:ring-yellow-400 outline-none" />
                                                </div>
                                                <div>
                                                    <label className="block text-xs font-bold text-gray-600 mb-1">서브 텍스트 (제목 위 강조)</label>
                                                    <input type="text" value={editForm.content.subText} onChange={(e) => handleEditChange('content.subText', e.target.value)} className="w-full border p-2 rounded focus:ring-2 focus:ring-yellow-400 outline-none" />
                                                </div>
                                                <div>
                                                    <label className="block text-xs font-bold text-gray-600 mb-1">배경 이미지 URL</label>
                                                    <div className="flex gap-2">
                                                        <input type="text" value={editForm.content.mainImage} onChange={(e) => handleEditChange('content.mainImage', e.target.value)} className="w-full border p-2 rounded focus:ring-2 focus:ring-yellow-400 outline-none" placeholder="/img/..." />
                                                        <label className={`whitespace-nowrap px-3 py-2 bg-yellow-500 text-white text-xs font-bold rounded cursor-pointer hover:bg-yellow-600 transition-colors flex items-center ${uploading ? 'opacity-50 pointer-events-none' : ''}`}>
                                                            {uploading ? '🔄' : '📁 내 PC에서 찾기'}
                                                            <input
                                                                type="file"
                                                                className="hidden"
                                                                accept="image/*"
                                                                onChange={(e) => handleImageUpload(e, 'content.mainImage')}
                                                            />
                                                        </label>
                                                    </div>
                                                    {editForm.content.mainImage && (
                                                        <div className="relative mt-2 h-20 w-32 border rounded overflow-hidden">
                                                            <Image
                                                                src={editForm.content.mainImage}
                                                                alt="Preview"
                                                                fill
                                                                className="object-cover"
                                                            />
                                                        </div>
                                                    )}
                                                </div>
                                            </div>

                                            {/* Style Controls */}
                                            <div className="bg-white p-5 rounded-lg border border-gray-200 mb-6 relative overflow-hidden">
                                                <div className="absolute top-0 right-0 p-2 opacity-10 pointer-events-none text-4xl">🎨</div>
                                                <h5 className="text-xs font-black text-slate-700 mb-4 uppercase tracking-wider border-b pb-2 flex items-center gap-2">
                                                    🎨 텍스트 스타일 상세 설정 (Text Style)
                                                </h5>

                                                <div className="grid md:grid-cols-2 gap-6">
                                                    {/* Title Style Control */}
                                                    <div className="space-y-3">
                                                        <label className="text-xs font-bold text-blue-600 bg-blue-50 inline-block px-2 py-0.5 rounded">메인 타이틀 스타일</label>
                                                        <div className="flex items-center gap-3">
                                                            <div className="flex-1">
                                                                <label className="text-[10px] text-gray-500 block mb-1">색상 (Color)</label>
                                                                <div className="flex items-center gap-2">
                                                                    <input
                                                                        type="color"
                                                                        value={editForm.content.titleStyle?.color || '#ffffff'}
                                                                        onChange={(e) => handleEditChange('content.titleStyle.color', e.target.value)}
                                                                        className="w-8 h-8 rounded border p-0.5 cursor-pointer"
                                                                    />
                                                                    <input
                                                                        type="text"
                                                                        value={editForm.content.titleStyle?.color || '#ffffff'}
                                                                        onChange={(e) => handleEditChange('content.titleStyle.color', e.target.value)}
                                                                        className="w-full text-xs border p-1.5 rounded uppercase font-mono"
                                                                    />
                                                                </div>
                                                            </div>
                                                            <div className="w-20">
                                                                <label className="text-[10px] text-gray-500 block mb-1">크기 (px)</label>
                                                                <input
                                                                    type="number"
                                                                    value={parseInt(String(editForm.content.titleStyle?.fontSize || 36))}
                                                                    onChange={(e) => handleEditChange('content.titleStyle.fontSize', parseInt(e.target.value))}
                                                                    className="w-full text-xs border p-1.5 rounded text-center font-bold"
                                                                />
                                                            </div>
                                                            <div className="w-auto flex flex-col items-center">
                                                                <label className="text-[10px] text-gray-500 block mb-1">굵게</label>
                                                                <input
                                                                    type="checkbox"
                                                                    checked={editForm.content.titleStyle?.fontWeight === 'bold' || editForm.content.titleStyle?.fontWeight === '900'}
                                                                    onChange={(e) => handleEditChange('content.titleStyle.fontWeight', e.target.checked ? '900' : 'normal')}
                                                                    className="w-5 h-5 accent-blue-600"
                                                                />
                                                            </div>
                                                        </div>
                                                    </div>

                                                    {/* SubText Style Control */}
                                                    <div className="space-y-3">
                                                        <label className="text-xs font-bold text-orange-600 bg-orange-50 inline-block px-2 py-0.5 rounded">서브 텍스트(강조) 스타일</label>
                                                        <div className="flex items-center gap-3">
                                                            <div className="flex-1">
                                                                <label className="text-[10px] text-gray-500 block mb-1">색상 (Color)</label>
                                                                <div className="flex items-center gap-2">
                                                                    <input
                                                                        type="color"
                                                                        value={editForm.content.subTextStyle?.color || '#facc15'}
                                                                        onChange={(e) => handleEditChange('content.subTextStyle.color', e.target.value)}
                                                                        className="w-8 h-8 rounded border p-0.5 cursor-pointer"
                                                                    />
                                                                    <input
                                                                        type="text"
                                                                        value={editForm.content.subTextStyle?.color || '#facc15'}
                                                                        onChange={(e) => handleEditChange('content.subTextStyle.color', e.target.value)}
                                                                        className="w-full text-xs border p-1.5 rounded uppercase font-mono"
                                                                    />
                                                                </div>
                                                            </div>
                                                            <div className="w-20">
                                                                <label className="text-[10px] text-gray-500 block mb-1">크기 (px)</label>
                                                                <input
                                                                    type="number"
                                                                    value={parseInt(String(editForm.content.subTextStyle?.fontSize || 14))}
                                                                    onChange={(e) => handleEditChange('content.subTextStyle.fontSize', parseInt(e.target.value))}
                                                                    className="w-full text-xs border p-1.5 rounded text-center font-bold"
                                                                />
                                                            </div>
                                                            <div className="w-auto flex flex-col items-center">
                                                                <label className="text-[10px] text-gray-500 block mb-1">굵게</label>
                                                                <input
                                                                    type="checkbox"
                                                                    checked={editForm.content.subTextStyle?.fontWeight !== 'normal'} // Default is bold, so checked if not 'normal'
                                                                    onChange={(e) => handleEditChange('content.subTextStyle.fontWeight', e.target.checked ? 'bold' : 'normal')}
                                                                    className="w-5 h-5 accent-orange-600"
                                                                />
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Schedule Box Scale Control */}
                                            <div className="bg-white p-5 rounded-lg border border-gray-200 mb-6 shadow-sm">
                                                <h5 className="text-xs font-black text-slate-700 mb-4 uppercase tracking-wider flex items-center gap-2">
                                                    🔍 중앙 시간표 박스 크기 조절 (Scale)
                                                </h5>
                                                <div className="flex items-center gap-4">
                                                    <input
                                                        type="range"
                                                        min="0.5"
                                                        max="2.0"
                                                        step="0.05"
                                                        value={editForm.content.scheduleScale || 1}
                                                        onChange={(e) => handleEditChange('content.scheduleScale', Number(e.target.value))}
                                                        className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600 hover:accent-blue-500 touch-none"
                                                    />
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-sm font-bold text-blue-600 bg-blue-50 px-2 py-1 rounded">
                                                            {editForm.content.scheduleScale ? editForm.content.scheduleScale.toFixed(2) : '1.00'}x
                                                        </span>
                                                        <button 
                                                            onClick={() => handleEditChange('content.scheduleScale', 1)}
                                                            className="text-[10px] bg-slate-100 px-2 py-1 rounded hover:bg-slate-200 font-bold"
                                                        >
                                                            초기화
                                                        </button>
                                                    </div>
                                                </div>
                                                <p className="text-[10px] text-gray-400 mt-2">
                                                    * 중앙의 오전반/저녁반 박스 크기를 숫자와 함께 전체적으로 확대 또는 축소합니다.
                                                </p>
                                            </div>

                                            {/* Schedule Box Background & Text Color Controls */}
                                            {(() => {
                                                const defaultOpacity = editForm.templateId === 'course_recruit_v2' ? 40 : 10;
                                                const boxOpacity = editForm.content.scheduleBoxStyle?.opacity ?? defaultOpacity;
                                                const boxBgColor = editForm.content.scheduleBoxStyle?.backgroundColor || '#ffffff';
                                                const defaultLabelColor = editForm.templateId === 'course_recruit_v2' ? '#0369a1' : '#eff6ff';
                                                const defaultPeriodColor = editForm.templateId === 'course_recruit_v2' ? '#111827' : '#ffffff';
                                                const defaultTimeColor = editForm.templateId === 'course_recruit_v2' ? '#374151' : '#fde047';
                                                const labelColor = editForm.content.scheduleTextStyle?.labelColor || defaultLabelColor;
                                                const periodColor = editForm.content.scheduleTextStyle?.periodColor || defaultPeriodColor;
                                                const timeColor = editForm.content.scheduleTextStyle?.timeColor || defaultTimeColor;

                                                const applyBoxPreset = (backgroundColor: string, opacity: number) => {
                                                    handleEditChange('content.scheduleBoxStyle', { backgroundColor, opacity });
                                                };

                                                const applyTextColor = (key: 'labelColor' | 'periodColor' | 'timeColor', color: string) => {
                                                    handleEditChange(`content.scheduleTextStyle.${key}`, color);
                                                };

                                                return (
                                                    <div className="bg-white p-5 rounded-lg border border-gray-200 mb-6 shadow-sm space-y-5">
                                                        <div className="flex items-center justify-between border-b pb-2">
                                                            <h5 className="text-xs font-black text-slate-700 uppercase tracking-wider flex items-center gap-2">
                                                                🎨 일정 박스 배경(투명/색상) &amp; 내용 글자 색상
                                                            </h5>
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    handleEditChange('content.scheduleBoxStyle', {});
                                                                    handleEditChange('content.scheduleTextStyle', {});
                                                                }}
                                                                className="text-[11px] bg-slate-100 hover:bg-slate-200 text-slate-700 px-2.5 py-1 rounded font-bold"
                                                            >
                                                                기본값 복원
                                                            </button>
                                                        </div>

                                                        {/* Box Background Presets + Opacity */}
                                                        <div className="space-y-3">
                                                            <label className="text-xs font-bold text-slate-700 block">1. 일정 박스 바탕색 &amp; 투명도</label>
                                                            <div className="flex flex-wrap gap-2">
                                                                {BOX_BG_PRESETS.map((preset) => {
                                                                    const isSelected = boxBgColor.toLowerCase() === preset.backgroundColor.toLowerCase() && boxOpacity === preset.opacity;
                                                                    return (
                                                                        <button
                                                                            key={preset.name}
                                                                            type="button"
                                                                            onClick={() => applyBoxPreset(preset.backgroundColor, preset.opacity)}
                                                                            className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all flex items-center gap-1.5 ${isSelected ? 'border-blue-600 ring-2 ring-blue-200 bg-blue-50 text-blue-800' : 'border-gray-200 bg-gray-50 hover:bg-gray-100 text-gray-700'}`}
                                                                        >
                                                                            <span
                                                                                className="w-3.5 h-3.5 rounded-full border border-gray-300 inline-block"
                                                                                style={{
                                                                                    backgroundColor: preset.opacity === 0 ? 'transparent' : hexToRgba(preset.backgroundColor, preset.opacity / 100),
                                                                                    backgroundImage: preset.opacity === 0 ? 'linear-gradient(45deg, #ccc 25%, transparent 25%), linear-gradient(-45deg, #ccc 25%, transparent 25%)' : undefined,
                                                                                    backgroundSize: '6px 6px'
                                                                                }}
                                                                            />
                                                                            {preset.name}
                                                                        </button>
                                                                    );
                                                                })}
                                                            </div>

                                                            <div className="grid md:grid-cols-2 gap-4 pt-1">
                                                                <div>
                                                                    <label className="text-[11px] text-gray-500 block mb-1">박스 배경 색상 직접 선택</label>
                                                                    <div className="flex items-center gap-2">
                                                                        <input
                                                                            type="color"
                                                                            value={boxBgColor}
                                                                            onChange={(e) => handleEditChange('content.scheduleBoxStyle.backgroundColor', e.target.value)}
                                                                            className="w-9 h-9 rounded border p-0.5 cursor-pointer"
                                                                        />
                                                                        <input
                                                                            type="text"
                                                                            value={boxBgColor}
                                                                            onChange={(e) => handleEditChange('content.scheduleBoxStyle.backgroundColor', e.target.value)}
                                                                            className="w-full text-xs border p-2 rounded uppercase font-mono"
                                                                        />
                                                                    </div>
                                                                </div>
                                                                <div>
                                                                    <div className="flex justify-between text-[11px] text-gray-600 mb-1 font-bold">
                                                                        <span>투명도 조절 (0% 완전투명 ~ 100% 불투명)</span>
                                                                        <span className="text-blue-600">{boxOpacity}%</span>
                                                                    </div>
                                                                    <input
                                                                        type="range"
                                                                        min="0"
                                                                        max="100"
                                                                        step="5"
                                                                        value={boxOpacity}
                                                                        onChange={(e) => handleEditChange('content.scheduleBoxStyle.opacity', Number(e.target.value))}
                                                                        className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600 mt-2"
                                                                    />
                                                                </div>
                                                            </div>
                                                        </div>

                                                        {/* Schedule Text Colors */}
                                                        <div className="space-y-3 pt-2 border-t">
                                                            <label className="text-xs font-bold text-slate-700 block">2. 일정 내용 글자 색상 (흰색 · 노란색 · 여러색 선택)</label>
                                                            <div className="grid md:grid-cols-3 gap-4">
                                                                {/* Label Color */}
                                                                <div className="bg-gray-50 p-3 rounded-lg border border-gray-200 space-y-2">
                                                                    <label className="text-[11px] font-bold text-gray-700 block">과목 라벨 색 (예: 제과기능사)</label>
                                                                    <div className="flex flex-wrap gap-1.5">
                                                                        {TEXT_COLOR_PRESETS.map((c) => (
                                                                            <button
                                                                                key={`lbl-${c.name}`}
                                                                                type="button"
                                                                                onClick={() => applyTextColor('labelColor', c.color)}
                                                                                title={c.name}
                                                                                className={`px-2 py-0.5 rounded text-[10px] font-bold border ${labelColor.toLowerCase() === c.color.toLowerCase() ? 'border-blue-600 ring-1 ring-blue-300' : 'border-gray-300'}`}
                                                                                style={{ backgroundColor: c.color, color: ['#ffffff', '#fde047'].includes(c.color) ? '#111827' : '#ffffff' }}
                                                                            >
                                                                                {c.name}
                                                                            </button>
                                                                        ))}
                                                                    </div>
                                                                    <div className="flex items-center gap-2 pt-1">
                                                                        <input
                                                                            type="color"
                                                                            value={labelColor}
                                                                            onChange={(e) => applyTextColor('labelColor', e.target.value)}
                                                                            className="w-7 h-7 rounded border p-0.5 cursor-pointer"
                                                                        />
                                                                        <input
                                                                            type="text"
                                                                            value={labelColor}
                                                                            onChange={(e) => applyTextColor('labelColor', e.target.value)}
                                                                            className="w-full text-xs border p-1 rounded uppercase font-mono bg-white"
                                                                        />
                                                                    </div>
                                                                </div>

                                                                {/* Period / Heading Color */}
                                                                <div className="bg-gray-50 p-3 rounded-lg border border-gray-200 space-y-2">
                                                                    <label className="text-[11px] font-bold text-gray-700 block">주요 내용 색 (예: 수업기간/10주)</label>
                                                                    <div className="flex flex-wrap gap-1.5">
                                                                        {TEXT_COLOR_PRESETS.map((c) => (
                                                                            <button
                                                                                key={`prd-${c.name}`}
                                                                                type="button"
                                                                                onClick={() => applyTextColor('periodColor', c.color)}
                                                                                title={c.name}
                                                                                className={`px-2 py-0.5 rounded text-[10px] font-bold border ${periodColor.toLowerCase() === c.color.toLowerCase() ? 'border-blue-600 ring-1 ring-blue-300' : 'border-gray-300'}`}
                                                                                style={{ backgroundColor: c.color, color: ['#ffffff', '#fde047'].includes(c.color) ? '#111827' : '#ffffff' }}
                                                                            >
                                                                                {c.name}
                                                                            </button>
                                                                        ))}
                                                                    </div>
                                                                    <div className="flex items-center gap-2 pt-1">
                                                                        <input
                                                                            type="color"
                                                                            value={periodColor}
                                                                            onChange={(e) => applyTextColor('periodColor', e.target.value)}
                                                                            className="w-7 h-7 rounded border p-0.5 cursor-pointer"
                                                                        />
                                                                        <input
                                                                            type="text"
                                                                            value={periodColor}
                                                                            onChange={(e) => applyTextColor('periodColor', e.target.value)}
                                                                            className="w-full text-xs border p-1 rounded uppercase font-mono bg-white"
                                                                        />
                                                                    </div>
                                                                </div>

                                                                {/* Time / Sub-content Color */}
                                                                <div className="bg-gray-50 p-3 rounded-lg border border-gray-200 space-y-2">
                                                                    <label className="text-[11px] font-bold text-gray-700 block">세부 시간 색 (예: 주 2회 10시~)</label>
                                                                    <div className="flex flex-wrap gap-1.5">
                                                                        {TEXT_COLOR_PRESETS.map((c) => (
                                                                            <button
                                                                                key={`tm-${c.name}`}
                                                                                type="button"
                                                                                onClick={() => applyTextColor('timeColor', c.color)}
                                                                                title={c.name}
                                                                                className={`px-2 py-0.5 rounded text-[10px] font-bold border ${timeColor.toLowerCase() === c.color.toLowerCase() ? 'border-blue-600 ring-1 ring-blue-300' : 'border-gray-300'}`}
                                                                                style={{ backgroundColor: c.color, color: ['#ffffff', '#fde047'].includes(c.color) ? '#111827' : '#ffffff' }}
                                                                            >
                                                                                {c.name}
                                                                            </button>
                                                                        ))}
                                                                    </div>
                                                                    <div className="flex items-center gap-2 pt-1">
                                                                        <input
                                                                            type="color"
                                                                            value={timeColor}
                                                                            onChange={(e) => applyTextColor('timeColor', e.target.value)}
                                                                            className="w-7 h-7 rounded border p-0.5 cursor-pointer"
                                                                        />
                                                                        <input
                                                                            type="text"
                                                                            value={timeColor}
                                                                            onChange={(e) => applyTextColor('timeColor', e.target.value)}
                                                                            className="w-full text-xs border p-1 rounded uppercase font-mono bg-white"
                                                                        />
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </div>

                                                        {/* Live Preview of Schedule Box */}
                                                        <div className="pt-2 border-t">
                                                            <label className="text-[11px] font-bold text-gray-500 block mb-2">👀 색상/투명도 실시간 미리보기</label>
                                                            <div
                                                                className="relative rounded-lg overflow-hidden p-5 flex items-center justify-center border border-gray-200"
                                                                style={{
                                                                    backgroundImage: editForm.content.mainImage ? `url(${editForm.content.mainImage})` : 'linear-gradient(135deg, #64748b, #334155)',
                                                                    backgroundSize: 'cover',
                                                                    backgroundPosition: 'center',
                                                                    minHeight: '150px'
                                                                }}
                                                            >
                                                                <div
                                                                    className="w-full max-w-md rounded-xl p-4 border transition-all"
                                                                    style={{
                                                                        backgroundColor: boxOpacity === 0 ? 'transparent' : hexToRgba(boxBgColor, boxOpacity / 100),
                                                                        borderColor: boxOpacity === 0 ? 'transparent' : 'rgba(255,255,255,0.45)',
                                                                        backdropFilter: boxOpacity === 0 ? 'none' : 'blur(4px)',
                                                                    }}
                                                                >
                                                                    <div className="flex items-start gap-3 text-sm">
                                                                        <span className="font-extrabold shrink-0" style={{ color: labelColor }}>
                                                                            {editForm.content.scheduleA.label || '라벨'}
                                                                        </span>
                                                                        <div className="flex-1">
                                                                            <div className="font-extrabold" style={{ color: periodColor }} dangerouslySetInnerHTML={{ __html: editForm.content.scheduleA.period || '주요 내용' }} />
                                                                            {editForm.content.scheduleA.time && (
                                                                                <div className="text-xs font-semibold mt-0.5" style={{ color: timeColor }} dangerouslySetInnerHTML={{ __html: editForm.content.scheduleA.time }} />
                                                                            )}
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                );
                                            })()}

                                            {/* Schedule Editors */}
                                            <div className="grid md:grid-cols-2 gap-6">
                                                {/* Schedule A */}
                                                <div className="bg-white p-4 rounded-lg border border-gray-200 shadow-sm relative overflow-hidden group">
                                                    <div className="absolute top-0 left-0 w-1 h-full bg-blue-500"></div>
                                                    <label className="font-bold text-sm text-blue-800 block mb-3 flex items-center gap-2">
                                                        <span className="w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center text-xs">A</span>
                                                        일정 A (좌측/상단)
                                                    </label>
                                                    <div className="space-y-3">
                                                        <div>
                                                            <label className="text-[10px] uppercase font-bold text-gray-400">라벨 (예: 오전반)</label>
                                                            <input type="text" value={editForm.content.scheduleA.label} onChange={(e) => handleEditChange('content.scheduleA.label', e.target.value)} className="w-full border p-2 rounded text-sm font-bold" />
                                                        </div>
                                                        <div>
                                                            <label className="text-[10px] uppercase font-bold text-gray-400">기간 (예: 1.29 ~ 2.10)</label>
                                                            <input type="text" value={editForm.content.scheduleA.period} onChange={(e) => handleEditChange('content.scheduleA.period', e.target.value)} className="w-full border p-2 rounded text-sm" />
                                                        </div>
                                                        <div>
                                                            <label className="text-[10px] uppercase font-bold text-gray-400">시간 (예: 월수금 9:00)</label>
                                                            <input type="text" value={editForm.content.scheduleA.time} onChange={(e) => handleEditChange('content.scheduleA.time', e.target.value)} className="w-full border p-2 rounded text-sm bg-yellow-50" />
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Schedule B */}
                                                <div className="bg-white p-4 rounded-lg border border-gray-200 shadow-sm relative overflow-hidden group">
                                                    <div className="absolute top-0 left-0 w-1 h-full bg-purple-500"></div>
                                                    <label className="font-bold text-sm text-purple-800 block mb-3 flex items-center gap-2">
                                                        <span className="w-6 h-6 rounded-full bg-purple-100 flex items-center justify-center text-xs">B</span>
                                                        일정 B (우측/하단)
                                                    </label>
                                                    <div className="space-y-3">
                                                        <div>
                                                            <label className="text-[10px] uppercase font-bold text-gray-400">라벨 (예: 저녁반)</label>
                                                            <input type="text" value={editForm.content.scheduleB.label} onChange={(e) => handleEditChange('content.scheduleB.label', e.target.value)} className="w-full border p-2 rounded text-sm font-bold" />
                                                        </div>
                                                        <div>
                                                            <label className="text-[10px] uppercase font-bold text-gray-400">기간</label>
                                                            <input type="text" value={editForm.content.scheduleB.period} onChange={(e) => handleEditChange('content.scheduleB.period', e.target.value)} className="w-full border p-2 rounded text-sm" />
                                                        </div>
                                                        <div>
                                                            <label className="text-[10px] uppercase font-bold text-gray-400">시간</label>
                                                            <input type="text" value={editForm.content.scheduleB.time} onChange={(e) => handleEditChange('content.scheduleB.time', e.target.value)} className="w-full border p-2 rounded text-sm bg-yellow-50" />
                                                        </div>
                                                    </div>
                                                </div>
                                                {/* Schedule C (only for V2) */}
                                                {editForm.templateId === 'course_recruit_v2' && (
                                                    <div className="bg-white p-4 rounded-lg border border-gray-200 shadow-sm relative overflow-hidden group col-span-1 md:col-span-2">
                                                        <div className="absolute top-0 left-0 w-1 h-full bg-emerald-500"></div>
                                                        <label className="font-bold text-sm text-emerald-800 block mb-3 flex items-center gap-2">
                                                            <span className="w-6 h-6 rounded-full bg-emerald-100 flex items-center justify-center text-xs">C</span>
                                                            일정 C (하단)
                                                        </label>
                                                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                                            <div>
                                                                <label className="text-[10px] uppercase font-bold text-gray-400">라벨</label>
                                                                <input type="text" value={editForm.content.scheduleC?.label || ''} onChange={(e) => handleEditChange('content.scheduleC.label', e.target.value)} className="w-full border p-2 rounded text-sm font-bold" />
                                                            </div>
                                                            <div>
                                                                <label className="text-[10px] uppercase font-bold text-gray-400">기간</label>
                                                                <input type="text" value={editForm.content.scheduleC?.period || ''} onChange={(e) => handleEditChange('content.scheduleC.period', e.target.value)} className="w-full border p-2 rounded text-sm" />
                                                            </div>
                                                            <div>
                                                                <label className="text-[10px] uppercase font-bold text-gray-400">시간</label>
                                                                <input type="text" value={editForm.content.scheduleC?.time || ''} onChange={(e) => handleEditChange('content.scheduleC.time', e.target.value)} className="w-full border p-2 rounded text-sm bg-yellow-50" />
                                                            </div>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>

                                            <div className="mt-6">
                                                <label className="block text-xs font-bold text-gray-600 mb-1">하단 문구 (연락처/안내)</label>
                                                <input type="text" value={editForm.content.footerContact} onChange={(e) => handleEditChange('content.footerContact', e.target.value)} className="w-full border p-2 rounded" />
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="bg-gray-50 p-6 rounded-lg border text-center">
                                            <label className="block text-sm font-bold text-gray-700 mb-2">이미지 URL</label>
                                            <div className="flex gap-2 mb-4">
                                                <input type="text" value={editForm.imageUrl} onChange={(e) => handleEditChange('imageUrl', e.target.value)} className="w-full border p-2 rounded" />
                                                <label className={`whitespace-nowrap px-3 py-2 bg-gray-600 text-white text-xs font-bold rounded cursor-pointer hover:bg-gray-700 transition-colors flex items-center ${uploading ? 'opacity-50 pointer-events-none' : ''}`}>
                                                    {uploading ? '🔄' : '📁 파일 선택'}
                                                    <input
                                                        type="file"
                                                        className="hidden"
                                                        accept="image/*"
                                                        onChange={(e) => handleImageUpload(e, 'imageUrl')}
                                                    />
                                                </label>
                                            </div>
                                            {editForm.imageUrl ? (
                                                <div className="relative h-64 mx-auto w-full">
                                                    <Image
                                                        src={editForm.imageUrl}
                                                        alt="Pop-up Preview"
                                                        fill
                                                        className="object-contain bg-gray-200 rounded shadow-sm"
                                                    />
                                                </div>
                                            ) : (
                                                <div className="h-40 bg-gray-200 rounded flex items-center justify-center text-gray-400">이미지 미리보기</div>
                                            )}
                                        </div>
                                    )}

                                    <div className="flex justify-between items-center pt-6 border-t">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setPosterPopup(editForm);
                                                setPosterPaperSize('A4');
                                                setPosterFit('cover');
                                            }}
                                            className="bg-emerald-600 text-white px-5 py-3 rounded-lg font-bold hover:bg-emerald-700 shadow transition-all flex items-center gap-2 text-sm"
                                        >
                                            🖨️ 현재 포스터 실사 인쇄 / A4·A3 PDF 저장
                                        </button>
                                        <div className="flex gap-3">
                                            <button onClick={saveEdit} className="bg-blue-600 text-white px-8 py-3 rounded-lg font-bold hover:bg-blue-700 shadow-lg transform active:scale-95 transition-all">
                                                저장 및 적용
                                            </button>
                                            <button onClick={cancelEdit} className="bg-white border border-gray-300 text-gray-700 px-6 py-3 rounded-lg font-bold hover:bg-gray-50 transition-all">
                                                취소
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                // View Mode
                                <div className="grid md:grid-cols-2 gap-8 items-center cursor-pointer group" onClick={() => startEdit(popup)}>
                                    <div className="bg-gray-100 p-2 rounded-lg border border-gray-200 flex items-center justify-center h-[200px] relative overflow-hidden group-hover:border-blue-300 transition-colors">
                                        {/* Preview Thumbnail */}
                                        {popup.type === 'template' && popup.content?.mainImage ? (
                                            <>
                                                <Image
                                                    src={popup.content.mainImage}
                                                    alt={popup.content.title}
                                                    fill
                                                    className="object-cover opacity-90"
                                                />
                                                <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent flex flex-col justify-end p-4 text-white z-10">
                                                    <div className="font-bold text-lg leading-tight">{popup.content.title}</div>
                                                    <div className="text-xs opacity-75 mt-1">{popup.content.badgeText}</div>
                                                </div>
                                            </>
                                        ) : popup.imageUrl ? (
                                            <Image
                                                src={popup.imageUrl}
                                                alt={popup.title}
                                                fill
                                                className="object-contain"
                                            />
                                        ) : (
                                            <div className="text-gray-400 font-bold">이미지 없음</div>
                                        )}
                                        {/* Edit Overlay */}
                                        <div className="absolute inset-0 bg-blue-600/10 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                            <span className="bg-white text-blue-600 px-3 py-1 rounded-full font-bold shadow-sm text-xs border border-blue-200">클릭하여 수정</span>
                                        </div>
                                    </div>
                                    <div className="space-y-3 text-sm text-gray-600">
                                        <div className="flex justify-between border-b pb-2">
                                            <span className="font-bold text-gray-900">링크</span>
                                            <span className="text-blue-600 truncate max-w-[200px]">{popup.link}</span>
                                        </div>
                                        <div className="flex justify-between border-b pb-2">
                                            <span className="font-bold text-gray-900">위치</span>
                                            <span>Top: {popup.position.top}px / Left: {popup.position.left}px</span>
                                        </div>
                                        <div className="flex justify-between border-b pb-2">
                                            <span className="font-bold text-gray-900">크기</span>
                                            <span>{popup.size.width} x {popup.size.height}</span>
                                        </div>
                                        {popup.type === 'template' && (
                                            <div className="bg-yellow-50 p-2 rounded text-xs">
                                                <div className="font-bold text-yellow-800 mb-1">일정 미리보기</div>
                                                <div>A: {popup.content?.scheduleA?.period} ({popup.content?.scheduleA?.time})</div>
                                                <div>B: {popup.content?.scheduleB?.period} ({popup.content?.scheduleB?.time})</div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                ))}
            </div>

            {/* Floating Info */}
            <div className="fixed bottom-8 right-8 bg-white p-4 rounded-lg shadow-xl border border-gray-200 max-w-sm text-xs text-gray-600 z-50 animate-bounce-slow hidden md:block">
                <h6 className="font-bold text-gray-800 mb-2">💡 도움말</h6>
                <p className="mb-1">• 팝업 이미지를 클릭하면 바로 수정할 수 있습니다.</p>
                <p className="mb-1">• <strong>&quot;텍스트 표시하기&quot;</strong> 체크박스를 끄면, 글자 없이 이미지만 보여줄 수 있습니다.</p>
                <p>• 위치 조절 시 슬라이더를 사용하여 마우스로 쉽게 이동하세요.</p>
            </div>

            {/* Poster Print & High-Res A4/A3 PDF Modal */}
            {posterPopup && (
                <div className="fixed inset-0 z-[9999] bg-black/70 flex items-center justify-center p-4 overflow-y-auto">
                    <style dangerouslySetInnerHTML={{__html: `
                        @media print {
                            @page {
                                size: ${posterPaperSize} portrait;
                                margin: 0;
                            }
                            html, body {
                                margin: 0 !important;
                                padding: 0 !important;
                                background: #ffffff !important;
                            }
                            body * {
                                visibility: hidden !important;
                            }
                            #poster-print-area, #poster-print-area * {
                                visibility: visible !important;
                            }
                            #poster-print-area {
                                position: fixed !important;
                                inset: 0 !important;
                                width: 100vw !important;
                                height: 100vh !important;
                                max-width: none !important;
                                max-height: none !important;
                                margin: 0 !important;
                                padding: 0 !important;
                                border-radius: 0 !important;
                                box-shadow: none !important;
                                z-index: 999999 !important;
                            }
                        }
                    `}} />
                    <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full overflow-hidden flex flex-col md:flex-row max-h-[92vh]">
                        {/* Left: Clean Poster Preview (Without 하루 안보기 / 닫기 X) */}
                        <div className="flex-1 bg-slate-100 p-6 flex items-center justify-center overflow-auto">
                            <div
                                id="poster-print-area"
                                style={{
                                    width: '100%',
                                    maxWidth: '460px',
                                    aspectRatio: '210 / 297',
                                    boxShadow: '0 10px 30px rgba(0,0,0,0.18)',
                                    backgroundColor: '#ffffff',
                                    overflow: 'hidden',
                                    position: 'relative',
                                }}
                            >
                                {posterPopup.type === 'template' && posterPopup.content ? (
                                    posterPopup.templateId === 'course_recruit_v2' ? (
                                        <CourseRecruitPopupV2
                                            content={posterPopup.content}
                                            onClose={() => {}}
                                            link={posterPopup.link}
                                            hideControls
                                        />
                                    ) : (
                                        <CourseRecruitPopup
                                            content={posterPopup.content}
                                            onClose={() => {}}
                                            link={posterPopup.link}
                                            hideControls
                                        />
                                    )
                                ) : posterPopup.imageUrl ? (
                                    <div className="w-full h-full relative bg-white">
                                        <img
                                            src={posterPopup.imageUrl}
                                            alt={posterPopup.title}
                                            className={`w-full h-full ${posterFit === 'cover' ? 'object-cover' : 'object-contain'}`}
                                        />
                                    </div>
                                ) : (
                                    <div className="w-full h-full flex items-center justify-center text-gray-400 font-bold">
                                        이미지가 없습니다
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Right: Print & High-Res PDF Export Controls */}
                        <div className="w-full md:w-80 p-6 bg-white border-t md:border-t-0 md:border-l border-gray-200 flex flex-col justify-between gap-6 print:hidden">
                            <div className="space-y-5">
                                <div className="flex items-start justify-between gap-2">
                                    <div>
                                        <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">실사 포스터 출력</span>
                                        <h3 className="text-lg font-extrabold text-gray-900 mt-1">{posterPopup.title}</h3>
                                    </div>
                                    <button
                                        onClick={() => setPosterPopup(null)}
                                        className="text-gray-400 hover:text-gray-700 font-bold text-lg px-2 py-0.5 rounded hover:bg-gray-100"
                                    >
                                        ✕
                                    </button>
                                </div>

                                <div className="bg-emerald-50/70 border border-emerald-200 rounded-lg p-3 text-xs text-emerald-900 leading-relaxed">
                                    <strong>✓ 여백 0mm · 모서리 끝까지 꽉 차는 실사 모드</strong><br />
                                    &quot;하루 안보기&quot;·&quot;닫기 [X]&quot;는 제거되고 <b>{posterDpi} DPI 무손실 화질</b>로 종이 네 모서리 끝까지 채워집니다.
                                </div>

                                {/* DPI Quality Selection */}
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 mb-2">해상도(화질) 선택</label>
                                    <div className="grid grid-cols-2 gap-2">
                                        <button
                                            type="button"
                                            onClick={() => setPosterDpi(600)}
                                            className={`p-2.5 rounded-lg border text-left transition-all ${posterDpi === 600 ? 'border-blue-600 bg-blue-50 ring-2 ring-blue-200' : 'border-gray-200 hover:bg-gray-50'}`}
                                        >
                                            <div className="font-extrabold text-xs text-gray-900">600 DPI (초고화질)</div>
                                            <div className="text-[10px] text-gray-500 mt-0.5">무손실 PNG · 최고 선명도</div>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setPosterDpi(300)}
                                            className={`p-2.5 rounded-lg border text-left transition-all ${posterDpi === 300 ? 'border-blue-600 bg-blue-50 ring-2 ring-blue-200' : 'border-gray-200 hover:bg-gray-50'}`}
                                        >
                                            <div className="font-extrabold text-xs text-gray-900">300 DPI (표준 실사)</div>
                                            <div className="text-[10px] text-gray-500 mt-0.5">인쇄소 표준 · 빠른 저장</div>
                                        </button>
                                    </div>
                                </div>

                                {/* Paper Size Selection */}
                                <div>
                                    <label className="block text-xs font-bold text-gray-700 mb-2">용지 규격 선택 (모서리 여백 0mm)</label>
                                    <div className="grid grid-cols-2 gap-2">
                                        {(['A4', 'A3'] as PosterPaperSize[]).map((sz) => (
                                            <button
                                                key={sz}
                                                type="button"
                                                onClick={() => setPosterPaperSize(sz)}
                                                className={`p-3 rounded-lg border text-left transition-all ${posterPaperSize === sz ? 'border-emerald-600 bg-emerald-50 ring-2 ring-emerald-200' : 'border-gray-200 hover:bg-gray-50'}`}
                                            >
                                                <div className="font-extrabold text-sm text-gray-900">{sz}</div>
                                                <div className="text-[10px] text-gray-500 mt-0.5">
                                                    {sz === 'A4'
                                                        ? (posterDpi === 600 ? '210×297mm (4961×7016px)' : '210×297mm (2480×3508px)')
                                                        : (posterDpi === 600 ? '297×420mm (7016×9921px)' : '297×420mm (3508×4961px)')}
                                                </div>
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* Fit Mode for Image Popups */}
                                {posterPopup.type !== 'template' && (
                                    <div>
                                        <label className="block text-xs font-bold text-gray-700 mb-2">이미지 맞춤 방식</label>
                                        <div className="grid grid-cols-2 gap-2">
                                            <button
                                                type="button"
                                                onClick={() => setPosterFit('cover')}
                                                className={`py-2 px-3 rounded-lg border text-xs font-bold ${posterFit === 'cover' ? 'border-blue-600 bg-blue-50 text-blue-800' : 'border-gray-200 text-gray-600'}`}
                                            >
                                                모서리까지 꽉 채우기
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setPosterFit('contain')}
                                                className={`py-2 px-3 rounded-lg border text-xs font-bold ${posterFit === 'contain' ? 'border-blue-600 bg-blue-50 text-blue-800' : 'border-gray-200 text-gray-600'}`}
                                            >
                                                비율 유지 (잘림 없음)
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="space-y-2.5 pt-4 border-t">
                                <button
                                    type="button"
                                    disabled={isExportingPdf}
                                    onClick={() => handleDownloadPosterPdf(posterPopup, 'A4')}
                                    className={`w-full py-3 px-4 rounded-lg font-bold text-sm text-white shadow transition-all flex items-center justify-center gap-2 ${isExportingPdf ? 'bg-blue-300 cursor-wait' : 'bg-blue-600 hover:bg-blue-700'}`}
                                >
                                    {isExportingPdf ? '⏳ 초고화질 PDF 생성 중...' : `📄 A4 실사 PDF 저장 (${posterDpi}DPI)`}
                                </button>
                                <button
                                    type="button"
                                    disabled={isExportingPdf}
                                    onClick={() => handleDownloadPosterPdf(posterPopup, 'A3')}
                                    className={`w-full py-3 px-4 rounded-lg font-bold text-sm text-white shadow transition-all flex items-center justify-center gap-2 ${isExportingPdf ? 'bg-indigo-300 cursor-wait' : 'bg-indigo-600 hover:bg-indigo-700'}`}
                                >
                                    {isExportingPdf ? '⏳ 초고화질 PDF 생성 중...' : `📄 A3 실사 PDF 저장 (${posterDpi}DPI)`}
                                </button>
                                <button
                                    type="button"
                                    disabled={isExportingPdf}
                                    onClick={handlePrintPoster}
                                    className="w-full py-2.5 px-4 rounded-lg font-bold text-sm bg-gray-800 hover:bg-gray-900 text-white transition-all flex items-center justify-center gap-2"
                                >
                                    🖨️ 프린터로 여백 없이 바로 인쇄 ({posterPaperSize})
                                </button>
                                <p className="text-[10px] text-gray-500 leading-snug">
                                    ※ 프린터 인쇄 창에서 여백을 <b>&quot;없음&quot;</b>(또는 경계선 없는 인쇄)으로 선택하면 모서리 끝까지 여백 없이 출력됩니다.
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            <SuccessModal
                isOpen={showSuccess}
                onClose={() => setShowSuccess(false)}
                title="저장 완료"
                message="팝업 설정이 성공적으로 저장되었습니다."
            />
        </div>
    );
}
