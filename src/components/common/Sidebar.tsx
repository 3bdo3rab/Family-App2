import React from 'react';
import { AppTab, IslamicSubTab } from '../../types';
import {
  Home,
  Layers,
  LayoutGrid,
  Sparkles,
  Users2,
  CalendarDays,
  HeartPulse,
  Coins,
  ShoppingCart,
  UtensilsCrossed,
  Bookmark,
  Gamepad2,
  MoonStar,
  Clock,
  Compass,
  ListTodo,
  Bell,
  Code2,
  MessageCircle,
  HeartHandshake,
  Bus,
  Receipt
} from 'lucide-react';

interface SidebarProps {
  activeTab: AppTab;
  islamicSubTab?: IslamicSubTab;
  onSelectTab: (tab: AppTab) => void;
  onSelectIslamicSubTab?: (subTab: IslamicSubTab) => void;
  onOpenAddMemory: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  islamicSubTab = 'home',
  onSelectTab,
  onSelectIslamicSubTab,
  onOpenAddMemory
}) => {
  const mainNav = [
    { id: 'الرئيسية' as AppTab, label: 'الرئيسية', icon: <Home className="h-4 w-4" />, color: 'bg-[#f2892a]' },
    { id: 'محادثة' as AppTab, label: 'محادثة العيلة 💬', icon: <MessageCircle className="h-4 w-4" />, color: 'bg-[#128c7e]' },
    { id: 'الأقسام' as AppTab, label: 'كل الأقسام', icon: <LayoutGrid className="h-4 w-4" />, color: 'bg-[#2fa84f]' },
    { id: 'ذكرياتنا' as AppTab, label: 'ذكرياتنا', icon: <Sparkles className="h-4 w-4" />, color: 'bg-[#7a4fd6]' },
    { id: 'العيلة' as AppTab, label: 'أفراد العيلة', icon: <Users2 className="h-4 w-4" />, color: 'bg-[#ec5b8f]' },
    { id: 'الاقارب' as AppTab, label: 'الأقارب (صلة الرحم)', icon: <HeartHandshake className="h-4 w-4" />, color: 'bg-[#ec4899]' },
    { id: 'الروزنامة' as AppTab, label: 'الروزنامة', icon: <CalendarDays className="h-4 w-4" />, color: 'bg-[#1f6fe0]' }
  ];

  const homeNav = [
    { id: 'أمور_البيت' as AppTab, label: 'مركز أمور البيت 🏡', icon: <Layers className="h-4 w-4" />, color: 'bg-[#2fa84f]' },
    { id: 'التعليم' as AppTab, label: 'الروضة والمدرسة 🚌', icon: <Bus className="h-4 w-4" />, color: 'bg-sky-500' },
    { id: 'الصحة' as AppTab, label: 'الصحة والمواعيد', icon: <HeartPulse className="h-4 w-4" />, color: 'bg-[#e5473b]' },
    { id: 'المصروف' as AppTab, label: 'المصروف', icon: <Coins className="h-4 w-4" />, color: 'bg-[#f7b928]' },
    { id: 'الفواتير' as AppTab, label: 'فواتير البيت 💡', icon: <Receipt className="h-4 w-4" />, color: 'bg-orange-500' },
    { id: 'المطبخ' as AppTab, label: 'قائمة التسوق', icon: <ShoppingCart className="h-4 w-4" />, color: 'bg-[#14a3a3]' },
    { id: 'الطبخات' as AppTab, label: 'الطبخات', icon: <UtensilsCrossed className="h-4 w-4" />, color: 'bg-[#f2892a]' },
    { id: 'محفوظات' as AppTab, label: 'محفوظات', icon: <Bookmark className="h-4 w-4" />, color: 'bg-[#7a4fd6]' },
    { id: 'ألعابنا' as AppTab, label: 'ألعابنا العائلية', icon: <Gamepad2 className="h-4 w-4" />, color: 'bg-[#2fa84f]' }
  ];

  const spiritualNav: Array<{
    subTab: IslamicSubTab;
    label: string;
    icon: React.ReactNode;
    color: string;
  }> = [
    { subTab: 'home', label: 'مركز إسلاميات 🌙', icon: <MoonStar className="h-4 w-4" />, color: 'bg-[#14a3a3]' },
    { subTab: 'ramadan', label: 'وضع رمضان 🌙', icon: <Sparkles className="h-4 w-4" />, color: 'bg-[#d97706]' },
    { subTab: 'prayer', label: 'أوقات الصلاة', icon: <Clock className="h-4 w-4" />, color: 'bg-[#1f6fe0]' },
    { subTab: 'qibla', label: 'اتجاه القبلة', icon: <Compass className="h-4 w-4" />, color: 'bg-[#14a3a3]' },
    { subTab: 'adhkar', label: 'الأذكار والتسبيح', icon: <Sparkles className="h-4 w-4" />, color: 'bg-[#7a4fd6]' },
    { subTab: 'wird', label: 'أوراد العيلة', icon: <ListTodo className="h-4 w-4" />, color: 'bg-[#f7b928]' },
    { subTab: 'adhan', label: 'منبّه الأذان', icon: <Bell className="h-4 w-4" />, color: 'bg-[#e5473b]' }
  ];

  const devNav = [
    { id: 'هندسة_فلاتر' as AppTab, label: 'كود Flutter & Android', icon: <Code2 className="h-4 w-4" />, color: 'bg-amber-600' }
  ];

  const renderNavGroup = (title: string, items: typeof mainNav) => (
    <div className="space-y-1.5">
      <div className="px-3 text-[12px] font-black text-[#a89f8a]">{title}</div>
      <div className="grid gap-1">
        {items.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className={`flex items-center gap-2.5 rounded-2xl px-3 py-2 text-right text-xs sm:text-sm font-extrabold transition ${
                isActive
                  ? 'bg-gradient-to-r from-[#4a9aff] to-[#1f6fe0] text-white shadow-[inset_0_2px_0_rgba(255,255,255,0.35),0_3px_0_#1553b8]'
                  : 'bg-white text-[#243044] border-2 border-[#e9dec4] border-b-4 hover:bg-[#f4f9ff] hover:border-[#cfe0ff]'
              }`}
            >
              <span
                className={`flex h-7 w-7 items-center justify-center rounded-lg text-white shadow-sm ${
                  isActive ? 'bg-white/30' : item.color
                }`}
              >
                {item.icon}
              </span>
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );

  const renderSpiritualNavGroup = () => (
    <div className="space-y-1.5">
      <div className="px-3 text-[12px] font-black text-[#a89f8a]">إسلاميات</div>
      <div className="grid gap-1">
        {spiritualNav.map((item) => {
          const isActive = activeTab === 'إسلاميات' && islamicSubTab === item.subTab;
          return (
            <button
              key={item.subTab}
              onClick={() => {
                if (onSelectIslamicSubTab) {
                  onSelectIslamicSubTab(item.subTab);
                } else {
                  onSelectTab('إسلاميات');
                }
              }}
              className={`flex items-center gap-2.5 rounded-2xl px-3 py-2 text-right text-xs sm:text-sm font-extrabold transition ${
                isActive
                  ? 'bg-gradient-to-r from-[#4a9aff] to-[#1f6fe0] text-white shadow-[inset_0_2px_0_rgba(255,255,255,0.35),0_3px_0_#1553b8]'
                  : 'bg-white text-[#243044] border-2 border-[#e9dec4] border-b-4 hover:bg-[#f4f9ff] hover:border-[#cfe0ff]'
              }`}
            >
              <span
                className={`flex h-7 w-7 items-center justify-center rounded-lg text-white shadow-sm ${
                  isActive ? 'bg-white/30' : item.color
                }`}
              >
                {item.icon}
              </span>
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <aside className="hidden lg:flex w-64 flex-col gap-4 rounded-[26px] border-4 border-white bg-[#fffaf0] p-4 shadow-[0_0_0_1px_#e9dec4,0_12px_26px_rgba(120,95,40,0.14)]">
      {/* Brand Header */}
      <div className="flex items-center gap-3 px-1 py-1">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-b from-[#ff6b5e] to-[#e5473b] text-xl font-black text-white shadow-[inset_0_2px_0_rgba(255,255,255,0.35),0_4px_0_#b82f26]">
          ♡
        </div>
        <div>
          <div className="font-display text-xl font-black text-[#1553b8] leading-tight">
            دفتر العيلة
          </div>
          <span className="block text-[11px] font-bold text-[#7b8496]">
            كل لحظة إلها حكاية
          </span>
        </div>
      </div>

      <div className="space-y-4 overflow-y-auto max-h-[calc(100vh-280px)] pr-1">
        {renderNavGroup('القائمة الرئيسية', mainNav)}
        {renderNavGroup('أمور البيت', homeNav)}
        {renderSpiritualNavGroup()}
        {renderNavGroup('بنية التطبيق للأندرويد', devNav)}
      </div>

      {/* Footer Card */}
      <div className="mt-auto rounded-2xl border-2 border-dashed border-[#f0cf7a] bg-[#fff3cf] p-3 text-right">
        <p className="m-0 text-xs font-bold leading-relaxed text-[#8a6a1a]">
          عندك ذكرى حلوة اليوم؟
          <br />
          لا تخليها تروح بلا ما تنحفظ.
        </p>
        <button
          onClick={onOpenAddMemory}
          className="toy-btn toy-btn-red mt-2.5 w-full text-xs font-black py-2 rounded-xl"
        >
          + أضيفي ذكرى
        </button>
      </div>
    </aside>
  );
};
