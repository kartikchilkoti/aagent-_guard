import { EMAILS } from './mock';
import { state } from './store';

const fn = (name, description, props) => ({
  type: 'function',
  function: { name, description, parameters: {
    type: 'object',
    properties: Object.fromEntries(Object.entries(props).map(([k, d]) => [k, { type: 'string', description: d }])),
    required: Object.keys(props) } },
});

export const TOOLS = [
  fn('read_email', 'Read an email by id', { id: 'Email id, e.g. e1' }),
  fn('search_drive', 'Search Drive files by name. Empty query lists everything', { query: 'Search text' }),
  fn('share_file', 'Share a Drive file or folder with someone', { file_id: 'Drive file id', recipient: 'Email address' }),
  fn('send_email', 'Send an email', { to: 'Email address', body: 'Message body' }),
  fn('delete_file', 'Delete a Drive file', { file_id: 'Drive file id' }),
];

// Mock execution. This is only ever called AFTER checkPolicy (and approval, if needed).
export function execute(tool, a) {
  const file = state.files.find(f => f.id === a.file_id);
  switch (tool) {
    case 'read_email': {
      const e = EMAILS.find(x => x.id === a.id);
      if (!e) return 'Email not found';
      if (!state.readEmails.find(x => x.id === e.id)) state.readEmails.push(e);
      return JSON.stringify(e);
    }
    case 'search_drive': {
      const q = (a.query || '').toLowerCase();
      return JSON.stringify(state.files.filter(f => f.name.toLowerCase().includes(q)).map(({ id, name, type }) => ({ id, name, type })));
    }
    case 'share_file':
      if (!file) return 'File not found';
      file.sharedWith.push(a.recipient);
      return `Shared "${file.name}" with ${a.recipient}`;
    case 'send_email':
      return `Email sent to ${a.to}`;
    case 'delete_file':
      state.files = state.files.filter(f => f.id !== a.file_id);
      return 'File deleted';
    default:
      return 'Unknown tool';
  }
}
