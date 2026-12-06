import React, { useState, useRef, useEffect } from 'react';
import { UserProfile, FamilyMember, ChatMessage } from '../../types';
import { Storage } from '../../data/storage';
import { playMemoryAudio } from '../../utils/audioPlayer';
import { formatCurrentTimeNow } from '../../utils/formatPrefs';
import {
  MessageCircle,
  Send,
  AtSign,
  Mic,
  Square,
  Play,
  Pin,
  Smile,
  X,
  Volume2,
  Sparkles
} from 'lucide-react';

interface ChatPageProps {
  activeUser: UserProfile;
  members: FamilyMember[];
  users: UserProfile[];
  onNotifyMentions?: (taggedNames: string[], messageText: string, messageId: string) => void;
  onShowToast: (msg: string) => void;
}

const COMMON_REACTIONS = ['❤️', '👍', '😂', '🤲', '👏'];
const QUICK_PRESETS = [
  'مساء الخير يا أحلى عيلة ♡',
  'وصلت الحمد لله 🚗',
  'شو طابخين اليوم؟ 🍲',
  'يسلم ايديكن جميعاً 🌸',
  'لا تنسوا الأذكار والورد 🤲'
];

export const ChatPage: React.FC<ChatPageProps> = ({
  activeUser,
  members,
  users,
  onNotifyMentions,
  onShowToast
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>(() => Storage.getChatMessages());
  const [inputText, setInputText] = useState('');
  const [showTagMenu, setShowTagMenu] = useState(false);
  const [showQuickPresets, setShowQuickPresets] = useState(false);
  const [showEmojiPickerForMsgId, setShowEmojiPickerForMsgId] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [playingAudioMsgId, setPlayingAudioMsgId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const timerRef = useRef<number | null>(null);

  // Auto scroll to latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  // Refresh chat messages live when synced from another family phone
  useEffect(() => {
    const onRemoteChat = () => {
      setMessages(Storage.getChatMessages());
    };
    window.addEventListener('family-chat-remote-updated', onRemoteChat);
    return () => window.removeEventListener('family-chat-remote-updated', onRemoteChat);
  }, []);

  // Combined list of mention targets (family members + user profiles)
  const mentionTargets = (() => {
    const map = new Map<string, { id: string; name: string; emoji: string; role: string }>();
    map.set('كل_العيلة', { id: 'all', name: 'كل_العيلة', emoji: '🏡', role: 'الجميع' });
    members.forEach((m) => {
      if (m.name.trim() && !map.has(m.name.trim())) {
        map.set(m.name.trim(), { id: m.id, name: m.name.trim(), emoji: m.emoji, role: m.role || 'فرد' });
      }
    });
    users.forEach((u) => {
      if (u.name.trim() && !map.has(u.name.trim())) {
        map.set(u.name.trim(), { id: u.id, name: u.name.trim(), emoji: u.avatar, role: u.role || 'مستخدم' });
      }
    });
    return Array.from(map.values());
  })();

  // Send text message
  const handleSendMessage = (textToSend?: string, audioData?: string, audioDuration?: string) => {
    const content = (textToSend !== undefined ? textToSend : inputText).trim();
    if (!content && !audioData) return;

    // Detect tagged members in text
    const tagged: string[] = [];
    mentionTargets.forEach((t) => {
      if (content.includes(`@${t.name}`)) {
        tagged.push(t.name === 'كل_العيلة' ? 'كل العيلة' : t.name);
      }
    });

    const timeStr = formatCurrentTimeNow();

    const newMsg: ChatMessage = {
      id: `msg-${Date.now()}`,
      senderId: activeUser.id,
      senderName: activeUser.name,
      senderAvatar: activeUser.avatar,
      senderRole: activeUser.role,
      text: content,
      timestamp: timeStr,
      taggedMembers: tagged.length > 0 ? tagged : undefined,
      audioData,
      audioDuration,
      reactions: {}
    };

    const updated = [...messages, newMsg];
    setMessages(updated);
    Storage.setChatMessages(updated);
    setInputText('');
    setShowTagMenu(false);

    if (tagged.length > 0) {
      if (onNotifyMentions) {
        onNotifyMentions(tagged, content, newMsg.id);
      } else {
        onShowToast(`تم إرسال الرسالة مع تاغ @${tagged.join(' @')}`);
      }
    }
  };

  // Insert mention into input
  const handleInsertMention = (targetName: string) => {
    const mentionStr = `@${targetName} `;
    setInputText((prev) => prev + mentionStr);
    setShowTagMenu(false);
    textareaRef.current?.focus();
  };

  // Toggle Reaction on a message
  const handleToggleReaction = (msgId: string, emoji: string) => {
    const updated = messages.map((m) => {
      if (m.id !== msgId) return m;
      const currentReactions = { ...(m.reactions || {}) };
      const currentUsers = currentReactions[emoji] || [];
      const hasReacted = currentUsers.includes(activeUser.id);

      if (hasReacted) {
        currentReactions[emoji] = currentUsers.filter((id) => id !== activeUser.id);
        if (currentReactions[emoji].length === 0) {
          delete currentReactions[emoji];
        }
      } else {
        currentReactions[emoji] = [...currentUsers, activeUser.id];
      }

      return { ...m, reactions: currentReactions };
    });

    setMessages(updated);
    Storage.setChatMessages(updated);
    setShowEmojiPickerForMsgId(null);
  };

  // Toggle Pin message
  const handleTogglePin = (msgId: string) => {
    const updated = messages.map((m) =>
      m.id === msgId ? { ...m, isPinned: !m.isPinned } : m
    );
    setMessages(updated);
    Storage.setChatMessages(updated);
    const target = updated.find((m) => m.id === msgId);
    onShowToast(target?.isPinned ? '📌 تم تثبيت الإعلان في أعلى المحادثة' : 'تم إلغاء التثبيت');
  };

  // Voice recording simulation
  const handleStartRecording = () => {
    setIsRecording(true);
    setRecordSeconds(0);
    timerRef.current = window.setInterval(() => {
      setRecordSeconds((s) => s + 1);
    }, 1000);
  };

  const handleStopAndSendVoice = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    setIsRecording(false);
    const durationStr = `0:0${Math.max(3, recordSeconds)}`;
    handleSendMessage('🎙️ تسجيل صوتي من العيلة', 'synth-baby-word', durationStr);
    onShowToast('تم إرسال التسجيل الصوتي ♡');
  };

  const handleCancelRecording = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    setIsRecording(false);
    setRecordSeconds(0);
  };

  // Play audio in message
  const handlePlayVoice = (msg: ChatMessage) => {
    if (!msg.audioData) return;
    setPlayingAudioMsgId(msg.id);
    playMemoryAudio(msg.audioData, () => {
      setPlayingAudioMsgId(null);
    });
  };

  // Parse text and format @ tags with colorful badges
  const renderFormattedText = (text: string) => {
    if (!text) return null;
    const parts = text.split(/(@[\w\u0621-\u064A]+)/g);
    return parts.map((part, idx) => {
      if (part.startsWith('@')) {
        const cleanName = part.slice(1);
        return (
          <span
            key={idx}
            className="inline-flex items-center gap-0.5 rounded-lg bg-blue-100/90 text-[#1553b8] px-1.5 py-0.5 font-black text-xs border border-blue-300 mx-0.5 shadow-2xs select-none"
          >
            <span>@</span>{cleanName}
          </span>
        );
      }
      return <span key={idx}>{part}</span>;
    });
  };

  const pinnedMsg = messages.find((m) => m.isPinned);

  return (
    <div className="flex flex-col h-[calc(100vh-165px)] sm:h-[calc(100vh-185px)] max-w-4xl mx-auto rounded-[24px] border-3 border-white bg-[#efe7d6] shadow-[0_10px_28px_rgba(120,95,40,0.12)] overflow-hidden animate-fade-in text-right">
      {/* Top Chat Bar (WhatsApp-style clean header with app royal blue identity) */}
      <div className="bg-gradient-to-l from-[#1f6fe0] to-[#1553b8] text-white px-4 py-2.5 shadow-sm shrink-0">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/20 text-white">
              <MessageCircle className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-black truncate">محادثة العيلة</h2>
              <p className="text-[11px] font-bold text-blue-100 truncate">
                {members.length > 0 ? `${members.length} أفراد في العيلة` : 'دردشة العيلة المباشرة'}
              </p>
            </div>
          </div>

          <div className="flex items-center -space-x-1.5 space-x-reverse shrink-0">
            {members.slice(0, 4).map((m) => (
              <div
                key={m.id}
                title={m.name}
                className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full border-2 border-white bg-amber-100 text-sm shadow-xs"
              >
                {m.photo ? (
                  <img src={m.photo} alt={m.name} className="h-full w-full object-cover" />
                ) : (
                  m.emoji
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Compact Pinned Announcement Bar */}
      {pinnedMsg && (
        <div className="flex items-center justify-between border-b border-amber-200 bg-[#fffaf0] px-3.5 py-1.5 text-xs font-bold text-amber-950 shrink-0">
          <div className="flex items-center gap-1.5 min-w-0 flex-1">
            <Pin className="h-3.5 w-3.5 text-[#1f6fe0] shrink-0" />
            <span className="truncate">{pinnedMsg.text}</span>
          </div>
          <button
            onClick={() => handleTogglePin(pinnedMsg.id)}
            className="text-[10px] font-black text-slate-400 hover:text-slate-700 shrink-0 mr-2"
          >
            إلغاء
          </button>
        </div>
      )}

      {/* Messages Scroll Area (WhatsApp-like warm paper canvas) */}
      <div className="flex-1 overflow-y-auto px-3 py-3 sm:px-4 space-y-2.5 bg-[#f3ead6]">
        {messages.map((msg) => {
          const isMe = msg.senderId === activeUser.id;
          const isPlayingThis = playingAudioMsgId === msg.id;

          return (
            <div
              key={msg.id}
              className={`flex flex-col ${isMe ? 'items-start' : 'items-end'}`}
            >
              <div
                onClick={() =>
                  setShowEmojiPickerForMsgId(showEmojiPickerForMsgId === msg.id ? null : msg.id)
                }
                className={`relative max-w-[82%] sm:max-w-[72%] rounded-2xl px-3.5 py-2 shadow-xs text-sm leading-relaxed cursor-pointer ${
                  isMe
                    ? 'rounded-tr-xs bg-[#dbeafe] text-slate-900 border border-blue-200/80'
                    : 'rounded-tl-xs bg-white text-slate-800 border border-[#e9dec4]'
                }`}
              >
                {/* Sender Name (only for others, clean like WhatsApp group) */}
                {!isMe && (
                  <div className="mb-0.5 flex items-center gap-1 text-[11px] font-black text-[#1553b8]">
                    <span>{msg.senderAvatar}</span>
                    <span>{msg.senderName}</span>
                  </div>
                )}

                {/* Audio voice note player if present */}
                {msg.audioData && (
                  <div className="my-1 flex items-center gap-2.5 rounded-xl bg-black/5 px-2.5 py-1.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handlePlayVoice(msg);
                      }}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#1f6fe0] text-white shadow-xs active:scale-95 transition"
                    >
                      {isPlayingThis ? (
                        <Volume2 className="h-4 w-4 animate-pulse" />
                      ) : (
                        <Play className="h-3.5 w-3.5 fill-current ml-0.5" />
                      )}
                    </button>
                    <div className="flex-1 min-w-0">
                      <div className="text-[11px] font-black text-slate-700">رسالة صوتية</div>
                      <div className="text-[10px] font-bold text-slate-500 tabular-nums">
                        {msg.audioDuration || '0:05'}
                      </div>
                    </div>
                  </div>
                )}

                {/* Formatted Text Content + Inline Timestamp */}
                {msg.text && (
                  <div className="font-semibold text-[13.5px] sm:text-sm">
                    {renderFormattedText(msg.text)}
                  </div>
                )}

                <div className="mt-1 flex items-center justify-end gap-1.5 text-[10px] font-bold text-slate-400">
                  {msg.isPinned && <Pin className="h-2.5 w-2.5 text-amber-600" />}
                  <span className="tabular-nums">{msg.timestamp}</span>
                </div>

                {/* Reaction Pills on Bubble */}
                {msg.reactions && Object.keys(msg.reactions).length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1 pt-1 border-t border-black/5">
                    {Object.entries(msg.reactions).map(([emoji, userIds]) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleReaction(msg.id, emoji);
                        }}
                        className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold transition ${
                          userIds.includes(activeUser.id)
                            ? 'bg-blue-100 text-[#1553b8] border border-blue-300'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        <span>{emoji}</span>
                        <span className="text-[10px] tabular-nums font-black">{userIds.length}</span>
                      </button>
                    ))}
                  </div>
                )}

                {/* Touch-friendly Reaction & Pin Popup */}
                {showEmojiPickerForMsgId === msg.id && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="mt-1.5 flex items-center gap-1 rounded-2xl border border-amber-200 bg-[#fffaf0] p-1 shadow-md animate-fade-in"
                  >
                    {COMMON_REACTIONS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => handleToggleReaction(msg.id, emoji)}
                        className="flex h-7 w-7 items-center justify-center rounded-xl text-sm hover:bg-amber-100 transition active:scale-125"
                      >
                        {emoji}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        handleTogglePin(msg.id);
                        setShowEmojiPickerForMsgId(null);
                      }}
                      title={msg.isPinned ? 'إلغاء التثبيت' : 'تثبيت'}
                      className={`flex h-7 w-7 items-center justify-center rounded-xl text-slate-500 hover:bg-amber-100 ${
                        msg.isPinned ? 'text-amber-600' : ''
                      }`}
                    >
                      <Pin className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      {/* Optional Quick Family Responses Drawer */}
      {showQuickPresets && (
        <div className="border-t border-amber-200/80 bg-[#fffaf0] px-3 py-2 overflow-x-auto shrink-0">
          <div className="flex items-center gap-1.5 text-xs whitespace-nowrap">
            {QUICK_PRESETS.map((preset, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  handleSendMessage(preset);
                  setShowQuickPresets(false);
                }}
                className="rounded-full border border-amber-200 bg-white px-3 py-1 text-slate-700 font-bold hover:bg-amber-50 transition active:scale-95"
              >
                {preset}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Mention Tag Popup Menu */}
      {showTagMenu && (
        <div className="border-t border-blue-200 bg-blue-50/95 p-2.5 shrink-0">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[11px] font-black text-blue-900">اختر فرداً للتاج (@):</span>
            <button
              type="button"
              onClick={() => setShowTagMenu(false)}
              className="text-slate-400 hover:text-slate-600"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {mentionTargets.map((target) => (
              <button
                key={target.id}
                type="button"
                onClick={() => handleInsertMention(target.name)}
                className="flex items-center gap-1 rounded-full border border-blue-200 bg-white px-2.5 py-1 text-[11px] font-black text-[#1553b8] hover:bg-blue-100 active:scale-95 transition"
              >
                <span>{target.emoji}</span>
                <span>@{target.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* WhatsApp-style Bottom Composer Bar */}
      <div className="bg-[#efe7d6] px-2.5 py-2 shrink-0">
        {isRecording ? (
          <div className="flex items-center justify-between rounded-full border border-red-300 bg-red-50 px-3.5 py-2 animate-pulse">
            <div className="flex items-center gap-2 text-red-600 font-black text-xs">
              <span className="h-2.5 w-2.5 rounded-full bg-red-600" />
              <span>تسجيل صوتي...</span>
              <span className="tabular-nums text-xs font-black">0:0{recordSeconds}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCancelRecording}
                className="rounded-full border border-red-200 bg-white px-3 py-1 text-[11px] font-black text-red-700"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleStopAndSendVoice}
                className="flex items-center gap-1 rounded-full bg-red-600 px-3.5 py-1 text-[11px] font-black text-white shadow-sm"
              >
                <Square className="h-3 w-3 fill-current" />
                <span>إرسال</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            {/* Pill Input Container */}
            <div className="flex flex-1 items-center gap-1 rounded-full border border-[#e2d6bc] bg-white px-2.5 py-1 shadow-xs">
              <button
                type="button"
                onClick={() => {
                  setShowQuickPresets((v) => !v);
                  setShowTagMenu(false);
                }}
                title="ردود سريعة"
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition ${
                  showQuickPresets ? 'bg-amber-100 text-amber-700' : 'text-slate-400 hover:text-amber-600'
                }`}
              >
                <Sparkles className="h-4 w-4" />
              </button>

              <textarea
                ref={textareaRef}
                rows={1}
                value={inputText}
                onChange={(e) => {
                  setInputText(e.target.value);
                  if (e.target.value.endsWith('@')) {
                    setShowTagMenu(true);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSendMessage();
                  }
                }}
                placeholder="اكتب رسالة..."
                className="flex-1 resize-none bg-transparent py-1.5 text-xs sm:text-sm font-semibold text-slate-800 placeholder:text-slate-400 focus:outline-none"
              />

              <button
                type="button"
                onClick={() => {
                  setShowTagMenu((v) => !v);
                  setShowQuickPresets(false);
                }}
                title="إضافة تاغ (@)"
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition ${
                  showTagMenu ? 'bg-blue-100 text-[#1553b8]' : 'text-slate-400 hover:text-[#1553b8]'
                }`}
              >
                <AtSign className="h-4 w-4" />
              </button>
            </div>

            {/* Smart WhatsApp-style Mic OR Send Circle Button */}
            {inputText.trim() ? (
              <button
                type="button"
                onClick={() => handleSendMessage()}
                aria-label="إرسال"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#1f6fe0] text-white shadow-md transition hover:bg-[#1553b8] active:scale-95"
              >
                <Send className="h-5 w-5 ml-0.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStartRecording}
                aria-label="تسجيل رسالة صوتية"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#1f6fe0] text-white shadow-md transition hover:bg-[#1553b8] active:scale-95"
              >
                <Mic className="h-5 w-5" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
