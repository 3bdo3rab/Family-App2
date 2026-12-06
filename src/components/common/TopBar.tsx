import React, { useState } from 'react';
import { UserProfile } from '../../types';
import {
  Bell,
  Users,
  Settings,
  Cloud,
  UserPen,
  LogOut,
  Home,
  CheckCircle2
} from 'lucide-react';
import { getDisplayDateParts, useDisplayPrefs } from '../../utils/formatPrefs';

interface TopBarProps {
  activeUser: UserProfile;
  authEmail?: string | null;
  workspaceName?: string | null;
  cloudConnected?: boolean;
  onEditMyProfile: () => void;
  onOpenFamilyPage: () => void;
  onOpenSettings: () => void;
  onOpenCloudSync?: () => void;
  onSignOutCloud?: () => void;
  notificationCount: number;
  onOpenNotifications: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeUser,
  authEmail = null,
  workspaceName = null,
  cloudConnected = false,
  onEditMyProfile,
  onOpenFamilyPage,
  onOpenSettings,
  onOpenCloudSync,
  onSignOutCloud,
  notificationCount,
  onOpenNotifications
}) => {
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const { numeralStyle, dateDisplayMode, hijriAdjustment } = useDisplayPrefs();

  const dateParts = getDisplayDateParts(new Date(), {
    mode: dateDisplayMode,
    includeWeekday: true,
    hijriAdjustment,
    numeralStyle
  });

  const isPlaceholderProfile =
    activeUser.id === 'usr-default' || activeUser.name === 'حساب العيلة';

  const getGreeting = () => {
    const hour = new Date().getHours();
    const timeOfDay = hour >= 5 && hour < 14 ? 'صباح الخير' : 'مساء الخير';
    if (isPlaceholderProfile) {
      return `${timeOfDay} يا عيلتنا`;
    }
    return `${timeOfDay} يا ${activeUser.name.split(' ')[0]}`;
  };

  return (
    <header className="relative mb-4 sm:mb-5 flex items-center justify-between gap-2 rounded-[18px] border-3 border-white bg-gradient-to-r from-[#1f6fe0] via-[#2f7fe8] to-[#1553b8] px-3 py-1.5 sm:px-4 sm:py-2 shadow-[0_4px_0_#1553b8,0_8px_16px_rgba(31,111,224,0.18),inset_0_2px_0_rgba(255,255,255,0.35)] text-white">
      {/* Welcome Title & Date */}
      <div className="flex flex-col min-w-0">
        <small className="text-xs text-blue-100 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-bold truncate">
          {dateDisplayMode === 'gregorian' && (
            <span className="inline-flex items-center gap-1 truncate">
              <span>📅</span> {dateParts.gregorian}
            </span>
          )}
          {dateDisplayMode === 'hijri' && (
            <span className="inline-flex items-center gap-1 truncate">
              <span>🌙</span> {dateParts.hijri}
            </span>
          )}
          {dateDisplayMode === 'both' && (
            <>
              <span className="inline-flex items-center gap-1">
                <span>📅</span> {dateParts.gregorian}
              </span>
              <span className="text-blue-200/70">•</span>
              <span className="inline-flex items-center gap-1 text-amber-200">
                <span>🌙</span> {dateParts.hijri}
              </span>
            </>
          )}
        </small>
        <h1 className="mt-0.5 text-lg sm:text-2xl font-black tracking-tight drop-shadow-sm flex items-center gap-1.5 truncate">
          <span className="truncate">{getGreeting()}</span>
          <span className="shrink-0">☀️</span>
        </h1>
      </div>

      {/* Compact Essential Actions Only: Notifications, Settings, My Account */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {/* Notifications */}
        <button
          type="button"
          onClick={onOpenNotifications}
          aria-label="تنبيهات"
          title="مواعيد وتنبيهات اليوم"
          className="relative flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border-2 border-white/30 bg-gradient-to-b from-[#5fdc7f] to-[#2fa84f] text-white shadow-[0_3px_0_#1f7c38,inset_0_2px_0_rgba(255,255,255,0.35)] transition active:translate-y-0.5 active:shadow-none"
        >
          <Bell className="h-4 w-4" />
          {notificationCount > 0 && (
            <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-red-600 text-[10px] font-black text-white border-2 border-white">
              {notificationCount}
            </span>
          )}
        </button>

        {/* Settings */}
        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="الإعدادات"
          title="إعدادات التطبيق والعائلة"
          className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border-2 border-white/35 bg-gradient-to-b from-slate-100 to-slate-200 text-slate-800 shadow-[0_3px_0_#475569,inset_0_2px_0_rgba(255,255,255,0.8)] transition hover:brightness-105 active:translate-y-0.5 active:shadow-none"
        >
          <Settings className="h-4 w-4 sm:h-5 sm:w-5 text-slate-700 transition-transform duration-300 hover:rotate-45" />
        </button>

        {/* Single-Identity Personal Account Card Trigger (No manual switching to other people's accounts) */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowProfileMenu(!showProfileMenu)}
            aria-label="حسابي وبيت العيلة"
            className="relative flex items-center gap-2 rounded-full border-2 border-blue-200/80 bg-white p-0.5 sm:py-1 sm:pr-1.5 sm:pl-3 text-slate-800 shadow-sm transition hover:shadow-md active:scale-95"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-100 text-lg border border-amber-300 shadow-inner">
              {activeUser.avatar}
            </div>
            {cloudConnected && (
              <span
                title="متصل ببيت العيلة"
                className="absolute -top-0.5 -right-0.5 h-3 w-3 rounded-full bg-emerald-400 border-2 border-white"
              />
            )}
            <div className="text-right leading-none hidden sm:block">
              <b className="block text-xs font-extrabold text-[#1f6fe0]">
                {isPlaceholderProfile ? 'حسابي' : activeUser.name.split(' ')[0]}
              </b>
              <span className="text-[10px] text-slate-500 font-bold">
                {isPlaceholderProfile ? 'اضغط للإعداد' : activeUser.role}
              </span>
            </div>
          </button>

          {/* Personal Account & Family Workspace Card */}
          {showProfileMenu && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setShowProfileMenu(false)}
              />
              <div className="absolute left-0 mt-2 z-50 w-72 rounded-2xl border-2 border-amber-200 bg-[#fffaf0] p-3.5 text-slate-800 shadow-2xl space-y-3">
                {/* Identity Summary */}
                <div className="flex items-center gap-3 border-b border-amber-200/70 pb-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-tr from-amber-200 to-amber-100 text-2xl border-2 border-white shadow-sm">
                    {activeUser.avatar}
                  </div>
                  <div className="min-w-0 flex-1 text-right">
                    <div className="text-sm font-black text-slate-800 truncate">
                      {isPlaceholderProfile ? 'أكمل بطاقتك الشخصية' : activeUser.name}
                    </div>
                    <div className="text-xs font-bold text-[#1553b8]">
                      {isPlaceholderProfile ? 'لم يُسجَّل اسمك بعد' : `${activeUser.role} · حسابك على هذا الجوال`}
                    </div>
                    {authEmail && (
                      <div className="text-[11px] font-bold text-slate-400 truncate mt-0.5" dir="ltr">
                        {authEmail}
                      </div>
                    )}
                  </div>
                </div>

                {/* Connected Family Home Status */}
                <div
                  className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-bold ${
                    cloudConnected
                      ? 'border-emerald-200 bg-emerald-50/80 text-emerald-900'
                      : 'border-amber-200 bg-white text-slate-600'
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    {cloudConnected ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    ) : (
                      <Home className="h-4 w-4 text-amber-600 shrink-0" />
                    )}
                    <span className="truncate">
                      {cloudConnected ? workspaceName || 'بيت العيلة متصل' : 'وضع محلي (بدون مزامنة بعد)'}
                    </span>
                  </div>
                </div>

                {/* Actions */}
                <div className="space-y-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setShowProfileMenu(false);
                      onEditMyProfile();
                    }}
                    className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-blue-200 bg-white py-2 text-xs font-black text-[#1553b8] hover:bg-blue-50 transition"
                  >
                    <UserPen className="h-3.5 w-3.5" />
                    <span>{isPlaceholderProfile ? 'إعداد ملفي الشخصي (أب / أم)' : 'تعديل ملفي الشخصي'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setShowProfileMenu(false);
                      onOpenFamilyPage();
                    }}
                    className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50/70 py-2 text-xs font-black text-amber-900 hover:bg-amber-100/70 transition"
                  >
                    <Users className="h-3.5 w-3.5" />
                    <span>أفراد العيلة وأكواد الدعوة</span>
                  </button>

                  {onOpenCloudSync && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowProfileMenu(false);
                        onOpenCloudSync();
                      }}
                      className={`w-full flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-black transition ${
                        cloudConnected
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                          : 'border-sky-300 bg-sky-50 text-[#1553b8] hover:bg-sky-100'
                      }`}
                    >
                      <Cloud className="h-3.5 w-3.5" />
                      <span>{cloudConnected ? 'إدارة المزامنة ودعوة العيلة' : 'تسجيل الدخول وربط جوالات العيلة'}</span>
                    </button>
                  )}

                  {authEmail && onSignOutCloud && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowProfileMenu(false);
                        onSignOutCloud();
                      }}
                      className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50/70 py-2 text-xs font-black text-rose-700 hover:bg-rose-100 transition"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>تسجيل الخروج من Google</span>
                    </button>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
};
