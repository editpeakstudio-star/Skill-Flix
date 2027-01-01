import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCheck,
  Headphones,
  History,
  Loader2,
  Send,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  createSupportConversation,
  markConversationReadByUser,
  sendUserSupportMessage,
  subscribeConversationMessages,
  subscribeUserConversations,
} from '../lib/supportService';
import type { SupportConversation, SupportMessage } from '../types';

interface SupportChatModalProps {
  open: boolean;
  onClose: () => void;
  conversations: SupportConversation[];
  loadingConversations: boolean;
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

export const SupportChatModal: React.FC<SupportChatModalProps> = ({
  open,
  onClose,
  conversations,
  loadingConversations,
}) => {
  const { currentUser, notify } = useApp();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  // Auto-select the latest open conversation (or most recent conversation for history)
  useEffect(() => {
    if (!open) return;
    if (conversations.length === 0) {
      setSelectedId(null);
      return;
    }
    if (!selectedId || !conversations.some((c) => c.id === selectedId)) {
      const openConv = conversations.find((c) => c.status === 'open');
      setSelectedId((openConv || conversations[0]).id);
    }
  }, [open, conversations, selectedId]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === selectedId) || null,
    [conversations, selectedId]
  );

  // Close history dropdown & focus composer when opening modal
  useEffect(() => {
    if (!open) return;
    setErrorMsg('');
    setHistoryOpen(false);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (historyOpen) setHistoryOpen(false);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    const focusTimer = setTimeout(() => inputRef.current?.focus(), 120);

    return () => {
      clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose, historyOpen]);

  // Real-time Firestore listener for active conversation messages
  useEffect(() => {
    if (!open || !selectedId) {
      setMessages([]);
      setLoadingMessages(false);
      return;
    }
    setLoadingMessages(true);
    setErrorMsg('');
    const unsub = subscribeConversationMessages(
      selectedId,
      (list) => {
        setMessages(list);
        setLoadingMessages(false);
      },
      (err) => {
        setLoadingMessages(false);
        setErrorMsg(err.message || 'Could not load chat history.');
      }
    );
    return () => unsub();
  }, [open, selectedId]);

  // Auto-mark unread admin replies as read when viewing the chat
  useEffect(() => {
    if (!open || !activeConversation) return;
    const hasUnread =
      activeConversation.userUnreadCount > 0 ||
      messages.some((m) => m.senderRole === 'admin' && m.status !== 'read');
    if (hasUnread) {
      void markConversationReadByUser(activeConversation, messages);
    }
  }, [open, activeConversation, messages]);

  // Keep scrolled to latest message
  useEffect(() => {
    if (open) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [open, messages.length, selectedId]);

  if (!open || !currentUser) return null;

  const isClosedThread = activeConversation?.status === 'closed';

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;
    setErrorMsg('');
    setSending(true);
    try {
      if (activeConversation && activeConversation.status === 'open') {
        await sendUserSupportMessage({
          conversationId: activeConversation.id,
          user: currentUser,
          text,
        });
      } else {
        const created = await createSupportConversation({
          user: currentUser,
          subject: 'Support Chat',
          text,
        });
        setSelectedId(created.id);
        notify('Message sent', 'SkillFlix Support will reply here shortly.', 'success');
      }
      setDraft('');
      setTimeout(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
        inputRef.current?.focus();
      }, 40);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Message could not be sent. Please retry.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#04030A]/75 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="SkillFlix Support Chat"
    >
      <div className="relative flex h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-white/10 bg-[#0F111A] text-slate-100 shadow-[0_24px_70px_rgba(0,0,0,0.72)] sm:h-[650px] sm:max-w-[430px] sm:rounded-3xl">
        {/* WhatsApp-style Top Header */}
        <header className="flex shrink-0 items-center justify-between gap-2 border-b border-white/[0.08] bg-[#1A1035] px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#9333EA] to-[#6D28D9] text-white shadow-sm">
              <Headphones className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate font-display text-[15px] font-bold text-white leading-tight">
                SkillFlix Support
              </h2>
              <p className="truncate text-[11.5px] text-purple-200/80">
                {isClosedThread ? 'Previous chat closed' : 'Direct support chat'}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {conversations.length > 1 && (
              <button
                type="button"
                onClick={() => setHistoryOpen((p) => !p)}
                aria-label="Previous chats"
                title="Previous chats"
                className={`inline-flex h-9 w-9 items-center justify-center rounded-full transition-colors ${
                  historyOpen
                    ? 'bg-white/20 text-white'
                    : 'text-purple-100/80 hover:bg-white/10 hover:text-white'
                }`}
              >
                <History className="h-[18px] w-[18px]" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close support chat"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-purple-100/80 transition-colors hover:bg-white/10 hover:text-white"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Compact History Switcher (only when user has multiple past chats) */}
        {historyOpen && conversations.length > 1 && (
          <div className="absolute left-0 right-0 top-[65px] z-20 max-h-64 overflow-y-auto border-b border-white/10 bg-[#171824] p-2 shadow-xl">
            <p className="px-2.5 py-1.5 text-[11px] font-semibold text-slate-400">
              Chat history
            </p>
            <div className="space-y-1">
              {conversations.map((conv) => {
                const active = conv.id === selectedId;
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(conv.id);
                      setHistoryOpen(false);
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left transition-colors ${
                      active ? 'bg-purple-600/25 text-white' : 'text-slate-300 hover:bg-white/[0.06]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold">
                        {conv.lastMessageText || conv.subject}
                      </p>
                      <p className="mt-0.5 text-[10.5px] text-slate-400 tabular-nums">
                        {formatDateLabel(conv.lastMessageAt)}
                        {' · '}
                        {conv.status === 'closed' ? 'Closed' : 'Open'}
                      </p>
                    </div>
                    {conv.userUnreadCount > 0 && (
                      <span className="inline-flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full bg-[#9333EA] px-1.5 text-[10px] font-bold text-white tabular-nums">
                        {conv.userUnreadCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Chat Messages Area (WhatsApp-style wallpaper & bubbles) */}
        <div
          onClick={() => historyOpen && setHistoryOpen(false)}
          className="min-h-0 flex-1 overflow-y-auto px-3.5 py-4 sm:px-4"
          style={{
            backgroundColor: '#0D0E17',
            backgroundImage:
              'radial-gradient(circle at 20% 20%, rgba(124,58,237,0.10) 0%, transparent 45%), radial-gradient(circle at 80% 80%, rgba(109,40,217,0.08) 0%, transparent 45%)',
          }}
        >
          {loadingConversations || (selectedId && loadingMessages) ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-xs text-slate-400">
              <Loader2 className="h-5 w-5 animate-spin text-purple-400" aria-hidden="true" />
              <span>Loading messages...</span>
            </div>
          ) : messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center px-4 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-purple-500/15 text-purple-300">
                <Headphones className="h-6 w-6" aria-hidden="true" />
              </div>
              <p className="mt-3 font-display text-sm font-bold text-white">
                Hi {currentUser.displayName?.split(/\s+/)[0] || 'there'}
              </p>
              <p className="mt-1 max-w-[260px] text-xs leading-relaxed text-slate-400">
                Send a message below to chat directly with SkillFlix Support. Replies appear right here in real time.
              </p>
            </div>
          ) : (
            <div className="space-y-1.5">
              {messages.map((msg, idx) => {
                const isUser = msg.senderRole === 'user';
                const prev = idx > 0 ? messages[idx - 1] : null;
                const showDate =
                  !prev || getDateKey(prev.createdAt) !== getDateKey(msg.createdAt);
                const showSenderName =
                  !isUser && (!prev || prev.senderRole !== 'admin' || showDate);
                const sameAuthorPrev =
                  prev && prev.senderRole === msg.senderRole && !showDate;

                return (
                  <React.Fragment key={msg.id}>
                    {showDate && (
                      <div className="flex justify-center py-2.5">
                        <span className="rounded-lg bg-[#1A1C2B]/90 px-3 py-1 text-[11px] font-medium text-slate-300 tabular-nums shadow-sm">
                          {formatDateLabel(msg.createdAt)}
                        </span>
                      </div>
                    )}

                    <div
                      className={`flex ${isUser ? 'justify-end' : 'justify-start'} ${
                        sameAuthorPrev ? 'mt-0.5' : 'mt-2'
                      }`}
                    >
                      <div
                        className={`max-w-[82%] rounded-2xl px-3.5 py-2 text-[13.5px] leading-relaxed shadow-sm ${
                          isUser
                            ? 'rounded-br-sm bg-gradient-to-br from-[#7C3AED] to-[#6D28D9] text-white'
                            : 'rounded-bl-sm border border-white/[0.06] bg-[#1E2133] text-slate-100'
                        }`}
                      >
                        {showSenderName && (
                          <p className="mb-0.5 text-[11px] font-semibold text-purple-300">
                            {msg.senderName || 'SkillFlix Support'}
                          </p>
                        )}
                        <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                        <div
                          className={`mt-1 flex items-center justify-end gap-1 text-[10px] leading-none ${
                            isUser ? 'text-purple-100/80' : 'text-slate-400'
                          }`}
                        >
                          <span className="tabular-nums">{formatBubbleTime(msg.createdAt)}</span>
                          {isUser &&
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

              {isClosedThread && (
                <div className="flex justify-center pt-3">
                  <p className="rounded-xl bg-[#1A1C2B] px-3 py-1.5 text-center text-[11px] text-slate-400">
                    This chat was closed. Type below to start a new message.
                  </p>
                </div>
              )}

              <div ref={bottomRef} />
            </div>
          )}
        </div>

        {/* Fixed Bottom Message Input (WhatsApp-style) */}
        <div className="shrink-0 border-t border-white/[0.08] bg-[#141522] px-3 py-2.5">
          {errorMsg && (
            <p className="mb-2 rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-1.5 text-xs text-rose-200">
              {errorMsg}
            </p>
          )}
          <form onSubmit={handleSend} className="flex items-end gap-2">
            <textarea
              ref={inputRef}
              rows={1}
              maxLength={2000}
              value={draft}
              onChange={(e) => {
                setErrorMsg('');
                setDraft(e.target.value);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleSend();
                }
              }}
              placeholder={
                isClosedThread ? 'Start a new message...' : 'Type a message...'
              }
              className="max-h-28 min-h-[42px] flex-1 resize-none rounded-3xl border border-white/10 bg-[#1E2133] px-4 py-2.5 text-sm text-white placeholder:text-slate-400 focus:border-purple-400/60 focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || !draft.trim()}
              aria-label="Send message"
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
      </div>
    </div>
  );
};

export { subscribeUserConversations };
