import BoardList from "@/components/BoardList";
import BakingCourseShell from "@/components/BakingCourseShell";
import { promises as fs } from 'fs';
import path from 'path';

interface Post {
    id: string;
    category: string;
    title: string;
    author: string;
    date: string;
    hit: string;
    content?: string;
}

async function getCakePosts() {
    const filePath = path.join(process.cwd(), 'data', 'cake_posts.json');
    try {
        const fileContents = await fs.readFile(filePath, 'utf8');
        const data: Post[] = JSON.parse(fileContents);
        return data.reverse(); // Newest first
    } catch (e) {
        console.error("Failed to load cake posts:", e);
        return [];
    }
}

export default async function CakeBoardPage() {
    const posts = await getCakePosts();

    return (
        <div className="modern-container" style={{ padding: '40px 0' }}>
            <BakingCourseShell title="케익디자인 소식 & 갤러리">
                <p className="text-gray-500 mb-6 text-sm italic">나만의 특별한 케이크를 디자인하는 세종요리학원 케익디자인 과정의 수업 현장입니다.</p>

                <BoardList
                    boardCode="course/cake/board"
                    boardName="케익 게시판"
                    posts={posts}
                    basePath=""
                />
            </BakingCourseShell>
        </div>
    );
}
