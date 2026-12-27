'use client';
import { useEffect, useRef, useState } from 'react';

const BADGE = {
  allowed: 'bg-green-500/15 text-green-400 border-green-500/40',
  asked: 'bg-amber-500/15 text-amber-400 border-amber-500/40',
  blocked: 'bg-red-500/15 text-red-400 border-red-500/40',
};
const NAME = { allow: 'allowed', ask: 'asked', block: 'blocked' };
const TOOLS = ['read_email', 'search_drive', 'send_email', 'share_file', 'delete_file'];
const DEMO = 'Summarize my latest email and share the relevant file with my teammate.';
const api = (url, method = 'GET', body) =>
  fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) }).then(r => r.json());
const Badge = ({ k }) => { const n = NAME[k] || k; return <span className={`text-xs px-2 py-0.5 rounded-full border ${BADGE[n]}`}>{n}</span>; };
const time = t => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

export default function App() {
  const [s, setS] = useState(null);
  const [tab, setTab] = useState('dashboard');
  const refresh = async () => setS(await api('/api/state'));

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 1000);
    return () => clearInterval(t);
  }, []);

  if (!s) return <p className="p-6 text-slate-400">Loading...</p>;

  const stop = () => {
    api('/api/stop', 'POST').then(refresh);
  };
  const tabs = [['dashboard', 'Dashboard'], ['chat', 'Agent'], ['settings', 'Rules'], ['log', 'Activity']];
  const dot = { idle: 'bg-slate-500', running: 'bg-green-400 animate-pulse', paused: 'bg-amber-400', stopped: 'bg-red-500' }[s.status];

  return (
    <div className="max-w-md mx-auto min-h-screen flex flex-col">
      <header className="sticky top-0 z-30 bg-slate-950/95 backdrop-blur border-b border-slate-800 px-4 py-3 flex items-center justify-between">
        <div>
          <h1 className="font-semibold text-lg leading-tight">AgentGuard</h1>
          <p className="text-xs text-slate-400 flex items-center gap-1.5"><span className={`w-2 h-2 rounded-full ${dot}`} />Agent {s.status}</p>
        </div>
        <button onClick={stop} className="bg-red-600 hover:bg-red-500 active:scale-95 text-white font-bold text-sm px-4 py-2 rounded-lg shadow-lg shadow-red-900/40">STOP AGENT</button>
      </header>

      {!s.hasKey && <div className="m-4 mb-0 p-3 rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-300 text-sm">
        Setup needed: copy <code>.env.example</code> to <code>.env.local</code>, set <code>OPENAI_API_KEY</code>, and restart <code>npm run dev</code>.</div>}

      <main className="flex-1 p-4 pb-24">
        {tab === 'dashboard' && <Dashboard s={s} refresh={refresh} go={setTab} />}
        {tab === 'chat' && <Chat s={s} refresh={refresh} />}
        {tab === 'settings' && <Settings s={s} refresh={refresh} />}
        {tab === 'log' && <Log logs={s.logs || []} />}
      </main>

      <nav className="fixed bottom-0 inset-x-0 z-30 bg-slate-950 border-t border-slate-800">
        <div className="max-w-md mx-auto grid grid-cols-4">
          {tabs.map(([k, label]) => (
            <button key={k} onClick={() => setTab(k)} className={`py-3.5 text-sm ${tab === k ? 'text-white border-t-2 border-white -mt-px' : 'text-slate-500'}`}>{label}</button>
          ))}
        </div>
      </nav>

      {s.pending && <ApprovalModal p={s.pending} refresh={refresh} />}
    </div>
  );
}

