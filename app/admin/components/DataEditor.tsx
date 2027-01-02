
'use client';

import { useState, useRef } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Save, Image as ImageIcon } from 'lucide-react';
import Link from 'next/link';
import SuccessModal from '@/components/SuccessModal';
import ShinyLaurelBanner from '@/components/ShinyLaurelBanner';
import GalleryPickerModal from '@/components/GalleryPickerModal';
import { COURSE_BOARD_CATEGORIES, getCourseCategoryOptions } from '@/lib/courseCategories';
import { JobRecruitStatus, parseJobStatus, stripJobStatusMarker } from '@/lib/jobStatus';

// Dynamically import SunEditor to avoid SSR issues
const SunEditor = dynamic(() => import('suneditor-react'), {
    ssr: false,
});
import 'suneditor/dist/css/suneditor.min.css';

interface DataEditorProps {
    title: string;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    initialData?: any;
    type: string; // 'notice', 'review', etc.
    backLink: string;
}

export default function DataEditor({ title, initialData, type, backLink }: DataEditorProps) {
    const router = useRouter();
    const isRecruitStatusType = type === 'job-openings' || type === 'notice';
    const isCourseCategoryType = ['baking', 'dessert', 'cake', 'cooking'].includes(type);
    const [formData, setFormData] = useState({
        title: initialData?.title || '',
        author: initialData?.author || 'Admin',
        date: initialData?.date || new Date().toISOString().split('T')[0],
        category: initialData?.category || (isCourseCategoryType ? COURSE_BOARD_CATEGORIES[0] : undefined),
        content: isRecruitStatusType ? stripJobStatusMarker(initialData?.content || '') : (initialData?.content || ''),
        recruitStatus: (isRecruitStatusType
            ? parseJobStatus(initialData?.content, initialData?.recruitStatus)
            : initialData?.recruitStatus) as JobRecruitStatus | undefined,
        textScale: initialData?.textScale || 1,
        ...initialData,
        ...(isRecruitStatusType
            ? {
                  content: stripJobStatusMarker(initialData?.content || ''),
                  recruitStatus: parseJobStatus(initialData?.content, initialData?.recruitStatus),
              }
            : {})
    });
    const [loading, setLoading] = useState(false);
    const [showSuccessModal, setShowSuccessModal] = useState(false);
    const [showGalleryPicker, setShowGalleryPicker] = useState(false);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const editorInstanceRef = useRef<any>(null);

    const handleInsertGalleryPhoto = (photo: { url: string; name: string }) => {
        const safeAlt = photo.name.replace(/"/g, '&quot;');
        const imgHtml = `<p><img src="${photo.url}" alt="${safeAlt}" style="max-width: 100%; height: auto;" /></p>`;
        if (editorInstanceRef.current && typeof editorInstanceRef.current.insertHTML === 'function') {
            editorInstanceRef.current.insertHTML(imgHtml, true, true);
            const updated = typeof editorInstanceRef.current.getContents === 'function'
                ? editorInstanceRef.current.getContents()
                : `${formData.content || ''}${imgHtml}`;
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            setFormData((prev: any) => ({ ...prev, content: updated }));
        } else {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            setFormData((prev: any) => ({ ...prev, content: `${prev.content || ''}${imgHtml}` }));
        }
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const onImageUploadBefore = (files: File[], _info: object, uploadHandler: (response: any) => void) => {
        const file = files?.[0];
        if (!file) {
            uploadHandler({ errorMessage: '업로드할 파일이 없습니다.' });
            return undefined;
        }

        const uploadForm = new FormData();
        uploadForm.append('file', file);

        fetch('/api/admin/upload', {
            method: 'POST',
            body: uploadForm
        })
            .then(async (res) => {
                const data = await res.json().catch(() => ({}));
                if (!res.ok || data.error || !data.url) {
                    const msg = data.error || '이미지 업로드에 실패했습니다.';
                    alert('업로드 실패: ' + msg);
                    uploadHandler({ errorMessage: msg });
                    return;
                }
                uploadHandler({
                    result: [{
                        url: data.url,
                        name: file.name,
                        size: file.size
                    }]
                });
            })
            .catch((err) => {
                console.error(err);
                alert('이미지 업로드 중 네트워크 오류가 발생했습니다.');
                uploadHandler({ errorMessage: 'Network Error' });
            });

        return undefined; // mandatory return for this handler
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);

        try {
            const endpoint = `/api/admin/data/${type}`;
            const method = initialData?.id ? 'PUT' : 'POST';

            const payload = {
                ...formData,
                id: initialData?.id,
            };

            const res = await fetch(endpoint, {
                method: method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (!res.ok) {
                const errorData = await res.json();
                throw new Error(errorData.error || 'Failed to save via API');
            }

            setShowSuccessModal(true);
        } catch (error) {
            alert('저장에 실패했습니다: ' + (error as Error).message);
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    const handleConfirmSuccess = () => {
        router.push(backLink);
        router.refresh();
    };

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <Link href={backLink} className="p-2 hover:bg-gray-100 rounded-lg transition-colors text-gray-600">
                        <ArrowLeft size={20} />
                    </Link>
                    <h1 className="text-2xl font-bold text-gray-800">{title}</h1>
                </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                            <label className="text-sm font-medium text-gray-700">게시물 제목 (리스트 및 상세페이지 노출)</label>
                            <input
                                type="text"
                                required
                                value={formData.title}
                                onChange={(e) => {
                                    const val = e.target.value;
                                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                                    setFormData((prev: any) => ({ ...prev, title: val }));
                                }}
                                className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                placeholder="제목을 입력하세요"
                            />
                        </div>

                        <div className="space-y-2">
                            <label className="text-sm font-medium text-gray-700">작성자</label>
                            <div className="flex gap-2">
                                <input
                                    type="text"
                                    value={formData.author}
                                    onChange={(e) => {
                                        const val = e.target.value;
                                        // eslint-disable-next-line @typescript-eslint/no-explicit-any
                                        setFormData((prev: any) => ({ ...prev, author: val }));
                                    }}
                                    className="flex-1 px-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                    placeholder="작성자 입력 또는 우측 선택"
                                />
                                <select
                                    className="w-32 px-2 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-gray-50 text-sm"
                                    onChange={(e) => {
                                        const val = e.target.value;
                                        if (val) {
                                            // eslint-disable-next-line @typescript-eslint/no-explicit-any
                                            setFormData((prev: any) => ({ ...prev, author: val }));
                                        }
                                    }}
                                    value=""
                                >
                                    <option value="" disabled>선택</option>
                                    <option value="Admin">Admin</option>
                                    <option value="관리자">관리자</option>
                                    <option value="학원장">학원장</option>
                                    <option value="대표">대표</option>
                                    <option value="세종요리제과기술학원">세종요리학원</option>
                                </select>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <label className="text-sm font-medium text-gray-700">작성일 (YYYY-MM-DD)</label>
                            <input
                                type="date"
                                value={formData.date}
                                onChange={(e) => {
                                    const val = e.target.value;
                                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                                    setFormData((prev: any) => ({ ...prev, date: val }));
                                }}
                                className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            />
                        </div>

                        {isRecruitStatusType && (
                            <div className="space-y-2">
                                <label className="text-sm font-medium text-gray-700">모집상태</label>
                                <select
                                    value={formData.recruitStatus || 'recruiting'}
                                    onChange={(e) => {
                                        const val = e.target.value as JobRecruitStatus;
                                        // eslint-disable-next-line @typescript-eslint/no-explicit-any
                                        setFormData((prev: any) => ({ ...prev, recruitStatus: val }));
                                    }}
                                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                >
                                    <option value="recruiting">모집중</option>
                                    {type === 'notice' && <option value="ongoing">진행중</option>}
                                    <option value="ended">종료</option>
                                </select>
                            </div>
                        )}

                        {isCourseCategoryType && (
                            <div className="space-y-2">
                                <label className="text-sm font-medium text-gray-700">분류 (카테고리)</label>
                                <select
                                    value={formData.category || '수업뉴스'}
                                    onChange={(e) => {
                                        const val = e.target.value;
                                        // eslint-disable-next-line @typescript-eslint/no-explicit-any
                                        setFormData((prev: any) => ({ ...prev, category: val }));
                                    }}
                                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                >
                                    {getCourseCategoryOptions(formData.category, type === 'cooking').map((opt) => (
                                        <option key={opt.value} value={opt.value}>
                                            {opt.label}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}

                        {type === 'qna' && (
                            <div className="space-y-2">
                                <label className="text-sm font-medium text-gray-700">상태</label>
                                <select
                                    value={formData.status || '대기중'}
                                    onChange={(e) => {
                                        const val = e.target.value;
                                        // eslint-disable-next-line @typescript-eslint/no-explicit-any
                                        setFormData((prev: any) => ({ ...prev, status: val }));
                                    }}
                                    className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                >
                                    <option value="대기중">대기중</option>
                                    <option value="답변완료">답변완료</option>
                                </select>
                            </div>
                        )}

                        {type === 'honor' && (
                            <>
                                <div className="space-y-4 md:col-span-2">
                                    <label className="text-sm font-medium text-gray-700 block">미리보기</label>
                                    <div className="w-full max-w-sm mx-auto border border-gray-200 rounded-lg overflow-hidden bg-black">
                                        <ShinyLaurelBanner
                                            stars={formData.stars || 5}
                                            name={formData.name}
                                            textScale={formData.textScale || 1}
                                        />
                                    </div>
                                    <p className="text-xs text-center text-gray-500">실제 화면과 동일한 비율의 미리보기입니다.</p>
                                </div>

                                <div className="space-y-2">
                                    <label className="text-sm font-medium text-gray-700">수상자 이름 (사진 오버레이)</label>
                                    <input
                                        type="text"
                                        value={formData.name || ''}
                                        onChange={(e) => {
                                            const val = e.target.value;
                                            // eslint-disable-next-line @typescript-eslint/no-explicit-any
                                            setFormData((prev: any) => ({ ...prev, name: val }));
                                        }}
                                        className="w-full px-4 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                        placeholder="사진 위에 표시될 이름을 입력하세요"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-sm font-medium text-gray-700">추천 별 개수 (1-8성)</label>
                                    <div className="flex items-center gap-4">
                                        <input
                                            type="range"
                                            min="1"
                                            max="8"
                                            value={formData.stars || 5}
                                            onChange={(e) => {
                                                const val = parseInt(e.target.value);
                                                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                                                setFormData((prev: any) => ({ ...prev, stars: val }));
                                            }}
                                            className="flex-1 h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                                        />
                                        <span className="text-lg font-bold text-indigo-600 w-12 text-right">{formData.stars || 5}성</span>
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <label className="text-sm font-medium text-gray-700">이름 크기 조절 (기본: 100%)</label>
                                    <div className="flex items-center gap-4">
                                        <input
                                            type="range"
                                            min="0.5"
                                            max="2.0"
                                            step="0.1"
                                            value={formData.textScale || 1}
                                            onChange={(e) => {
                                                const val = parseFloat(e.target.value);
                                                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                                                setFormData((prev: any) => ({ ...prev, textScale: val }));
                                            }}
                                            className="flex-1 h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                                        />
                                        <span className="text-lg font-bold text-indigo-600 w-12 text-right">{Math.round((formData.textScale || 1) * 100)}%</span>
                                    </div>
                                </div>
                            </>
                        )}
                    </div>



                    <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-3">
                            <label className="text-sm font-medium text-gray-700">내용</label>
                            <button
                                type="button"
                                onClick={() => setShowGalleryPicker(true)}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400 bg-amber-100 px-3.5 py-1.5 text-xs font-bold text-amber-900 shadow-sm hover:bg-amber-200 transition-colors cursor-pointer"
                            >
                                <ImageIcon size={15} />
                                갤러리 사진 선택
                            </button>
                        </div>
                        <SunEditor
                            getSunEditorInstance={(sunEditor) => {
                                editorInstanceRef.current = sunEditor;
                            }}
                            setContents={formData.content}
                            // eslint-disable-next-line @typescript-eslint/no-explicit-any
                            onChange={(content) => setFormData((prev: any) => ({ ...prev, content: content }))}
                            onImageUploadBefore={onImageUploadBefore}
                            setOptions={{
                                height: '400px',
                                defaultStyle: "font-family: 'Pretendard', sans-serif; font-size: 16px; line-height: 1.6;",
                                buttonList: [
                                    ['undo', 'redo'],
                                    ['font', 'fontSize', 'formatBlock'],
                                    ['bold', 'underline', 'italic', 'strike', 'subscript', 'superscript'],
                                    ['fontColor', 'hiliteColor', 'textStyle'],
                                    ['removeFormat'],
                                    ['outdent', 'indent'],
                                    ['align', 'horizontalRule', 'list', 'lineHeight'],
                                    ['table', 'link', 'image', 'video'],
                                    ['fullScreen', 'showBlocks', 'codeView']
                                ],
                                // Critical for preserving tables and styles
                                mode: "classic",
                                // Bypass strict type checks for sanitation options which sometimes fail in CI
                                ...({
                                    allowedTags: null,
                                    allowedAttributes: null,
                                } as any),
                                iframe: false,
                                fullPage: false,
                            } as any}
                        />
                    </div>

                    <div className="flex justify-end pt-4">
                        <button
                            type="submit"
                            disabled={loading}
                            className="flex items-center gap-2 px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors font-medium disabled:opacity-50"
                        >
                            <Save size={18} />
                            {loading ? '저장 중...' : '변경사항 저장'}
                        </button>
                    </div>
                </form>
            </div>

            {/* Gallery Picker Modal */}
            <GalleryPickerModal
                isOpen={showGalleryPicker}
                onClose={() => setShowGalleryPicker(false)}
                onSelect={handleInsertGalleryPhoto}
            />

            {/* Success Modal */}
            <SuccessModal
                isOpen={showSuccessModal}
                onClose={handleConfirmSuccess}
                title="저장이 완료되었습니다"
                message="작성하신 내용이 성공적으로 저장되었습니다."
            />
        </div>
    );
}
