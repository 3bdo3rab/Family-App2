import React, { useMemo, useState } from 'react';
import { HealthEvent, MentionNotification, MentionSourceType, UserProfile } from '../../types';
import {
  Bell,
  BellRing,
  CheckCheck,
  Trash2,
  X,
  Calendar,
  AtSign,
  Sparkles,
  ShoppingCart,
  Bookmark,
  MessageCircle,
  UtensilsCrossed
} from 'lucide-react';

interface NotificationsModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeUser: UserProfile;
  notifications: MentionNotification[];
  todayEvents: HealthEvent[];
  onOpenNotification: (notification: MentionNotification) => void;
  onMarkAllRead: () => void;
  onDeleteNotification: (id: string) => void;
  onClearAllNotifications: () => void;
  onGoToCalendar: () => void;
}

const sourceMeta: Record<
  MentionSourceType,
  { label: string; icon: React.ReactNode; badgeClass: string }
> = {
  memory: {
    label: 'ذكرى',
    icon: <Sparkles className="h-3.5 w-3.5" />,
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-200'
  },
  event: {
    label: 'موعد',
    icon: <Calendar className="h-3.5 w-3.5" />,
    badgeClass: 'bg-blue-100 text-blue-800 border-blue-200'
  },
  saved: {
    label: 'محفوظة',
    icon: <Bookmark className="h-3.5 w-3.5" />,
    badgeClass: 'bg-purple-100 text-purple-800 border-purple-200'
  },
  shopping: {
    label: 'قائمة التسوق',
    icon: <ShoppingCart className="h-3.5 w-3.5" />,
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200'
  },
  recipe: {
    label: 'طبخة',
    icon: <UtensilsCrossed className="h-3.5 w-3.5" />,
    badgeClass: 'bg-orange-100 text-orange-800 border-orange-200'
  },
  chat: {
    label: 'محادثة',
    icon: <MessageCircle className="h-3.5 w-3.5" />,
    badgeClass: 'bg-teal-100 text-teal-800 border-teal-200'
  }
};

export function isNotificationForUser(notification: MentionNotification, userName: string): boolean {
  const target = notification.targetMember.trim();
  const cleanUser = userName.trim();
  if (target === 'كل العيلة' || target === 'كل_العيلة') return true;
  if (!cleanUser) return false;
  return target === cleanUser || cleanUser.startsWith(target) || target.startsWith(cleanUser.split(' ')[0]);
}

