import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/authContext';
import { aiService } from '../services/aiService';
import useStudyData, { studyError } from '../services/useStudyData';
import { chatStoragePrefix, chatTitle, chatTranscript, createChatId, deleteBrowserChat, loadBrowserChat } from '../services/chatHistory';
import { readPreference, writePreference } from '../services/session';
import { downloadText } from '../services/downloadText';
import ChatMessage from '../components/chatMessage';
import Skeleton from '../components/skeleton';
import StudyHistory from '../components/studyHistory';

const chatLink = (id) => id ? '/dashboard/chat?chatId=' + encodeURIComponent(id) : '/dashboard/chat';

function draftKey(accountId, chatId) {
  return chatStoragePrefix(accountId) + 'draft.' + chatId;
}

function readDraft(accountId, chatId) {
  if (!chatId) return null;
  try {
    const draft = JSON.parse(readPreference(draftKey(accountId, chatId)));
    return typeof draft?.question === 'string' && typeof draft.requestId === 'string' ? draft : null;
  } catch {
    return null;
  }
}

function shareableText(chat) {
  return [
    'StudyBuddy chat — ' + chat.title,
    ...chat.messages.map(({ role, content }) => (role === 'user' ? 'You' : 'StudyBuddy') + ':\n' + content),
  ].join('\n\n') + '\n';
}

