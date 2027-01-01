'use client';

import Image from 'next/image';
import CourseRecruitPopup from '@/components/templates/CourseRecruitPopup';
import CourseRecruitPopupV2 from '@/components/templates/CourseRecruitPopupV2';
import { PopupItem } from '@/lib/popupPreview';

interface PopupPosterRendererProps {
    popup: PopupItem;
    maxWidth?: number;
}

const noopClose = () => { };

export default function PopupPosterRenderer({
    popup,
    maxWidth,
}: PopupPosterRendererProps) {
    const width = popup.size?.width || 450;
    const height = popup.size?.height || 650;
    const resolvedMaxWidth = maxWidth || width;
    const aspectRatio = height > 0 ? `${width} / ${height}` : '450 / 650';

    return (
        <div
            className="relative mx-auto w-full overflow-hidden rounded-xl border border-gray-200 bg-white shadow-lg"
            style={{
                maxWidth: `${resolvedMaxWidth}px`,
                aspectRatio,
            }}
        >
            {popup.type === 'template' && popup.content ? (
                popup.templateId === 'course_recruit_v2' ? (
                    <CourseRecruitPopupV2
                        content={popup.content}
                        onClose={noopClose}
                        link={popup.link}
                        hideControls
                    />
                ) : (
                    <CourseRecruitPopup
                        content={popup.content}
                        onClose={noopClose}
                        link={popup.link}
                        hideControls
                    />
                )
            ) : popup.imageUrl ? (
                <div className="relative h-full w-full bg-white">
                    <Image
                        src={popup.imageUrl}
                        alt={popup.title}
                        fill
                        sizes="(max-width: 768px) 100vw, 520px"
                        className="object-contain"
                    />
                </div>
            ) : (
                <div className="flex h-full w-full items-center justify-center bg-gray-100 text-sm font-semibold text-gray-400">
                    등록된 포스터 이미지가 없습니다.
                </div>
            )}
            <div aria-hidden="true" className="sejong-image-shield" />
        </div>
    );
}
