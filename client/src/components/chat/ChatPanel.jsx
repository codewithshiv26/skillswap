import { useEffect, useRef, useState } from 'react';
import { blockUser, getBlocks, getMessages, markMessagesRead, unblockUser } from '../../api/chat';
import { useAuth } from '../../hooks/useAuth';
import { useSocket } from '../../hooks/useSocket';
import { useToast } from '../../hooks/useToast';
import { getApiError } from '../../utils/validation';
import Avatar from '../ui/Avatar';
import Spinner from '../ui/Spinner';
import ReportDialog from './ReportDialog';

const ACTIVE_STATUSES = ['accepted', 'scheduled', 'completed'];

function formatMessageTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return date.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
}

export default function ChatPanel({ swap }) {
  const { user: currentUser } = useAuth();
  const { socket } = useSocket();
  const { showToast } = useToast();
  const isRequester = swap.viewerRole === 'requester';
  const other = isRequester ? swap.recipient : swap.requester;
  const otherId = other?.id || null;
  const canLoadHistory = Boolean(swap.acceptedAt);
  const isActive = canLoadHistory && ACTIVE_STATUSES.includes(swap.status);

  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(canLoadHistory);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [nextCursor, setNextCursor] = useState(null);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [sendError, setSendError] = useState('');
  const [otherOnline, setOtherOnline] = useState(false);
  const [otherTyping, setOtherTyping] = useState(false);
  const [blockedByMe, setBlockedByMe] = useState(false);
  const [chatErrorCode, setChatErrorCode] = useState('');
  const [reportOpen, setReportOpen] = useState(false);
  const [blockBusy, setBlockBusy] = useState(false);
  const bottomRef = useRef(null);
  const typingTimerRef = useRef(null);

  useEffect(() => {
    if (!canLoadHistory) {
      setLoading(false);
      return undefined;
    }

    let active = true;
    setLoading(true);
    setError('');
    setMessages([]);
    setNextCursor(null);
    setHasMore(false);

    getMessages(swap.id, { limit: 30 })
      .then((data) => {
        if (!active) {
          return;
        }
        setMessages(data.messages);
        setHasMore(data.hasMore);
        setNextCursor(data.nextCursor);
        if (isActive) {
          markMessagesRead(swap.id).catch(() => {});
        }
      })
      .catch((requestError) => {
        if (active) {
          setError(getApiError(requestError, 'Could not load chat history.'));
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [swap.id, canLoadHistory, isActive]);

  useEffect(() => {
    if (!otherId) {
      setBlockedByMe(false);
      return undefined;
    }

    let active = true;
    getBlocks()
      .then((items) => {
        if (active) {
          setBlockedByMe(items.some((item) => item.user.id === otherId));
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [otherId]);

  useEffect(() => {
    if (!socket || !isActive || !otherId || blockedByMe) {
      setOtherOnline(false);
      setOtherTyping(false);
      return undefined;
    }

    let active = true;

    const join = () => {
      socket.emit('chat:join', { swapId: swap.id }, (ack) => {
        if (!active) {
          return;
        }
        if (ack?.ok) {
          setOtherOnline(Boolean(ack.online?.[otherId]));
          setChatErrorCode('');
          setError('');
          socket.emit('chat:read', { swapId: swap.id });
        } else {
          setChatErrorCode(ack?.error?.code || 'CHAT_UNAVAILABLE');
          setError(ack?.error?.message || 'Chat is currently unavailable.');
        }
      });
    };

    const handleConnect = () => join();
    const handleMessage = ({ message }) => {
      if (!message || message.swapId !== swap.id) {
        return;
      }
      setMessages((current) => {
        if (current.some((item) => item.id === message.id)) {
          return current;
        }
        return [...current, message];
      });
      if (message.sender.id !== currentUser.id) {
        socket.emit('chat:read', { swapId: swap.id });
      }
    };
    const handleTyping = (payload) => {
      if (payload.swapId === swap.id && payload.userId === otherId) {
        setOtherTyping(Boolean(payload.isTyping));
      }
    };
    const handleRead = (payload) => {
      if (payload.swapId === swap.id && payload.userId === otherId) {
        setMessages((current) =>
          current.map((message) =>
            message.sender.id === currentUser.id && !message.readBy.includes(otherId)
              ? { ...message, readBy: [...message.readBy, otherId] }
              : message,
          ),
        );
      }
    };
    const handlePresence = (payload) => {
      if (payload.userId === otherId) {
        setOtherOnline(Boolean(payload.online));
      }
    };

    socket.on('connect', handleConnect);
    socket.on('chat:message', handleMessage);
    socket.on('chat:typing', handleTyping);
    socket.on('chat:read', handleRead);
    socket.on('presence:update', handlePresence);

    if (socket.connected) {
      join();
    }

    return () => {
      active = false;
      socket.off('connect', handleConnect);
      socket.off('chat:message', handleMessage);
      socket.off('chat:typing', handleTyping);
      socket.off('chat:read', handleRead);
      socket.off('presence:update', handlePresence);
      socket.emit('chat:leave', { swapId: swap.id });
    };
  }, [socket, swap.id, isActive, otherId, blockedByMe, currentUser.id]);

  useEffect(() => {
    if (bottomRef.current) {
      bottomRef.current.scrollIntoView({ block: 'end' });
    }
  }, [messages.length, otherTyping]);

  useEffect(
    () => () => {
      if (typingTimerRef.current) {
        window.clearTimeout(typingTimerRef.current);
      }
    },
    [],
  );

  const handleLoadOlder = async () => {
    if (!nextCursor || loadingOlder) {
      return;
    }
    setLoadingOlder(true);
    setSendError('');
    try {
      const data = await getMessages(swap.id, { cursor: nextCursor, limit: 30 });
      setMessages((current) => [...data.messages, ...current]);
      setHasMore(data.hasMore);
      setNextCursor(data.nextCursor);
    } catch (requestError) {
      setSendError(getApiError(requestError, 'Could not load older messages.'));
    } finally {
      setLoadingOlder(false);
    }
  };

  const handleInputChange = (event) => {
    const value = event.target.value;
    setInput(value);
    setSendError('');

    if (socket && isActive && !blockedByMe && !chatErrorCode) {
      socket.emit('chat:typing', { swapId: swap.id, isTyping: true });
      if (typingTimerRef.current) {
        window.clearTimeout(typingTimerRef.current);
      }
      typingTimerRef.current = window.setTimeout(() => {
        socket.emit('chat:typing', { swapId: swap.id, isTyping: false });
      }, 1500);
    }
  };

  const handleSend = (event) => {
    event.preventDefault();
    const body = input.trim();
    if (!body || sending) {
      return;
    }
    if (!socket || !socket.connected) {
      setSendError('Chat is reconnecting. Please try again in a moment.');
      return;
    }

    setSending(true);
    setSendError('');
    setInput('');
    if (typingTimerRef.current) {
      window.clearTimeout(typingTimerRef.current);
    }
    socket.emit('chat:typing', { swapId: swap.id, isTyping: false });

    const tempId = `temp-${Date.now()}`;
    const optimistic = {
      id: tempId,
      swapId: swap.id,
      sender: {
        id: currentUser.id,
        name: currentUser.name,
        avatarUrl: currentUser.avatarUrl,
      },
      body,
      readBy: [currentUser.id],
      createdAt: new Date().toISOString(),
    };
    setMessages((current) => [...current, optimistic]);

    socket.emit('chat:send', { swapId: swap.id, body, clientTempId: tempId }, (ack) => {
      setSending(false);
      if (ack?.ok) {
        setMessages((current) => {
          const withoutTemp = current.filter((item) => item.id !== tempId);
          if (withoutTemp.some((item) => item.id === ack.message.id)) {
            return withoutTemp;
          }
          return [...withoutTemp, ack.message];
        });
      } else {
        setMessages((current) => current.filter((item) => item.id !== tempId));
        setInput(body);
        setSendError(ack?.error?.message || 'Message could not be sent.');
        if (ack?.error?.code === 'USER_BLOCKED') {
          setChatErrorCode('USER_BLOCKED');
        }
      }
    });
  };

  const handleBlock = async () => {
    if (!otherId) {
      return;
    }
    setBlockBusy(true);
    try {
      await blockUser(otherId);
      setBlockedByMe(true);
      setChatErrorCode('USER_BLOCKED');
      setError('You blocked this student. Unblock them to chat again.');
      showToast('Student blocked.');
    } catch (requestError) {
      showToast(getApiError(requestError, 'Could not block that student.'), 'error');
    } finally {
      setBlockBusy(false);
    }
  };

  const handleUnblock = async () => {
    if (!otherId) {
      return;
    }
    setBlockBusy(true);
    try {
      await unblockUser(otherId);
      setBlockedByMe(false);
      setChatErrorCode('');
      setError('');
      showToast('Student unblocked.');
    } catch (requestError) {
      showToast(getApiError(requestError, 'Could not unblock that student.'), 'error');
    } finally {
      setBlockBusy(false);
    }
  };

  if (!canLoadHistory) {
    return (
      <section className="ss-card p-5">
        <h2 className="font-display text-xl font-semibold">Chat</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Chat unlocks when this swap request is accepted. Once accepted, you can plan sessions
          together here.
        </p>
      </section>
    );
  }

  const lastMessage = messages[messages.length - 1];
  const lastOwnSeen =
    lastMessage &&
    lastMessage.sender.id === currentUser.id &&
    otherId &&
    lastMessage.readBy.includes(otherId);
  const inputDisabled = sending || Boolean(chatErrorCode);

  return (
    <>
      <section className="ss-card flex flex-col overflow-hidden" aria-label="Swap chat">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line p-5">
          <div className="flex min-w-0 items-center gap-3">
            <Avatar name={other?.name || 'Deleted member'} src={other?.avatarUrl} size="sm" />
            <div className="min-w-0">
              <h2 className="truncate font-display text-xl font-semibold">
                Chat with {other?.name || 'Deleted member'}
              </h2>
              <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
                <span
                  aria-hidden="true"
                  className={`inline-block h-2 w-2 rounded-full ${
                    isActive && otherOnline ? 'bg-teal' : 'bg-line'
                  }`}
                />
                {!isActive ? 'Read-only history' : otherOnline ? 'Online' : 'Offline'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setReportOpen(true)}
              className="ss-btn-ghost px-2.5 py-1.5 text-xs"
            >
              Report
            </button>
            {blockedByMe ? (
              <button
                type="button"
                onClick={handleUnblock}
                disabled={blockBusy}
                className="ss-btn-secondary px-3 py-1.5 text-xs"
              >
                {blockBusy && <Spinner />}
                Unblock
              </button>
            ) : (
              <button
                type="button"
                onClick={handleBlock}
                disabled={blockBusy}
                className="ss-btn-secondary px-3 py-1.5 text-xs"
              >
                {blockBusy && <Spinner />}
                Block
              </button>
            )}
          </div>
        </div>

        {isActive ? (
          <p className="border-b border-line bg-highlighter/25 px-5 py-2.5 text-xs leading-relaxed text-ink">
            Keep it safe: never share OTPs, passwords, phone numbers, or financial details. Meet in
            public campus spaces.
          </p>
        ) : (
          <p className="border-b border-line bg-canvas px-5 py-2.5 text-xs text-muted">
            This swap is closed. Chat history is read-only.
          </p>
        )}

        {error && (
          <div
            role="alert"
            className="mx-5 mt-4 rounded-ticket border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger"
          >
            {error}
          </div>
        )}

        <div className="flex max-h-[420px] min-h-[240px] flex-1 flex-col gap-3 overflow-y-auto overscroll-contain p-5">
          {hasMore && (
            <button
              type="button"
              onClick={handleLoadOlder}
              disabled={loadingOlder}
              className="ss-btn-ghost mx-auto text-xs"
            >
              {loadingOlder && <Spinner />}
              Load older messages
            </button>
          )}

          {loading ? (
            <div className="space-y-3" aria-busy="true">
              <div className="h-10 w-2/3 animate-pulse rounded-2xl bg-line/50 motion-reduce:animate-none" />
              <div className="ml-auto h-10 w-1/2 animate-pulse rounded-2xl bg-line/50 motion-reduce:animate-none" />
              <span className="sr-only">Loading chat history…</span>
            </div>
          ) : messages.length === 0 ? (
            <div className="m-auto max-w-xs text-center">
              <p className="font-display text-lg font-semibold">Start the conversation</p>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                Agree on what to cover, where to meet, and how to share notes.
              </p>
            </div>
          ) : (
            messages.map((message) => {
              const mine = message.sender.id === currentUser.id;
              return (
                <div key={message.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                      mine
                        ? 'rounded-br-md bg-cobalt text-white dark:text-canvas'
                        : 'rounded-bl-md border border-line bg-canvas text-ink'
                    }`}
                  >
                    <p className="whitespace-pre-wrap break-words">{message.body}</p>
                    <p className={`mt-1 text-[10px] ${mine ? 'opacity-70' : 'text-muted'}`}>
                      {formatMessageTime(message.createdAt)}
                    </p>
                  </div>
                </div>
              );
            })
          )}

          {lastOwnSeen && <p className="-mt-1 text-right text-[10px] text-muted">Seen</p>}
          {otherTyping && (
            <p className="text-xs italic text-muted">{other?.name || 'They'} is typing…</p>
          )}
          <div ref={bottomRef} />
        </div>

        {isActive && (
          <form onSubmit={handleSend} className="border-t border-line p-4">
            {sendError && (
              <p role="alert" className="mb-2 text-xs font-medium text-danger">
                {sendError}
              </p>
            )}
            <div className="flex items-center gap-2">
              <label htmlFor={`chat-message-${swap.id}`} className="sr-only">
                Message
              </label>
              <input
                id={`chat-message-${swap.id}`}
                type="text"
                value={input}
                onChange={handleInputChange}
                maxLength={1000}
                className="ss-input"
                placeholder={chatErrorCode ? 'Chat unavailable' : 'Write a message…'}
                disabled={inputDisabled}
                autoComplete="off"
              />
              <button
                type="submit"
                disabled={inputDisabled || !input.trim()}
                className="ss-btn-primary shrink-0 px-4 py-2.5"
              >
                {sending && <Spinner />}
                Send
              </button>
            </div>
          </form>
        )}
      </section>

      {reportOpen && (
        <ReportDialog targetUser={other} swapId={swap.id} onClose={() => setReportOpen(false)} />
      )}
    </>
  );
}
