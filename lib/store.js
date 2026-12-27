// In-memory store, kept on globalThis so every API route shares it in dev.
import { FILES } from './mock';

export const DEFAULT_RULES = { read_email: 'allow', search_drive: 'allow', send_email: 'ask', share_file: 'ask', delete_file: 'block' };

const fresh = () => ({
  status: 'idle',      // idle | running | paused | stopped
  runId: 0,            // bumped on stop/reset so in-flight runs know they are cancelled
  messages: [],        // LLM conversation (without system prompt)
  chat: [],            // what the UI shows
  logs: [],            // activity log, newest first
  queue: [],           // tool calls waiting for the policy gateway
  pending: null,       // the call currently waiting on the user
  readEmails: [],      // emails the agent has read (for source tracking)
  rules: { ...DEFAULT_RULES },
  files: structuredClone(FILES),
});

export const state = (globalThis.__agentguard ??= fresh());

export function resetAll() {
  const runId = state.runId + 1;
  Object.assign(state, fresh(), { runId });
}
export function addLog(entry) {
  state.logs.unshift({ id: crypto.randomUUID(), time: new Date().toISOString(), ...entry });
}
export function say(role, text) {
  state.chat.push({ id: crypto.randomUUID(), role, text, time: new Date().toISOString() });
}
