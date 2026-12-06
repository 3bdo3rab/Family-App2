import React, { useState } from 'react';
import { AppTab } from '../../types';
import {
  Home,
  Sparkles,
  Layers,
  Plus,
  CalendarDays,
  MoonStar,
  LayoutGrid,
  X,
  Users2,
  HeartHandshake,
  Gamepad2,
  MessageCircle,
  Code2,
  Settings
} from 'lucide-react';

interface MobileBottomNavProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onOpenQuickAdd: () => void;
  onOpenSettings?: () => void;
}

const HOUSEHOLD_TABS: AppTab[] = ['أمور_البيت', 'التعليم', 'المصروف', 'الفواتير', 'المطبخ', 'الطبخات', 'الصحة', 'محفوظات'];
const OTHER_TABS: AppTab[] = ['الأقسام', 'العيلة', 'الاقارب', 'ألعابنا', 'هندسة_فلاتر'];

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  onSelectTab,
  onOpenQuickAdd,
  onOpenSettings
}) => {
  const [showOtherModal, setShowOtherModal] = useState(false);

  const isHouseActive = HOUSEHOLD_TABS.includes(activeTab);
  const isOtherActive = OTHER_TABS.includes(activeTab) || showOtherModal;

  const otherSections = [
    {
      id: 'العيلة' as AppTab,
      title: 'أفراد العيلة',
      desc: 'الأسماء، الأعمار، وأعياد الميلاد',
      emoji: '👨‍👩‍👧',
      bgGradient: 'from-pink-400 to-rose-500',
      borderColor: 'border-rose-600',
      badge: 'العائلة',
      badgeColor: 'bg-rose-100 text-rose-900 border-rose-200'
    },
    {
      id: 'الاقارب' as AppTab,
      title: 'الأقارب (صلة الرحم)',
      desc: 'من طرف الأم وطرف الأب والتواصل',
      emoji: '🌸',
      bgGradient: 'from-fuchsia-400 to-pink-600',
      borderColor: 'border-pink-700',
      badge: 'صلة رحم',
      badgeColor: 'bg-pink-100 text-pink-900 border-pink-200'
    },
    {
      id: 'ألعابنا' as AppTab,
      title: 'ألعابنا العائلية',
      desc: 'مسابقات وأسئلة وتحديات العيلة',
      emoji: '🎲',
      bgGradient: 'from-emerald-400 to-green-600',
      borderColor: 'border-green-700',
      badge: 'ترفيه',
      badgeColor: 'bg-emerald-100 text-emerald-900 border-emerald-200'
    },
    {
      id: 'محادثة' as AppTab,
      title: 'محادثة العيلة',
      desc: 'دردشة، صوتيات، وإشارة @ للأفراد',
      emoji: '💬',
      bgGradient: 'from-teal-400 to-emerald-600',
      borderColor: 'border-teal-700',
      badge: 'دردشة',
      badgeColor: 'bg-teal-100 text-teal-900 border-teal-200'
    },
    {
      id: 'هندسة_فلاتر' as AppTab,
      title: 'هندسة فلاتر والنسخ الاحتياطي',
      desc: 'ودجت أندرويد والنسخ الاحتياطي',
      emoji: '⚡',
      bgGradient: 'from-amber-400 to-orange-500',
      borderColor: 'border-orange-600',
      badge: 'تقني',
      badgeColor: 'bg-amber-100 text-amber-900 border-amber-200'
    }
  ];

  const handleSelectOtherItem = (tab: AppTab) => {
    setShowOtherModal(false);
    onSelectTab(tab);
  };

  return (
    <>
      {/* Popup Modal for "أخرى" (Other Sections) */}
      {showOtherModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs p-3 pb-24 sm:pb-4 animate-fade-in"
          onClick={() => setShowOtherModal(false)}
        >
          <div
            className="w-full max-w-md rounded-[28px] border-4 border-white bg-[#fffaf0] p-4 sm:p-5 shadow-[0_20px_50px_rgba(36,48,68,0.35)] text-right"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b-2 border-amber-200/70 pb-3 mb-3.5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-b from-indigo-500 to-indigo-700 text-white shadow-sm">
                  <LayoutGrid className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-display text-base sm:text-lg font-black text-[#1553b8]">
                    أقسام أخرى في الدفتر
                  </h3>
                  <p className="text-[11px] font-bold text-slate-500">
                    اختاري القسم للانتقال المباشر إليه
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowOtherModal(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-200/80 text-slate-600 hover:bg-slate-300 transition"
                aria-label="إغلاق"
              >
                <X className="h-4 w-4 stroke-[2.5]" />
              </button>
            </div>

            {/* Grid of Other Sections */}
            <div className="grid grid-cols-2 gap-2.5">
              {otherSections.map((sec) => {
                const isCurrent = activeTab === sec.id;
                return (
                  <button
                    key={sec.id}
                    onClick={() => handleSelectOtherItem(sec.id)}
                    className={`group flex flex-col items-start justify-between rounded-2xl border-2 p-3 text-right transition active:scale-95 ${
                      isCurrent
                        ? 'border-indigo-500 bg-indigo-50/70 shadow-sm'
                        : 'border-[#e9dec4] bg-white hover:border-indigo-300 hover:bg-indigo-50/30 shadow-xs'
                    }`}
                  >
                    <div className="w-full flex items-center justify-between mb-2">
                      <span
                        className={`flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-b ${sec.bgGradient} text-2xl text-white border-b-3 ${sec.borderColor} shadow-xs group-hover:scale-105 transition-transform`}
                      >
                        {sec.emoji}
                      </span>
                      <span
                        className={`rounded-lg border px-2 py-0.5 text-[10px] font-black ${sec.badgeColor}`}
                      >
                        {sec.badge}
                      </span>
                    </div>
                    <div>
                      <h4 className="font-display text-xs sm:text-sm font-black text-[#1553b8]">
                        {sec.title}
                      </h4>
                      <p className="mt-0.5 text-[10px] font-bold text-slate-500 leading-snug">
                        {sec.desc}
                      </p>
                    </div>
                  </button>
                );
              })}

              {/* Settings Quick Card inside Popup */}
              {onOpenSettings && (
                <button
                  onClick={() => {
                    setShowOtherModal(false);
                    onOpenSettings();
                  }}
                  className="group flex flex-col items-start justify-between rounded-2xl border-2 border-[#e9dec4] bg-white p-3 text-right transition hover:border-blue-300 hover:bg-blue-50/30 active:scale-95 shadow-xs"
                >
                  <div className="w-full flex items-center justify-between mb-2">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-b from-slate-500 to-slate-700 text-2xl text-white border-b-3 border-slate-800 shadow-xs group-hover:scale-105 transition-transform">
                      ⚙️
                    </span>
                    <span className="rounded-lg border border-slate-300 bg-slate-100 px-2 py-0.5 text-[10px] font-black text-slate-800">
                      إعدادات
                    </span>
                  </div>
                  <div>
                    <h4 className="font-display text-xs sm:text-sm font-black text-[#1553b8]">
                      الإعدادات والخط
                    </h4>
                    <p className="mt-0.5 text-[10px] font-bold text-slate-500 leading-snug">
                      حجم الخط، القفل، والنسخ السحابي
                    </p>
                  </div>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <nav className="safe-bottom-nav fixed bottom-0 right-0 left-0 z-40 flex items-center justify-between border-t-3 border-white bg-[#fffdf8]/98 backdrop-blur-md px-1 sm:px-3 shadow-[0_-8px_24px_rgba(120,95,40,0.15)]">
        <div className="mx-auto flex w-full max-w-[720px] items-center justify-between px-0.5">
          {/* 1. الرئيسية (Blue) */}
          <button
            onClick={() => {
              setShowOtherModal(false);
              onSelectTab('الرئيسية');
            }}
            className={`flex flex-1 flex-col items-center justify-center py-1.5 px-0.5 rounded-2xl transition active:scale-95 ${
              activeTab === 'الرئيسية' && !showOtherModal
                ? 'text-blue-600 font-black scale-105 bg-blue-100/80 border border-blue-200 shadow-xs'
                : 'text-blue-500/80 hover:text-blue-700 font-bold hover:bg-blue-50/60'
            }`}
          >
            <Home className="h-6 w-6 sm:h-[26px] sm:w-[26px] stroke-[2.3]" />
            <span className="mt-0.5 text-[11px] sm:text-[13px] whitespace-nowrap font-black">الرئيسية</span>
          </button>

          {/* 2. ذكرياتنا (Purple) */}
          <button
            onClick={() => {
              setShowOtherModal(false);
              onSelectTab('ذكرياتنا');
            }}
            className={`flex flex-1 flex-col items-center justify-center py-1.5 px-0.5 rounded-2xl transition active:scale-95 ${
              activeTab === 'ذكرياتنا' && !showOtherModal
                ? 'text-purple-600 font-black scale-105 bg-purple-100/80 border border-purple-200 shadow-xs'
                : 'text-purple-500/80 hover:text-purple-700 font-bold hover:bg-purple-50/60'
            }`}
          >
            <Sparkles className="h-6 w-6 sm:h-[26px] sm:w-[26px] stroke-[2.3]" />
            <span className="mt-0.5 text-[11px] sm:text-[13px] whitespace-nowrap font-black">ذكرياتنا</span>
          </button>

          {/* 3. أمور البيت (Emerald / Green) - Distinct Layers Icon */}
          <button
            onClick={() => {
              setShowOtherModal(false);
              onSelectTab('أمور_البيت');
            }}
            className={`relative flex flex-1 flex-col items-center justify-center py-1.5 px-0.5 rounded-2xl transition active:scale-95 ${
              isHouseActive && !showOtherModal
                ? 'text-emerald-700 font-black scale-105 bg-emerald-100/85 border border-emerald-300 shadow-xs'
                : 'text-emerald-600/80 hover:text-emerald-800 font-bold hover:bg-emerald-50/60'
            }`}
          >
            <Layers className="h-6 w-6 sm:h-[26px] sm:w-[26px] stroke-[2.3]" />
            <span className="mt-0.5 text-[11px] sm:text-[13px] whitespace-nowrap font-black">أمور البيت</span>
            {isHouseActive && !showOtherModal && (
              <span className="absolute top-1 right-2.5 h-2 w-2 rounded-full bg-emerald-600 ring-2 ring-white" />
            )}
          </button>

          {/* 4. زر الاضافة (Center Floating Big Button - NO TEXT) */}
          <div className="flex flex-1 flex-col items-center justify-center px-0.5">
            <button
              onClick={() => {
                setShowOtherModal(false);
                onOpenQuickAdd();
              }}
              aria-label="إضافة سريعة"
              title="إضافة سريعة"
              className="-mt-5 sm:-mt-6 flex h-[58px] w-[58px] sm:h-[64px] sm:w-[64px] items-center justify-center rounded-[22px] border-3 border-white bg-gradient-to-b from-[#ffd25a] via-[#f7b928] to-[#e6a215] text-amber-950 shadow-[0_5px_0_#c76a14,0_12px_22px_rgba(247,185,40,0.5),inset_0_2px_0_rgba(255,255,255,0.6)] transition hover:brightness-105 hover:scale-105 active:translate-y-1.5 active:shadow-none"
            >
              <Plus className="h-8 w-8 sm:h-9 sm:w-9 stroke-[3.5]" />
            </button>
          </div>

          {/* 5. الروزنامة (Rose / Coral) */}
          <button
            onClick={() => {
              setShowOtherModal(false);
              onSelectTab('الروزنامة');
            }}
            className={`flex flex-1 flex-col items-center justify-center py-1.5 px-0.5 rounded-2xl transition active:scale-95 ${
              activeTab === 'الروزنامة' && !showOtherModal
                ? 'text-rose-600 font-black scale-105 bg-rose-100/80 border border-rose-200 shadow-xs'
                : 'text-rose-500/80 hover:text-rose-700 font-bold hover:bg-rose-50/60'
            }`}
          >
            <CalendarDays className="h-6 w-6 sm:h-[26px] sm:w-[26px] stroke-[2.3]" />
            <span className="mt-0.5 text-[11px] sm:text-[13px] whitespace-nowrap font-black">الروزنامة</span>
          </button>

          {/* 6. اسلاميات (Teal / Turquoise) */}
          <button
            onClick={() => {
              setShowOtherModal(false);
              onSelectTab('إسلاميات');
            }}
            className={`flex flex-1 flex-col items-center justify-center py-1.5 px-0.5 rounded-2xl transition active:scale-95 ${
              activeTab === 'إسلاميات' && !showOtherModal
                ? 'text-teal-700 font-black scale-105 bg-teal-100/85 border border-teal-300 shadow-xs'
                : 'text-teal-600/85 hover:text-teal-800 font-bold hover:bg-teal-50/60'
            }`}
          >
            <MoonStar className="h-6 w-6 sm:h-[26px] sm:w-[26px] stroke-[2.3]" />
            <span className="mt-0.5 text-[11px] sm:text-[13px] whitespace-nowrap font-black">اسلاميات</span>
          </button>

          {/* 7. أخرى (Indigo) - Opens Popup Modal */}
          <button
            onClick={() => setShowOtherModal((prev) => !prev)}
            className={`relative flex flex-1 flex-col items-center justify-center py-1.5 px-0.5 rounded-2xl transition active:scale-95 ${
              isOtherActive
                ? 'text-indigo-600 font-black scale-105 bg-indigo-100/80 border border-indigo-200 shadow-xs'
                : 'text-indigo-500/80 hover:text-indigo-700 font-bold hover:bg-indigo-50/60'
            }`}
          >
            <LayoutGrid className="h-6 w-6 sm:h-[26px] sm:w-[26px] stroke-[2.3]" />
            <span className="mt-0.5 text-[11px] sm:text-[13px] whitespace-nowrap font-black">أخرى</span>
            {isOtherActive && (
              <span className="absolute top-1 right-2.5 h-2 w-2 rounded-full bg-indigo-600 ring-2 ring-white" />
            )}
          </button>
        </div>
      </nav>
    </>
  );
};

