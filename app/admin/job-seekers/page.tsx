'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import AdminTable from '@/app/admin/components/AdminTable';
import SuccessModal from '@/components/SuccessModal';
import ConfirmModal from '@/components/ConfirmModal';

export default function JobSeekersList() {
    interface JobSeekerItem {
        id: string | number;
        title: string;
        author: string;
        date: string;
        hit: string | number;
    }
    const [data, setData] = useState<JobSeekerItem[]>([]);
    const [loading, setLoading] = useState(true);

    const fetchData = useCallback(async () => {
        try {
            const url = '/api/admin/data/job-seekers?_t=' + Date.now();
            const res = await fetch(url);
            const json = await res.json();
            if (Array.isArray(json)) {
                // Sort by ID descending
                setData(json.sort((a: JobSeekerItem, b: JobSeekerItem) => Number(b.id) - Number(a.id)));
            } else {
                setData([]);
            }
        } catch (error) {
            console.error('Failed to fetch seekers', error);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    const [confirmModal, setConfirmModal] = useState({ isOpen: false, id: '' as string | number });
    const [successModal, setSuccessModal] = useState({ isOpen: false, message: '' });
    const [movingId, setMovingId] = useState<string | null>(null);

    const handleMoveToOpenings = async (id: string | number) => {
        if (!confirm("이 게시글을 '구인정보' 게시판으로 이동하시겠습니까?")) return;
        setMovingId(String(id));
        try {
            const res = await fetch('/api/admin/data/job-move', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id, fromBoard: 'job-seekers', toBoard: 'job-openings' }),
            });
            const result = await res.json();
            if (!res.ok) throw new Error(result?.error || '이동 실패');
            setData((prev) => prev.filter((item: JobSeekerItem) => String(item.id) !== String(id)));
            setSuccessModal({ isOpen: true, message: '구인정보 게시판으로 이동되었습니다.' });
        } catch (error) {
            console.error('Failed to move job seeker', error);
            alert('게시판 이동에 실패했습니다.');
        } finally {
            setMovingId(null);
        }
    };

    const handleDeleteClick = (id: string | number) => {
        setConfirmModal({ isOpen: true, id });
    };

    const handleDeleteConfirm = async () => {
        if (!confirmModal.id) return;
        const id = confirmModal.id;

        try {
            const url = `/api/admin/data/job-seekers?id=${id}`;
            const res = await fetch(url, {
                method: 'DELETE',
            });

            if (!res.ok) throw new Error('Failed to delete');

            setData(prev => prev.filter((item: JobSeekerItem) => String(item.id) !== String(id)));
            setSuccessModal({ isOpen: true, message: '인재정보가 삭제되었습니다.' });
        } catch (error) {
            console.error('Failed to delete seeker', error);
            alert('삭제에 실패했습니다');
        } finally {
            setConfirmModal({ isOpen: false, id: '' });
        }
    };

    const columns = [
        {
            key: 'title',
            label: '제목',
            render: (val: string, item: JobSeekerItem) => (
                <Link href={`/admin/job-seekers/edit?id=${item.id}`} className="hover:text-indigo-600 hover:underline font-medium">
                    {val}
                </Link>
            )
        },
        { key: 'author', label: '작성자' },
        { key: 'date', label: '작성일', format: (val: string) => val ? new Date(val).toLocaleDateString('ko-KR') : '-' },
        { key: 'hit', label: '조회수' },
        {
            key: 'move',
            label: '게시판 이동',
            render: (_val: string, item: JobSeekerItem) => (
                <button
                    type="button"
                    disabled={movingId === String(item.id)}
                    onClick={() => handleMoveToOpenings(item.id)}
                    className="text-xs font-bold px-2.5 py-1 rounded border border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                    구인으로 이동
                </button>
            )
        },
    ];

    if (loading) return <div className="p-8 text-center text-gray-500">로딩 중...</div>;

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <h1 className="text-2xl font-bold text-gray-800">구직정보 (인재정보) 관리</h1>
            </div>

            <AdminTable
                title="등록된 인재정보"
                data={data}
                columns={columns}
                onDelete={handleDeleteClick}
                newLink="/admin/job-seekers/new"
                editLinkPrefix="/admin/job-seekers/edit"
            />

            <ConfirmModal
                isOpen={confirmModal.isOpen}
                title="인재정보 삭제"
                message="정말 이 인재정보를 삭제하시겠습니까?"
                onConfirm={handleDeleteConfirm}
                onCancel={() => setConfirmModal({ ...confirmModal, isOpen: false })}
                confirmText="삭제"
                isDangerous={true}
            />

            <SuccessModal
                isOpen={successModal.isOpen}
                onClose={() => setSuccessModal({ ...successModal, isOpen: false })}
                title="처리 완료"
                message={successModal.message}
            />
        </div>
    );
}
