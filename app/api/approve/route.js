import { decide } from '@/lib/agent';
export async function POST(req) {
  const { action } = await req.json(); // "allow" | "stop"
  await decide(action);
  return Response.json({ ok: true });
}
