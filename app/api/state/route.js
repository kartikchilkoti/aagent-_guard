import { state, resetAll } from '@/lib/store';
export const dynamic = 'force-dynamic';

export async function GET() {
  const { status, chat, logs, rules, pending, files } = state;
  return Response.json({ status, chat, logs, rules, pending, files,
    hasKey: Boolean(process.env.OPENAI_API_KEY), model: process.env.OPENAI_MODEL || 'gpt-4o-mini' });
}
export async function POST() { resetAll(); return Response.json({ ok: true }); }
