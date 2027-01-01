'use client';

import BoardList, { Post } from "@/components/BoardList";
import JobPageShell from "@/components/JobPageShell";
import JobSeekersGuard from "@/components/JobSeekersGuard";
import { useEffect, useState } from "react";

export default function JobSeekersPage() {
    const [posts, setPosts] = useState<Post[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchPosts = async () => {
            try {
                const url = '/api/admin/data/job-seekers?_t=' + Date.now();
                const res = await fetch(url);
                const data = await res.json();

                if (Array.isArray(data)) {
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    const mapped: Post[] = data.map((item: any) => ({
                        id: item.id || item.idx,
                        title: item.title,
                        author: item.author || '구직자',
                        date: item.date || item.created_at, // Use existing date string if present
                        hit: item.hits || item.hit || item.view_count || 0,
                        content: item.content
                    }));
                    // Sort by date DESCENDING
                    mapped.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
                    setPosts(mapped);
                }
            } catch (err) {
                console.error('Unexpected error:', err);
            } finally {
                setLoading(false);
            }
        };

        fetchPosts();
    }, []);

    return (
        <JobPageShell>
            <JobSeekersGuard>
                {loading ? (
                    <div className="p-10 text-center text-gray-500">Loading...</div>
                ) : (
                    <BoardList
                        boardCode="seekers"
                        boardName="구직정보"
                        posts={posts}
                        basePath="/job"
                        showWriteButton={true}
                    />
                )}
            </JobSeekersGuard>
        </JobPageShell>
    );
}
