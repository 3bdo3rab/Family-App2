import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Calculator,
  Check,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  Receipt,
  Repeat,
  Trash2,
  Undo2,
  X
} from 'lucide-react';
import { BillCategory, BillFrequency, HouseholdBill } from '../../types';
import { convertDigits, formatAppNumber, useDisplayPrefs } from '../../utils/formatPrefs';
import { CalculatorKeypadModal } from '../common/CalculatorKeypadModal';

interface BillsPageProps {
  bills: HouseholdBill[];
  onSaveBill: (
    bill: Omit<HouseholdBill, 'id' | 'paidMonths' | 'linkedExpenseByMonth'> & { id?: string }
  ) => void;
  onToggleBillPaid: (billId: string, periodKey: string) => void;
  onDeleteBill: (billId: string) => void;
  onBackToHomeAffairs?: () => void;
}

const BILL_PRESETS: Array<{
  category: BillCategory;
  label: string;
  emoji: string;
  defaultTitle: string;
  badgeClass: string;
}> = [
  {
    category: 'electricity',
    label: 'كهرباء',
    emoji: '⚡',
    defaultTitle: 'فاتورة الكهرباء',
    badgeClass: 'bg-amber-100 text-amber-900 border-amber-200'
  },
  {
    category: 'amperes',
    label: 'أمبيرات',
    emoji: '🔌',
    defaultTitle: 'اشتراك الأمبيرات',
    badgeClass: 'bg-orange-100 text-orange-900 border-orange-200'
  },
  {
    category: 'internet',
    label: 'إنترنت',
    emoji: '📶',
    defaultTitle: 'اشتراك الإنترنت',
    badgeClass: 'bg-sky-100 text-sky-900 border-sky-200'
  },
  {
    category: 'rent',
    label: 'إيجار',
    emoji: '🏠',
    defaultTitle: 'إيجار البيت',
    badgeClass: 'bg-indigo-100 text-indigo-900 border-indigo-200'
  },
  {
    category: 'education',
    label: 'روضة / مدرسة',
    emoji: '🚌',
    defaultTitle: 'قسط الروضة / المدرسة',
    badgeClass: 'bg-blue-100 text-blue-900 border-blue-200'
  },
  {
    category: 'water',
    label: 'مياه',
    emoji: '💧',
    defaultTitle: 'فاتورة المياه',
    badgeClass: 'bg-cyan-100 text-cyan-900 border-cyan-200'
  },
  {
    category: 'phone',
    label: 'موبايل',
    emoji: '📱',
    defaultTitle: 'باقة الموبايل',
    badgeClass: 'bg-purple-100 text-purple-900 border-purple-200'
  },
  {
    category: 'gas',
    label: 'غاز',
    emoji: '🔥',
    defaultTitle: 'جرة الغاز',
    badgeClass: 'bg-rose-100 text-rose-900 border-rose-200'
  },
  {
    category: 'other',
    label: 'التزام آخر',
    emoji: '🧾',
    defaultTitle: '',
    badgeClass: 'bg-slate-100 text-slate-800 border-slate-200'
  }
];

const ARABIC_MONTHS = [
  'كانون الثاني',
  'شباط',
  'آذار',
  'نيسان',
  'أيار',
  'حزيران',
  'تموز',
  'آب',
  'أيلول',
  'تشرين الأول',
  'تشرين الثاني',
  'كانون الأول'
];

// Weekdays ordered Saturday -> Friday (matching JS Date.getDay(): 6=Sat, 0=Sun ... 5=Fri)
const WEEKDAY_OPTIONS: Array<{ jsDay: number; label: string; satIndex: number }> = [
  { jsDay: 6, label: 'السبت', satIndex: 0 },
  { jsDay: 0, label: 'الأحد', satIndex: 1 },
  { jsDay: 1, label: 'الإثنين', satIndex: 2 },
  { jsDay: 2, label: 'الثلاثاء', satIndex: 3 },
  { jsDay: 3, label: 'الأربعاء', satIndex: 4 },
  { jsDay: 4, label: 'الخميس', satIndex: 5 },
  { jsDay: 5, label: 'الجمعة', satIndex: 6 }
];

const FREQUENCY_META: Record<
  BillFrequency,
  { label: string; badgeClass: string; subtitle: string }
