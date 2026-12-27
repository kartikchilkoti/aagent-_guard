import { state } from '@/lib/store';
import { startChat } from '@/lib/agent';

export async function POST(req) {
  if (state.status === 'running' || state.status === 'paused') {
    return Response.json(
      { error: 'The agent is busy. Resolve the pending approval or press STOP AGENT.' },
      { status: 409 }
    );
  }
  const { message } = await req.json();
  if (!message?.trim()) {
    return Response.json({ error: 'Type a task first.' }, { status: 400 });
  }
  await startChat(message.trim());
  return Response.json({ ok: true });
}