export const NotificationsModal: React.FC<NotificationsModalProps> = ({
  isOpen,
  onClose,
  activeUser,
  notifications,
  todayEvents,
  onOpenNotification,
  onMarkAllRead,
  onDeleteNotification,
  onClearAllNotifications,
  onGoToCalendar
}) => {
  const [tab, setTab] = useState<'mine' | 'all' | 'today'>('mine');

  const myNotifications = useMemo(
    () => notifications.filter((n) => isNotificationForUser(n, activeUser.name)),
    [notifications, activeUser.name]
  );

  const unreadMineCount = myNotifications.filter((n) => !n.read).length;

  if (!isOpen) return null;

  const listToRender = tab === 'mine' ? myNotifications : notifications;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-lg max-h-[88vh] flex flex-col overflow-hidden rounded-[28px] border-4 border-white bg-[#fffaf0] shadow-2xl text-right"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b-2 border-amber-200/80 bg-gradient-to-l from-[#e8f2ff] via-[#fffaf0] to-[#fff4db] p-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-b from-[#5fdc7f] to-[#2fa84f] text-white shadow-sm border-2 border-white">
              <BellRing className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-lg font-black text-[#1553b8]">
                إشعارات التاغ والتنبيهات
              </h3>
              <p className="text-[11px] font-bold text-slate-500">
                الحساب الحالي: {activeUser.avatar} {activeUser.name}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-200 bg-white text-slate-500 hover:text-slate-800 transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Sub Tabs */}
        <div className="flex items-center gap-1.5 border-b border-amber-200/70 bg-white/80 px-4 py-2.5">
          <button
            type="button"
            onClick={() => setTab('mine')}
            className={`flex-1 rounded-xl py-2 px-2 text-xs font-black transition flex items-center justify-center gap-1.5 ${
              tab === 'mine'
                ? 'bg-[#1f6fe0] text-white shadow-xs'
                : 'bg-amber-50/70 text-slate-600 hover:bg-amber-100'
            }`}
          >
            <AtSign className="h-3.5 w-3.5" />
            <span>إشعاراتي</span>
            {unreadMineCount > 0 && (
              <span
                className={`rounded-full px-1.5 py-0.2 text-[10px] font-black ${
                  tab === 'mine' ? 'bg-white text-[#1f6fe0]' : 'bg-red-500 text-white'
                }`}
              >
                {unreadMineCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setTab('all')}
            className={`flex-1 rounded-xl py-2 px-2 text-xs font-black transition flex items-center justify-center gap-1.5 ${
              tab === 'all'
                ? 'bg-[#1f6fe0] text-white shadow-xs'
                : 'bg-amber-50/70 text-slate-600 hover:bg-amber-100'
            }`}
          >
            <Bell className="h-3.5 w-3.5" />
            <span>كل التاغات ({notifications.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('today')}
            className={`flex-1 rounded-xl py-2 px-2 text-xs font-black transition flex items-center justify-center gap-1.5 ${
              tab === 'today'
                ? 'bg-[#1f6fe0] text-white shadow-xs'
                : 'bg-amber-50/70 text-slate-600 hover:bg-amber-100'
            }`}
          >
            <Calendar className="h-3.5 w-3.5" />
            <span>مواعيد اليوم ({todayEvents.length})</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {tab === 'today' ? (
            todayEvents.length === 0 ? (
              <div className="py-10 text-center space-y-2">
                <div className="text-4xl">📅</div>
                <p className="text-xs font-bold text-slate-500">لا توجد مواعيد مسجلة لليوم</p>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onGoToCalendar();
                  }}
                  className="toy-btn toy-btn-blue text-xs py-2 px-4 mt-2"
                >
                  فتح الروزنامة
                </button>
              </div>
            ) : (
              todayEvents.map((evt) => (
                <div
                  key={evt.id}
                  onClick={() => {
                    onClose();
                    onGoToCalendar();
                  }}
                  className="cursor-pointer rounded-2xl border-2 border-blue-200/80 bg-white p-3.5 hover:border-blue-400 transition"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-black text-[#1553b8]">{evt.title}</span>
                    {evt.time && (
                      <span className="rounded-lg bg-blue-50 px-2 py-0.5 text-[10px] font-black text-blue-700 tabular-nums">
                        ⏰ {evt.time}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 text-[11px] font-bold text-slate-500">
                    👤 {evt.child} {evt.notes ? `· ${evt.notes}` : ''}
                  </div>
                </div>
              ))
            )
          ) : listToRender.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <div className="text-4xl">🏷️🔔</div>
              <h4 className="text-sm font-black text-slate-700">
                {tab === 'mine' ? 'لا توجد إشعارات تاغ لك حالياً' : 'لا توجد تاغات بعد'}
              </h4>
              <p className="text-xs font-bold text-slate-400 max-w-xs mx-auto">
                عند إضافة ذكرى، موعد، محفوظة، غرض تسوق أو رسالة محادثة مع تاغ لأي فرد من العائلة سيظهر إشعاره هنا فوراً.
              </p>
            </div>
          ) : (
            listToRender.map((notif) => {
              const meta = sourceMeta[notif.sourceType] || sourceMeta.memory;
              return (
                <div
                  key={notif.id}
                  onClick={() => onOpenNotification(notif)}
                  className={`group cursor-pointer rounded-2xl border-2 p-3.5 transition ${
                    notif.read
                      ? 'border-amber-200/60 bg-white/80 hover:border-blue-300'
                      : 'border-blue-300 bg-gradient-to-l from-blue-50/90 to-amber-50/70 shadow-sm hover:border-blue-500'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border-2 border-white bg-amber-100 text-xl shadow-xs">
                        {notif.fromAvatar || '👤'}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {!notif.read && (
                            <span className="h-2 w-2 rounded-full bg-[#1f6fe0] shrink-0" />
                          )}
                          <span className="text-xs font-black text-slate-800">
                            {notif.fromUser} ذكرك في {meta.label}!
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-black ${meta.badgeClass}`}
                          >
                            {meta.icon}
                            <span>@{notif.targetMember}</span>
                          </span>
                        </div>
                        <p className="mt-1 text-xs font-bold text-[#1553b8] line-clamp-2">
                          «{notif.sourceTitle}»
                        </p>
                        <div className="mt-1.5 flex items-center justify-between text-[10px] font-bold text-slate-400">
                          <span>{notif.createdAt}</span>
                          <span className="text-[#1f6fe0] group-hover:underline">اضغط للفتح ←</span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteNotification(notif.id);
                      }}
                      className="p-1 text-slate-300 hover:text-red-500 transition shrink-0"
                      title="حذف الإشعار"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer Actions */}
        {tab !== 'today' && notifications.length > 0 && (
          <div className="flex items-center justify-between gap-2 border-t border-amber-200/80 bg-white/90 px-4 py-3">
            <button
              type="button"
              onClick={onMarkAllRead}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-50 border border-blue-200 px-3 py-1.5 text-xs font-black text-[#1553b8] hover:bg-blue-100 transition"
            >
              <CheckCheck className="h-4 w-4" />
              <span>تحديد الكل كمقروء</span>
            </button>

            <button
              type="button"
              onClick={onClearAllNotifications}
              className="text-xs font-black text-red-500 hover:underline px-2 py-1"
            >
              مسح السجل
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
