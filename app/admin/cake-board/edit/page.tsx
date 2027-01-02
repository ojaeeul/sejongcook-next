'use client';

import { useEffect, useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import DataEditor from '../../components/DataEditor';

function EditCakePostContent() {
    const searchParams = useSearchParams();
    const id = searchParams.get('id');
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!id) return;
        fetch('/api/admin/data/cake?_t=' + Date.now(), { cache: 'no-store' })
            .then((res) => (res.ok ? res.json() : []))
            .then((posts) => {
                const found = Array.isArray(posts)
                    ? posts.find((p: { id: string | number }) => String(p.id) === String(id))
                    : null;
                if (found) setData(found);
            })
            .catch((e) => console.error('Failed to fetch cake post', e))
            .finally(() => setLoading(false));
    }, [id]);

    if (!id) return <div className="p-8 text-center text-red-500">게시물을 찾을 수 없습니다</div>;
    if (loading) return <div className="p-8 text-center text-gray-500">로딩 중...</div>;
    if (!data) return <div className="p-8 text-center text-red-500">게시물을 찾을 수 없습니다</div>;

    return (
        <DataEditor
            title="케이크 게시물 수정"
            initialData={data}
            type="cake"
            backLink="/course/cake/board"
        />
    );
}

export default function EditCakePost() {
    return (
        <Suspense fallback={<div>Loading...</div>}>
            <EditCakePostContent />
        </Suspense>
    );
}
