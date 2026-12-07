import React, { useState } from 'react';
import { AppTab } from '../../types';
import { ChevronDown } from 'lucide-react';

interface HubPageProps {
  onNavigateTab: (tab: AppTab) => void;
  onOpenAddMemory: () => void;
  onOpenAddMember: () => void;
  onOpenAddEvent: () => void;
  onShowToast: (msg: string) => void;
}

export const HubPage: React.FC<HubPageProps> = ({
  onNavigateTab,
  onOpenAddMemory,
  onOpenAddMember,
  onOpenAddEvent,
  onShowToast
}) => {
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    memories: true,
    family: true,
    calendar: false,
    home: true,
    islamic: false,
    games: false,
    dev: true
  });

  const toggleSection = (key: string) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const sections = [
    {
      id: 'memories',
      title: 'ذكرياتنا',
      desc: 'أول خطوة، أول كلمة، وأحلى الصور',
      icon: '📸',
      bg: '#fbe4dc',
      items: [
        { label: 'كل الذكريات', icon: '✦', action: () => onNavigateTab('ذكرياتنا') },
        { label: 'ذكرى جديدة', icon: '＋', action: onOpenAddMemory },
        { label: 'أول خطوة', icon: '👣', action: () => onNavigateTab('ذكرياتنا') },
        { label: 'أول سن', icon: '🦷', action: () => onNavigateTab('ذكرياتنا') }
      ]
    },
    {
      id: 'family',
      title: 'أفراد العيلة والبيت',
      desc: 'الأسماء، الأعمار، وأعياد الميلاد',
      icon: '👨‍👩‍👧',
      bg: '#e7f3ed',
      items: [
        { label: 'المستخدمون (إدارة)', icon: '🛡️', action: () => onNavigateTab('المستخدمون') },
        { label: 'عرض الأفراد', icon: '♧', action: () => onNavigateTab('العيلة') },
        { label: 'الأقارب (صلة الرحم)', icon: '🌸', action: () => onNavigateTab('الاقارب') },
        { label: 'إضافة فرد', icon: '＋', action: onOpenAddMember },
        { label: 'تسجيل ميلاد', icon: '🎂', action: onOpenAddMember }
      ]
    },
    {
      id: 'relatives',
      title: 'الأقارب وصلة الرحم',
      desc: 'حبايبنا من طرف الأم وطرف الأب، وسجل الزيارات والاتصالات',
      icon: '🌸',
      bg: '#ffe8ec',
      items: [
        { label: 'شجرة الأقارب كلها', icon: '👥', action: () => onNavigateTab('الاقارب') },
        { label: 'من طرف الأم 🌸', icon: '🌸', action: () => onNavigateTab('الاقارب') },
        { label: 'من طرف الأب 🌿', icon: '🌿', action: () => onNavigateTab('الاقارب') }
      ]
    },
    {
      id: 'calendar',
      title: 'الروزنامة والمواعيد',
      desc: 'مناسبات، مواعيد، وتذكير بوقتها',
      icon: '🗓️',
      bg: '#f0eefb',
      items: [
        { label: 'الروزنامة', icon: '▣', action: () => onNavigateTab('الروزنامة') },
        { label: 'موعد طبيب', icon: '🩺', action: onOpenAddEvent },
        { label: 'موعد دواء', icon: '💊', action: onOpenAddEvent }
      ]
    },
    {
      id: 'home',
      title: 'أمور البيت',
      desc: 'يومنا، الصحة، المصروف، وقائمة التسوق',
      icon: '🏡',
      bg: '#fff6d9',
      items: [
        { label: 'الصحة والمواعيد', icon: '🩺', action: () => onNavigateTab('الصحة') },
        { label: 'مصروف البيت', icon: '🪙', action: () => onNavigateTab('المصروف') },
        { label: 'قائمة التسوق', icon: '🛒', action: () => onNavigateTab('المطبخ') },
        { label: 'الطبخات', icon: '🍲', action: () => onNavigateTab('الطبخات') },
        { label: 'محفوظات', icon: '🔖', action: () => onNavigateTab('محفوظات') }
      ]
    },
    {
      id: 'islamic',
      title: 'إسلاميات',
      desc: 'وضع رمضان، أذكار، أوقات صلاة، وقبلة',
      icon: '🕌',
      bg: '#e3f6e8',
      items: [
        { label: 'كل إسلاميات', icon: '🕌', action: () => onNavigateTab('إسلاميات') },
        { label: 'وضع رمضان', icon: '🌙', action: () => onNavigateTab('إسلاميات') },
        { label: 'أوقات الصلاة', icon: '🕐', action: () => onNavigateTab('إسلاميات') },
        { label: 'القبلة', icon: '🧭', action: () => onNavigateTab('إسلاميات') },
        { label: 'الأذكار', icon: '📿', action: () => onNavigateTab('إسلاميات') },
        { label: 'منبّه الأذان', icon: '🔔', action: () => onNavigateTab('إسلاميات') }
      ]
    },
    {
      id: 'games',
      title: 'ألعابنا العائلية',
      desc: 'بنك أسئلة العيلة، مسابقات، وضحكات الصغار',
      icon: '🎲',
      bg: '#e5f1f6',
      items: [
        { label: 'مسابقة العيلة', icon: '🎲', action: () => onNavigateTab('ألعابنا') },
        { label: 'تحدي الذكريات', icon: '🧩', action: () => onNavigateTab('ألعابنا') }
      ]
    },
    {
      id: 'dev',
      title: 'هندسة التطبيق وكود Flutter',
      desc: 'بنية Clean Architecture كاملة، وتصدير كود المشروع للأندرويد',
      icon: '⚡',
      bg: '#fef3c7',
      items: [
        { label: 'مستكشف الكود', icon: '💻', action: () => onNavigateTab('هندسة_فلاتر') },
        { label: 'طبقات Clean Architecture', icon: '📐', action: () => onNavigateTab('هندسة_فلاتر') },
        { label: 'تصدير مشروع Flutter', icon: '📦', action: () => onNavigateTab('هندسة_فلاتر') }
      ]
    }
  ];

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-[26px] border-4 border-white bg-gradient-to-r from-blue-300 via-sky-200 to-amber-200 p-6 text-right shadow-md">
        <span className="inline-block rounded-full bg-white/90 px-3 py-1 text-xs font-black text-blue-900 shadow-sm">
          كل شيء بمكان واحد
        </span>
        <h2 className="mt-2 text-2xl sm:text-3xl font-black text-[#1553b8] font-display">
          أقسام دفتر العيلة
        </h2>
        <p className="text-xs sm:text-sm text-slate-700 font-bold mt-1">
          اختاري القسم وافتحي أي شاشة وخدمة بضغطة وحدة.
        </p>
      </section>

      {/* Accordions */}
      <div className="space-y-4">
        {sections.map((sec) => {
          const isOpen = !!openSections[sec.id];
          return (
            <div
              key={sec.id}
              className="rounded-[26px] border-4 border-white p-4 shadow-[0_0_0_1px_rgba(60,50,40,0.08),0_8px_18px_rgba(120,95,40,0.1)] transition"
              style={{ backgroundColor: sec.bg }}
            >
              <button
                onClick={() => toggleSection(sec.id)}
                className="flex w-full items-center justify-between gap-3 text-right"
              >
                <div className="flex items-center gap-3.5">
                  <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white text-3xl shadow-sm border-2 border-white/60">
                    {sec.icon}
                  </span>
                  <div>
                    <h3 className="font-display text-lg font-black text-[#1553b8]">{sec.title}</h3>
                    <p className="text-xs text-slate-600 font-bold mt-0.5">{sec.desc}</p>
                    <span className="mt-1 inline-block rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] font-black text-slate-700 shadow-sm">
                      {sec.items.length} خدمات
                    </span>
                  </div>
                </div>

                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-full bg-white/80 text-slate-600 transition-transform ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                >
                  <ChevronDown className="h-5 w-5" />
                </div>
              </button>

              {isOpen && (
                <div className="mt-4 pt-3 border-t border-black/5 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                  {sec.items.map((item, idx) => (
                    <button
                      key={idx}
                      onClick={item.action}
                      className="flex flex-col items-center gap-2 rounded-2xl bg-white p-3 text-center shadow-sm hover:shadow-md transition active:scale-95 border-b-2 border-slate-200"
                    >
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-xl text-blue-700">
                        {item.icon}
                      </span>
                      <span className="text-xs font-black text-slate-800">{item.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
