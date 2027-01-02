import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Bell,
  MoreHorizontal,
  Plus,
  ShieldAlert,
  Trash2,
  UserX,
  X,
} from 'lucide-react';
import { MediaPicker } from '../components/common/MediaPicker';
import { UserAvatar } from '../components/common/UserAvatar';
import { StoriesTray, type CampusStory } from '../components/campus/StoriesTray';
import { commonsGif, imageAttachment } from '../shared/media';
import type { MessageAttachment } from '../shared/types';
import { api } from '../api/client';
import { useAuth } from '../contexts/AuthContext';

const kinds = [
  'Story',
  'Achievement',
  'Sidequest',
  'Looking for team',
  'Build room',
  'Skill swap',
  'Campus event',
  'Circle',
  'Demo reel',
  'Poll',
  'Study room',
  'Office hours',
];

const feedReactions = ['🔥', '👏', '❤️', '🎉', '💡'];

type Person = { id: string; name: string };
type Post = CampusStory & {
  starts?: number;
  booked: boolean;
  mine: boolean;
  guestName?: string;
  joined: string;
  members: number;
  yes: number;
  no: number;
  verified: number;
};

type UtilityDrawer = 'none' | 'digest' | 'blocks' | 'reports';

const control =
  'rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-500 focus:outline-none';