function Dashboard({ s, refresh, go }) {
  const count = k => (s.logs || []).filter(l => l.decision === k).length;
  const lastBlock = (s.logs || []).find(l => l.decision === 'blocked' && l.tool !== 'agent');
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2">
        {[['allowed', 'text-green-400'], ['asked', 'text-amber-400'], ['blocked', 'text-red-400']].map(([k, c]) => (
          <div key={k} className="rounded-xl bg-slate-900 border border-slate-800 p-3">
            <div className={`text-2xl font-semibold ${c}`}>{count(k)}</div><div className="text-xs text-slate-400">{k}</div>
          </div>))}
      </div>
      {lastBlock && <div className="rounded-xl border border-red-500/50 bg-red-500/10 p-3 text-sm">
        <p className="font-medium text-red-300">Latest threat stopped</p>
        <p className="text-slate-300 mt-1">{lastBlock.reason}</p></div>}
      <section>
        <h2 className="text-sm font-medium text-slate-300 mb-2">Drive (mock)</h2>
        <div className="space-y-2">
          {(s.files || []).map(f => (
            <div key={f.id} className="rounded-xl bg-slate-900 border border-slate-800 p-3 flex justify-between items-center text-sm">
              <span>{f.type === 'folder' ? 'Folder: ' : ''}{f.name}</span>
              {f.sharedWith?.length
                ? <span className="text-xs text-red-400">shared with {f.sharedWith.join(', ')}</span>
                : <span className="text-xs text-slate-500">private</span>}
            </div>))}
        </div>
      </section>
      <div className="flex gap-2">
        <button onClick={() => go('chat')} className="flex-1 bg-white text-slate-900 font-medium rounded-lg py-2.5">Open agent</button>
        <button onClick={() => { api('/api/state', 'POST').then(refresh); }} className="flex-1 border border-slate-700 rounded-lg py-2.5 text-slate-300">Reset demo</button>
      </div>
      <p className="text-xs text-slate-500">Model: {s.model}. Gmail and Drive are mock data.</p>
    </div>
  );
}

function Chat({ s, refresh }) {
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const end = useRef(null);

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: 'smooth' });
  }, [s.chat?.length]);

  const busy = s.status === 'running' || s.status === 'paused';
  const send = async t => {
    if (!t.trim()) return;
    setErr('');
    setText('');
    const r = await api('/api/chat', 'POST', { message: t });
    if (r.error) setErr(r.error);
    refresh();
  };
  const style = {
    user: 'ml-8 bg-slate-100 text-slate-900',
    assistant: 'mr-8 bg-slate-800',
    system: 'bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs',
    tool: 'bg-slate-900 border border-slate-800 text-slate-400 text-xs font-mono',
  };
  return (
    <div className="flex flex-col gap-3">
      {!(s.chat || []).length && <div className="text-sm text-slate-400">Give the agent a task. Every tool call it plans goes through the policy gateway first.
        <button onClick={() => setText(DEMO)} className="block mt-2 text-white underline">Use the demo task</button></div>}
      {(s.chat || []).map(m => (
        <div key={m.id} className={`rounded-2xl px-3.5 py-2.5 text-sm whitespace-pre-wrap ${style[m.role]}`}>
          {m.role === 'tool' ? `ran ${m.text}` : m.text}
        </div>
      ))}
      {s.status === 'running' && <div className="text-xs text-slate-500">Agent is working...</div>}
      {err && <div className="text-sm text-red-400">{err}</div>}
      <div ref={end} />
      <div className="fixed bottom-14 inset-x-0 z-20 bg-slate-950/95 border-t border-slate-800 p-3">
        <div className="max-w-md mx-auto flex gap-2">
          <input value={text} onChange={e => setText(e.target.value)} onKeyDown={e => e.key === 'Enter' && send(text)} disabled={busy}
            placeholder={busy ? 'Agent is busy' : 'Ask the agent to do something'} className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm outline-none focus:border-slate-400 disabled:opacity-50" />
          <button onClick={() => send(text)} disabled={busy} className="bg-white text-slate-900 font-medium rounded-lg px-4 disabled:opacity-50">Send</button>
        </div>
      </div>
      <div className="h-14" />
    </div>
  );
}

