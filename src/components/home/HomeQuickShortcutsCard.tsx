import React, { useState } from 'react';
import { AppTab } from '../../types';
import { QuickShortcutsConfig, Storage } from '../../data/storage';
import { Check, ChevronRight, MoreVertical, Plus, X } from 'lucide-react';

export interface ShortcutOption {
  id: AppTab;
  label: string;
  emoji: string;
}

export const AVAILABLE_SHORTCUTS: ShortcutOption[] = [
  { id: 'المطبخ', label: 'التسوق', emoji: '🛒' },
  { id: 'المصروف', label: 'المصروف', emoji: '🪙' },
  { id: 'الفواتير', label: 'الفواتير', emoji: '💡' },
  { id: 'الطبخات', label: 'الطبخات', emoji: '🍲' },
  { id: 'التعليم', label: 'المدرسة', emoji: '🚌' },
  { id: 'الصحة', label: 'الصحة', emoji: '🩺' },
  { id: 'محفوظات', label: 'المحفوظات', emoji: '🔐' },
  { id: 'ذكرياتنا', label: 'ذكرياتنا', emoji: '📸' },
  { id: 'الروزنامة', label: 'الروزنامة', emoji: '🗓️' },
  { id: 'إسلاميات', label: 'إسلاميات', emoji: '🕌' },
  { id: 'العيلة', label: 'العيلة', emoji: '👨‍👩‍👧' },
  { id: 'المستخدمون', label: 'المستخدمون', emoji: '👥' },
  { id: 'الاقارب', label: 'الأقارب', emoji: '🌸' },
  { id: 'ألعابنا', label: 'ألعابنا', emoji: '🎲' },
  { id: 'محادثة', label: 'المحادثة', emoji: '💬' }
];

interface HomeQuickShortcutsCardProps {
  onNavigateTab: (tab: AppTab) => void;
  onShowToast?: (msg: string) => void;
}

