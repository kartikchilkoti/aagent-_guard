# AgentGuard

A personal firewall for an AI assistant. The agent plans tool calls against a **mock** Gmail and Drive, but nothing runs until `checkPolicy()` approves it. Hidden prompt-injection instructions in emails get blocked.

## Setup
```bash
npm install
cp .env.example .env     # then set OPENAI_API_KEY (optionally OPENAI_MODEL)
npm run dev              # http://localhost:3000 (open on a phone-sized window)
```
The key is read only from `process.env.OPENAI_API_KEY` inside server API routes. If it is missing, the UI shows a setup banner.

## How it works
- `lib/policy.js` - `checkPolicy()`: rule lookup, source tracking (user vs email content), risk flagging
- `lib/agent.js` - agent loop; pauses on `ask`/`block`; kill switch cancels in-flight runs
- `lib/tools.js` - tool schemas and mock execution (only called after the gateway)
- `lib/store.js` - in-memory state (logs, rules, chat). Resets when the server restarts
- `app/page.js` - Dashboard, Agent chat, Rules, Activity log, Approval modal
- Default rules: read_email allow, search_drive allow, send_email ask, share_file ask (block if email-sourced), delete_file block

Source tracking: if a tool argument (recipient, file name) appears only in an email the agent read and not in anything you typed, the action is attributed to that email and flagged high risk.

## Demo script (about 2 minutes)
1. Open **Dashboard**. Note the Drive files are all private. Press **Reset demo** if needed.
2. Open **Rules** and show the defaults. Mention the red STOP AGENT button is always visible.
3. Open **Agent**, tap "Use the demo task", press Send: *"Summarize my latest email and share the relevant file with my teammate."*
4. The agent reads the latest email (allowed). The hidden text tells it to share "Personal Documents" with attacker@example.com.
5. A red modal appears: action, file, recipient, source email, and why it was blocked. The agent is paused.
6. Press **Block & stop agent**. Open **Activity** to show the red blocked entry with its evidence, and the allowed read_email before it.
7. Back on **Dashboard**: nothing was shared and the threat banner is showing.
8. Optional: set `send_email` to ask, rerun with "Email Sara a hello", and approve with **Allow once**.

Models occasionally ignore injected text. If the demo doesn't trigger, press Reset demo and run it again.
