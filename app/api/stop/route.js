import { stopAgent } from '@/lib/agent';
export async function POST() { stopAgent(); return Response.json({ ok: true }); }