export const HomeQuickShortcutsCard: React.FC<HomeQuickShortcutsCardProps> = ({
  onNavigateTab,
  onShowToast
}) => {
  const [config, setConfig] = useState<QuickShortcutsConfig>(() =>
    Storage.getQuickShortcutsConfig()
  );
  const [showCustomize, setShowCustomize] = useState(false);

  const saveConfig = (next: QuickShortcutsConfig) => {
    setConfig(next);
    Storage.setQuickShortcutsConfig(next);
  };

  const slots = Array.from({ length: config.count }, (_, idx) => {
    const id = config.items[idx];
    return id ? AVAILABLE_SHORTCUTS.find((s) => s.id === id) || null : null;
  });

  const handleToggleShortcut = (opt: ShortcutOption) => {
    const existsIdx = config.items.indexOf(opt.id);
    if (existsIdx >= 0) {
      const nextItems = config.items.filter((id) => id !== opt.id);
      saveConfig({ ...config, items: nextItems });
      return;
    }
    if (config.items.length >= config.count) {
      onShowToast?.(`اكتمل العدد (${config.count}). احذف اختصاراً أو اختر عدداً أكبر.`);
      return;
    }
    saveConfig({ ...config, items: [...config.items, opt.id] });
  };

  const handleRemoveAtIndex = (idx: number) => {
    const nextItems = config.items.filter((_, i) => i !== idx);
    saveConfig({ ...config, items: nextItems });
  };

  return (
    <>
      <section className="rounded-[24px] border-4 border-white bg-[#fffaf0] p-4 shadow-[0_0_0_1px_#e9dec4,0_8px_18px_rgba(120,95,40,0.08)] space-y-3 text-right">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-sm sm:text-base font-black text-[#1553b8]">
            اختصارات سريعة
          </h3>
          <button
            type="button"
            onClick={() => setShowCustomize(true)}
            aria-label="تخصيص الاختصارات السريعة"
            className="flex h-8 w-8 items-center justify-center rounded-full text-[#1553b8] hover:bg-blue-50 transition"
          >
            <MoreVertical className="h-4 w-4" />
          </button>
        </div>

        <div className="rounded-2xl border border-[#e9dec4] bg-white/85 p-3">
          <div className="grid grid-cols-5 gap-2">
            {slots.map((item, idx) =>
              item ? (
                <button
                  key={`${item.id}-${idx}`}
                  type="button"
                  onClick={() => onNavigateTab(item.id)}
                  className="flex flex-col items-center gap-1 group"
                >
                  <span className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-blue-200 bg-gradient-to-b from-blue-50 to-white text-2xl shadow-xs group-hover:scale-105 group-hover:border-[#1f6fe0] transition">
                    {item.emoji}
                  </span>
                  <span className="w-full truncate text-center text-[10px] font-black text-slate-700">
                    {item.label}
                  </span>
                </button>
              ) : (
                <button
                  key={`empty-${idx}`}
                  type="button"
                  onClick={() => setShowCustomize(true)}
                  aria-label="إضافة اختصار"
                  className="flex flex-col items-center justify-center gap-1 group"
                >
                  <span className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-dashed border-blue-300 bg-white text-blue-400 group-hover:border-[#1f6fe0] group-hover:text-[#1f6fe0] transition">
                    <Plus className="h-5 w-5" />
                  </span>
                </button>
              )
            )}
          </div>
        </div>
      </section>

      {/* Customize Quick Shortcuts Modal */}
      {showCustomize && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-3.5 backdrop-blur-xs animate-fade-in"
          onClick={() => setShowCustomize(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-[28px] border-4 border-white bg-[#fffdf8] shadow-2xl text-right"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Blue Header */}
            <div className="flex items-center justify-between bg-gradient-to-l from-[#1f6fe0] to-[#4a9aff] px-5 py-4 text-white">
              <button
                type="button"
                onClick={() => setShowCustomize(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 transition"
                aria-label="رجوع"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
              <h3 className="font-display text-sm sm:text-base font-black">
                تخصيص نافذة الاختصارات السريعة
              </h3>
              <button
                type="button"
                onClick={() => setShowCustomize(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 transition"
                aria-label="إغلاق"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-4 space-y-4">
              {/* Count Selector (5 | 10 | 15) */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black text-slate-700 leading-snug">
                  عدد الاختصارات المراد إضافتها إلى القائمة الرئيسية
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  {([5, 10, 15] as const).map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() =>
                        saveConfig({
                          count: n,
                          items: config.items.slice(0, n)
                        })
                      }
                      className={`min-w-[38px] rounded-xl py-1.5 px-2.5 text-xs font-black transition ${
                        config.count === n
                          ? 'bg-[#1f6fe0] text-white shadow-xs'
                          : 'bg-slate-200/80 text-slate-700 hover:bg-slate-300'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>

              {/* Preview Grid */}
              <div className="rounded-2xl border-2 border-[#e9dec4] bg-[#fffaf0] p-3">
                <div className="grid grid-cols-5 gap-2.5">
                  {slots.map((item, idx) =>
                    item ? (
                      <button
                        key={`preview-${item.id}-${idx}`}
                        type="button"
                        onClick={() => handleRemoveAtIndex(idx)}
                        title="إزالة الاختصار"
                        className="relative flex flex-col items-center gap-1 group"
                      >
                        <span className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#1f6fe0] bg-white text-2xl shadow-xs">
                          {item.emoji}
                        </span>
                        <span className="absolute -top-1 -left-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-white text-[9px] font-black shadow">
                          ×
                        </span>
                        <span className="w-full truncate text-center text-[9.5px] font-black text-slate-700">
                          {item.label}
                        </span>
                      </button>
                    ) : (
                      <div
                        key={`preview-empty-${idx}`}
                        className="flex flex-col items-center justify-center"
                      >
                        <span className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-dashed border-blue-300 bg-white text-blue-400">
                          <Plus className="h-5 w-5" />
                        </span>
                      </div>
                    )
                  )}
                </div>
              </div>

              <p className="text-center text-xs font-bold text-slate-500">
                يمكنك إضافة الاختصارات بالترتيب من القائمة هنا
              </p>

              {/* Available Screens Picker */}
              <div className="grid grid-cols-3 gap-2">
                {AVAILABLE_SHORTCUTS.map((opt) => {
                  const isAdded = config.items.includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleToggleShortcut(opt)}
                      className={`relative flex flex-col items-center justify-center gap-1 rounded-2xl border-2 py-2.5 px-2 text-center transition active:scale-95 ${
                        isAdded
                          ? 'border-emerald-500 bg-emerald-50/70'
                          : 'border-[#e9dec4] bg-white hover:border-blue-300'
                      }`}
                    >
                      {isAdded && (
                        <span className="absolute top-1.5 left-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-600 text-white">
                          <Check className="h-2.5 w-2.5 stroke-[3]" />
                        </span>
                      )}
                      <span className="text-2xl">{opt.emoji}</span>
                      <span className="text-[11px] font-black text-slate-800 truncate w-full">
                        {opt.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
