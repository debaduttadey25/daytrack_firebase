import { useCallback, useEffect, useId, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import Modal from '../ui/Modal';
import { useAuth } from '../../context/auth-context';
import { useAppData } from '../../context/data-context';
import { AI_CHAT_DAILY_FREE_LIMIT } from '../../lib/constants';
import { buildBlockPrompt, describeAiError, startBlockChat, AI_REQUEST_TIMEOUT_MS } from '../../lib/ai';
import { formatBlockLength, formatShortDate, formatTime12 } from '../../lib/dateUtils';
import { getBlockEndTime } from '../../lib/metrics';
import { BTN_PRIMARY, BTN_SECONDARY } from '../../lib/ui';

const OPENING_QUESTION = 'What is inside notes and what is activity?';

// Keeps in-progress conversations alive when the modal is closed and reopened
// for the same block, so the chat continues instead of starting over.
const activeChats = new Map();

function ChatBubble({ message }) {
  const isUser = message.role === 'user';

  return (
    <div className={`flex items-start gap-2.5 ${isUser ? 'flex-row-reverse' : ''}`}>
      <span
        className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
          isUser
            ? 'bg-surface-container-highest text-on-surface-variant'
            : 'bg-primary/20 text-primary'
        }`}
        aria-hidden="true"
      >
        <span className="material-symbols-outlined text-[16px]">
          {isUser ? 'person' : 'auto_awesome'}
        </span>
      </span>
      <div
        className={`max-w-[85%] whitespace-pre-wrap break-words rounded-xl px-3.5 py-2.5 font-body text-body-sm leading-relaxed ${
          isUser
            ? 'rounded-tr-sm bg-primary-container text-on-primary-container'
            : 'rounded-tl-sm border border-outline-variant bg-surface-container-high text-on-surface'
        }`}
      >
        {message.text}
      </div>
    </div>
  );
}

export default function BlockAiChatModal({ block = null, chat = null, onClose }) {
  const { user } = useAuth();
  const { saveAiChat, aiChats, todayKey, settings } = useAppData();
  const readOnly = Boolean(chat);
  const headingId = useId();
  const cacheKey = !readOnly && block ? `${user?.id || 'guest'}:${block.id}` : null;
  const cached = cacheKey ? activeChats.get(cacheKey) : null;

  const [messages, setMessages] = useState(() => {
    if (readOnly && Array.isArray(chat?.messages)) {
      return chat.messages.filter((message) => message?.text);
    }
    return cached?.messages || [];
  });
  const [status, setStatus] = useState(readOnly || cached ? 'idle' : 'thinking');
  const [error, setError] = useState('');
  const [draft, setDraft] = useState('');
  const [savedId, setSavedId] = useState(readOnly ? chat?.id || null : cached?.savedId || null);

  const chatRef = useRef(null);
  const startedRef = useRef(false);
  const mountedRef = useRef(true);
  const scrollRef = useRef(null);
  const abortRef = useRef(null);

  const isPro = settings?.plan === 'pro';
  const savedToday = (aiChats || []).filter((item) => item.date === todayKey).length;
  const remaining = Math.max(0, AI_CHAT_DAILY_FREE_LIMIT - savedToday);
  const limitReached = !isPro && remaining === 0;
  const busy = status === 'thinking' || status === 'streaming';

  const blockMeta = block
    ? `${formatTime12(block.startTime)} – ${formatTime12(getBlockEndTime(block))} (${formatBlockLength(block.durationMin)}) · ${block.category}`
    : '';

  const appendAssistant = useCallback((text) => {
    setMessages((previous) => {
      const next = [...previous];
      const last = next[next.length - 1];
      if (last && last.role === 'assistant') {
        next[next.length - 1] = { role: 'assistant', text };
      } else {
        next.push({ role: 'assistant', text });
      }
      return next;
    });
  }, []);

  const runTurn = useCallback(
    async (promptText, userBubbleText) => {
      const session = chatRef.current;
      if (!session) return;

      setError('');
      setStatus('thinking');
      setMessages((previous) => [
        ...previous,
        ...(userBubbleText ? [{ role: 'user', text: userBubbleText }] : []),
        { role: 'assistant', text: '' },
      ]);

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const result = await session.sendMessageStream(promptText, {
          timeout: AI_REQUEST_TIMEOUT_MS,
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        setStatus('streaming');

        let full = '';
        for await (const chunk of result.stream) {
          let piece = '';
          try {
            piece = chunk.text();
          } catch {
            piece = '';
          }
          if (!piece) continue;
          full += piece;
          if (!mountedRef.current) return;
          appendAssistant(full);
        }

        if (!mountedRef.current || controller.signal.aborted) return;
        if (!full.trim()) {
          appendAssistant('I could not generate an answer for this activity. Please try again.');
        }
        setStatus('idle');
      } catch (caught) {
        if (!mountedRef.current || controller.signal.aborted) return;
        setMessages((previous) => {
          const next = [...previous];
          const last = next[next.length - 1];
          if (last && last.role === 'assistant' && !last.text) next.pop();
          return next;
        });
        setError(describeAiError(caught));
        setStatus('error');
        if (cacheKey) activeChats.delete(cacheKey);
      }
    },
    [appendAssistant, cacheKey],
  );

  const startFreshSession = useCallback(() => {
    if (cacheKey) activeChats.delete(cacheKey);
    chatRef.current = startBlockChat();
    setMessages([{ role: 'user', text: OPENING_QUESTION }]);
    setError('');
    setSavedId(null);
    setStatus('thinking');
    runTurn(buildBlockPrompt(block), null);
  }, [block, cacheKey, runTurn]);

  const handleNewChat = () => {
    if (readOnly) return;
    abortRef.current?.abort();
    startFreshSession();
  };

  useEffect(() => {
    mountedRef.current = true;

    if (!readOnly && block && !startedRef.current) {
      startedRef.current = true;
      const existing = cacheKey ? activeChats.get(cacheKey) : null;
      if (existing?.chat && existing.messages?.length > 0) {
        chatRef.current = existing.chat;
      } else {
        chatRef.current = startBlockChat();
        queueMicrotask(() => {
          if (!mountedRef.current) return;
          runTurn(buildBlockPrompt(block), OPENING_QUESTION);
        });
      }
    }

    return () => {
      mountedRef.current = false;
    };
  }, [block, cacheKey, readOnly, runTurn]);

  useEffect(() => {
    if (readOnly || !cacheKey || !chatRef.current) return;
    if (!messages.some((message) => message.text) && messages.length === 0) return;
    activeChats.set(cacheKey, { chat: chatRef.current, messages, savedId });
  }, [messages, savedId, cacheKey, readOnly]);

  useEffect(() => {
    const node = scrollRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [messages, status]);

  const handleSend = (event) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text || busy || readOnly) return;
    setDraft('');
    runTurn(text, text);
  };

  const handleClose = useCallback(() => {
    abortRef.current?.abort();
    if (cacheKey) {
      const entry = activeChats.get(cacheKey);
      if (entry?.messages?.some((message) => message.role === 'assistant' && !message.text)) {
        activeChats.delete(cacheKey);
      }
    }
    onClose?.();
  }, [cacheKey, onClose]);

  const handleRetry = () => {
    if (busy) return;
    startFreshSession();
  };

  const handleSave = () => {
    if (readOnly || savedId) return;

    const transcript = messages.filter((message) => message.text.trim());
    try {
      const saved = saveAiChat({
        blockId: block?.id || null,
        blockTitle: block?.title || 'AI chat',
        blockMeta,
        messages: transcript,
      });
      setSavedId(saved.id);
      toast.success('AI chat saved');
    } catch (caught) {
      toast.error(caught?.message || 'Could not save this AI chat.');
    }
  };

  const canSave =
    !readOnly && !savedId && !busy && !limitReached && messages.some((message) => message.role === 'assistant' && message.text);

  return (
    <Modal open onClose={handleClose} labelledBy={headingId} className="max-w-2xl">
      <div className="flex max-h-[calc(100dvh-2rem)] flex-col">
        <header className="flex items-start justify-between gap-4 border-b border-outline-variant px-5 pb-4 pt-5 sm:px-6">
          <div className="flex min-w-0 items-start gap-3">
            <span
              className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-primary/30 bg-primary/15 text-primary"
              aria-hidden="true"
            >
              <span className="material-symbols-outlined text-[22px]">auto_awesome</span>
            </span>
            <div className="min-w-0">
              <h2 id={headingId} className="font-headline text-title-lg text-on-surface">
                AI Block Assistant
              </h2>
              <p className="mt-0.5 truncate font-body text-body-sm text-on-surface-variant">
                {readOnly
                  ? `${chat?.blockTitle || 'Saved AI chat'} · ${formatShortDate(chat?.date)}`
                  : `${block?.title || 'Time block'}${blockMeta ? ` · ${blockMeta}` : ''}`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close AI chat"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-surface-container-high text-on-surface-variant transition-colors hover:text-on-surface"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              close
            </span>
          </button>
        </header>

        <div
          ref={scrollRef}
          className="flex min-h-[240px] flex-1 flex-col gap-3 overflow-y-auto px-5 py-4 sm:px-6"
          aria-live="polite"
        >
          {messages.map((message, index) =>
            message.role === 'assistant' && !message.text ? (
              <div key={`typing-${index}`} className="flex items-start gap-2.5">
                <span
                  className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/20 text-primary"
                  aria-hidden="true"
                >
                  <span className="material-symbols-outlined text-[16px]">auto_awesome</span>
                </span>
                <div className="flex items-center gap-1 rounded-xl rounded-tl-sm border border-outline-variant bg-surface-container-high px-3.5 py-3">
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-on-surface-variant [animation-delay:-0.3s]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-on-surface-variant [animation-delay:-0.15s]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-on-surface-variant" />
                  <span className="sr-only">The AI is thinking</span>
                </div>
              </div>
            ) : (
              <ChatBubble key={`message-${index}`} message={message} />
            ),
          )}

          {error ? (
            <div
              role="alert"
              className="flex flex-col gap-2 rounded border border-error/30 bg-error/10 px-3 py-2.5 font-body text-body-sm text-error"
            >
              <div className="flex items-start gap-2">
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  error
                </span>
                <span>{error}</span>
              </div>
              {!readOnly ? (
                <button
                  type="button"
                  onClick={handleRetry}
                  className={`${BTN_SECONDARY} self-start px-3 py-1.5 text-body-sm`}
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    refresh
                  </span>
                  Try again
                </button>
              ) : null}
            </div>
          ) : null}
        </div>

        {!readOnly ? (
          <form
            onSubmit={handleSend}
            className="flex items-center gap-2 border-t border-outline-variant px-5 py-3 sm:px-6"
          >
            <label htmlFor={`${headingId}-input`} className="sr-only">
              Ask a follow-up question about this activity
            </label>
            <input
              id={`${headingId}-input`}
              type="text"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Ask a follow-up about this block…"
              maxLength={1000}
              disabled={busy}
              className="min-w-0 flex-1 rounded-[12px] border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body text-body-md text-on-surface placeholder:text-on-surface-variant/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25 disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={busy || !draft.trim()}
              aria-label="Send message"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded bg-primary-container text-on-primary-container transition-colors hover:bg-primary disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                send
              </span>
            </button>
          </form>
        ) : null}

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-outline-variant bg-surface-container-low px-5 py-3 sm:px-6">
          <p className="font-body text-body-sm text-on-surface-variant">
            {readOnly ? (
              <>Saved {formatShortDate(chat?.date)}</>
            ) : isPro ? (
              <>
                <span className="font-semibold text-tertiary">Pro plan</span> · unlimited saved AI chats
              </>
            ) : (
              <>
                <span className="font-semibold text-on-surface">{remaining}</span> of{' '}
                {AI_CHAT_DAILY_FREE_LIMIT} saved AI chats left today ·{' '}
                <span className="text-primary">Pro is unlimited</span>
              </>
            )}
          </p>

          <div className="flex items-center gap-2">
            {!readOnly ? (
              <button
                type="button"
                onClick={handleNewChat}
                disabled={busy}
                className={BTN_SECONDARY}
                title="Start a new conversation about this block"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  add_comment
                </span>
                New chat
              </button>
            ) : null}
            <button type="button" onClick={handleClose} className={BTN_SECONDARY}>
              {readOnly ? 'Close' : 'Not now'}
            </button>
            {!readOnly ? (
              <button
                type="button"
                onClick={handleSave}
                disabled={!canSave}
                className={BTN_PRIMARY}
                title={
                  limitReached
                    ? `Free plan allows ${AI_CHAT_DAILY_FREE_LIMIT} saved AI chats per day.`
                    : undefined
                }
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  {savedId ? 'check' : 'bookmark_add'}
                </span>
                {savedId ? 'Saved' : 'Save chat'}
              </button>
            ) : null}
          </div>
        </footer>
      </div>
    </Modal>
  );
}