async function shareText(text) {
  if (navigator.share && (!navigator.canShare || navigator.canShare({ text }))) {
    try {
      await navigator.share({ title: 'StudyBuddy chat', text });
      return '';
    } catch (error) {
      if (error.name === 'AbortError') return '';
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    return 'Chat copied. Paste it into the app you want to share it from.';
  } catch {
    return 'Could not copy this chat. Download it to share it manually.';
  }
}

function ChatActions({ transcript, disabled }) {
  const [status, setStatus] = useState('');
  return <>
    <div className="actions">
      <button className="btn btn-secondary" type="button" disabled={disabled} onClick={async () => setStatus(await shareText(transcript))}>Share chat</button>
      <button className="btn btn-secondary" type="button" disabled={disabled} onClick={() => downloadText('studybuddy-chat.txt', transcript)}>Download chat</button>
    </div>
    <div role="status">{status && <p className="notice">{status}</p>}</div>
  </>;
}

function LocalConversation({ local, accountId, onOpen, onRemoved }) {
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function save() {
    setError('');
    setSaving(true);
    const messages = local.turns.filter((turn) => turn.answer).flatMap((turn) => [
      { role: 'user', content: turn.question }, { role: 'assistant', content: turn.answer.content },
    ]);
    const pending = local.turns.at(-1)?.answer === null ? local.turns.at(-1) : null;
    try {
      const next = await aiService.importChat({ localId: local.id, title: chatTitle(local), messages });
      if (pending) writePreference(draftKey(accountId, next._id), JSON.stringify({ question: pending.question, requestId: createChatId() }));
      onOpen(next._id);
    } catch (cause) {
      setError(studyError(cause, 'Could not save this conversation to your account. The browser copy is still available.'));
    } finally {
      setSaving(false);
    }
  }

  return <section className="panel chat-panel">
    <div className="panel-header"><h2>{chatTitle(local)}</h2><div className="actions">
      <button className="btn btn-primary" type="button" disabled={saving} onClick={save}>{saving ? 'Saving…' : 'Save to account'}</button>
      <button className="text-link" type="button" disabled={saving} onClick={() => {
        if (!window.confirm('Delete this browser copy of the conversation?')) return;
        try {
          deleteBrowserChat(chatStoragePrefix(accountId), local.id);
          onRemoved();
        } catch {
          setError('Could not delete this conversation from browser storage.');
        }
      }}>Delete browser copy</button>
    </div></div>
    <p className="notice">This conversation was saved in this browser. Save it to your account to continue it across devices.</p>
    {error && <p className="form-error" role="alert">{error}</p>}
    <ChatActions transcript={chatTranscript(local)} />
    <div className="chat-log" role="log" aria-label="Chat messages" tabIndex={0}>
      {local.turns.map((turn) => <div key={turn.id} className="chat-turn">
        <ChatMessage message={{ role: 'user', content: turn.question }} />
        {turn.answer && <ChatMessage message={turn.answer} />}
      </div>)}
    </div>
  </section>;
}

function Conversation({ selectedId, accountId, onOpen, onChanged }) {
  const stored = useStudyData(aiService.getChat, selectedId, 'Could not load this conversation.');
  const [replacement, setReplacement] = useState(null);
  const [draft, setDraft] = useState(() => readDraft(accountId, selectedId));
  const [input, setInput] = useState(() => draft?.question ?? '');
  const [operation, setOperation] = useState('');
  const [error, setError] = useState('');
  const [renaming, setRenaming] = useState(false);
  const request = useRef(null);
  const bottom = useRef(null);

  const chat = replacement ?? stored.data;
  const messages = chat?.messages;
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    if (messages?.length || operation === 'sending') bottom.current?.scrollIntoView({ block: 'nearest' });
  }, [messages, operation]);

  async function send(event) {
    event.preventDefault();
    const question = input.trim();
    if (!question || operation || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    const pending = { question, requestId: draft?.question === question ? draft.requestId : createChatId() };
    setDraft(pending);
    setOperation('sending');
    setError('');
    let id = selectedId;
    try {
      if (!id) {
        const created = await aiService.createChat({}, controller.signal);
        id = created._id;
      }
      writePreference(draftKey(accountId, id), JSON.stringify(pending));
      const updated = await aiService.sendChatMessage(id, question, pending.requestId, controller.signal);
      if (controller.signal.aborted) return;
      writePreference(draftKey(accountId, id), null);
      if (id === selectedId) {
        setReplacement(updated);
        setInput('');
        setDraft(null);
        onChanged();
      } else {
        onOpen(id);
      }
    } catch (cause) {
      if (!controller.signal.aborted) {
        setError(studyError(cause, 'Could not get a reply. Your question is ready to retry.'));
        if (id && id !== selectedId) onOpen(id);
      }
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setOperation('');
    }
  }

  async function rename(event) {
    event.preventDefault();
    const title = new FormData(event.currentTarget).get('title').trim();
    if (!title || operation) return;
    setError('');
    setOperation('renaming');
    try {
      setReplacement(await aiService.renameChat(selectedId, title));
      setRenaming(false);
      onChanged();
    } catch (cause) {
      setError(studyError(cause, 'Could not rename the conversation.'));
    } finally {
      setOperation('');
    }
  }

  async function remove() {
    if (operation || !window.confirm('Delete this conversation from your account?')) return;
    setOperation('deleting');
    setError('');
    try {
      await aiService.deleteChat(selectedId);
      writePreference(draftKey(accountId, selectedId), null);
      onOpen(null);
    } catch (cause) {
      setError(studyError(cause, 'Could not delete this conversation.'));
      setOperation('');
    }
  }

  if (stored.loading) return <section className="panel chat-panel"><Skeleton label="Loading conversation…" variant="chat" /></section>;
  if (stored.error) return <section className="panel form-stack"><p role="alert">{stored.error}</p><button className="btn btn-secondary" type="button" onClick={stored.reload}>Retry</button></section>;
  return <section className="panel chat-panel">
    <div className="panel-header">
      <div><h2>{chat?.title ?? 'New conversation'}</h2>{chat?.notesName && <p className="field-hint">Study material · {chat.notesName}</p>}</div>
      {chat && <div className="actions">
        <button className="text-link" type="button" disabled={Boolean(operation)} onClick={() => setRenaming(!renaming)}>Rename chat</button>
        <button className="text-link" type="button" disabled={Boolean(operation)} onClick={remove}>Delete chat</button>
      </div>}
    </div>
    {renaming && <form className="form-stack inline-study-form" onSubmit={rename}>
      <label>New title<input name="title" defaultValue={chat.title} maxLength={150} required /></label>
      <button className="btn btn-secondary" type="submit" disabled={Boolean(operation)}>Save title</button>
    </form>}
    {chat?.messages.length > 0 && <ChatActions transcript={shareableText(chat)} disabled={Boolean(operation)} />}
    <div className="chat-log" role="log" aria-label="Chat messages" tabIndex={0}>
      {!chat?.messages.length && !operation && <p className="empty-state">{chat?.notesName ? 'Ask a question about the study material linked to this conversation.' : 'Try a question such as “Can you explain why the seasons change?”'}</p>}
      {chat?.messages.map((message, index) => <ChatMessage key={message._id ?? index} message={message} />)}
      {operation === 'sending' && <><ChatMessage message={{ role: 'user', content: draft.question }} /><Skeleton variant="reply" /></>}
      <div ref={bottom} />
    </div>
    <span className="sr-only" role="status">{operation === 'sending' ? 'Waiting for a reply…' : ''}</span>
    <form className="form-stack chat-compose" onSubmit={send}>
      <div className="form-group">
        <label htmlFor="chat-question">Your question</label>
        <textarea id="chat-question" rows={3} maxLength={2500} value={input} onChange={(event) => setInput(event.target.value)} readOnly={Boolean(operation)} aria-describedby="chat-privacy" required />
      </div>
      <p className="field-hint" id="chat-privacy">Google Gemini processes your questions. Keep personal information out of the conversation.</p>
      {draft && !error && operation !== 'sending' && <p className="notice">Your last question is ready to retry.</p>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="btn btn-primary" type="submit" disabled={Boolean(operation) || !input.trim()}>{draft?.question === input.trim() ? 'Retry question' : 'Send question'}</button>
    </form>
  </section>;
}

export default function AIChat() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const selectedId = params.get('chatId');
  const localId = params.get('local');
  const history = useStudyData(aiService.getChats, '', 'Could not load your saved chats.');
  const local = localId ? loadBrowserChat(chatStoragePrefix(user.id), localId) : null;
  function open(id) {
    setParams(id ? { chatId: id } : {});
    history.reload();
  }

  return <>
    <header className="page-heading"><h1>AI chat</h1><p>Ask a study question or work through a concept step by step.</p></header>
    <div className="study-split">
      <StudyHistory title="Chat history" items={history.data} loading={history.loading} error={history.error} reload={history.reload}
        selected={selectedId} href={(item) => chatLink(item._id)} details={(item) => item.notesName || new Date(item.updatedAt).toLocaleDateString()}
        newAction={<Link className="btn btn-secondary" to={chatLink(null)}>New chat</Link>} />
      {local ? <LocalConversation key={local.id} local={local} accountId={user.id} onOpen={open} onRemoved={() => open(null)} /> :
        <Conversation key={selectedId ?? 'new'} selectedId={selectedId} accountId={user.id} onOpen={open} onChanged={history.reload} />}
    </div>
  </>;
}
