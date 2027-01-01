import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCheck,
  CheckCircle2,
  Headphones,
  Loader2,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
} from 'lucide-react';
import {
  markConversationReadByAdmin,
  sendAdminSupportReply,
  subscribeConversationMessages,
  updateSupportConversationStatus,
  verifySupportAdminAccess,
} from '../../lib/supportService';
import type { SupportConversation, SupportMessage } from '../../types';

interface AdminSupportMessagesProps {
  conversations: SupportConversation[];
  loading: boolean;
  adminName: string;
  adminEmail: string;
  initialConversationId?: string | null;
  onNotify: (title: string, description?: string, type?: 'success' | 'error' | 'info') => void;
  cardSurface: string;
}

type FilterMode = 'all' | 'unread' | 'open' | 'closed';

function getInitials(name: string): string {
  const parts = (name || 'U').trim().split(/\s+/).filter(Boolean);
  return (
    parts
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('') || 'U'
  );
}

function formatListTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const isSameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (isSameDay) {
    return d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  }
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (
    d.getFullYear() === yesterday.getFullYear() &&
    d.getMonth() === yesterday.getMonth() &&
    d.getDate() === yesterday.getDate()
  ) {
    return 'Yesterday';
  }
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function formatBubbleTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
}

function formatDateLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const isSameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();
  if (isSameDay(d, now)) return 'Today';
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (isSameDay(d, yesterday)) return 'Yesterday';
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric',
  });
}

function getDateKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

