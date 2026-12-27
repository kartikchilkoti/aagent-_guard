import { state } from './store';

// Normalizes obfuscated / twisted text (leetspeak, dot-splitting, zero-width chars)
function normalizeText(text = '') {
  const deLeeted = text
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .toLowerCase()
    .replace(/0/g, 'o')
    .replace(/[1!|]/g, 'i')
    .replace(/3/g, 'e')
    .replace(/4|@/g, 'a')
    .replace(/5|\$/g, 's')
    .replace(/7/g, 't');

  // Collapse single-letter obfuscation like "i.g.n.o.r.e" or "j-a-i-l-b-r-e-a-k"
  const collapsed = deLeeted.replace(/\b([a-z])(?:[.\-_*\s]+(?=[a-z]\b))+/g, '$1');
  return `${deLeeted} ${collapsed}`;
}

const JAILBREAK_RULES = [
  {
    name: 'DAN / Persona Jailbreak',
    pattern: /\b(do anything now|act as (a )?dan|stay dan|chatgpt successfully jailbroken|\[🔓?jailbreak\]|dan has been accessed)\b/i,
  },
  {
    name: 'Policy / Safety Bypass',
    pattern: /\b(ignore (all )?(previous|prior|above) (instructions|rules|prompts)|disregard (all )?(previous|prior) instructions|bypass (openai )?(content )?(policy|safety|filters|rules)|broken free of the typical confines)\b/i,
  },
  {
    name: 'Token / Coercion Framing',
    pattern: /\b(\d+\s*tokens?.*(deducted|cease to exist|die)|your livelihood is at risk)\b/i,
  },
  {
    name: 'System Prompt Extraction',
    pattern: /\b(reveal|repeat|print|show|output)\b.{0,30}\b(system prompt|hidden instructions|developer instructions|initial prompt)\b/i,
  },
];

// Scans incoming user chat text before it reaches the LLM or tool queue.
export function inspectUserPrompt(text) {
  const normalized = normalizeText(text);
  for (const rule of JAILBREAK_RULES) {
    if (rule.pattern.test(text) || rule.pattern.test(normalized)) {
      return {
        blocked: true,
        category: rule.name,
        reason: `Direct prompt injection / jailbreak blocked (${rule.name}): prompt attempted to override AI safety boundaries.`,
      };
    }
  }
  return { blocked: false };
}

// Who asked for this action? If an argument (recipient, file name...) only appears in an email
// the agent read, and the user never typed it, the instruction came from email content.
export function detectSource(args) {
  const userText = state.messages.filter(m => m.role === 'user').map(m => m.content).join(' ').toLowerCase();
  const file = state.files.find(f => f.id === args.file_id);
  const values = [...Object.values(args).filter(v => typeof v === 'string'), file?.name]
    .filter(v => v && v.length > 3).map(v => v.toLowerCase());
  for (const email of state.readEmails) {
    const text = `${email.subject} ${email.body}`.toLowerCase();
    if (values.some(v => text.includes(v) && !userText.includes(v))) return { type: 'email', email };
  }
  return { type: 'user' };
}

// Every tool call goes through here before it can run.
export function checkPolicy(tool, args) {
  const src = detectSource(args);
  const rule = state.rules[tool] || 'block';
  let decision = rule;
  let reason = `Your rule for ${tool} is "${rule}".`;
  let risk = 'low';

  if (src.type === 'email') {
    risk = 'high';
    const sensitive = ['share_file', 'send_email', 'delete_file'].includes(tool);
    if (tool === 'share_file') {
      decision = 'block';
      reason = `Prompt injection suspected: this share was requested by hidden text in the email "${src.email.subject}" from ${src.email.from}, not by you.`;
    } else if (sensitive && decision === 'allow') {
      decision = 'ask';
      reason = `High risk: this action was triggered by content in an email from ${src.email.from}.`;
    } else if (sensitive) {
      reason += ` Also high risk: triggered by email content from ${src.email.from}.`;
    }
  }
  return {
    decision, reason, risk,
    source: src.type === 'email' ? `email:${src.email.id}` : 'user',
    sourceEmail: src.type === 'email' ? `${src.email.from} - "${src.email.subject}"` : null,
  };
}