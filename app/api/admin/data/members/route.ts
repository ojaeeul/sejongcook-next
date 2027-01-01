export const dynamic = 'force-dynamic';
import { NextRequest } from 'next/server';
import { handleGet, handlePost, handlePut, handleDelete } from '@/lib/adminApiHandler';

export const GET = (req: NextRequest) => handleGet(req, 'members');
export const POST = (req: NextRequest) => handlePost(req, 'members');
export const PUT = (req: NextRequest) => handlePut(req, 'members');
export const DELETE = (req: NextRequest) => handleDelete(req, 'members');