> = {
  weekly: {
    label: 'أسبوعي',
    badgeClass: 'bg-violet-100 text-violet-800 border-violet-200',
    subtitle: 'يتكرر كل أسبوع'
  },
  monthly: {
    label: 'شهري',
    badgeClass: 'bg-blue-100 text-[#1553b8] border-blue-200',
    subtitle: 'يتكرر كل شهر'
  },
  yearly: {
    label: 'سنوي',
    badgeClass: 'bg-amber-100 text-amber-900 border-amber-200',
    subtitle: 'يتكرر كل سنة'
  }
};

function getMonthKey(year: number, monthIndex: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
}

function getSaturdayStart(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const offsetFromSat = (d.getDay() + 1) % 7; // Sat=0, Sun=1 ... Fri=6
  d.setDate(d.getDate() - offsetFromSat);
  return d;
}

function formatIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getWeekKeyFromOffset(baseDate: Date, weekOffset: number): {
  key: string;
  start: Date;
  end: Date;
} {
  const sat = getSaturdayStart(baseDate);
  sat.setDate(sat.getDate() + weekOffset * 7);
  const fri = new Date(sat);
  fri.setDate(sat.getDate() + 6);
  return {
    key: `W-${formatIsoDate(sat)}`,
    start: sat,
    end: fri
  };
}

function getWeekdayLabel(jsDay: number): string {
  return WEEKDAY_OPTIONS.find((w) => w.jsDay === jsDay)?.label || 'السبت';
}

function getWeekdaySatIndex(jsDay: number): number {
  return WEEKDAY_OPTIONS.find((w) => w.jsDay === jsDay)?.satIndex ?? 0;
}

function getCategoryMeta(cat: BillCategory) {
  return BILL_PRESETS.find((p) => p.category === cat) || BILL_PRESETS[BILL_PRESETS.length - 1];
}

