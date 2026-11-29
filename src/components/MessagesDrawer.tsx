import React, { useEffect, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowLeft,
  MessageSquare,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  DeviceItem,
  InquiryMessage,
  InquiryThread,
  VALIDATION_LIMITS,
} from '../types/marketplace';
import {
  buildInquiryThreadId,
  getTimestampMillis,
  sendSafeInquiryMessage,
  subscribeToThreadMessages,
} from '../services/marketplaceService';
import { formatCurrency } from '../utils/imageCompress';
import { DeviceImage } from './DeviceImage';

interface MessagesDrawerProps {
  isOpen: boolean;
  user: User | null;
  threads: InquiryThread[];
  devices: DeviceItem[];
  initialDeviceTarget: DeviceItem | null;
  initialThreadId: string | null;
  onClose: () => void;
  onSignInRequest: () => void;
  onOpenDevice: (deviceId: string) => void;
  onMessageSent?: (msg: string) => void;
}

const QUICK_PROMPTS = [
  'Is this device still available to buy?',
  'Can you confirm physical condition and accessories included?',
  'Are you open to a pickup or insured delivery timeline?',
];

export const MessagesDrawer: React.FC<MessagesDrawerProps> = ({
  isOpen,
  user,
  threads,
  devices,
  initialDeviceTarget,
  initialThreadId,
  onClose,
  onSignInRequest,
  onOpenDevice,
  onMessageSent,
}) => {
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);
  const [draftDevice, setDraftDevice] = useState<DeviceItem | null>(null);
  const [messages, setMessages] = useState<InquiryMessage[]>([]);
  const [messageText, setMessageText] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);

    if (initialThreadId) {
      setSelectedThreadId(initialThreadId);
      setDraftDevice(null);
      return;
    }

    if (initialDeviceTarget && user) {
      const predictedId = buildInquiryThreadId(initialDeviceTarget.id, user.uid);
      const existing = threads.find((t) => t.id === predictedId);
      if (existing) {
        setSelectedThreadId(existing.id);
        setDraftDevice(null);
      } else {
        setSelectedThreadId(null);
        setDraftDevice(initialDeviceTarget);
      }
      return;
    }

    if (!selectedThreadId && threads.length > 0 && !draftDevice) {
      setSelectedThreadId(threads[0].id);
    }
  }, [isOpen, initialDeviceTarget, initialThreadId, user, threads]);

  const activeThread = threads.find((t) => t.id === selectedThreadId) || null;

  useEffect(() => {
    if (!isOpen || !user || !activeThread) {
      setMessages([]);
      return;
    }
    const roleField = activeThread.buyerId === user.uid ? 'buyerId' : 'sellerId';
    const unsub = subscribeToThreadMessages(activeThread.id, roleField, user.uid, setMessages);
    return () => unsub();
  }, [isOpen, user, activeThread?.id]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  if (!isOpen) return null;

  const targetDevice =
    draftDevice ||
    (activeThread ? devices.find((d) => d.id === activeThread.deviceId) || null : null);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onSignInRequest();
      return;
    }
    const trimmed = messageText.trim();
    if (!trimmed) return;

    const devicePayload = targetDevice || (activeThread
      ? {
          id: activeThread.deviceId,
          title: activeThread.deviceTitle,
          imageUrl: activeThread.deviceImage,
          originalPrice: activeThread.devicePrice,
          buyPrice: activeThread.devicePrice,
          forSale: activeThread.forSale,
          ownerId: activeThread.sellerId,
          ownerName: activeThread.sellerName,
        }
      : null);

    if (!devicePayload) return;

    const buyerId = activeThread ? activeThread.buyerId : user.uid;
    const buyerName = activeThread
      ? activeThread.buyerName
      : (user.displayName || user.email?.split('@')[0] || 'Verified Buyer').slice(0, 100);

    setSending(true);
    setErrorMsg(null);
    try {
      const threadId = await sendSafeInquiryMessage(user, {
        device: devicePayload,
        buyerId,
        buyerName,
        text: trimmed,
      });
      setMessageText('');
      setDraftDevice(null);
      setSelectedThreadId(threadId);
      onMessageSent?.('Message sent safely.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not send message.');
    } finally {
      setSending(false);
    }
  };

  const renderConversationHeaderTitle = () => {
    if (activeThread && user) {
      const counterpart =
        activeThread.buyerId === user.uid
          ? `Seller: ${activeThread.sellerName}`
          : `Buyer: ${activeThread.buyerName}`;
      return {
        title: activeThread.deviceTitle,
        subtitle: counterpart,
        image: activeThread.deviceImage,
        price: activeThread.devicePrice,
        deviceId: activeThread.deviceId,
      };
    }
    if (draftDevice) {
      const price =
        draftDevice.forSale && draftDevice.buyPrice > 0
          ? draftDevice.buyPrice
          : draftDevice.originalPrice;
      return {
        title: draftDevice.title,
        subtitle: `Seller: ${draftDevice.ownerName}`,
        image: draftDevice.imageUrl,
        price,
        deviceId: draftDevice.id,
      };
    }
    return null;
  };

  const activeHeader = renderConversationHeaderTitle();

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-zinc-950/50 backdrop-blur-[2px]">
      <div
        className="w-full max-w-2xl bg-white h-full flex flex-col border-l border-zinc-200 shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-label="Safe Buyer & Seller Messages"
      >
        {/* Top Bar */}
        <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-blue-700" />
            <h2 className="font-display text-base font-bold text-zinc-900">
              Safe Direct Messages ({threads.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close messages"
            className="p-2 text-zinc-500 hover:text-zinc-900 rounded-lg hover:bg-zinc-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Privacy Assurance Row */}
        <div className="px-6 py-2.5 bg-[#F7F7F5] border-b border-zinc-200 flex items-center gap-2 text-xs text-zinc-600">
          <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>
            Private 1-on-1 chat. Personal email, phone number, and home address are never shared with other users.
          </span>
        </div>

        {!user ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <div className="w-12 h-12 rounded-xl bg-[#EFEFEA] border border-zinc-200 flex items-center justify-center mb-4 text-zinc-700">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <p className="text-base font-semibold text-zinc-900 mb-2">
              Sign in to message sellers safely
            </p>
            <p className="text-xs text-zinc-500 max-w-sm leading-relaxed mb-6">
              Authenticate with Google so only you and the device owner can read or send messages in your inquiry thread.
            </p>
            <button
              type="button"
              onClick={onSignInRequest}
              className="px-5 py-2.5 bg-blue-700 text-white text-sm font-semibold rounded-lg hover:bg-blue-800 cursor-pointer"
            >
              Sign In with Google
            </button>
          </div>
        ) : (
          <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12">
            {/* Left Sidebar: Thread List */}
            <div
              className={`md:col-span-5 border-b md:border-b-0 md:border-r border-zinc-200 overflow-y-auto ${
                activeHeader ? 'hidden md:block' : 'block'
              }`}
            >
              {threads.length === 0 && !draftDevice ? (
                <div className="p-6 text-center">
                  <p className="text-sm font-semibold text-zinc-900 mb-1">No conversations yet</p>
                  <p className="text-xs text-zinc-500 leading-relaxed">
                    Open any uploaded device in the catalog and click &ldquo;Contact Seller Safely&rdquo; to ask questions before buying.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-zinc-200">
                  {threads.map((thread) => {
                    const isBuyer = thread.buyerId === user.uid;
                    const counterpart = isBuyer ? thread.sellerName : thread.buyerName;
                    const isSelected = activeThread?.id === thread.id;
                    const unread = thread.lastSenderId !== user.uid;

                    return (
                      <li key={thread.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setDraftDevice(null);
                            setSelectedThreadId(thread.id);
                          }}
                          className={`w-full text-left p-4 flex gap-3 transition-colors cursor-pointer ${
                            isSelected ? 'bg-blue-50/70' : 'hover:bg-zinc-50'
                          }`}
                        >
                          <div className="w-12 h-12 rounded-lg overflow-hidden bg-[#EFEFEA] border border-zinc-200 shrink-0">
                            <DeviceImage src={thread.deviceImage} alt={thread.deviceTitle} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-500">
                              <span className="truncate font-medium">
                                {isBuyer ? 'Seller' : 'Buyer'}: {counterpart}
                              </span>
                              {unread && (
                                <span className="text-blue-700 font-semibold shrink-0">Reply</span>
                              )}
                            </div>
                            <p className="text-xs font-semibold text-zinc-900 truncate mt-0.5">
                              {thread.deviceTitle}
                            </p>
                            <p className="text-xs text-zinc-500 truncate mt-0.5">
                              {thread.lastSenderId === user.uid ? 'You: ' : ''}
                              {thread.lastMessage}
                            </p>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* Right Pane: Active Chat */}
            <div
              className={`md:col-span-7 flex flex-col min-h-0 ${
                activeHeader ? 'flex' : 'hidden md:flex'
              }`}
            >
              {!activeHeader ? (
                <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
                  <MessageSquare className="w-8 h-8 text-zinc-300 mb-3" />
                  <p className="text-sm font-semibold text-zinc-800">Select a conversation</p>
                  <p className="text-xs text-zinc-500 mt-1 max-w-xs">
                    Choose an inquiry from the left or click &ldquo;Contact Seller Safely&rdquo; on any uploaded device.
                  </p>
                </div>
              ) : (
                <>
                  {/* Active Device Strip */}
                  <div className="px-4 py-3 border-b border-zinc-200 bg-white flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedThreadId(null);
                          setDraftDevice(null);
                        }}
                        aria-label="Back to conversations"
                        className="md:hidden p-1.5 text-zinc-600 hover:text-zinc-900 rounded-md hover:bg-zinc-100 cursor-pointer"
                      >
                        <ArrowLeft className="w-4 h-4" />
                      </button>
                      <div className="w-10 h-10 rounded-md overflow-hidden bg-[#EFEFEA] border border-zinc-200 shrink-0">
                        <DeviceImage src={activeHeader.image} alt={activeHeader.title} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-zinc-900 truncate">
                          {activeHeader.title}
                        </p>
                        <p className="text-[11px] text-zinc-500 truncate">
                          {activeHeader.subtitle} ·{' '}
                          <span className="font-mono tabular-nums">
                            {formatCurrency(activeHeader.price)}
                          </span>
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        onOpenDevice(activeHeader.deviceId);
                        onClose();
                      }}
                      className="px-2.5 py-1.5 text-xs font-medium text-zinc-700 bg-[#F7F7F5] border border-zinc-200 rounded-md hover:bg-zinc-200/70 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      View Device
                    </button>
                  </div>

                  {/* Messages Feed */}
                  <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#F7F7F5]">
                    {draftDevice && messages.length === 0 && (
                      <div className="bg-white border border-zinc-200 rounded-xl p-4 space-y-3">
                        <p className="text-xs font-semibold text-zinc-900">
                          Start a safe inquiry with {draftDevice.ownerName}
                        </p>
                        <p className="text-xs text-zinc-500 leading-relaxed">
                          Ask about hardware condition, warranty, purchase pickup, or rental availability before committing.
                        </p>
                        <div className="flex flex-col gap-1.5">
                          {QUICK_PROMPTS.map((prompt) => (
                            <button
                              key={prompt}
                              type="button"
                              onClick={() => setMessageText(prompt)}
                              className="text-left text-xs text-blue-700 bg-blue-50/70 hover:bg-blue-100/70 border border-blue-200/70 rounded-lg px-3 py-2 transition-colors cursor-pointer"
                            >
                              {prompt}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {messages.map((msg) => {
                      const isMine = msg.senderId === user.uid;
                      const ts = getTimestampMillis(msg.createdAt);
                      const timeStr = ts
                        ? new Date(ts).toLocaleTimeString('en-IN', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : 'Sending...';

                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                        >
                          <div
                            className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                              isMine
                                ? 'bg-zinc-900 text-white'
                                : 'bg-white text-zinc-900 border border-zinc-200'
                            }`}
                          >
                            <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                          </div>
                          <span className="text-[10px] text-zinc-400 mt-1 px-1">
                            {isMine ? 'You' : msg.senderName} · {timeStr}
                          </span>
                        </div>
                      );
                    })}
                    <div ref={endRef} />
                  </div>

                  {/* Composer */}
                  <form
                    onSubmit={handleSend}
                    className="p-3 bg-white border-t border-zinc-200 space-y-2"
                  >
                    {errorMsg && (
                      <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md px-2.5 py-1.5">
                        {errorMsg}
                      </p>
                    )}
                    <div className="flex items-end gap-2">
                      <textarea
                        rows={2}
                        maxLength={VALIDATION_LIMITS.MESSAGE_MAX}
                        value={messageText}
                        onChange={(e) => setMessageText(e.target.value)}
                        placeholder={`Message ${activeHeader.subtitle.replace(/^(Seller|Buyer):\s*/, '')} safely...`}
                        className="flex-1 resize-none px-3 py-2 text-xs bg-[#F7F7F5] border border-zinc-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                      />
                      <button
                        type="submit"
                        disabled={sending || !messageText.trim()}
                        aria-label="Send message"
                        className="px-4 py-2.5 bg-blue-700 text-white text-xs font-semibold rounded-lg hover:bg-blue-800 disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>{sending ? 'Sending' : 'Send'}</span>
                      </button>
                    </div>
                  </form>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