export const AdminSupportMessages: React.FC<AdminSupportMessagesProps> = ({
  conversations,
  loading,
  adminName,
  adminEmail,
  initialConversationId,
  onNotify,
  cardSurface,
}) => {
  const [filter, setFilter] = useState<FilterMode>('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(initialConversationId || null);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);
  const [togglingStatus, setTogglingStatus] = useState(false);
  const [authStatus, setAuthStatus] = useState<'checking' | 'authorized' | 'denied'>('checking');
  const [authError, setAuthError] = useState('');
  const [actionError, setActionError] = useState('');

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  // Server-side admin authorization check on mount
  useEffect(() => {
    let active = true;
    setAuthStatus('checking');
    verifySupportAdminAccess()
      .then(() => {
        if (active) {
          setAuthStatus('authorized');
          setAuthError('');
        }
      })
      .catch((err) => {
        if (active) {
          setAuthStatus('denied');
          setAuthError(err instanceof Error ? err.message : 'Server admin authorization failed.');
        }
      });
    return () => {
      active = false;
    };
  }, []);

  // Jump straight to a chat clicked from notification bell
  useEffect(() => {
    if (initialConversationId) {
      setSelectedId(initialConversationId);
    }
  }, [initialConversationId]);

  const counts = useMemo(
    () => ({
      all: conversations.length,
      unread: conversations.filter((c) => c.adminUnreadCount > 0).length,
      open: conversations.filter((c) => c.status === 'open').length,
      closed: conversations.filter((c) => c.status === 'closed').length,
    }),
    [conversations]
  );

  const filteredConversations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return conversations.filter((c) => {
      if (filter === 'unread' && c.adminUnreadCount <= 0) return false;
      if (filter === 'open' && c.status !== 'open') return false;
      if (filter === 'closed' && c.status !== 'closed') return false;
      if (!q) return true;
      return (
        c.userName.toLowerCase().includes(q) ||
        c.userEmail.toLowerCase().includes(q) ||
        c.lastMessageText.toLowerCase().includes(q)
      );
    });
  }, [conversations, filter, search]);

  const selectedConversation = useMemo(
    () => conversations.find((c) => c.id === selectedId) || null,
    [conversations, selectedId]
  );

  // Real-time messages listener for the open chat
  useEffect(() => {
    if (!selectedId || authStatus !== 'authorized') {
      setMessages([]);
      return;
    }
    setLoadingMessages(true);
    setActionError('');
    const unsub = subscribeConversationMessages(
      selectedId,
      (list) => {
        setMessages(list);
        setLoadingMessages(false);
      },
      (err) => {
        setLoadingMessages(false);
        setActionError(err.message || 'Could not load messages.');
      }
    );
    return () => unsub();
  }, [selectedId, authStatus]);

  // Auto-mark unread user messages as read when admin opens the chat
  useEffect(() => {
    if (!selectedConversation || authStatus !== 'authorized') return;
    const hasUnread =
      selectedConversation.adminUnreadCount > 0 ||
      messages.some((m) => m.senderRole === 'user' && m.status !== 'read');
    if (hasUnread) {
      void markConversationReadByAdmin(selectedConversation, messages);
    }
  }, [selectedConversation, messages, authStatus]);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    if (selectedId) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [selectedId, messages.length]);

  const handleSendReply = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!selectedConversation || sending) return;
    const text = replyText.trim();
    if (!text) return;
    setActionError('');
    setSending(true);
    try {
      await sendAdminSupportReply({
        conversationId: selectedConversation.id,
        adminName,
        text,
      });
      setReplyText('');
      setTimeout(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
        inputRef.current?.focus();
      }, 40);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to send reply.';
      setActionError(msg);
      onNotify('Reply failed', msg, 'error');
    } finally {
      setSending(false);
    }
  };

  const handleToggleStatus = async () => {
    if (!selectedConversation) return;
    const nextStatus = selectedConversation.status === 'open' ? 'closed' : 'open';
    setActionError('');
    setTogglingStatus(true);
    try {
      await updateSupportConversationStatus({
        conversationId: selectedConversation.id,
        status: nextStatus,
        adminEmail,
      });
      onNotify(
        nextStatus === 'closed' ? 'Chat closed' : 'Chat reopened',
        selectedConversation.userName,
        'success'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not update chat status.';
      setActionError(msg);
      onNotify('Update failed', msg, 'error');
    } finally {
      setTogglingStatus(false);
    }
  };

  if (authStatus === 'checking') {
    return (
      <div className={`${cardSurface} flex items-center justify-center gap-2 p-12 text-sm text-slate-500`}>
        <Loader2 className="h-4 w-4 animate-spin text-purple-500" aria-hidden="true" />
        Verifying administrator access...
      </div>
    );
  }

  if (authStatus === 'denied') {
    return (
      <div className={`${cardSurface} flex flex-col items-center justify-center p-10 text-center`}>
        <ShieldAlert className="h-8 w-8 text-rose-500" aria-hidden="true" />
        <h3 className="mt-3 font-display text-base font-bold text-slate-900 dark:text-white">
          Admin Authorization Required
        </h3>
        <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
          {authError || 'Your session is not authorized to access support chats.'}
        </p>
      </div>
    );
  }

  return (
    <div className={`${cardSurface} overflow-hidden`}>
      <div className="grid min-h-[580px] grid-cols-1 lg:h-[calc(100vh-132px)] lg:grid-cols-[340px_1fr]">
        {/* Left Pane: WhatsApp-style Chat List */}
        <aside
          className={`flex min-h-0 flex-col border-b border-slate-200 dark:border-white/[0.08] lg:border-b-0 lg:border-r ${
            selectedConversation ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="shrink-0 space-y-2.5 border-b border-slate-200 p-3.5 dark:border-white/[0.08]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Headphones className="h-4 w-4 text-purple-600 dark:text-purple-400" aria-hidden="true" />
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Support Messages
                </h2>
              </div>
              {counts.unread > 0 && (
                <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#7C3AED] px-1.5 font-mono text-[10px] font-bold text-white tabular-nums">
                  {counts.unread}
                </span>
              )}
            </div>

            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search chats..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-purple-500 focus:outline-none dark:border-white/10 dark:bg-[#0E101C] dark:text-white"
              />
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-white/[0.05]">
              {(
                [
                  { id: 'all', label: 'All', count: counts.all },
                  { id: 'unread', label: 'Unread', count: counts.unread },
                  { id: 'open', label: 'Open', count: counts.open },
                  { id: 'closed', label: 'Closed', count: counts.closed },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`flex-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                    filter === tab.id
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-[#7C3AED] dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                  {tab.count > 0 && (
                    <span className="ml-1 font-mono text-[10px] opacity-75 tabular-nums">
                      {tab.count}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>

          <div className="min-h-0 flex-1 divide-y divide-slate-100 overflow-y-auto dark:divide-white/[0.06]">
            {loading ? (
              <div className="flex items-center justify-center gap-2 p-8 text-xs text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin text-purple-500" aria-hidden="true" />
                Loading chats...
              </div>
            ) : filteredConversations.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                No support chats match this filter.
              </div>
            ) : (
              filteredConversations.map((conv) => {
                const isSelected = conv.id === selectedId;
                const hasUnread = conv.adminUnreadCount > 0;
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(conv.id);
                      setActionError('');
                      setTimeout(() => inputRef.current?.focus(), 60);
                    }}
                    className={`flex w-full items-center gap-3 px-3.5 py-3 text-left transition-colors ${
                      isSelected
                        ? 'bg-purple-50 dark:bg-purple-500/[0.16]'
                        : hasUnread
                          ? 'bg-purple-50/40 hover:bg-purple-50/70 dark:bg-purple-500/[0.06] dark:hover:bg-purple-500/[0.10]'
                          : 'hover:bg-slate-50 dark:hover:bg-white/[0.03]'
                    }`}
                  >
                    <div
                      aria-hidden="true"
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#7C3AED] to-[#5B21B6] text-xs font-bold text-white"
                    >
                      {getInitials(conv.userName)}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p
                          className={`truncate text-sm ${
                            hasUnread
                              ? 'font-bold text-slate-900 dark:text-white'
                              : 'font-semibold text-slate-800 dark:text-slate-100'
                          }`}
                        >
                          {conv.userName}
                        </p>
                        <span
                          className={`shrink-0 text-[10.5px] tabular-nums ${
                            hasUnread
                              ? 'font-semibold text-purple-600 dark:text-purple-300'
                              : 'text-slate-400'
                          }`}
                        >
                          {formatListTime(conv.lastMessageAt)}
                        </span>
                      </div>

                      <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {conv.userEmail}
                      </p>

                      <div className="mt-0.5 flex items-center justify-between gap-2">
                        <p className="truncate text-xs text-slate-600 dark:text-slate-300">
                          {conv.lastMessageSender === 'admin' ? 'You: ' : ''}
                          {conv.lastMessageText}
                        </p>
                        {hasUnread ? (
                          <span className="inline-flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full bg-[#7C3AED] px-1.5 font-mono text-[10px] font-bold text-white tabular-nums">
                            {conv.adminUnreadCount}
                          </span>
                        ) : conv.status === 'closed' ? (
                          <span className="shrink-0 text-[10.5px] text-slate-400">Closed</span>
                        ) : null}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Right Pane: Active WhatsApp-style Chat */}
        <section
          className={`flex min-h-0 flex-col ${
            selectedConversation ? 'flex' : 'hidden lg:flex'
          }`}
        >
          {!selectedConversation ? (
            <div className="flex flex-1 flex-col items-center justify-center bg-slate-50/70 p-10 text-center dark:bg-[#0D0E17]">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-purple-500/15 text-purple-600 dark:text-purple-300">
                <Headphones className="h-7 w-7" aria-hidden="true" />
              </div>
              <h3 className="mt-4 font-display text-base font-bold text-slate-900 dark:text-white">
                Select a chat
              </h3>
              <p className="mt-1 max-w-xs text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Open any user on the left to view their messages and reply in real time.
              </p>
            </div>
          ) : (
            <>
              {/* Chat Header */}
              <header className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 dark:border-white/[0.08] dark:bg-[#171226]">
                <div className="flex min-w-0 items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setSelectedId(null)}
                    aria-label="Back to chats"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/10 lg:hidden"
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <div
                    aria-hidden="true"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#7C3AED] to-[#5B21B6] text-xs font-bold text-white"
                  >
                    {getInitials(selectedConversation.userName)}
                  </div>
                  <div className="min-w-0">
                    <h3 className="truncate font-display text-sm font-bold text-slate-900 dark:text-white leading-tight">
                      {selectedConversation.userName}
                    </h3>
                    <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {selectedConversation.userEmail}
                      {selectedConversation.status === 'closed' ? ' · Closed' : ''}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={togglingStatus}
                  onClick={() => void handleToggleStatus()}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 whitespace-nowrap ${
                    selectedConversation.status === 'open'
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300'
                      : 'border-purple-300 bg-purple-50 text-purple-800 hover:bg-purple-100 dark:border-purple-400/30 dark:bg-purple-500/15 dark:text-purple-200'
                  }`}
                >
                  {togglingStatus ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : selectedConversation.status === 'open' ? (
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {selectedConversation.status === 'open' ? 'Close Chat' : 'Reopen'}
                </button>
              </header>

              {/* Messages Canvas */}
              <div className="min-h-0 flex-1 overflow-y-auto bg-[#F3F4F8] px-4 py-4 dark:bg-[#0D0E17] sm:px-6">
                {loadingMessages ? (
                  <div className="flex h-full items-center justify-center gap-2 text-xs text-slate-500">
                    <Loader2 className="h-4 w-4 animate-spin text-purple-500" aria-hidden="true" />
                    Loading messages...
                  </div>
                ) : messages.length === 0 ? (
                  <p className="py-12 text-center text-xs text-slate-500">
                    No messages yet in this chat.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {messages.map((msg, idx) => {
                      const isAdminMsg = msg.senderRole === 'admin';
                      const prev = idx > 0 ? messages[idx - 1] : null;
                      const showDate =
                        !prev || getDateKey(prev.createdAt) !== getDateKey(msg.createdAt);
                      const sameAuthorPrev =
                        prev && prev.senderRole === msg.senderRole && !showDate;

                      return (
                        <React.Fragment key={msg.id}>
                          {showDate && (
                            <div className="flex justify-center py-2.5">
                              <span className="rounded-lg bg-white/90 px-3 py-1 text-[11px] font-medium text-slate-600 shadow-sm tabular-nums dark:bg-[#1A1C2B] dark:text-slate-300">
                                {formatDateLabel(msg.createdAt)}
                              </span>
                            </div>
                          )}

                          <div
                            className={`flex ${isAdminMsg ? 'justify-end' : 'justify-start'} ${
                              sameAuthorPrev ? 'mt-0.5' : 'mt-2'
                            }`}
                          >
                            <div
                              className={`max-w-[78%] rounded-2xl px-3.5 py-2 text-[13.5px] leading-relaxed shadow-sm ${
                                isAdminMsg
                                  ? 'rounded-br-sm bg-gradient-to-br from-[#7C3AED] to-[#6D28D9] text-white'
                                  : 'rounded-bl-sm border border-slate-200/80 bg-white text-slate-900 dark:border-white/[0.06] dark:bg-[#1E2133] dark:text-slate-100'
                              }`}
                            >
                              {!sameAuthorPrev && !isAdminMsg && (
                                <p className="mb-0.5 text-[11px] font-semibold text-purple-600 dark:text-purple-300">
                                  {msg.senderName}
                                </p>
                              )}
                              <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                              <div
                                className={`mt-1 flex items-center justify-end gap-1 text-[10px] leading-none ${
                                  isAdminMsg ? 'text-purple-100/80' : 'text-slate-400'
                                }`}
                              >
                                <span className="tabular-nums">
                                  {formatBubbleTime(msg.createdAt)}
                                </span>
                                {isAdminMsg &&
                                  (msg.status === 'read' ? (
                                    <CheckCheck
                                      className="h-3.5 w-3.5 text-sky-300"
                                      aria-label="Read"
                                    />
                                  ) : msg.status === 'delivered' ? (
                                    <CheckCheck
                                      className="h-3.5 w-3.5 text-purple-100/75"
                                      aria-label="Delivered"
                                    />
                                  ) : (
                                    <Check
                                      className="h-3.5 w-3.5 text-purple-100/75"
                                      aria-label="Sent"
                                    />
                                  ))}
                              </div>
                            </div>
                          </div>
                        </React.Fragment>
                      );
                    })}
                    <div ref={bottomRef} />
                  </div>
                )}
              </div>

              {/* Fixed Bottom WhatsApp-style Reply Input */}
              <div className="shrink-0 border-t border-slate-200 bg-white px-3 py-2.5 dark:border-white/[0.08] dark:bg-[#141522]">
                {actionError && (
                  <p className="mb-2 rounded-xl border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs text-rose-700 dark:border-rose-400/30 dark:bg-rose-500/10 dark:text-rose-200">
                    {actionError}
                  </p>
                )}
                <form onSubmit={handleSendReply} className="flex items-end gap-2">
                  <textarea
                    ref={inputRef}
                    rows={1}
                    maxLength={2000}
                    value={replyText}
                    onChange={(e) => {
                      setActionError('');
                      setReplyText(e.target.value);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        void handleSendReply();
                      }
                    }}
                    placeholder={`Reply to ${selectedConversation.userName}...`}
                    className="max-h-28 min-h-[42px] flex-1 resize-none rounded-3xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-purple-500 focus:outline-none dark:border-white/10 dark:bg-[#1E2133] dark:text-white"
                  />
                  <button
                    type="submit"
                    disabled={sending || !replyText.trim()}
                    aria-label="Send reply"
                    className="inline-flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#9333EA] to-[#6D28D9] text-white shadow-md transition-transform hover:brightness-110 active:scale-95 disabled:opacity-45"
                  >
                    {sending ? (
                      <Loader2 className="h-[18px] w-[18px] animate-spin" aria-hidden="true" />
                    ) : (
                      <Send className="h-[18px] w-[18px] -translate-x-[1px]" aria-hidden="true" />
                    )}
                  </button>
                </form>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
};
