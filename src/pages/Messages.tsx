import { MediaPicker } from '../components/common/MediaPicker';
import { imageAttachment, commonsGif } from '../shared/media';
import type { MessageAttachment } from '../shared/types';
import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  Send,
  MessageSquare,
  Sparkles,
  Users,
  ShieldCheck,
  CheckCheck,
  Paperclip,
  Smile,
  Clock,
  ArrowLeft,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../contexts/AuthContext';
import { useSocket } from '../contexts/SocketContext';
import { Conversation, Message, User } from '../shared/types';
import { TrustBadge } from '../components/common/TrustBadge';
import { UserAvatar } from '../components/common/UserAvatar';

export const Messages: React.FC = () => {
  const { user } = useAuth();
  const {
    sendMessage,
    startTyping,
    stopTyping,
    markConversationRead,
    typingMap,
    onNewMessage,
    isUserOnline,
    setActiveConversationId,
  } = useSocket();

  const [searchParams, setSearchParams] = useSearchParams();
  const queryConvId = searchParams.get('c');

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedConversation, setSelectedConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [media,setMedia]=useState<MessageAttachment|null>(null);
  useEffect(()=>setMedia(null),[selectedConversation?.id]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(true);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const fetchConversations = async () => {
    setLoading(true);
    const res = await api.get<Conversation[]>('/conversations');
    if (res.success && res.data) {
      setConversations(res.data);
      if (queryConvId) {
        const found = res.data.find((c) => c.id === queryConvId);
        if (found) setSelectedConversation(found);
      } else if (res.data.length > 0 && !selectedConversation && window.innerWidth >= 640) {
        setSelectedConversation(res.data[0]);
      }
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchConversations();
  }, [user?.id]);

  useEffect(() => {
    let cancelled = false;
    if (selectedConversation) {
      setActiveConversationId(selectedConversation.id);
      markConversationRead(selectedConversation.id);

      // fetch messages for this conversation
      api.get<Message[]>(`/conversations/${selectedConversation.id}/messages`).then((res) => {
        if (!cancelled && res.success && res.data) {
          setMessages(res.data);
        }
      });
    } else {
      setActiveConversationId(null);
    }
    return () => {
      cancelled = true;
    };
  }, [selectedConversation?.id]);

  // Clear active conversation and typing timer when leaving /messages
  useEffect(() => {
    return () => {
      setActiveConversationId(null);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    };
  }, []);

  // Listen for real-time new incoming messages (deduplicated)
  useEffect(() => {
    const unsubscribe = onNewMessage((msg) => {
      if (selectedConversation && msg.conversationId === selectedConversation.id) {
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
        markConversationRead(selectedConversation.id);
      }
      // Update snippet in conversation list
      setConversations((prev) =>
        prev.map((c) =>
          c.id === msg.conversationId
            ? { ...c, lastMessage: msg.content, lastMessageAt: msg.createdAt, updatedAt: msg.createdAt }
            : c
        )
      );
    });
    return unsubscribe;
  }, [selectedConversation?.id]);

  // Scroll to bottom on messages update
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, typingMap[selectedConversation?.id || '']]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if ((!inputText.trim() && !media) || !selectedConversation) return;

    sendMessage(selectedConversation.id, inputText.trim() || 'Photo', media?[media]:undefined);
    setMedia(null);
    stopTyping(selectedConversation.id);
    setInputText('');
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInputText(e.target.value);
    if (!selectedConversation) return;

    startTyping(selectedConversation.id);

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      stopTyping(selectedConversation.id);
    }, 1500);
  };

  const getOtherParticipant = (conv: Conversation): User | undefined => {
    return conv.participantUsers?.find((p) => p.id !== user?.id);
  };

  const otherUser = selectedConversation ? getOtherParticipant(selectedConversation) : undefined;
  const isOtherOnline = otherUser ? isUserOnline(otherUser.id) : false;
  const typingUsers = selectedConversation ? typingMap[selectedConversation.id] || [] : [];

  return (
    <div id="messages-page" className="h-[calc(100dvh-11.5rem)] md:h-[calc(100dvh-8.5rem)] flex flex-col animate-in fade-in">
      <div className="flex items-center justify-between pb-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#20372e] tracking-tight flex items-center gap-2">
            <MessageSquare size={20} className="text-[#365c47]" />
            Team Collaboration Messages
          </h1>
          <p className="text-xs text-[#66705f] mt-0.5">
            Secure, verified chat rooms enabled through accepted collaboration requests.
          </p>
        </div>
      </div>

      <div className="flex-1 flex bg-white rounded-xl border border-[#d5d9cc] shadow-sm overflow-hidden">
        {/* Conversations List (Sidebar) */}
        <div
          className={`w-full sm:w-80 md:w-96 border-r border-[#d5d9cc] flex flex-col bg-[#f6f4ed] ${
            selectedConversation ? 'hidden sm:flex' : 'flex'
          }`}
        >
          <div className="p-3.5 border-b border-[#d5d9cc]">
            <h3 className="text-xs font-semibold text-[#66705f] uppercase tracking-wider">
              Active Collaboration Rooms ({conversations.length})
            </h3>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-[#F1F5F9]">
            {conversations.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#66705f] space-y-2">
                <Users size={32} className="mx-auto text-slate-300" />
                <p>No conversations yet.</p>
                <p className="text-[11px] text-[#94A3B8]">
                  Send a collaboration request to a student and once accepted, your team room opens here.
                </p>
              </div>
            ) : (
              conversations.map((conv) => {
                const other = getOtherParticipant(conv);
                const isSelected = selectedConversation?.id === conv.id;
                const online = other ? isUserOnline(other.id) : false;

                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => {
                      setSelectedConversation(conv);
                      setSearchParams({ c: conv.id });
                    }}
                    className={`w-full p-3.5 flex items-start gap-3 text-left transition-colors ${
                      isSelected ? 'bg-[#edf0e6] border-l-2 border-[#365c47]' : 'hover:bg-white'
                    }`}
                  >
                    <div className="relative shrink-0">
                      <UserAvatar
                        src={other?.avatar}
                        name={other?.name || 'Student'}
                        role={other?.role}
                        id={other?.id}
                        showBadge={online}
                        className="w-10 h-10 rounded-lg"
                      />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-bold text-[#20372e] truncate flex items-center gap-1">
                          {other?.name || 'Collaborator'}
                        </p>
                        {conv.lastMessageAt && (
                          <span className="text-[10px] text-[#94A3B8] shrink-0">
                            {new Date(conv.lastMessageAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        )}
                      </div>

                      <p className="text-[11px] text-[#66705f] truncate">
                        {other?.department} • {conv.project?.title || 'Interdisciplinary Project'}
                      </p>

                      <p className="text-xs text-[#475569] truncate mt-0.5">
                        {conv.lastMessage || 'Team room created.'}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Chat Room Window */}
        {selectedConversation && otherUser ? (
          <div className="flex-1 flex flex-col bg-white">
            {/* Chat header */}
            <div className="p-3 sm:p-3.5 border-b border-[#d5d9cc] flex items-center justify-between gap-2 bg-[#f6f4ed]">
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedConversation(null);
                    setSearchParams({});
                  }}
                  aria-label="Back to conversations"
                  className="p-2 -ml-1 text-[#66705f] hover:bg-slate-200/70 rounded-xl sm:hidden shrink-0"
                >
                  <ArrowLeft size={18} />
                </button>

                <div className="relative shrink-0">
                  <UserAvatar
                    src={otherUser.avatar}
                    name={otherUser.name}
                    role={otherUser.role}
                    id={otherUser.id}
                    showBadge={isOtherOnline}
                    className="w-9 h-9 rounded-lg"
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <Link
                      to={`/profile/${otherUser.id}`}
                      className="text-sm font-bold text-[#20372e] hover:text-[#365c47] transition-colors truncate"
                    >
                      {otherUser.name}
                    </Link>
                    <TrustBadge verified={otherUser?.verified} size="sm" showLabel={false} />
                  </div>
                  <p className="text-[11px] text-[#66705f] truncate">
                    {otherUser.department} • {selectedConversation.project?.title || 'Cross-Department Collaboration'}
                    {isOtherOnline ? ' • Active now' : ' • Offline'}
                  </p>
                </div>
              </div>

              <Link
                to={`/profile/${otherUser.id}`}
                className="text-xs font-medium text-[#365c47] hover:underline hidden sm:inline-block"
              >
                View Profile
              </Link>
            </div>

            {/* Messages Scroll Area */}
            <div className="flex-1 p-4 sm:p-6 overflow-y-auto space-y-3.5 bg-[#f6f4ed]">
              {/* Trust disclaimer banner */}
              <div className="p-3 rounded-md bg-white border border-[#d5d9cc] text-center text-xs text-[#66705f] max-w-md mx-auto space-y-1 shadow-sm">
                <p className="font-semibold text-[#20372e] flex items-center justify-center gap-1">
                  <ShieldCheck size={14} className="text-[#365c47]" />
                  Verified Student Collaboration Room
                </p>
                <p className="text-[11px] text-[#66705f]">
                  Respect university community guidelines. Academic integrity and mutual accountability are expected.
                </p>
              </div>

              {messages.map((msg) => {
                const isMe = msg.senderId === user?.id;
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[80%] sm:max-w-md p-3 rounded-lg text-xs sm:text-sm leading-relaxed shadow-sm ${
                        isMe
                          ? 'bg-[#365c47] text-white rounded-br-xs'
                          : 'bg-white text-[#314638] border border-[#d5d9cc] rounded-bl-xs'
                      }`}
                    >
                      {msg.attachments?.filter(a=>imageAttachment(a.url)).map((a,i)=><figure key={i}><img alt={a.name} className="max-h-64 max-w-full rounded-lg" src={a.url}/>{commonsGif(a.url)&&<a href={'https://commons.wikimedia.org/wiki/File:'+a.url.split('/').pop()} target="_blank" rel="noreferrer">Source and license</a>}</figure>)}
                      {['celebrate','wow','nice'].includes(msg.content.replace(/^gif:/,'')) && msg.content.startsWith('gif:') ? <img width="160" height="92" alt={msg.content.slice(4)+' reaction'} src={'/reactions/'+msg.content.slice(4)+'.gif'}/> : (msg.content !== 'Photo' || !msg.attachments?.length) && <p>{msg.content}</p>}
                    </div>

                    <div className="flex items-center gap-1 mt-1 text-[10px] text-[#94A3B8] px-1">
                      <span>
                        {new Date(msg.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                      {isMe && (
                        <CheckCheck
                          size={12}
                          className={msg.readAt ? 'text-[#365c47]' : 'text-slate-400'}
                        />
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Typing indicator */}
              {typingUsers.length > 0 && (
                <div className="flex items-center gap-2 text-xs text-[#66705f] italic px-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce" />
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce [animation-delay:0.2s]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce [animation-delay:0.4s]" />
                  <span>{typingUsers.join(', ')} {typingUsers.length === 1 ? 'is' : 'are'} typing...</span>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            <div className="flex flex-wrap items-center gap-2 px-4">{['🔥','🎉','❤️','👏'].map(emoji=><button key={emoji} aria-label={'Add '+emoji} onClick={()=>setInputText(text=>text+emoji)}>{emoji}</button>)}<MediaPicker value={media} onChange={setMedia}/></div>
            <form
              onSubmit={handleSend}
              className="p-3 sm:p-3.5 border-t border-[#d5d9cc] flex items-center gap-2 bg-white"
            >
              <input
                id="chat-message-input"
                type="text"
                value={inputText}
                onChange={handleInputChange}
                placeholder={`Message ${otherUser.name.split(' ')[0]} in team room...`}
                className="flex-1 px-3.5 py-2 text-xs sm:text-sm bg-[#f6f4ed] border border-[#d5d9cc] rounded-md focus:outline-none focus:border-[#365c47] text-[#314638] placeholder:text-slate-400"
              />

              <button
                id="chat-send-btn"
                type="submit"
                disabled={!inputText.trim() && !media}
                className="p-2 rounded-md bg-[#365c47] text-white hover:bg-[#20372e] disabled:opacity-40 disabled:hover:bg-[#365c47] transition-colors shadow-sm"
              >
                <Send size={16} />
              </button>
            </form>
          </div>
        ) : (
          <div className="hidden sm:flex flex-1 flex-col items-center justify-center p-8 text-center text-slate-400">
            <MessageSquare size={44} className="text-slate-300 mb-3" />
            <h3 className="text-base font-bold text-[#20372e]">Select a team room</h3>
            <p className="text-xs text-[#66705f] max-w-sm mt-1">
              Conversations are enabled as soon as mutual collaboration requests are accepted.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