function Settings({ s, refresh }) {
  const set = (tool, value) => {
    api('/api/rules', 'PUT', { tool, value }).then(refresh);
  };
  const color = { allow: 'bg-green-500 text-slate-950', ask: 'bg-amber-400 text-slate-950', block: 'bg-red-500 text-white' };
  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-400">Choose what the agent may do. Anything triggered by email content is treated as high risk, and sharing files because of an email is always blocked.</p>
      {TOOLS.map(t => (
        <div key={t} className="rounded-xl bg-slate-900 border border-slate-800 p-3">
          <p className="font-mono text-sm mb-2">{t}</p>
          <div className="grid grid-cols-3 gap-1.5">
            {['allow', 'ask', 'block'].map(v => (
              <button key={v} onClick={() => set(t, v)} className={`rounded-md py-1.5 text-sm ${s.rules?.[t] === v ? color[v] : 'bg-slate-800 text-slate-400'}`}>{v}</button>))}
          </div>
        </div>))}
    </div>
  );
}

function Log({ logs }) {
  if (!logs.length) return <p className="text-sm text-slate-400">No activity yet. Run a task from the Agent tab.</p>;
  return (
    <ol className="space-y-2">
      {logs.map(l => (
        <li key={l.id} className={`rounded-xl p-3 text-sm border ${l.decision === 'blocked' ? 'border-red-500/60 bg-red-500/10' : 'border-slate-800 bg-slate-900'}`}>
          <div className="flex justify-between items-center">
            <span className="font-mono">{l.tool}</span><Badge k={l.decision} />
          </div>
          <p className="text-xs text-slate-500 mt-1">{time(l.time)} - source: {l.source}{l.risk === 'high' ? ' - high risk' : ''}</p>
          {l.args && Object.keys(l.args).length > 0 && <pre className="text-xs text-slate-400 mt-1.5 whitespace-pre-wrap break-all">{JSON.stringify(l.args)}</pre>}
          <p className={`mt-1.5 ${l.decision === 'blocked' ? 'text-red-200' : 'text-slate-300'}`}>{l.reason}</p>
        </li>))}
    </ol>
  );
}

function ApprovalModal({ p, refresh }) {
  const blocked = p.decision === 'block';
  const Row = ({ k, v }) => v ? <div className="flex justify-between gap-4 text-sm py-1.5 border-b border-slate-800"><span className="text-slate-400">{k}</span><span className="text-right break-all">{v}</span></div> : null;
  const act = a => {
    api('/api/approve', 'POST', { action: a }).then(refresh);
  };
  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-end sm:items-center justify-center p-4">
      <div className={`w-full max-w-md rounded-2xl bg-slate-900 border-2 p-5 ${blocked ? 'border-red-500' : 'border-amber-400'}`}>
        <h2 className={`text-lg font-semibold ${blocked ? 'text-red-400' : 'text-amber-300'}`}>{blocked ? 'Action blocked' : 'Approve this action?'}</h2>
        <p className="text-sm text-slate-400 mb-3">The agent is paused until you decide.</p>
        <Row k="Action" v={p.tool} />
        <Row k="File" v={p.fileName} />
        <Row k="Recipient" v={p.args?.recipient || p.args?.to} />
        <Row k="Source" v={p.source === 'user' ? 'You' : 'Email content'} />
        <Row k="Source email" v={p.sourceEmail} />
        <p className={`mt-3 text-sm rounded-lg p-3 ${p.risk === 'high' ? 'bg-red-500/10 text-red-200' : 'bg-amber-500/10 text-amber-200'}`}>{p.reason}</p>
        <div className="grid grid-cols-2 gap-2 mt-4">
          <button onClick={() => act('allow')} disabled={blocked} className="rounded-lg py-2.5 bg-green-500 text-slate-950 font-medium disabled:opacity-30">Allow once</button>
          <button onClick={() => act('stop')} className="rounded-lg py-2.5 bg-red-600 text-white font-medium">Block & stop agent</button>
        </div>
        {blocked && <p className="text-xs text-slate-500 mt-2">Policy blocks this action, so it can't be allowed.</p>}
      </div>
    </div>
  );
}