export default function Campus() {
  const [attachment, setAttachment] = useState<MessageAttachment | null>(null);
  const { user } = useAuth();
  const [posts, setPosts] = useState<Post[]>([]);
  const [filter, setFilter] = useState('All');
  const [kind, setKind] = useState('Achievement');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [room, setRoom] = useState('');
  const [notes, setNotes] = useState<{ author: string; body: string }[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [blocks, setBlocks] = useState<Person[]>([]);
  const [notice, setNotice] = useState('');
  const [reports, setReports] = useState<{ post: string; title: string; reason: string }[]>([]);
  const [theme, setTheme] = useState('Ocean');
  const [tasks, setTasks] = useState<{ id: string; title: string; due: string; done: number }[]>([]);

  const [composerOpen, setComposerOpen] = useState(false);
  const [utilityPanel, setUtilityPanel] = useState<UtilityDrawer>('none');
  const [menuPostId, setMenuPostId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState('');

  const admin = ['ADMIN', 'COLLEGE_ADMIN'].includes(user?.role || '');

  async function refreshControls() {
    const [members, hidden] = await Promise.all([api.get('/campus/people'), api.get('/campus/blocks')]);
    if (members.success) setPeople(members.data);
    if (hidden.success) setBlocks(hidden.data);
    if (admin) {
      const r = await api.get('/campus/reports');
      if (r.success) setReports(r.data);
    }
  }

  async function load() {
    const r = await api.get<Post[]>('/campus');
    if (r.success) setPosts(r.data || []);
    else setError(r.error?.message || 'Unable to load posts.');
  }

  useEffect(() => {
    void refreshControls();
  }, [user?.id]);

  useEffect(() => {
    api.get('/campus/preferences').then((r) => {
      if (r.success && r.data?.theme) setTheme(r.data.theme);
    });
  }, []);

  useEffect(() => {
    void load();
    const timer = setInterval(() => {
      if (!document.hidden) void load();
    }, 60000);
    return () => clearInterval(timer);
  }, []);

  // Close menus on Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setComposerOpen(false);
        setMenuPostId(null);
        setUtilityPanel('none');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  async function changeBlock(person: string, remove = false) {
    const r = await api.post('/campus/blocks', { person, remove });
    if (!r.success) {
      setError(r.error?.message || 'Unable to change block.');
      return;
    }
    setRoom('');
    setMenuPostId(null);
    await refreshControls();
    await load();
    setNotice(remove ? 'Member unblocked.' : 'Member blocked in Campus life.');
  }

  async function task(id: string, action: string, value: unknown = '') {
    const r = await api.post('/campus/' + id, { action, value });
    if (r.success) setTasks(r.data);
    else setError(r.error?.message || 'Task update failed.');
  }

  async function publish(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setError('');
    try {
      const media = attachment?.url || '';
      const r = await api.post('/campus', {
        kind,
        title: data.get('title'),
        body: data.get('body'),
        mention: data.get('mention'),
        starts: data.get('starts') ? new Date(String(data.get('starts'))).getTime() : null,
        media,
      });
      if (!r.success) throw Error(r.error?.message);
      form.reset();
      setAttachment(null);
      setComposerOpen(false);
      setFilter(kind === 'Story' ? 'All' : kind);
      await load();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function publishStory(payload: { title: string; body: string; mention: string; media: string }) {
    setError('');
    const r = await api.post('/campus', {
      kind: 'Story',
      title: payload.title,
      body: payload.body,
      mention: payload.mention || undefined,
      media: payload.media,
    });
    if (!r.success) {
      setError(r.error?.message || 'Could not publish story.');
      return false;
    }
    await load();
    return true;
  }

  async function act(id: string, action: string, value = '') {
    setError('');
    const r = await api.post('/campus/' + id, { action, value });
    if (!r.success) {
      setError(r.error?.message || 'Please retry.');
      return false;
    }
    if (action === 'notes' || action === 'note') {
      setRoom(id);
      setNotes(r.data);
      await task(id, 'tasks');
    } else {
      await load();
    }
    return true;
  }

  const stories = posts.filter((p) => p.kind === 'Story');
  const digestPosts = posts.filter((p) => p.mentioned || p.mine || p.joined || p.owner === user?.id);
  const feedPosts = posts.filter((p) => {
    if (filter === 'All') return p.kind !== 'Story';
    if (filter === 'My achievements') return p.kind === 'Achievement' && p.owner === user?.id;
    if (filter === 'My rooms') return Boolean(p.joined);
    return p.kind === filter;
  });

  const headerStyle: React.CSSProperties =
    theme === 'Plum'
      ? { background: 'linear-gradient(135deg, #581c87 0%, #831843 55%, #4a044e 100%)' }
      : theme === 'Ocean'
      ? { background: 'linear-gradient(135deg, #15291f 0%, #203e30 55%, #1d4e56 100%)' }
      : { background: 'linear-gradient(135deg, #143326 0%, #204a36 55%, #1b3f3b 100%)' };

  const toggleUtility = (panel: UtilityDrawer) =>
    setUtilityPanel((current) => (current === panel ? 'none' : panel));

  return (
    <section className="mx-auto max-w-4xl px-4 py-6 sm:p-8 space-y-5">
      <div className="flex items-center justify-between gap-3">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Dashboard
        </Link>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setComposerOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-brand-700"
          >
            <Plus className="h-4 w-4" />
            New Post
          </button>
          <select
            aria-label="Campus theme"
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700"
            value={theme}
            onChange={async (e) => {
              const next = e.target.value;
              const r = await api.post('/campus/preferences', { theme: next });
              if (r.success) setTheme(next);
            }}
          >
            {['Forest', 'Plum', 'Ocean'].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Campus Header */}
      <div className="rounded-2xl p-6 text-white shadow-sm" style={headerStyle}>
        <h1 className="text-3xl font-bold tracking-tight text-white">Campus Life</h1>
        <p className="mt-1.5 text-sm text-white/85">
          {stories.length} active stories · {posts.filter((p) => p.joined).length} rooms joined ·{' '}
          {posts.filter((p) => p.kind === 'Campus event').length} campus events
        </p>
      </div>

      {/* Instagram-style Stories Tray + Viewer */}
      <StoriesTray
        stories={stories}
        currentUser={user}
        people={people}
        onPublishStory={publishStory}
        onReact={(id, emoji) => act(id, 'react', emoji)}
        onShare={(id) => act(id, 'share')}
        onDelete={(id) => act(id, 'delete')}
      />

      {notice && (
        <p
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-800"
        >
          {notice}
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-medium text-rose-700"
        >
          {error}
        </p>
      )}

      {/* Clean utility toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => toggleUtility('digest')}
          aria-expanded={utilityPanel === 'digest'}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
            utilityPanel === 'digest'
              ? 'border-brand-600 bg-brand-600 text-white'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          <Bell className="h-3.5 w-3.5" />
          Digest ({digestPosts.length})
        </button>

        <button
          type="button"
          onClick={() => toggleUtility('blocks')}
          aria-expanded={utilityPanel === 'blocks'}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
            utilityPanel === 'blocks'
              ? 'border-brand-600 bg-brand-600 text-white'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          <UserX className="h-3.5 w-3.5" />
          Blocked ({blocks.length})
        </button>

        {admin && (
          <button
            type="button"
            onClick={() => toggleUtility('reports')}
            aria-expanded={utilityPanel === 'reports'}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
              utilityPanel === 'reports'
                ? 'border-amber-600 bg-amber-600 text-white'
                : 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
            }`}
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            Reports ({reports.length})
          </button>
        )}
      </div>

      {/* Expandable Utility Panel */}
      {utilityPanel !== 'none' && (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              {utilityPanel === 'digest'
                ? 'Your Campus Digest'
                : utilityPanel === 'blocks'
                ? 'Blocked Members'
                : 'Reported Posts'}
            </h2>
            <button
              type="button"
              onClick={() => setUtilityPanel('none')}
              aria-label="Close panel"
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {utilityPanel === 'digest' && (
            <div className="space-y-1.5 text-sm text-slate-700">
              {digestPosts.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Your mentions, office hour bookings, and joined rooms will appear here.
                </p>
              ) : (
                digestPosts.map((p) => (
                  <div
                    key={p.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs"
                  >
                    <span className="font-medium text-slate-800">
                      <span className="mr-1.5 rounded bg-brand-100 px-1.5 py-0.5 text-[10px] font-bold text-brand-800">
                        {p.mentioned ? 'Mention' : p.mine ? 'Booked' : p.joined ? 'Joined' : 'Yours'}
                      </span>
                      {p.title}
                    </span>
                    {p.starts && (
                      <span className="text-slate-500">{new Date(p.starts).toLocaleString()}</span>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {utilityPanel === 'blocks' && (
            <div className="flex flex-wrap gap-2">
              {blocks.length === 0 ? (
                <p className="text-xs text-slate-500">You have not blocked any campus members.</p>
              ) : (
                blocks.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    className={control}
                    onClick={() => changeBlock(b.id, true)}
                  >
                    Unblock {b.name}
                  </button>
                ))
              )}
            </div>
          )}

          {utilityPanel === 'reports' && admin && (
            <div className="space-y-2.5">
              {reports.length === 0 ? (
                <p className="text-xs text-slate-500">No pending campus reports.</p>
              ) : (
                reports.map((r, i) => (
                  <div
                    key={i}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-50/70 px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-bold text-slate-900">{r.title}</p>
                      <p className="text-slate-600">{r.reason}</p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50"
                        onClick={async () => {
                          const result = await api.post('/campus/moderate', { post: r.post, remove: false });
                          if (result.success) {
                            await refreshControls();
                            await load();
                          } else setError('Review failed.');
                        }}
                      >
                        Dismiss
                      </button>
                      <button
                        type="button"
                        className="rounded-lg bg-rose-600 px-3 py-1.5 font-semibold text-white hover:bg-rose-700"
                        onClick={async () => {
                          const result = await api.post('/campus/moderate', { post: r.post, remove: true });
                          if (result.success) {
                            await refreshControls();
                            await load();
                          } else setError('Review failed.');
                        }}
                      >
                        Remove Post
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </section>
      )}

      {/* Filter pills — wrap cleanly on desktop, horizontally scrollable on mobile */}
      <div className="flex sm:flex-wrap gap-2 overflow-x-auto sm:overflow-visible pb-1 no-scrollbar">
        {['All', 'My achievements', 'My rooms', ...kinds.filter((k) => k !== 'Story')].map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setFilter(k)}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              filter === k
                ? 'bg-brand-900 text-white'
                : 'border border-[#d5d9cc] bg-[#fffefa] text-slate-700 hover:bg-slate-100'
            }`}
          >
            {k}
          </button>
        ))}
      </div>

      {/* Feed */}
      <div className="space-y-4">
        {feedPosts.map((p) => (
          <article
            key={p.id}
            className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 break-words"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <UserAvatar name={p.author} id={p.owner} className="h-9 w-9 rounded-full shrink-0" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-slate-900">
                    {p.author}
                    {p.verified ? (
                      <span className="ml-1.5 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                        Verified
                      </span>
                    ) : null}
                  </p>
                  <p className="text-[11px] font-medium text-slate-500">{p.kind}</p>
                </div>
              </div>
              {p.owner === user?.id ? (
                <button
                  type="button"
                  onClick={() => act(p.id, 'delete')}
                  aria-label="Remove post"
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              ) : (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuPostId(menuPostId === p.id ? null : p.id);
                      setReportReason('');
                    }}
                    aria-label="Post options"
                    aria-expanded={menuPostId === p.id}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    <MoreHorizontal className="h-4 w-4" />
                  </button>
                  {menuPostId === p.id && (
                    <div className="absolute right-0 top-9 z-20 w-64 space-y-2.5 rounded-xl border border-slate-200 bg-white p-3 shadow-lg">
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          if (!reportReason.trim()) return;
                          if (await act(p.id, 'report', reportReason.trim())) {
                            setReportReason('');
                            setMenuPostId(null);
                            setNotice('Report submitted for campus review.');
                          }
                        }}
                        className="space-y-2"
                      >
                        <input
                          required
                          maxLength={500}
                          value={reportReason}
                          onChange={(e) => setReportReason(e.target.value)}
                          className={`w-full ${control}`}
                          aria-label="Report reason"
                          placeholder="Reason for reporting..."
                        />
                        <button
                          type="submit"
                          className="w-full rounded-lg bg-slate-900 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                        >
                          Report Post
                        </button>
                      </form>
                      <button
                        type="button"
                        className="w-full rounded-lg border border-rose-200 bg-rose-50 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                        onClick={() => changeBlock(p.owner)}
                      >
                        Block {p.author}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <h2 className="text-lg font-bold text-slate-900">{p.title}</h2>
              {p.body && (
                <p className="text-sm leading-relaxed text-slate-700 whitespace-pre-line">{p.body}</p>
              )}
            </div>

            {p.media && imageAttachment(p.media) && (
              <img
                loading="lazy"
                alt={p.title}
                src={p.media}
                className="max-h-96 w-full rounded-xl object-cover"
              />
            )}
            {commonsGif(p.media) && (
              <a
                className="text-xs text-brand-700 hover:underline"
                href={'https://commons.wikimedia.org/wiki/File:' + p.media.split('/').pop()}
                target="_blank"
                rel="noreferrer"
              >
                Source and license
              </a>
            )}

            {p.starts && (
              <div className="flex flex-wrap items-center gap-3 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs">
                <time className="font-semibold text-slate-800">
                  {new Date(p.starts).toLocaleString()}
                </time>
                <span className="text-slate-500">
                  {p.guestName || (p.booked ? 'Booked' : 'Available')}
                </span>
                {p.owner !== user?.id && p.starts > Date.now() && (
                  <button
                    className={control}
                    disabled={p.booked && !p.mine}
                    onClick={() => act(p.id, p.mine ? 'cancel' : 'book')}
                  >
                    {p.mine ? 'Cancel booking' : 'Book appointment'}
                  </button>
                )}
              </div>
            )}

            {/* Reactions & actions */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
              <div className="flex items-center gap-1">
                {feedReactions.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => act(p.id, 'react', p.reaction === emoji ? '' : emoji)}
                    className={`rounded-full px-2 py-1 text-sm transition-colors ${
                      p.reaction === emoji ? 'bg-brand-100 ring-1 ring-brand-300' : 'hover:bg-slate-100'
                    }`}
                    aria-label={`React with ${emoji}`}
                  >
                    {emoji}
                  </button>
                ))}
                <span className="ml-1 text-xs font-semibold text-slate-500">{p.reactions}</span>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                {p.kind === 'Poll'
                  ? ['Yes', 'No'].map((x) => (
                      <button
                        key={x}
                        className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-100"
                        onClick={() => act(p.id, 'vote', x)}
                      >
                        {x} · {x === 'Yes' ? p.yes : p.no}
                      </button>
                    ))
                  : !['Story', 'Achievement', 'Demo reel'].includes(p.kind) && (
                      <>
                        <button
                          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-100"
                          onClick={() => act(p.id, 'join', p.joined ? '' : 'joined')}
                        >
                          {p.joined ? 'Leave' : 'Join'} · {p.members}
                        </button>
                        {(p.joined || p.owner === user?.id) && (
                          <button
                            className="rounded-xl bg-brand-600 px-3 py-1.5 font-semibold text-white hover:bg-brand-700"
                            onClick={() => act(p.id, 'notes')}
                          >
                            Open room
                          </button>
                        )}
                      </>
                    )}

                {p.kind === 'Achievement' &&
                  !p.verified &&
                  p.owner !== user?.id &&
                  user?.role !== 'STUDENT' && (
                    <button
                      className="rounded-xl bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700"
                      onClick={() => act(p.id, 'verify')}
                    >
                      Verify
                    </button>
                  )}
              </div>
            </div>

            {room === p.id && (
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <h3 className="text-sm font-bold text-slate-900">Room tasks</h3>
                {tasks.map((t) => (
                  <label key={t.id} className="flex items-center gap-2 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={!!t.done}
                      onChange={() => {
                        setTasks((current) =>
                          current.map((item) =>
                            item.id === t.id ? { ...item, done: 1 - item.done } : item
                          )
                        );
                        void task(p.id, 'toggle', t.id);
                      }}
                    />
                    <span className={t.done ? 'line-through text-slate-400' : ''}>
                      {t.title} · {t.due}
                    </span>
                  </label>
                ))}
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const form = e.currentTarget;
                    await task(p.id, 'task', Object.fromEntries(new FormData(form)));
                    form.reset();
                  }}
                  className="flex flex-wrap gap-2"
                >
                  <input
                    className={`flex-1 min-w-40 ${control}`}
                    name="title"
                    placeholder="New task"
                    required
                    maxLength={120}
                  />
                  <input className={control} aria-label="Due date" type="date" required name="due" />
                  <button className={control}>Add task</button>
                </form>

                <h3 className="pt-2 text-sm font-bold text-slate-900">Conversation</h3>
                <div className="space-y-1.5 text-sm">
                  {notes.map((n, i) => (
                    <p key={i} className="text-slate-700">
                      <strong className="text-slate-900">{n.author}</strong> {n.body}
                    </p>
                  ))}
                </div>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const f = e.currentTarget;
                    if (await act(p.id, 'note', String(new FormData(f).get('note')))) f.reset();
                  }}
                  className="flex gap-2"
                >
                  <input
                    name="note"
                    required
                    maxLength={1200}
                    placeholder="Message your room"
                    className={`flex-1 ${control}`}
                  />
                  <button className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white">
                    Send
                  </button>
                </form>
              </div>
            )}
          </article>
        ))}

        {!feedPosts.length && (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center space-y-3">
            <p className="text-sm text-slate-500">No campus posts in this tab yet — share the first one!</p>
            <button
              type="button"
              onClick={() => setComposerOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-bold text-white hover:bg-brand-700"
            >
              <Plus className="h-4 w-4" />
              Create Post
            </button>
          </div>
        )}
      </div>

      {/* Create Post Modal */}
      {composerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Share with your campus"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">Share with Your Campus</h2>
                <p className="text-xs text-slate-500">
                  Post an achievement, poll, build room, event, or office hour slot
                </p>
              </div>
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={publish} className="grid gap-3 p-5">
              <select
                aria-label="Post type"
                className={control}
                value={kind}
                onChange={(e) => setKind(e.target.value)}
              >
                {kinds
                  .filter((k) => k !== 'Office hours' || user?.role !== 'STUDENT')
                  .map((k) => (
                    <option key={k}>{k}</option>
                  ))}
              </select>
              <input
                name="title"
                aria-label="Title"
                placeholder={kind === 'Poll' ? 'Ask a yes or no question' : 'Title'}
                required
                maxLength={100}
                className={control}
              />
              <textarea
                name="body"
                aria-label="Details"
                placeholder="Details"
                maxLength={1200}
                rows={3}
                className={control}
              />
              {kind === 'Story' && (
                <label className="block space-y-1 text-xs font-medium text-slate-600">
                  Mention a teammate
                  <select className={`block w-full ${control}`} name="mention">
                    <option value="">No mention</option>
                    {people.map((person) => (
                      <option key={person.id} value={person.id}>
                        {person.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {kind === 'Office hours' && (
                <label className="block space-y-1 text-xs font-medium text-slate-600">
                  Appointment start (30 min slot)
                  <input
                    required
                    type="datetime-local"
                    name="starts"
                    step="1800"
                    className={`block w-full ${control}`}
                  />
                </label>
              )}
              <MediaPicker value={attachment} onChange={setAttachment} />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setComposerOpen(false)}
                  className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  disabled={busy}
                  className="rounded-xl bg-brand-600 px-5 py-2 text-xs font-bold text-white hover:bg-brand-700 disabled:opacity-60"
                >
                  {busy ? 'Publishing…' : 'Publish'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
