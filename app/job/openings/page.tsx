'use client';

import BoardList, { Post } from "@/components/BoardList";
import JobPageShell from "@/components/JobPageShell";
import { parseJobStatus } from "@/lib/jobStatus";
import { useEffect, useState } from "react";


export default function JobOpeningsPage() {
    const [posts, setPosts] = useState<Post[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchPosts = async () => {
            try {
                const url = '/api/admin/data/job-openings?_t=' + Date.now();
                const res = await fetch(url);
                const data = await res.json();

                if (Array.isArray(data)) {
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    const mappedPosts: Post[] = data.map((item: any) => ({
                        id: String(item.id),
                        title: item.title,
                        author: item.author || '관리자',
                        date: item.date,
                        hit: Number(item.hits || item.hit || 0),
                        content: item.content,
                        recruitStatus: parseJobStatus(item.content, item.recruitStatus),
                    }));
                    // Sort by date DESCENDING (Newest -> Oldest)
                    mappedPosts.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
                    setPosts(mappedPosts);
                }

            } catch (err) {
                console.error('Error fetching openings:', err);
            } finally {
                setLoading(false);
            }
        };

        fetchPosts();
    }, []);

    return (
        <JobPageShell>
            {loading ? (
                <div className="p-10 text-center text-gray-500">Loading...</div>
            ) : (
                <BoardList
                    boardCode="openings"
                    boardName="구인정보"
                    posts={posts}
                    basePath="/job"
                    showWriteButton={true}
                />
            )}
        </JobPageShell>
    );
}
