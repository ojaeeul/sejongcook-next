'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import AdminTable from '@/app/admin/components/AdminTable';
import SuccessModal from '@/components/SuccessModal';
import ConfirmModal from '@/components/ConfirmModal';

interface DessertPost {
    id: string | number;
    category?: string;
    title: string;
    author: string;
    date: string;
    hit: string | number;
}

export default function DessertBoardAdmin() {
    const [data, setData] = useState<DessertPost[]>([]);
    const [loading, setLoading] = useState(true);
    const [confirmModal, setConfirmModal] = useState({ isOpen: false, id: '' as string | number });
    const [successModal, setSuccessModal] = useState({ isOpen: false, message: '' });

    useEffect(() => {
        fetch('/api/admin/data/dessert?_t=' + Date.now(), { cache: 'no-store' })
            .then((res) => res.json())
            .then((json) => setData(Array.isArray(json) ? json : []))
            .catch((e) => console.error('Failed to fetch dessert posts', e))
            .finally(() => setLoading(false));
    }, []);

    const handleDeleteConfirm = async () => {
        if (!confirmModal.id) return;
        const id = confirmModal.id;
        try {
            const res = await fetch(`/api/admin/data/dessert?id=${id}`, { method: 'DELETE' });
            if (!res.ok) throw new Error('삭제 실패');
            setData((prev) => prev.filter((item) => String(item.id) !== String(id)));
            setSuccessModal({ isOpen: true, message: '게시물이 삭제되었습니다.' });
        } catch {
            alert('삭제에 실패했습니다.');
        } finally {
            setConfirmModal({ isOpen: false, id: '' });
        }
    };

    const columns = [
        { key: 'category', label: '카테고리', render: (val: string) => val || '공지' },
        {
            key: 'title',
            label: '제목',
            render: (val: string, item: DessertPost) => (
                <Link href={`/admin/dessert-board/edit?id=${item.id}`} className="hover:text-indigo-600 hover:underline font-medium">
                    {val}
                </Link>
            ),
        },
        { key: 'author', label: '작성자' },
        { key: 'date', label: '작성일' },
        { key: 'hit', label: '조회수' },
    ];

    if (loading) return <div className="p-8 text-center text-gray-500">로딩 중...</div>;

    return (
        <div className="space-y-6">
            <h1 className="text-2xl font-bold text-gray-800">디저트 게시판 관리</h1>
            <AdminTable
                title="디저트 게시물"
                data={data}
                columns={columns}
                onDelete={(id) => setConfirmModal({ isOpen: true, id })}
                newLink="/admin/dessert-board/new"
                editLinkPrefix="/admin/dessert-board/edit"
            />
            <ConfirmModal
                isOpen={confirmModal.isOpen}
                title="게시물 삭제"
                message="정말 이 게시물을 삭제하시겠습니까?"
                onConfirm={handleDeleteConfirm}
                onCancel={() => setConfirmModal({ isOpen: false, id: '' })}
                confirmText="삭제"
                isDangerous
            />
            <SuccessModal
                isOpen={successModal.isOpen}
                onClose={() => setSuccessModal({ isOpen: false, message: '' })}
                title="삭제 완료"
                message={successModal.message}
            />
        </div>
    );
}
