import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Plus,
  Share2,
  Trash2,
  X,
} from 'lucide-react';
import { UserAvatar } from '../common/UserAvatar';
import { MediaPicker } from '../common/MediaPicker';
import { imageAttachment } from '../../shared/media';
import type { MessageAttachment, User } from '../../shared/types';

export interface CampusStory {
  id: string;
  owner: string;
  author: string;
  kind: string;
  title: string;
  body: string;
  media: string;
  created?: number;
  expires?: number | null;
  mention?: string;
  mentioned: boolean;
  shares: string[];
  shared: boolean;
  reaction: string;
  reactions: number;
}

interface Person {
  id: string;
  name: string;
}

interface StoryGroup {
  owner: string;
  author: string;
  stories: CampusStory[];
  allSeen: boolean;
}

interface StoriesTrayProps {
  stories: CampusStory[];
  currentUser: User | null;
  people: Person[];
  onPublishStory: (payload: {
    title: string;
    body: string;
    mention: string;
    media: string;
  }) => Promise<boolean>;
  onReact: (id: string, emoji: string) => Promise<boolean>;
  onShare: (id: string) => Promise<boolean>;
  onDelete: (id: string) => Promise<boolean>;
}

const REACTIONS = ['❤️', '🔥', '👏', '🎉', '💡'];
const STORY_DURATION_MS = 5000;
const SEEN_STORAGE_KEY = 'cc_seen_stories_v1';

const STORY_GRADIENTS = [
  'from-indigo-600 via-violet-600 to-fuchsia-600',
  'from-rose-500 via-orange-500 to-amber-500',
  'from-emerald-600 via-teal-600 to-cyan-600',
  'from-sky-600 via-blue-600 to-indigo-700',
  'from-slate-800 via-slate-900 to-brand-950',
];

function getGradientForStory(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) | 0;
  }
  return STORY_GRADIENTS[Math.abs(hash) % STORY_GRADIENTS.length];
}

function formatTimeAgo(timestamp?: number): string {
  if (!timestamp) return 'Just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  return `${Math.floor(diffHr / 24)}d`;
}

