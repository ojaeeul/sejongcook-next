
'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import AdminTable from '../components/AdminTable';
import SuccessModal from '@/components/SuccessModal';
import ConfirmModal from '@/components/ConfirmModal';
import { useAdminData } from '@/lib/hooks/useAdminData';
import { JobRecruitStatus, parseJobStatus } from '@/lib/jobStatus';

interface NoticeItem {
    id: string | number;
    title: string;
    author: string;
    date: string;
    hit: string | number;
    content?: string;
    recruitStatus?: JobRecruitStatus;
}

export default function NoticeList() {
    const { data: rawData, loading, mutate } = useAdminData<NoticeItem[]>('/api/admin/data/notice');

    const data = useMemo(() => {
        if (!Array.isArray(rawData)) return [];
        return [...rawData].sort((a: NoticeItem, b: NoticeItem) => Number(b.id) - Number(a.id));
    }, [rawData]);

    const [confirmModal, setConfirmModal] = useState({ isOpen: false, id: '' as string | number });
    const [successModal, setSuccessModal] = useState({ isOpen: false, message: '' });
    const [savingStatusId, setSavingStatusId] = useState<string | null>(null);

    const handleStatusChange = async (id: string | number, nextStatus: JobRecruitStatus) => {
        setSavingStatusId(String(id));
        try {
            const res = await fetch('/api/admin/data/notice', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id, recruitStatus: nextStatus }),
            });
            if (!res.ok) throw new Error('Failed to update status');
            const result = await res.json();
            if (rawData) {
                mutate(
                    rawData.map((item: NoticeItem) =>
                        String(item.id) === String(id)
                            ? {
                                  ...item,
                                  content: result?.data?.content ?? item.content,
                                  recruitStatus: nextStatus,
                              }
                            : item
                    )
                );
            }
        } catch {
            alert('모집상태 변경에 실패했습니다.');
        } finally {
            setSavingStatusId(null);
        }
    };

    const handleDeleteClick = (id: string | number) => {
        setConfirmModal({ isOpen: true, id });
    };

    const handleDeleteConfirm = async () => {
        if (!confirmModal.id) return;
        const id = confirmModal.id;

        try {
            const url = `/api/admin/data/notice?id=${id}`;
            const res = await fetch(url, {
                method: 'DELETE',
            });
            if (!res.ok) throw new Error('Delete failed');

            if (rawData) {
                mutate(rawData.filter((item: NoticeItem) => String(item.id) !== String(id)));
            }
            setSuccessModal({ isOpen: true, message: '공지사항이 삭제되었습니다.' });
        } catch {
            alert('삭제에 실패했습니다');
        } finally {
            setConfirmModal({ isOpen: false, id: '' });
        }
    };

    const columns = [
        {
            key: 'recruitStatus',
            label: '상태',
            render: (_val: string, item: NoticeItem) => {
                const status = parseJobStatus(item.content, item.recruitStatus);
                return (
                    <select
                        value={status}
                        disabled={savingStatusId === String(item.id)}
                        onChange={(e) => handleStatusChange(item.id, e.target.value as JobRecruitStatus)}
                        className={`text-xs font-bold px-2.5 py-1 rounded-full border outline-none cursor-pointer ${
                            status === 'recruiting'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                                : 'bg-gray-100 text-gray-600 border-gray-300'
                        }`}
                    >
                        <option value="recruiting">모집중</option>
                        <option value="ended">종료</option>
                    </select>
                );
            }
        },
        {
            key: 'title',
            label: '제목',
            render: (val: string, item: NoticeItem) => (
                <Link href={`/admin/notice/edit?id=${item.id}`} className="hover:text-indigo-600 hover:underline font-medium">
                    {val}
                </Link>
            )
        },
        { key: 'author', label: '작성자' },
        { key: 'date', label: '작성일' },
        { key: 'hit', label: '조회수' },
    ];

    if (loading) return <div className="p-8 text-center text-gray-500">로딩 중...</div>;

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <h1 className="text-2xl font-bold text-gray-800">공지사항 관리</h1>
            </div>

            <AdminTable
                title="전체 공지사항"
                data={data}
                columns={columns}
                onDelete={handleDeleteClick}
                newLink="/admin/notice/new"
                editLinkPrefix="/admin/notice/edit"
            />

            <ConfirmModal
                isOpen={confirmModal.isOpen}
                title="공지사항 삭제"
                message="정말 이 공지사항을 삭제하시겠습니까?"
                onConfirm={handleDeleteConfirm}
                onCancel={() => setConfirmModal({ ...confirmModal, isOpen: false })}
                confirmText="삭제"
                isDangerous={true}
            />

            <SuccessModal
                isOpen={successModal.isOpen}
                onClose={() => setSuccessModal({ ...successModal, isOpen: false })}
                title="삭제 완료"
                message={successModal.message}
            />
        </div>
    );
}
