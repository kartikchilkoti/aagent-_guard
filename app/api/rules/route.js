import { state } from '@/lib/store';
export async function PUT(req) {
  const { tool, value } = await req.json();
  if (tool in state.rules && ['allow', 'ask', 'block'].includes(value)) state.rules[tool] = value;
  return Response.json(state.rules);
}
