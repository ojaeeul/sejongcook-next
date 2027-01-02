export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import path from 'path';
import { readSupabaseJson, writeSupabaseJson } from '@/lib/supabaseJsonStore';

const SETTINGS_KEY = 'cooking_posts_data';
const FALLBACK_FILE = path.join(process.cwd(), 'public', 'data', 'cooking_posts.json');

interface PostItem {
    id: string | number;
    category?: string;
    title?: string;
    author?: string;
    date?: string;
    hit?: string | number;
    content?: string;
    [key: string]: unknown;
}

export async function GET() {
    const data = await readSupabaseJson<PostItem[]>(SETTINGS_KEY, FALLBACK_FILE, []);
    return NextResponse.json(Array.isArray(data) ? data : [], {
        headers: { 'Cache-Control': 'no-store' },
    });
}

export async function POST(request: Request) {
    try {
        const current = await readSupabaseJson<PostItem[]>(SETTINGS_KEY, FALLBACK_FILE, []);
        const posts = Array.isArray(current) ? [...current] : [];
        const body = await request.json();

        let savedPost: PostItem;
        if (body.id) {
            const index = posts.findIndex((p) => String(p.id) === String(body.id));
            if (index !== -1) {
                savedPost = { ...posts[index], ...body };
                posts[index] = savedPost;
            } else {
                savedPost = {
                    ...body,
                    id: String(body.id),
                    category: body.category || 'overview',
                    author: body.author || '관리자',
                    date: body.date || new Date().toISOString().split('T')[0],
                    hit: body.hit || '0',
                    content: body.content || '',
                };
                posts.unshift(savedPost);
            }
        } else {
            savedPost = {
                ...body,
                id: Date.now().toString(),
                category: body.category || 'overview',
                author: body.author || '관리자',
                date: body.date || new Date().toISOString().split('T')[0],
                hit: body.hit || '0',
                content: body.content || '',
            };
            posts.unshift(savedPost);
        }

        await writeSupabaseJson(SETTINGS_KEY, posts, FALLBACK_FILE);
        return NextResponse.json({ success: true, post: savedPost });
    } catch (error) {
        console.error('Failed to save cooking post', error);
        return NextResponse.json({ success: false, error: 'Failed to save data' }, { status: 500 });
    }
}

export async function DELETE(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const id = searchParams.get('id');
        if (!id) return NextResponse.json({ error: 'Missing ID' }, { status: 400 });

        const current = await readSupabaseJson<PostItem[]>(SETTINGS_KEY, FALLBACK_FILE, []);
        const posts = (Array.isArray(current) ? current : []).filter(
            (p) => String(p.id) !== String(id)
        );

        await writeSupabaseJson(SETTINGS_KEY, posts, FALLBACK_FILE);
        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('Failed to delete cooking post', error);
        return NextResponse.json({ success: false, error: 'Failed to delete data' }, { status: 500 });
    }
}

export async function PUT(request: Request) {
    return POST(request);
}