export const BillsPage: React.FC<BillsPageProps> = ({
  bills,
  onSaveBill,
  onToggleBillPaid,
  onDeleteBill,
  onBackToHomeAffairs
}) => {
  const { numeralStyle } = useDisplayPrefs();
  const now = new Date();
  const [freqFilter, setFreqFilter] = useState<'all' | BillFrequency>('all');
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [weekOffset, setWeekOffset] = useState(0);

  // Add/Edit Modal State
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [category, setCategory] = useState<BillCategory>('electricity');
  const [frequency, setFrequency] = useState<BillFrequency>('monthly');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState<number>(0);
  const [dueDay, setDueDay] = useState<number>(1);
  const [dueWeekday, setDueWeekday] = useState<number>(6);
  const [dueMonth, setDueMonth] = useState<number>(now.getMonth() + 1);
  const [providerInfo, setProviderInfo] = useState('');
  const [note, setNote] = useState('');
  const [showKeypad, setShowKeypad] = useState(false);

  const monthKey = getMonthKey(viewYear, viewMonth);
  const currentMonthKey = getMonthKey(now.getFullYear(), now.getMonth());
  const todayDay = now.getDate();
  const currentYear = now.getFullYear();
  const currentWeekInfo = getWeekKeyFromOffset(now, 0);
  const viewedWeekInfo = getWeekKeyFromOffset(now, weekOffset);
  const yearKey = `Y-${viewYear}`;

  const shiftPeriod = (delta: number) => {
    if (freqFilter === 'weekly') {
      setWeekOffset((prev) => prev + delta);
    } else if (freqFilter === 'yearly') {
      setViewYear((prev) => prev + delta);
    } else {
      const d = new Date(viewYear, viewMonth + delta, 1);
      setViewYear(d.getFullYear());
      setViewMonth(d.getMonth());
    }
  };

  const openAddModal = (presetCat?: BillCategory) => {
    const chosen = presetCat || 'electricity';
    const meta = getCategoryMeta(chosen);
    setEditingId(null);
    setCategory(chosen);
    setFrequency(freqFilter === 'all' ? 'monthly' : freqFilter);
    setTitle(meta.defaultTitle);
    setAmount(0);
    setDueDay(Math.min(28, now.getDate()));
    setDueWeekday(now.getDay());
    setDueMonth(now.getMonth() + 1);
    setProviderInfo('');
    setNote('');
    setShowModal(true);
  };

  const openEditModal = (bill: HouseholdBill) => {
    setEditingId(bill.id);
    setCategory(bill.category);
    setFrequency(bill.frequency || 'monthly');
    setTitle(bill.title);
    setAmount(bill.amount);
    setDueDay(bill.dueDay || 1);
    setDueWeekday(bill.dueWeekday ?? 6);
    setDueMonth(bill.dueMonth || 1);
    setProviderInfo(bill.providerInfo || '');
    setNote(bill.note || '');
    setShowModal(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;
    onSaveBill({
      id: editingId || undefined,
      title: cleanTitle,
      category,
      frequency,
      amount: Math.max(0, amount),
      dueDay: Math.max(1, Math.min(31, dueDay)),
      dueWeekday: frequency === 'weekly' ? dueWeekday : undefined,
      dueMonth: frequency === 'yearly' ? Math.max(1, Math.min(12, dueMonth)) : undefined,
      providerInfo: providerInfo.trim() || undefined,
      note: note.trim() || undefined
    });
    setShowModal(false);
  };

  const frequencyCounts = useMemo(() => {
    const counts = { all: bills.length, weekly: 0, monthly: 0, yearly: 0 };
    bills.forEach((b) => {
      const f = b.frequency || 'monthly';
      counts[f] += 1;
    });
    return counts;
  }, [bills]);

  const billStatuses = useMemo(() => {
    const todaySatIdx = getWeekdaySatIndex(now.getDay());
    const todayMonthNum = now.getMonth() + 1;

    return bills
      .filter((b) => {
        if (freqFilter === 'all') return true;
        return (b.frequency || 'monthly') === freqFilter;
      })
      .map((bill) => {
        const freq: BillFrequency = bill.frequency || 'monthly';
        let periodKey = monthKey;
        let dueScheduleLabel = `يوم ${convertDigits(bill.dueDay, numeralStyle)} من كل شهر`;
        let status: 'paid' | 'overdue' | 'soon' | 'upcoming' = 'upcoming';
        let statusLabel = `يوم ${convertDigits(bill.dueDay, numeralStyle)}`;
        let urgencyRank = 2;

        if (freq === 'weekly') {
          const targetWeek = freqFilter === 'weekly' ? viewedWeekInfo : currentWeekInfo;
          periodKey = targetWeek.key;
          const wd = bill.dueWeekday ?? 6;
          const wdLabel = getWeekdayLabel(wd);
          dueScheduleLabel = `كل يوم ${wdLabel}`;
          const isPaid = bill.paidMonths.includes(periodKey);

          if (isPaid) {
            status = 'paid';
            statusLabel = 'مدفوعة ✓';
            urgencyRank = 3;
          } else if (periodKey < currentWeekInfo.key) {
            status = 'overdue';
            statusLabel = 'متأخرة';
            urgencyRank = 0;
          } else if (periodKey === currentWeekInfo.key) {
            const billIdx = getWeekdaySatIndex(wd);
            const diff = billIdx - todaySatIdx;
            if (diff < 0) {
              status = 'overdue';
              statusLabel = 'متأخرة';
              urgencyRank = 0;
            } else if (diff === 0) {
              status = 'soon';
              statusLabel = 'مستحقة اليوم!';
              urgencyRank = 1;
            } else if (diff <= 2) {
              status = 'soon';
              statusLabel = diff === 1 ? 'غداً' : `بعد ${convertDigits(diff, numeralStyle)} أيام`;
              urgencyRank = 1;
            } else {
              status = 'upcoming';
              statusLabel = `يوم ${wdLabel}`;
              urgencyRank = 2;
            }
          } else {
            status = 'upcoming';
            statusLabel = `يوم ${wdLabel}`;
            urgencyRank = 2;
          }

          return {
            bill,
            freq,
            periodKey,
            dueScheduleLabel,
            isPaid,
            status,
            statusLabel,
            urgencyRank
          };
        }

        if (freq === 'yearly') {
          periodKey = yearKey;
          const bm = Math.max(1, Math.min(12, bill.dueMonth || 1));
          const bd = Math.max(1, Math.min(31, bill.dueDay || 1));
          const monthName = ARABIC_MONTHS[bm - 1];
          dueScheduleLabel = `${convertDigits(bd, numeralStyle)} ${monthName} سنوياً`;
          const isPaid = bill.paidMonths.includes(periodKey);

          if (isPaid) {
            status = 'paid';
            statusLabel = `مدفوعة (${convertDigits(viewYear, numeralStyle)}) ✓`;
            urgencyRank = 3;
          } else if (viewYear < currentYear) {
            status = 'overdue';
            statusLabel = 'متأخرة';
            urgencyRank = 0;
          } else if (viewYear === currentYear) {
            const dueDate = new Date(viewYear, bm - 1, bd);
            const todayDate = new Date(currentYear, todayMonthNum - 1, todayDay);
            const diffDays = Math.round(
              (dueDate.getTime() - todayDate.getTime()) / (1000 * 60 * 60 * 24)
            );
            if (diffDays < 0) {
              status = 'overdue';
              statusLabel = 'متأخرة';
              urgencyRank = 0;
            } else if (diffDays === 0) {
              status = 'soon';
              statusLabel = 'مستحقة اليوم!';
              urgencyRank = 1;
            } else if (diffDays <= 14) {
              status = 'soon';
              statusLabel = `بعد ${convertDigits(diffDays, numeralStyle)} يوم`;
              urgencyRank = 1;
            } else {
              status = 'upcoming';
              statusLabel = `${convertDigits(bd, numeralStyle)} ${monthName}`;
              urgencyRank = 2;
            }
          } else {
            status = 'upcoming';
            statusLabel = `${convertDigits(bd, numeralStyle)} ${monthName}`;
            urgencyRank = 2;
          }

          return {
            bill,
            freq,
            periodKey,
            dueScheduleLabel,
            isPaid,
            status,
            statusLabel,
            urgencyRank
          };
        }

        // Monthly (default)
        const isPaid = bill.paidMonths.includes(monthKey);
        if (isPaid) {
          status = 'paid';
          statusLabel = 'مدفوعة ✓';
          urgencyRank = 3;
        } else if (
          monthKey < currentMonthKey ||
          (monthKey === currentMonthKey && bill.dueDay < todayDay)
        ) {
          status = 'overdue';
          statusLabel = 'متأخرة';
          urgencyRank = 0;
        } else if (monthKey === currentMonthKey && bill.dueDay - todayDay <= 4) {
          status = 'soon';
          const diff = bill.dueDay - todayDay;
          statusLabel =
            diff === 0 ? 'مستحقة اليوم!' : `بعد ${convertDigits(diff, numeralStyle)} أيام`;
          urgencyRank = 1;
        }

        return {
          bill,
          freq,
          periodKey,
          dueScheduleLabel,
          isPaid,
          status,
          statusLabel,
          urgencyRank
        };
      })
      .sort((a, b) => a.urgencyRank - b.urgencyRank || a.bill.dueDay - b.bill.dueDay);
  }, [
    bills,
    freqFilter,
    monthKey,
    currentMonthKey,
    todayDay,
    yearKey,
    viewYear,
    currentYear,
    viewedWeekInfo,
    currentWeekInfo,
    numeralStyle,
    now
  ]);

  const stats = useMemo(() => {
    let paidTotal = 0;
    let remainingTotal = 0;
    let paidCount = 0;
    for (const item of billStatuses) {
      if (item.isPaid) {
        paidTotal += item.bill.amount;
        paidCount += 1;
      } else {
        remainingTotal += item.bill.amount;
      }
    }
    return { paidTotal, remainingTotal, paidCount, totalCount: billStatuses.length };
  }, [billStatuses]);

  const periodHeading = useMemo(() => {
    if (freqFilter === 'weekly') {
      const s = viewedWeekInfo.start;
      const e = viewedWeekInfo.end;
      const rangeStr = `${convertDigits(s.getDate(), numeralStyle)} ${ARABIC_MONTHS[s.getMonth()]} - ${convertDigits(e.getDate(), numeralStyle)} ${ARABIC_MONTHS[e.getMonth()]}`;
      return {
        title: rangeStr,
        badge: weekOffset === 0 ? 'الأسبوع الحالي' : undefined,
        remainingLabel: 'المتبقي للأسبوع'
      };
    }
    if (freqFilter === 'yearly') {
      return {
        title: `سنة ${convertDigits(viewYear, numeralStyle)}`,
        badge: viewYear === currentYear ? 'السنة الحالية' : undefined,
        remainingLabel: 'المتبقي للسنة'
      };
    }
    return {
      title: `${ARABIC_MONTHS[viewMonth]} ${convertDigits(viewYear, numeralStyle)}`,
      badge: monthKey === currentMonthKey ? 'الشهر الحالي' : undefined,
      remainingLabel: freqFilter === 'monthly' ? 'المتبقي للشهر' : 'المتبقي للفترة'
    };
  }, [
    freqFilter,
    viewedWeekInfo,
    weekOffset,
    viewYear,
    currentYear,
    viewMonth,
    monthKey,
    currentMonthKey,
    numeralStyle
  ]);

  return (
    <div className="space-y-4 animate-fade-in text-right">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          {onBackToHomeAffairs && (
            <button
              type="button"
              onClick={onBackToHomeAffairs}
              className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-amber-200 bg-white text-slate-700 hover:bg-amber-50 active:scale-95 transition"
              title="العودة لأمور البيت"
            >
              <ArrowRight className="h-4 w-4" />
            </button>
          )}
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-black text-[#1553b8] flex items-center gap-2">
              <Receipt className="h-6 w-6 text-amber-500" />
              فواتير البيت والالتزامات
            </h2>
            <p className="text-[11px] font-bold text-[#7b8496]">
              تابع التزاماتك الأسبوعية والشهرية والسنوية، وعند «تم الدفع» تُسجّل تلقائياً بالمصاريف
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => openAddModal()}
          className="toy-btn toy-btn-orange text-xs py-2 px-3.5"
        >
          <Plus className="h-4 w-4" /> التزام جديد
        </button>
      </div>

      {/* Frequency Filter Bar */}
      <div className="grid grid-cols-4 gap-1.5 rounded-2xl border-2 border-amber-200/80 bg-[#fffaf0] p-1.5 shadow-xs">
        {(
          [
            { id: 'all', label: 'الكل' },
            { id: 'weekly', label: 'أسبوعي' },
            { id: 'monthly', label: 'شهري' },
            { id: 'yearly', label: 'سنوي' }
          ] as Array<{ id: 'all' | BillFrequency; label: string }>
        ).map((tab) => {
          const active = freqFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFreqFilter(tab.id)}
              className={`rounded-xl py-1.5 px-1 text-[11px] sm:text-xs font-black transition active:scale-95 ${
                active
                  ? 'bg-[#1f6fe0] text-white shadow-xs'
                  : 'text-slate-600 hover:bg-amber-100/60'
              }`}
            >
              {tab.label} ({convertDigits(frequencyCounts[tab.id], numeralStyle)})
            </button>
          );
        })}
      </div>

      {/* Period Switcher + Compact 3-Stat Bar */}
      <div className="rounded-[24px] border-3 border-white bg-[#fffaf0] p-3.5 shadow-[0_0_0_1px_#e9dec4,0_8px_18px_rgba(120,95,40,0.09)] space-y-3">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => shiftPeriod(-1)}
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-amber-200 bg-white text-slate-700 hover:bg-amber-50 active:scale-95 transition"
            aria-label="الفترة السابقة"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <div className="text-center">
            <span className="font-display text-sm sm:text-base font-black text-[#1553b8]">
              {periodHeading.title}
            </span>
            {periodHeading.badge && (
              <span className="mr-2 rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-black text-[#1553b8]">
                {periodHeading.badge}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => shiftPeriod(1)}
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-amber-200 bg-white text-slate-700 hover:bg-amber-50 active:scale-95 transition"
            aria-label="الفترة القادمة"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-2xl border border-rose-200/80 bg-rose-50/70 p-2.5 text-center">
            <div className="text-[10px] font-black text-rose-700">{periodHeading.remainingLabel}</div>
            <div className="mt-0.5 text-sm sm:text-base font-black text-rose-900 tabular-nums">
              {formatAppNumber(stats.remainingTotal, undefined, numeralStyle)}
            </div>
            <div className="text-[9px] font-bold text-rose-600/80">ل.س جديدة</div>
          </div>

          <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/70 p-2.5 text-center">
            <div className="text-[10px] font-black text-emerald-700">تم دفعه</div>
            <div className="mt-0.5 text-sm sm:text-base font-black text-emerald-900 tabular-nums">
              {formatAppNumber(stats.paidTotal, undefined, numeralStyle)}
            </div>
            <div className="text-[9px] font-bold text-emerald-600/80">ل.س جديدة</div>
          </div>

          <div className="rounded-2xl border border-blue-200/80 bg-blue-50/70 p-2.5 text-center">
            <div className="text-[10px] font-black text-[#1553b8]">الالتزامات المدفوعة</div>
            <div className="mt-0.5 text-sm sm:text-base font-black text-slate-800 tabular-nums">
              {convertDigits(`${stats.paidCount} / ${stats.totalCount}`, numeralStyle)}
            </div>
            <div className="text-[9px] font-bold text-blue-600/80">
              {freqFilter === 'all' ? 'كل الالتزامات' : `التزام ${FREQUENCY_META[freqFilter].label}`}
            </div>
          </div>
        </div>
      </div>

      {/* Bills List or Clean Empty State with Quick Presets */}
      {billStatuses.length === 0 ? (
        <div className="rounded-[26px] border-2 border-dashed border-amber-300 bg-white/80 p-6 text-center space-y-4">
          <div className="text-4xl">💡</div>
          <div>
            <h3 className="font-display text-base font-black text-slate-800">
              {freqFilter === 'all'
                ? 'أضف فواتير والتزامات بيتك بضغطة واحدة'
                : `لا توجد التزامات (${FREQUENCY_META[freqFilter].label}) مضافة بعد`}
            </h3>
            <p className="mt-1 text-xs font-bold text-slate-500">
              يمكنك ضبط التكرار أسبوعياً أو شهرياً أو سنوياً لكل فاتورة أو اشتراك
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            {BILL_PRESETS.slice(0, 6).map((preset) => (
              <button
                key={preset.category}
                type="button"
                onClick={() => openAddModal(preset.category)}
                className="flex items-center gap-1.5 rounded-xl border-2 border-amber-200 bg-[#fffaf0] px-3 py-1.5 text-xs font-black text-slate-700 hover:border-blue-400 hover:bg-blue-50 active:scale-95 transition"
              >
                <span>{preset.emoji}</span>
                <span>+ {preset.label}</span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          {billStatuses.map(
            ({ bill, freq, periodKey, dueScheduleLabel, isPaid, status, statusLabel }) => {
              const meta = getCategoryMeta(bill.category);
              const freqMeta = FREQUENCY_META[freq];
              return (
                <div
                  key={bill.id}
                  className={`rounded-2xl border-2 p-3.5 transition ${
                    isPaid
                      ? 'border-emerald-200 bg-emerald-50/55'
                      : status === 'overdue'
                      ? 'border-rose-300 bg-white shadow-xs'
                      : status === 'soon'
                      ? 'border-amber-300 bg-white shadow-xs'
                      : 'border-amber-200/80 bg-white shadow-xs'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2.5">
                    {/* Right: Icon + Title + Details */}
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border text-xl ${meta.badgeClass}`}
                      >
                        {meta.emoji}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h4
                            className={`text-sm font-black truncate ${
                              isPaid
                                ? 'text-emerald-900 line-through decoration-emerald-500/60'
                                : 'text-slate-800'
                            }`}
                          >
                            {bill.title}
                          </h4>
                          <span
                            className={`rounded-lg border px-1.5 py-0.5 text-[10px] font-black ${freqMeta.badgeClass}`}
                          >
                            {freqMeta.label}
                          </span>
                          <span
                            className={`rounded-lg px-2 py-0.5 text-[10px] font-black ${
                              status === 'paid'
                                ? 'bg-emerald-100 text-emerald-800'
                                : status === 'overdue'
                                ? 'bg-rose-100 text-rose-700'
                                : status === 'soon'
                                ? 'bg-amber-100 text-amber-900'
                                : 'bg-sky-100 text-sky-800'
                            }`}
                          >
                            {statusLabel}
                          </span>
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-bold text-slate-500">
                          <span>الاستحقاق: {dueScheduleLabel}</span>
                          {bill.providerInfo && (
                            <span className="text-slate-400">· {bill.providerInfo}</span>
                          )}
                        </div>
                        {bill.note && (
                          <p className="mt-0.5 text-[11px] font-semibold text-slate-400 truncate">
                            {bill.note}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Left: Amount + Action */}
                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      <div className="text-sm font-black text-[#1553b8] tabular-nums">
                        {formatAppNumber(bill.amount, undefined, numeralStyle)}{' '}
                        <span className="text-[10px] font-bold text-slate-400">ل.س</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onToggleBillPaid(bill.id, periodKey)}
                          className={`flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-black transition active:scale-95 ${
                            isPaid
                              ? 'border border-emerald-300 bg-white text-emerald-700 hover:bg-emerald-50'
                              : 'bg-gradient-to-b from-[#5fdc7f] to-[#2fa84f] text-white shadow-[0_2px_0_#1f7c38] hover:brightness-105'
                          }`}
                        >
                          {isPaid ? (
                            <>
                              <Undo2 className="h-3.5 w-3.5" />
                              <span>تراجع</span>
                            </>
                          ) : (
                            <>
                              <Check className="h-3.5 w-3.5 stroke-[3]" />
                              <span>تم الدفع</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => openEditModal(bill)}
                          title="تعديل الالتزام"
                          className="flex h-7 w-7 items-center justify-center rounded-lg border border-amber-200 bg-amber-50/70 text-slate-600 hover:bg-blue-50 hover:text-[#1553b8] transition"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => onDeleteBill(bill.id)}
                          title="حذف الالتزام"
                          className="flex h-7 w-7 items-center justify-center rounded-lg border border-rose-200 bg-rose-50/70 text-rose-600 hover:bg-rose-100 transition"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            }
          )}
        </div>
      )}

      {/* Add / Edit Bill Modal */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-3.5 backdrop-blur-xs animate-fade-in"
          onClick={() => setShowModal(false)}
        >
          <form
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-[28px] border-4 border-white bg-[#fffdf8] p-5 shadow-2xl text-right space-y-4"
          >
            <div className="flex items-center justify-between border-b border-amber-200/80 pb-3">
              <h3 className="font-display text-lg font-black text-[#1553b8]">
                {editingId ? 'تعديل الفاتورة أو الالتزام' : 'إضافة فاتورة أو التزام'}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-100 text-slate-700 hover:bg-amber-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Frequency Picker (Weekly / Monthly / Yearly) */}
            <div className="space-y-1.5">
              <label className="flex items-center gap-1.5 text-xs font-black text-slate-700">
                <Repeat className="h-3.5 w-3.5 text-[#1f6fe0]" />
                <span>تكرار الالتزام</span>
              </label>
              <div className="grid grid-cols-3 gap-1.5 rounded-2xl border-2 border-amber-200/80 bg-[#fffaf0] p-1">
                {(['weekly', 'monthly', 'yearly'] as BillFrequency[]).map((freqOption) => {
                  const selected = frequency === freqOption;
                  return (
                    <button
                      key={freqOption}
                      type="button"
                      onClick={() => setFrequency(freqOption)}
                      className={`rounded-xl py-2 text-xs font-black transition active:scale-95 ${
                        selected
                          ? 'bg-[#1f6fe0] text-white shadow-xs'
                          : 'text-slate-600 hover:bg-white'
                      }`}
                    >
                      {FREQUENCY_META[freqOption].label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quick Category Picker */}
            <div className="space-y-1.5">
              <label className="block text-xs font-black text-slate-700">نوع الالتزام</label>
              <div className="grid grid-cols-3 gap-1.5">
                {BILL_PRESETS.map((preset) => {
                  const selected = category === preset.category;
                  return (
                    <button
                      key={preset.category}
                      type="button"
                      onClick={() => {
                        setCategory(preset.category);
                        if (!editingId && preset.defaultTitle) {
                          setTitle(preset.defaultTitle);
                        }
                      }}
                      className={`flex items-center justify-center gap-1 rounded-xl border-2 px-2 py-2 text-xs font-black transition active:scale-95 ${
                        selected
                          ? 'border-[#1f6fe0] bg-blue-50 text-[#1553b8] shadow-xs'
                          : 'border-amber-200/70 bg-white text-slate-700 hover:bg-amber-50/50'
                      }`}
                    >
                      <span>{preset.emoji}</span>
                      <span className="truncate">{preset.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Bill Title */}
            <div>
              <label className="block text-xs font-black text-slate-700 mb-1">اسم الالتزام</label>
              <input
                type="text"
                required
                maxLength={60}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مثلاً: اشتراك الأمبيرات، مصروف أسبوعي، تأمين سنوي..."
                className="w-full rounded-xl border-2 border-amber-200 bg-white px-3 py-2 text-sm font-bold text-slate-800 focus:border-blue-500 focus:outline-none"
              />
            </div>

            {/* Amount & Dynamic Due Schedule */}
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-black text-slate-700 mb-1">
                  المبلغ (ل.س جديدة)
                </label>
                <button
                  type="button"
                  onClick={() => setShowKeypad(true)}
                  className="flex w-full items-center justify-between rounded-xl border-2 border-emerald-200 bg-emerald-50/50 px-3 py-2 text-sm font-black text-emerald-900 hover:bg-emerald-50 transition tabular-nums"
                >
                  <span>{formatAppNumber(amount, undefined, numeralStyle)}</span>
                  <Calculator className="h-4 w-4 text-emerald-600" />
                </button>
              </div>

              {frequency === 'weekly' && (
                <div>
                  <label className="block text-xs font-black text-slate-700 mb-1">
                    يوم الاستحقاق بالأسبوع
                  </label>
                  <select
                    value={dueWeekday}
                    onChange={(e) => setDueWeekday(Number(e.target.value))}
                    className="w-full rounded-xl border-2 border-amber-200 bg-white px-3 py-2 text-sm font-black text-slate-800 focus:border-blue-500 focus:outline-none"
                  >
                    {WEEKDAY_OPTIONS.map((w) => (
                      <option key={w.jsDay} value={w.jsDay}>
                        كل يوم {w.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {frequency === 'monthly' && (
                <div>
                  <label className="block text-xs font-black text-slate-700 mb-1">
                    يوم الاستحقاق بالشهر
                  </label>
                  <select
                    value={dueDay}
                    onChange={(e) => setDueDay(Number(e.target.value))}
                    className="w-full rounded-xl border-2 border-amber-200 bg-white px-3 py-2 text-sm font-black text-slate-800 focus:border-blue-500 focus:outline-none"
                  >
                    {Array.from({ length: 31 }, (_, i) => i + 1).map((day) => (
                      <option key={day} value={day}>
                        يوم {convertDigits(day, numeralStyle)} من كل شهر
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {frequency === 'yearly' && (
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-black text-slate-700 mb-1">
                      شهر الاستحقاق
                    </label>
                    <select
                      value={dueMonth}
                      onChange={(e) => setDueMonth(Number(e.target.value))}
                      className="w-full rounded-xl border-2 border-amber-200 bg-white px-2.5 py-2 text-sm font-black text-slate-800 focus:border-blue-500 focus:outline-none"
                    >
                      {ARABIC_MONTHS.map((mName, idx) => (
                        <option key={mName} value={idx + 1}>
                          {mName}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-black text-slate-700 mb-1">
                      اليوم بالشهر
                    </label>
                    <select
                      value={dueDay}
                      onChange={(e) => setDueDay(Number(e.target.value))}
                      className="w-full rounded-xl border-2 border-amber-200 bg-white px-2.5 py-2 text-sm font-black text-slate-800 focus:border-blue-500 focus:outline-none"
                    >
                      {Array.from({ length: 31 }, (_, i) => i + 1).map((day) => (
                        <option key={day} value={day}>
                          يوم {convertDigits(day, numeralStyle)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
            </div>

            {/* Optional Provider / Meter Number */}
            <div>
              <label className="block text-xs font-black text-slate-700 mb-1">
                رقم الاشتراك / الجهة (اختياري)
              </label>
              <input
                type="text"
                maxLength={60}
                value={providerInfo}
                onChange={(e) => setProviderInfo(e.target.value)}
                placeholder="مثلاً: رقم خط الإنترنت أو اسم صاحب الأمبير"
                className="w-full rounded-xl border-2 border-amber-200 bg-white px-3 py-2 text-xs font-bold text-slate-800 focus:border-blue-500 focus:outline-none"
              />
            </div>

            {/* Optional Note */}
            <div>
              <label className="block text-xs font-black text-slate-700 mb-1">
                ملاحظة (اختياري)
              </label>
              <input
                type="text"
                maxLength={120}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="مثلاً: تجديد الاشتراك قبل الموعد..."
                className="w-full rounded-xl border-2 border-amber-200 bg-white px-3 py-2 text-xs font-bold text-slate-800 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button type="submit" className="toy-btn toy-btn-green flex-1 justify-center py-2.5 text-sm">
                {editingId ? 'حفظ التعديلات ✓' : 'حفظ الالتزام ✓'}
              </button>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-xl border-2 border-amber-200 bg-white px-4 py-2.5 text-xs font-black text-slate-600 hover:bg-amber-50"
              >
                إلغاء
              </button>
            </div>
          </form>
        </div>
      )}

      <CalculatorKeypadModal
        isOpen={showKeypad}
        initialValue={amount}
        title="مبلغ الفاتورة أو الالتزام"
        currencyLabel="ل.س جديدة"
        quickAdds={[100, 250, 500, 1000]}
        onConfirm={(val) => setAmount(val)}
        onClose={() => setShowKeypad(false)}
      />
    </div>
  );
};