function readSeenIds(): Set<string> {
  try {
    const raw = localStorage.getItem(SEEN_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

export function StoriesTray({
  stories,
  currentUser,
  people,
  onPublishStory,
  onReact,
  onShare,
  onDelete,
}: StoriesTrayProps) {
  const [seenIds, setSeenIds] = useState<Set<string>>(() => readSeenIds());
  const [activeGroupIdx, setActiveGroupIdx] = useState<number | null>(null);
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [mention, setMention] = useState('');
  const [attachment, setAttachment] = useState<MessageAttachment | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [createError, setCreateError] = useState('');

  const tickStartRef = useRef<number>(Date.now());
  const elapsedRef = useRef<number>(0);

  const groups = useMemo<StoryGroup[]>(() => {
    const map = new Map<string, StoryGroup>();
    for (const story of stories) {
      const existing = map.get(story.owner);
      if (existing) {
        existing.stories.push(story);
      } else {
        map.set(story.owner, {
          owner: story.owner,
          author: story.author,
          stories: [story],
          allSeen: false,
        });
      }
    }

    const list = Array.from(map.values()).map((group) => {
      // Oldest -> newest inside a user's story viewer (just like Instagram)
      const ordered = [...group.stories].sort((a, b) => (a.created || 0) - (b.created || 0));
      return {
        ...group,
        stories: ordered,
        allSeen: ordered.every((s) => seenIds.has(s.id)),
      };
    });

    // Current user's stories first, then unseen, then seen
    list.sort((a, b) => {
      const aMine = a.owner === currentUser?.id ? 1 : 0;
      const bMine = b.owner === currentUser?.id ? 1 : 0;
      if (aMine !== bMine) return bMine - aMine;
      if (a.allSeen !== b.allSeen) return a.allSeen ? 1 : -1;
      return 0;
    });
    return list;
  }, [stories, seenIds, currentUser?.id]);

  const activeGroup = activeGroupIdx !== null ? groups[activeGroupIdx] : null;
  const activeStory = activeGroup ? activeGroup.stories[activeSlideIdx] : null;
  const myGroupIdx = groups.findIndex((g) => g.owner === currentUser?.id);

  // Persist seen stories
  useEffect(() => {
    if (!activeStory) return;
    setSeenIds((prev) => {
      if (prev.has(activeStory.id)) return prev;
      const next = new Set(prev);
      next.add(activeStory.id);
      try {
        localStorage.setItem(SEEN_STORAGE_KEY, JSON.stringify(Array.from(next).slice(-300)));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  }, [activeStory?.id]);

  const closeViewer = () => {
    setActiveGroupIdx(null);
    setActiveSlideIdx(0);
    setProgress(0);
    elapsedRef.current = 0;
    setPaused(false);
  };

  const openGroup = (idx: number) => {
    const group = groups[idx];
    if (!group) return;
    const firstUnseen = group.stories.findIndex((s) => !seenIds.has(s.id));
    setActiveGroupIdx(idx);
    setActiveSlideIdx(firstUnseen >= 0 ? firstUnseen : 0);
    setProgress(0);
    elapsedRef.current = 0;
    tickStartRef.current = Date.now();
    setPaused(false);
  };

  const goNext = () => {
    if (activeGroupIdx === null || !activeGroup) return;
    if (activeSlideIdx < activeGroup.stories.length - 1) {
      setActiveSlideIdx((i) => i + 1);
      setProgress(0);
      elapsedRef.current = 0;
      tickStartRef.current = Date.now();
    } else if (activeGroupIdx < groups.length - 1) {
      setActiveGroupIdx((g) => (g === null ? null : g + 1));
      setActiveSlideIdx(0);
      setProgress(0);
      elapsedRef.current = 0;
      tickStartRef.current = Date.now();
    } else {
      closeViewer();
    }
  };

  const goPrev = () => {
    if (activeGroupIdx === null || !activeGroup) return;
    if (activeSlideIdx > 0) {
      setActiveSlideIdx((i) => i - 1);
      setProgress(0);
      elapsedRef.current = 0;
      tickStartRef.current = Date.now();
    } else if (activeGroupIdx > 0) {
      const prevGroup = groups[activeGroupIdx - 1];
      setActiveGroupIdx(activeGroupIdx - 1);
      setActiveSlideIdx(Math.max(0, prevGroup.stories.length - 1));
      setProgress(0);
      elapsedRef.current = 0;
      tickStartRef.current = Date.now();
    } else {
      setProgress(0);
      elapsedRef.current = 0;
      tickStartRef.current = Date.now();
    }
  };

  // Smooth auto-advance timer
  useEffect(() => {
    if (!activeStory || paused) return;
    tickStartRef.current = Date.now();
    const timer = window.setInterval(() => {
      const totalElapsed = elapsedRef.current + (Date.now() - tickStartRef.current);
      const pct = Math.min(100, (totalElapsed / STORY_DURATION_MS) * 100);
      setProgress(pct);
      if (totalElapsed >= STORY_DURATION_MS) {
        goNext();
      }
    }, 50);
    return () => {
      elapsedRef.current += Date.now() - tickStartRef.current;
      window.clearInterval(timer);
    };
  }, [activeStory?.id, paused, activeGroupIdx, activeSlideIdx, groups.length]);

  // Keyboard navigation
  useEffect(() => {
    if (!activeStory) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeViewer();
      if (e.key === 'ArrowRight') goNext();
      if (e.key === 'ArrowLeft') goPrev();
      if (e.key === ' ') {
        e.preventDefault();
        setPaused((p) => !p);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeStory?.id, activeGroupIdx, activeSlideIdx, groups.length]);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setCreateError('Add a short caption or headline for your story.');
      return;
    }
    setPublishing(true);
    setCreateError('');
    try {
      const ok = await onPublishStory({
        title: title.trim(),
        body: body.trim(),
        mention,
        media: attachment?.url || '',
      });
      if (ok) {
        setTitle('');
        setBody('');
        setMention('');
        setAttachment(null);
        setCreateOpen(false);
      } else {
        setCreateError('Could not publish story. Please try again.');
      }
    } finally {
      setPublishing(false);
    }
  };

  const handleDeleteCurrent = async () => {
    if (!activeStory) return;
    const ok = await onDelete(activeStory.id);
    if (ok) {
      closeViewer();
    }
  };

  return (
    <>
      {/* Instagram-style horizontal Stories tray */}
      <section
        aria-label="Campus stories"
        data-empty={groups.length === 0}
        className="rounded-2xl border border-slate-200 bg-white px-4 py-4"
      >
        <div className="flex items-center justify-between mb-3 px-1">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Stories
          </h2>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="text-xs font-semibold text-brand-700 hover:underline"
          >
            + Add story
          </button>
        </div>

        {groups.length === 0 && <p className="stories-empty-note hidden text-sm text-slate-600">No stories yet. Share a campus moment.</p>}
        <div className="stories-row flex items-start gap-4 overflow-x-auto pb-1 no-scrollbar">
          {/* Your Story / Add Story bubble */}
          <div className="flex flex-col items-center gap-1.5 shrink-0 w-[76px]">
            <div className="relative">
              <button
                type="button"
                onClick={() => (myGroupIdx >= 0 ? openGroup(myGroupIdx) : setCreateOpen(true))}
                className="block rounded-full p-[3px] transition-transform active:scale-95"
                style={
                  myGroupIdx >= 0
                    ? groups[myGroupIdx].allSeen
                      ? { background: '#cbd5e1' }
                      : { background: 'linear-gradient(45deg, #f59e0b, #ef4444, #d946ef)' }
                    : { background: '#e2e8f0' }
                }
                aria-label={myGroupIdx >= 0 ? 'View your story' : 'Add your story'}
              >
                <div className="rounded-full bg-white p-[2.5px]">
                  <UserAvatar
                    src={currentUser?.avatar}
                    name={currentUser?.name || 'You'}
                    role={currentUser?.role}
                    id={currentUser?.id}
                    className="h-16 w-16 rounded-full object-cover"
                  />
                </div>
              </button>
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                aria-label="Create a new story"
                className="absolute bottom-0 right-0 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-brand-600 text-white shadow-sm hover:bg-brand-700 transition-colors"
              >
                <Plus className="h-3.5 w-3.5 stroke-[3]" />
              </button>
            </div>
            <span className="w-full truncate text-center text-[11px] font-semibold text-slate-700">
              Your story
            </span>
          </div>

          {/* Other users' stories */}
          {groups
            .map((group, idx) => ({ group, idx }))
            .filter(({ group }) => group.owner !== currentUser?.id)
            .map(({ group, idx }) => (
              <button
                key={group.owner}
                type="button"
                onClick={() => openGroup(idx)}
                className="flex flex-col items-center gap-1.5 shrink-0 w-[76px] group focus:outline-none"
              >
                <div className="relative">
                  <div
                    className="rounded-full p-[3px] transition-transform group-hover:scale-105 group-active:scale-95"
                    style={
                      group.allSeen
                        ? { background: '#cbd5e1' }
                        : { background: 'linear-gradient(45deg, #f59e0b, #ef4444, #d946ef)' }
                    }
                  >
                    <div className="rounded-full bg-white p-[2.5px]">
                      <UserAvatar
                        name={group.author}
                        id={group.owner}
                        className="h-16 w-16 rounded-full object-cover"
                      />
                    </div>
                  </div>
                  {group.stories.length > 1 && (
                    <span className="absolute -bottom-0.5 -right-0.5 rounded-full border-2 border-white bg-slate-900 px-1.5 py-0.5 text-[9px] font-bold leading-none text-white">
                      {group.stories.length}
                    </span>
                  )}
                </div>
                <span
                  className={`w-full truncate text-center text-[11px] ${
                    group.allSeen ? 'font-normal text-slate-500' : 'font-semibold text-slate-800'
                  }`}
                >
                  {group.author.split(' ')[0]}
                </span>
              </button>
            ))}

          {groups.length === 0 && (
            <div className="flex flex-1 min-w-[200px] items-center justify-between gap-3 rounded-xl border border-dashed border-[#d5d9cc] bg-[#faf9f4] px-4 py-3.5 text-left">
              <div>
                <p className="text-xs font-semibold text-slate-900">No active campus stories yet</p>
                <p className="text-xs text-slate-600 mt-0.5">Share a 24-hour snapshot, lab win, or team callout.</p>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="shrink-0 rounded-lg bg-brand-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-800 transition-colors"
              >
                Post story
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Full-screen Instagram-style Story Viewer */}
      {activeGroup && activeStory && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${activeGroup.author}'s story`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-0 sm:p-4 backdrop-blur-sm"
        >
          {/* Left arrow (desktop) */}
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous story"
            className="hidden sm:flex mr-4 h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 transition-colors"
          >
            <ChevronLeft className="h-6 w-6" />
          </button>

          {/* 9:16 Story Frame */}
          <div
            className={`relative flex h-full w-full sm:h-[min(86vh,760px)] sm:w-[min(92vw,428px)] flex-col overflow-hidden sm:rounded-2xl bg-gradient-to-br ${getGradientForStory(
              activeStory.id
            )} shadow-2xl select-none`}
          >
            {/* Full-bleed image if provided */}
            {activeStory.media && imageAttachment(activeStory.media) && (
              <>
                <img
                  src={activeStory.media}
                  alt={activeStory.title}
                  className="absolute inset-0 h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-transparent to-black/80" />
              </>
            )}

            {/* Top segmented progress bars + author header */}
            <div className="relative z-20 px-3 pt-3 pb-2 space-y-2.5">
              <div className="flex gap-1">
                {activeGroup.stories.map((s, i) => (
                  <div
                    key={s.id}
                    className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/30"
                  >
                    <div
                      className="h-full rounded-full bg-white transition-[width] duration-75 ease-linear"
                      style={{
                        width:
                          i < activeSlideIdx
                            ? '100%'
                            : i === activeSlideIdx
                            ? `${progress}%`
                            : '0%',
                      }}
                    />
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between gap-2 text-white">
                <div className="flex items-center gap-2.5 min-w-0">
                  <UserAvatar
                    name={activeGroup.author}
                    id={activeGroup.owner}
                    className="h-9 w-9 rounded-full border border-white/50 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-semibold">
                        {activeGroup.author}
                      </span>
                      <span className="text-xs text-white/75">
                        {formatTimeAgo(activeStory.created)}
                      </span>
                    </div>
                    {activeStory.mention && (
                      <span className="text-[11px] font-medium text-white/85">
                        @{activeStory.mention}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setPaused((p) => !p)}
                    aria-label={paused ? 'Play story' : 'Pause story'}
                    className="rounded-full p-2 hover:bg-white/20 transition-colors"
                  >
                    {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
                  </button>
                  {activeStory.owner === currentUser?.id && (
                    <button
                      type="button"
                      onClick={handleDeleteCurrent}
                      aria-label="Delete story"
                      className="rounded-full p-2 hover:bg-rose-500/70 transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={closeViewer}
                    aria-label="Close story viewer"
                    className="rounded-full p-2 hover:bg-white/20 transition-colors"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Tap navigation zones */}
            <div className="relative z-10 flex flex-1">
              <button
                type="button"
                aria-label="Previous slide"
                onClick={goPrev}
                className="h-full w-[35%] cursor-pointer focus:outline-none"
              />
              <button
                type="button"
                aria-label="Next slide"
                onClick={goNext}
                className="h-full w-[65%] cursor-pointer focus:outline-none"
              />

              {/* Centered typographic layout when there is no image */}
              {!(activeStory.media && imageAttachment(activeStory.media)) && (
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-8 text-center text-white">
                  <h3 className="text-2xl sm:text-3xl font-bold leading-snug drop-shadow">
                    {activeStory.title}
                  </h3>
                  {activeStory.body && (
                    <p className="mt-4 max-w-xs text-sm sm:text-base leading-relaxed text-white/90 whitespace-pre-line">
                      {activeStory.body}
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Bottom caption + Instagram-style emoji reactions */}
            <div className="relative z-20 px-4 pb-5 pt-3 text-white space-y-3">
              {activeStory.media && imageAttachment(activeStory.media) && (
                <div className="space-y-1">
                  <h3 className="text-base font-bold drop-shadow">{activeStory.title}</h3>
                  {activeStory.body && (
                    <p className="text-xs leading-relaxed text-white/90 line-clamp-3">
                      {activeStory.body}
                    </p>
                  )}
                </div>
              )}

              {activeStory.mentioned && !activeStory.shared && (
                <button
                  type="button"
                  onClick={() => onShare(activeStory.id)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-xs font-bold text-slate-900 shadow hover:bg-white/90"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  Reshare story
                </button>
              )}

              {activeStory.shares?.length > 0 && (
                <p className="text-[11px] text-white/80">
                  Reshared by {activeStory.shares.join(', ')}
                </p>
              )}

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 rounded-full bg-black/35 px-2.5 py-1.5 backdrop-blur-md">
                  {REACTIONS.map((emoji) => {
                    const active = activeStory.reaction === emoji;
                    return (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => onReact(activeStory.id, active ? '' : emoji)}
                        aria-label={`React with ${emoji}`}
                        className={`flex h-9 w-9 items-center justify-center rounded-full text-lg transition-transform hover:scale-125 active:scale-95 ${
                          active ? 'bg-white/30 ring-2 ring-white/80' : 'hover:bg-white/15'
                        }`}
                      >
                        {emoji}
                      </button>
                    );
                  })}
                </div>
                <span className="rounded-full bg-black/35 px-3 py-2 text-xs font-semibold backdrop-blur-md">
                  {activeStory.reactions} {activeStory.reactions === 1 ? 'react' : 'reacts'}
                </span>
              </div>
            </div>
          </div>

          {/* Right arrow (desktop) */}
          <button
            type="button"
            onClick={goNext}
            aria-label="Next story"
            className="hidden sm:flex ml-4 h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 transition-colors"
          >
            <ChevronRight className="h-6 w-6" />
          </button>
        </div>
      )}

      {/* Create Story Modal */}
      {createOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Create campus story"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">Share a 24h Story</h3>
                <p className="text-xs text-slate-500">Visible in the Campus Stories bar for 24 hours</p>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handlePublish} className="space-y-4 p-5">
              {/* Mini live preview */}
              <div className="relative h-44 w-full overflow-hidden rounded-xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 flex items-center justify-center text-center p-4 text-white">
                {attachment?.url && (
                  <>
                    <img
                      src={attachment.url}
                      alt="Story preview"
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-black/40" />
                  </>
                )}
                <div className="relative z-10 space-y-1">
                  <p className="text-base font-bold drop-shadow">
                    {title.trim() || 'Your story headline appears here'}
                  </p>
                  {body.trim() && (
                    <p className="text-xs text-white/90 line-clamp-2">{body.trim()}</p>
                  )}
                </div>
              </div>

              {createError && (
                <p role="alert" className="text-xs font-medium text-rose-600">
                  {createError}
                </p>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Headline / Caption
                </label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Hackathon demo night at 6 PM 🚀"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Extra text (optional)
                </label>
                <textarea
                  rows={2}
                  maxLength={1200}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Add details, location, or a quick update..."
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Mention a teammate (optional)
                </label>
                <select
                  value={mention}
                  onChange={(e) => setMention(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
                >
                  <option value="">No mention</option>
                  {people.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <MediaPicker value={attachment} onChange={setAttachment} />

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="rounded-xl px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={publishing}
                  className="rounded-xl bg-gradient-to-r from-rose-500 to-fuchsia-600 px-5 py-2 text-xs font-bold text-white shadow hover:opacity-95 disabled:opacity-60"
                >
                  {publishing ? 'Sharing…' : 'Share to Story'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
