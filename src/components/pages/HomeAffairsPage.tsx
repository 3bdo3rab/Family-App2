import React from 'react';
import { AppTab } from '../../types';
import {
  Wallet,
  ShoppingCart,
  UtensilsCrossed,
  Stethoscope,
  Bookmark,
  CalendarDays,
  Sparkles
} from 'lucide-react';

interface HomeAffairsPageProps {
  onNavigateTab: (tab: AppTab) => void;
}

export const HomeAffairsPage: React.FC<HomeAffairsPageProps> = ({
  onNavigateTab
}) => {
  const sections = [
    {
      id: 'المصروف' as AppTab,
      title: 'المصروف والميزانية',
      desc: 'متابعة المصاريف اليومية، المحافظ، وسقف الميزانية الشهرية',
      emoji: '🪙',
      badge: 'مالية',
      bgGradient: 'from-[#ffd25a] to-[#f7b928]',
      borderColor: 'border-[#c76a14]',
      badgeColor: 'bg-amber-100 text-amber-900 border-amber-300'
    },
    {
      id: 'الفواتير' as AppTab,
      title: 'فواتير البيت والالتزامات',
      desc: 'كهرباء، أمبيرات، إنترنت، إيجار وأقساط مع تسجيل تلقائي بالمصاريف',
      emoji: '💡',
      badge: 'فواتير',
      bgGradient: 'from-[#fbbf24] to-[#ea580c]',
      borderColor: 'border-[#b45309]',
      badgeColor: 'bg-orange-100 text-orange-900 border-orange-300'
    },
    {
      id: 'المطبخ' as AppTab,
      title: 'قائمة التسوق',
      desc: 'قائمة النواقص ومشتريات البيت ويمكن لأي شخص إضافة مفردات لها',
      emoji: '🛒',
      badge: 'تسوق',
      bgGradient: 'from-[#5fdc7f] to-[#2fa84f]',
      borderColor: 'border-[#1f7c38]',
      badgeColor: 'bg-emerald-100 text-emerald-900 border-emerald-300'
    },
    {
      id: 'الطبخات' as AppTab,
      title: 'الطبخات وجدول الأسبوع',
      desc: 'وصفات العيلة، اقتراحات سورية، وجدول طبخات الأسبوع المرتبط بالتسوق',
      emoji: '🍲',
      badge: 'وصفات',
      bgGradient: 'from-[#ff9b4e] to-[#f2892a]',
      borderColor: 'border-[#c76a14]',
      badgeColor: 'bg-orange-100 text-orange-900 border-orange-300'
    },
    {
      id: 'التعليم' as AppTab,
      title: 'الروضة والمدرسة',
      desc: 'بطاقات الأطفال، الفئات (KG1-KG3 والصفوف)، مواعيد الأوتوكار، ويوم البداية',
      emoji: '🚌',
      badge: 'تعليم',
      bgGradient: 'from-[#38bdf8] to-[#0284c7]',
      borderColor: 'border-[#0369a1]',
      badgeColor: 'bg-sky-100 text-sky-900 border-sky-300'
    },
    {
      id: 'الصحة' as AppTab,
      title: 'الصحة ونمو الأطفال',
      desc: 'مواعيد الأطباء، جدول اللقاحات، ومخطط الطول والوزن',
      emoji: '🩺',
      badge: 'صحة',
      bgGradient: 'from-[#ff6b5e] to-[#e5473b]',
      borderColor: 'border-[#b82f26]',
      badgeColor: 'bg-rose-100 text-rose-900 border-rose-300'
    },
    {
      id: 'محفوظات' as AppTab,
      title: 'المحفوظات والوثائق المهمة',
      desc: 'دفتر العائلة، الأوراق الثبوتية، محمية برمز PIN والبصمة',
      emoji: '🔐',
      badge: 'آمن',
      bgGradient: 'from-[#a07cf0] to-[#7a4fd6]',
      borderColor: 'border-[#5a35b0]',
      badgeColor: 'bg-purple-100 text-purple-900 border-purple-300'
    }
  ];

  return (
    <div className="space-y-6 animate-fade-in text-right">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-black text-[#1553b8] flex items-center gap-2">
            <span className="text-2xl">🏡</span>
            أمور البيت والعيلة
          </h2>
          <p className="text-xs font-bold text-[#7b8496]">
            المصروف، فواتير البيت، قائمة التسوق، الطبخات وجدول الأسبوع، الروضة والمدرسة، والصحة
          </p>
        </div>
      </div>

      {/* Main Sections Icon Grid (Exactly like IslamicPage) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 sm:gap-4">
        {sections.map((section) => (
          <button
            key={section.id}
            onClick={() => onNavigateTab(section.id)}
            className="group relative flex flex-col items-start justify-between rounded-[24px] border-4 border-white bg-[#fffaf0] p-4 sm:p-5 text-right shadow-[0_0_0_1px_#e9dec4,0_8px_18px_rgba(120,95,40,0.1)] transition hover:-translate-y-1.5 hover:shadow-xl active:scale-98"
          >
            {/* Top Row: Icon + Badge */}
            <div className="w-full flex items-center justify-between mb-3">
              <div
                className={`flex h-13 w-13 sm:h-14 sm:w-14 items-center justify-center rounded-2xl bg-gradient-to-b ${section.bgGradient} text-3xl sm:text-4xl text-white border-b-4 ${section.borderColor} shadow-sm group-hover:scale-105 transition-transform`}
              >
                {section.emoji}
              </div>
              <span
                className={`rounded-xl border px-2.5 py-0.5 text-[11px] font-black ${section.badgeColor}`}
              >
                {section.badge}
              </span>
            </div>

            {/* Title & Description */}
            <div className="w-full">
              <h3 className="font-display text-base sm:text-lg font-black text-[#1553b8] group-hover:text-blue-700 transition-colors">
                {section.title}
              </h3>
              <p className="mt-1 text-xs text-[#7b8496] font-bold leading-relaxed">
                {section.desc}
              </p>
            </div>

            {/* Bottom Subtle Action Link */}
            <div className="mt-3 w-full pt-2 border-t border-amber-200/50 flex items-center justify-between text-xs font-black text-[#1f6fe0]">
              <span>فتح القسم</span>
              <span className="text-sm font-bold group-hover:translate-x-1 transition-transform">←</span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};
