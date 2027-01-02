'use client';

import BoardList, { Post } from '@/components/BoardList';
import BakingCourseShell from '@/components/BakingCourseShell';
import { useEffect, useState } from 'react';

export default function CakeBoardPage() {
    const [posts, setPosts] = useState<Post[]>([]);

    useEffect(() => {
        fetch('/api/admin/data/cake?_t=' + Date.now(), { cache: 'no-store' })
            .then((res) => (res.ok ? res.json() : []))
            .then((data) => {
                if (Array.isArray(data)) {
                    setPosts([...data].reverse());
                }
            })
            .catch((e) => console.error('Failed to load cake posts:', e));
    }, []);

    return (
        <div className="modern-container" style={{ padding: '40px 0' }}>
            <BakingCourseShell title="케익디자인 소식 & 갤러리">
                <p className="text-gray-500 mb-6 text-sm italic">나만의 특별한 케이크를 디자인하는 세종요리학원 케익디자인 과정의 수업 현장입니다.</p>

                <BoardList
                    boardCode="course/cake/board"
                    boardName="케익 게시판"
                    posts={posts}
                    basePath=""
                    showWriteButton={false}
                />
            </BakingCourseShell>
        </div>
    );
}
