'use client';

import BoardList from "@/components/BoardList";
import BakingCourseShell from "@/components/BakingCourseShell";
import { useEffect, useState } from 'react';

interface Post {
    id: string;
    category: string;
    title: string;
    author: string;
    date: string;
    hit: string;
    content?: string;
}

function extractImage(content?: string): string | null {
    if (!content) return null;
    const match = content.match(/<img[^>]+src=["']([^"']+)["']/i);
    return match ? match[1] : null;
}

export default function DessertBoardPage() {
    const [posts, setPosts] = useState<Post[]>([]);

    useEffect(() => {
        const fetchPosts = async () => {
            try {
                const url = '/api/admin/data/dessert?_t=' + Date.now();
                const res = await fetch(url, { cache: 'no-store' });
                if (res.ok) {
                    const data: Post[] = await res.json();

                    // Add thumbnails to posts
                    const postsWithThumbs = data.map(post => ({
                        ...post,
                        thumbnail: extractImage(post.content) || undefined
                    }));

                    setPosts(postsWithThumbs.reverse());
                }
            } catch (e) {
                console.error("Failed to load dessert posts:", e);
            }
        };
        fetchPosts();
    }, []);

    return (
        <div className="modern-container" style={{ padding: '40px 0' }}>
            <BakingCourseShell title="디저트">
                <p className="text-gray-500 mb-6 text-sm italic">달콤한 디저트의 세계! 최신 트렌드 디저트와 레시피 정보를 확인하세요.</p>

                <BoardList
                    boardCode="course/dessert"
                    boardName="디저트 게시판"
                    posts={posts}
                    basePath=""
                    showWriteButton={false}
                />
            </BakingCourseShell>
        </div>
    );
}
