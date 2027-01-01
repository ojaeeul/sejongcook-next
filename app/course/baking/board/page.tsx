'use client';

import BoardList, { Post } from "@/components/BoardList";
import BakingCourseShell from "@/components/BakingCourseShell";
import { useEffect, useState } from 'react';

export default function BakingBoardPage() {
    const [posts, setPosts] = useState<Post[]>([]);

    useEffect(() => {
        const fetchPosts = async () => {
            try {
                const url = '/api/admin/data/baking?_t=' + Date.now();
                const res = await fetch(url, { cache: 'no-store' });
                const data = await res.json();
                setPosts(data.reverse());
            } catch (e) {
                console.error("Failed to load baking posts:", e);
            }
        };
        fetchPosts();
    }, []);

    return (
        <div className="modern-container" style={{ padding: '40px 0' }}>
            <BakingCourseShell title="수업뉴스">
                <p className="text-gray-500 mb-6 text-sm italic">세종요리학원 제과제빵 과정의 생생한 수업 현장과 최신 공지사항을 확인하세요.</p>

                <BoardList
                    boardCode="course/baking/board"
                    boardName="제과제빵 게시판"
                    posts={posts}
                    basePath=""
                    showWriteButton={false}
                />
            </BakingCourseShell>
        </div>
    );
}
