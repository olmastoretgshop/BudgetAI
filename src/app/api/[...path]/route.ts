import { handle } from '@/server/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

type Params = { params: Promise<{ path: string[] }> };

async function serve(req: Request, { params }: Params) {
  const { path } = await params;
  return handle(req, path);
}

export { serve as GET, serve as POST, serve as PUT, serve as PATCH, serve as DELETE };
