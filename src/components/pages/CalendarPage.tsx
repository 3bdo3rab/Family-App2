import React, { useEffect, useMemo, useState } from 'react';
import { CustomHoliday, HealthEvent, FamilyMember, Memory } from '../../types';
import {
  ChevronRight,
  ChevronLeft,
  Plus,
  Calendar,
  Sparkles,
  Trash2,
  CalendarHeart,
  Pencil,
  RotateCcw
} from 'lucide-react';
import {
  convertDigits,
  formatDisplayDate,
  formatDisplayTime,
  formatGregorianArabicDate,
  formatHijriArabicDate,
  useDisplayPrefs
} from '../../utils/formatPrefs';
import {
  CalendarHoliday,
  getHolidaysForDate,
  getUpcomingHolidays
} from '../../utils/calendarHolidays';
import { Storage } from '../../data/storage';
import { AddHolidayModal, HolidayEditDraft } from '../common/AddHolidayModal';
import { confirmDelete } from '../common/ConfirmDialog';

interface CalendarPageProps {
  events: HealthEvent[];
  members: FamilyMember[];
  memories: Memory[];
  onOpenAddEvent: (dateStr?: string) => void;
  onDeleteEvent: (id: string) => void;
  onViewEvent?: (event: HealthEvent) => void;
}

const dowNames = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

type HolidayFilter = 'all' | 'islamic' | 'custom' | 'other';

export const CalendarPage: React.FC<CalendarPageProps> = ({
  events,
  members,
  memories,
  onOpenAddEvent,
  onDeleteEvent
}) => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().slice(0, 10));
  const [customHolidays, setCustomHolidays] = useState<CustomHoliday[]>(() =>
    Storage.getCustomHolidays()
  );
  const [showAddHolidayModal, setShowAddHolidayModal] = useState(false);
  const [editingHoliday, setEditingHoliday] = useState<HolidayEditDraft | null>(null);
  const [holidayFilter, setHolidayFilter] = useState<HolidayFilter>('all');
  const { numeralStyle, dateDisplayMode, timeFormat, hijriAdjustment } = useDisplayPrefs();

  useEffect(() => {
    const sync = () => setCustomHolidays(Storage.getCustomHolidays());
    window.addEventListener('family-custom-holidays-changed', sync);
    return () => window.removeEventListener('family-custom-holidays-changed', sync);
  }, []);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const changeMonth = (delta: number) => {
    setCurrentDate(new Date(year, month + delta, 1));
  };

  const goToday = () => {
    const today = new Date();
    setCurrentDate(today);
    setSelectedDate(today.toISOString().slice(0, 10));
  };

  const toDateStr = (y: number, m: number, d: number) => {
    return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  };

  const jumpToDate = (dateStr: string) => {
    const target = new Date(dateStr + 'T12:00:00');
    setCurrentDate(new Date(target.getFullYear(), target.getMonth(), 1));
    setSelectedDate(dateStr);
  };

  const openAddHoliday = () => {
    setEditingHoliday(null);
    setShowAddHolidayModal(true);
  };

  const openEditHoliday = (h: CalendarHoliday) => {
    setEditingHoliday({
      id: h.customId,
      replacesId: h.replacesId ?? (h.isCustom ? undefined : h.id),
      title: h.title,
      calendar: h.calendarType,
      month: h.month,
      day: h.day,
      icon: h.icon,
      note: h.note
    });
    setShowAddHolidayModal(true);
  };

  const handleSaveCustomHoliday = (data: Omit<CustomHoliday, 'id'> & { id?: string }) => {
    if (data.id) {
      const next = customHolidays.map((c) =>
        c.id === data.id
          ? {
              ...c,
              title: data.title,
              calendar: data.calendar,
              month: data.month,
              day: data.day,
              icon: data.icon,
              note: data.note,
              replacesId: data.replacesId
            }
          : c
      );
      setCustomHolidays(next);
      Storage.setCustomHolidays(next);
      return;
    }

    const created: CustomHoliday = {
      id: `ch-${Date.now()}`,
      title: data.title,
      calendar: data.calendar,
      month: data.month,
      day: data.day,
      icon: data.icon,
      note: data.note,
      replacesId: data.replacesId
    };
    const next = [created, ...customHolidays];
    setCustomHolidays(next);
    Storage.setCustomHolidays(next);
  };

  const handleDeleteCustomHoliday = async (customId: string, title: string) => {
    const ok = await confirmDelete({
      title: 'حذف المناسبة أو العيد؟',
      itemName: title,
      message: 'هل تريد حذف هذه المناسبة المضافة من الروزنامة؟'
    });
    if (!ok) return;
    const next = customHolidays.filter((c) => c.id !== customId);
    setCustomHolidays(next);
    Storage.setCustomHolidays(next);
  };

  const handleRevertHolidayOverride = async (customId: string, title: string) => {
    const ok = await confirmDelete({
      title: 'استعادة المناسبة الأصلية؟',
      itemName: title,
      message: 'سيتم إرجاع الاسم والتاريخ الافتراضي لهذه المناسبة.'
    });
    if (!ok) return;
    const next = customHolidays.filter((c) => c.id !== customId);
    setCustomHolidays(next);
    Storage.setCustomHolidays(next);
  };

  // Full year of upcoming holidays (includes Eid al-Fitr, Eid al-Adha, Hijri New Year & custom occasions)
  const upcomingHolidays = useMemo(
    () => getUpcomingHolidays(new Date(), hijriAdjustment, 40, customHolidays),
    [hijriAdjustment, customHolidays]
  );

  const pureCustomCount = useMemo(
    () => customHolidays.filter((c) => !c.replacesId).length,
    [customHolidays]
  );

  const filteredHolidays = useMemo(() => {
    if (holidayFilter === 'all') return upcomingHolidays;
    if (holidayFilter === 'islamic') {
      return upcomingHolidays.filter((u) => u.holiday.category === 'islamic');
    }
    if (holidayFilter === 'custom') {
      return upcomingHolidays.filter((u) => u.holiday.isCustom && !u.holiday.replacesId);
    }
    return upcomingHolidays.filter(
      (u) => u.holiday.category === 'national' || u.holiday.category === 'social'
    );
  }, [upcomingHolidays, holidayFilter]);

  // Get items for a given date
  const getDayItems = (dateStr: string) => {
    const d = new Date(dateStr + 'T12:00:00');
    const items: Array<{
      kind: 'holiday' | 'birthday' | 'memory' | 'health' | 'medicine' | 'event';
      icon: string;
      title: string;
      sub: string;
      time?: string;
      photo?: string;
      id?: string;
      holidayObj?: CalendarHoliday;
    }> = [];

    // Islamic, National, Social & User-Added Holidays
    getHolidaysForDate(d, hijriAdjustment, customHolidays).forEach((h) => {
      items.push({
        kind: 'holiday',
        icon: h.icon,
        title: h.title,
        sub: convertDigits(h.subtitle, numeralStyle),
        holidayObj: h
      });
    });

    // Birthdays
    members.forEach((m) => {
      const birth = new Date(m.birthDate + 'T12:00:00');
      if (birth.getMonth() === d.getMonth() && birth.getDate() === d.getDate()) {
        const age = d.getFullYear() - birth.getFullYear();
        items.push({
          kind: 'birthday',
          icon: '🎂',
          title: `عيد ميلاد ${m.name}`,
          sub: `${convertDigits(String(age), numeralStyle)} سنوات`
        });
      }
    });

    // Memories
    memories
      .filter((m) => m.date === dateStr)
      .forEach((m) => {
        items.push({
          kind: 'memory',
          icon: m.icon || '✨',
          title: m.title,
          sub: m.child
        });
      });

    // Events
    events
      .filter((e) => e.date === dateStr)
      .forEach((e) => {
        const icon = e.type === 'health' ? '🩺' : e.type === 'medicine' ? '💊' : '✨';
        items.push({
          id: e.id,
          kind: e.type,
          icon,
          title: e.title,
          sub: e.child,
          time: e.time,
          photo: e.photo
        });
      });

    return items;
  };

  // Calendar math
  const firstDayIndex = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayStr = new Date().toISOString().slice(0, 10);

  const selectedDayItems = getDayItems(selectedDate);
  const selectedD = new Date(selectedDate + 'T12:00:00');
  const selectedDateArabic = formatDisplayDate(selectedD, {
    mode: dateDisplayMode,
    includeWeekday: true,
    hijriAdjustment,
    numeralStyle,
    separator: ' • '
  });

  const gregMonthLabel = formatGregorianArabicDate(currentDate, {
    monthYearOnly: true,
    numeralStyle
  });
  const hijriStartMonth = formatHijriArabicDate(new Date(year, month, 1), {
    monthYearOnly: true,
    hijriAdjustment,
    numeralStyle
  });
  const hijriEndMonth = formatHijriArabicDate(new Date(year, month, daysInMonth), {
    monthYearOnly: true,
    hijriAdjustment,
    numeralStyle
  });
  const hijriMonthLabel =
    hijriStartMonth === hijriEndMonth ? hijriStartMonth : `${hijriStartMonth} / ${hijriEndMonth}`;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h2 className="font-display text-2xl font-black text-[#1553b8] flex items-center gap-2">
            <Calendar className="h-6 w-6 text-[#1f6fe0]" />
            الروزنامة والمواعيد
          </h2>
          <p className="text-xs font-bold text-[#7b8496]">
            الأعياد، أعياد الميلاد، مواعيد الأطباء، الأدوية، ومناسبات العيلة الخاصة
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={openAddHoliday}
            className="toy-btn toy-btn-green text-xs py-2 px-3"
          >
            <CalendarHeart className="h-4 w-4" /> إضافة مناسبة / عيد
          </button>
          <button
            onClick={() => onOpenAddEvent(selectedDate)}
            className="toy-btn toy-btn-blue text-xs py-2 px-3.5"
          >
            <Plus className="h-4 w-4" /> إضافة موعد
          </button>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-3 sm:gap-4 text-xs font-bold text-slate-600 bg-white/70 p-3 rounded-2xl border border-amber-200/80">
        <span className="flex items-center gap-1.5">
          <i className="h-2.5 w-2.5 rounded-full bg-emerald-500 inline-block" /> أعياد ومناسبات
        </span>
        <span className="flex items-center gap-1.5">
          <i className="h-2.5 w-2.5 rounded-full bg-amber-400 inline-block" /> أعياد ميلاد
        </span>
        <span className="flex items-center gap-1.5">
          <i className="h-2.5 w-2.5 rounded-full bg-orange-400 inline-block" /> ذكريات
        </span>
        <span className="flex items-center gap-1.5">
          <i className="h-2.5 w-2.5 rounded-full bg-purple-500 inline-block" /> موعد طبيب
        </span>
        <span className="flex items-center gap-1.5">
          <i className="h-2.5 w-2.5 rounded-full bg-red-500 inline-block" /> موعد دواء
        </span>
        <span className="flex items-center gap-1.5">
          <i className="h-2.5 w-2.5 rounded-full bg-blue-500 inline-block" /> مناسبات أخرى
        </span>
      </div>

      {/* Calendar Grid Container */}
      <div className="rounded-[26px] border-4 border-white bg-[#fffaf0] p-4 sm:p-6 shadow-[0_0_0_1px_#e9dec4,0_10px_20px_rgba(120,95,40,0.1)]">
        {/* Toolbar */}
        <div className="flex items-center justify-between mb-5">
          <button
            onClick={() => changeMonth(1)}
            className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-amber-200 bg-white font-bold text-slate-700 shadow-sm hover:bg-slate-50 active:scale-95"
            aria-label="الشهر القادم"
          >
            <ChevronRight className="h-5 w-5" />
          </button>

          <div className="flex flex-col sm:flex-row items-center gap-2 sm:gap-3 text-center">
            <div>
              {dateDisplayMode === 'gregorian' && (
                <span className="font-display text-lg sm:text-xl font-black text-[#1553b8]">
                  {gregMonthLabel}
                </span>
              )}
              {dateDisplayMode === 'hijri' && (
                <span className="font-display text-base sm:text-lg font-black text-[#1553b8]">
                  🌙 {hijriMonthLabel}
                </span>
              )}
              {dateDisplayMode === 'both' && (
                <div className="leading-tight">
                  <div className="font-display text-base sm:text-xl font-black text-[#1553b8]">
                    {gregMonthLabel}
                  </div>
                  <div className="text-[11px] font-black text-emerald-700 mt-0.5">
                    🌙 {hijriMonthLabel}
                  </div>
                </div>
              )}
            </div>
            <button
              onClick={goToday}
              className="rounded-xl border-2 border-blue-200 bg-white px-3 py-1 text-xs font-black text-[#1f6fe0] shadow-sm hover:bg-blue-50"
            >
              اليوم
            </button>
          </div>

          <button
            onClick={() => changeMonth(-1)}
            className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-amber-200 bg-white font-bold text-slate-700 shadow-sm hover:bg-slate-50 active:scale-95"
            aria-label="الشهر الماضي"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
        </div>

        {/* Days of Week Row */}
        <div className="grid grid-cols-7 gap-1.5 text-center text-xs font-black text-slate-400 mb-2">
          {dowNames.map((name) => (
            <span key={name} className="py-1">
              {name}
            </span>
          ))}
        </div>

        {/* Days Cells Grid */}
        <div className="grid grid-cols-7 gap-1.5">
          {/* Pad cells before first day */}
          {Array.from({ length: firstDayIndex }).map((_, idx) => (
            <div key={`pad-${idx}`} className="min-h-[56px] sm:min-h-[68px] opacity-20" />
          ))}

          {/* Days */}
          {Array.from({ length: daysInMonth }).map((_, i) => {
            const day = i + 1;
            const dateStr = toDateStr(year, month, day);
            const isToday = dateStr === todayStr;
            const isSelected = dateStr === selectedDate;
            const dayItems = getDayItems(dateStr);
            const hasHoliday = dayItems.some((item) => item.kind === 'holiday');
            const hijriDayNum =
              dateDisplayMode !== 'gregorian'
                ? formatHijriArabicDate(new Date(year, month, day), {
                    dayOnly: true,
                    hijriAdjustment,
                    numeralStyle
                  })
                : '';

            return (
              <button
                key={`day-${day}`}
                onClick={() => setSelectedDate(dateStr)}
                className={`relative flex min-h-[56px] sm:min-h-[68px] flex-col items-end justify-between rounded-xl sm:rounded-2xl border-2 p-1.5 sm:p-2 text-right transition ${
                  isSelected
                    ? 'border-[#1f6fe0] bg-[#e8f1ff] shadow-md'
                    : isToday
                    ? 'border-amber-400 bg-amber-50/80'
                    : hasHoliday
                    ? 'border-emerald-300/90 bg-emerald-50/50 hover:border-emerald-400'
                    : 'border-[#e9dec4] bg-white hover:border-blue-300'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-0.5">
                  {dateDisplayMode === 'both' ? (
                    <span className="text-[10px] font-black text-emerald-700/90 tabular-nums">
                      {hijriDayNum}
                    </span>
                  ) : (
                    <span />
                  )}
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-black tabular-nums ${
                      isToday
                        ? 'bg-[#1f6fe0] text-white shadow-sm'
                        : isSelected
                        ? 'text-[#1f6fe0] font-black'
                        : hasHoliday
                        ? 'text-emerald-800 font-black'
                        : 'text-slate-800'
                    }`}
                  >
                    {dateDisplayMode === 'hijri' ? hijriDayNum : convertDigits(day, numeralStyle)}
                  </span>
                </div>

                {/* Event Category Dots */}
                {dayItems.length > 0 && (
                  <div className="flex w-full flex-wrap gap-1 mt-1 justify-start">
                    {dayItems.slice(0, 4).map((item, itemIdx) => {
                      const dotColor =
                        item.kind === 'holiday'
                          ? 'bg-emerald-500'
                          : item.kind === 'birthday'
                          ? 'bg-amber-400'
                          : item.kind === 'memory'
                          ? 'bg-orange-400'
                          : item.kind === 'health'
                          ? 'bg-purple-500'
                          : item.kind === 'medicine'
                          ? 'bg-red-500'
                          : 'bg-blue-500';
                      return <i key={itemIdx} className={`h-1.5 w-1.5 rounded-full ${dotColor}`} />;
                    })}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Day Agenda */}
      <div className="rounded-[26px] border-4 border-white bg-[#fffaf0] p-5 shadow-[0_0_0_1px_#e9dec4,0_8px_18px_rgba(120,95,40,0.1)]">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h3 className="font-display text-base font-black text-[#1553b8]">
            أحداث {selectedDateArabic}
          </h3>
          <button
            onClick={() => onOpenAddEvent(selectedDate)}
            className="text-xs font-black text-[#1f6fe0] bg-white border border-blue-200 px-3 py-1 rounded-xl hover:bg-blue-50"
          >
            + موعد في هذا اليوم
          </button>
        </div>

        <div className="space-y-2.5">
          {selectedDayItems.length === 0 ? (
            <div className="py-8 text-center text-xs font-bold text-slate-400">
              ما في أي أحداث أو مواعيد مسجلة في هذا اليوم ✨
            </div>
          ) : (
            selectedDayItems.map((item, idx) => (
              <div
                key={idx}
                className={`flex items-center justify-between gap-3 rounded-2xl border p-3 shadow-sm ${
                  item.kind === 'holiday'
                    ? 'border-emerald-200 bg-emerald-50/70'
                    : 'border-amber-200/80 bg-white'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`flex h-10 w-10 items-center justify-center rounded-xl text-xl shadow-inner ${
                      item.kind === 'holiday' ? 'bg-emerald-100' : 'bg-amber-100'
                    }`}
                  >
                    {item.icon}
                  </span>
                  <div>
                    <b
                      className={`block text-xs sm:text-sm font-black ${
                        item.kind === 'holiday' ? 'text-emerald-900' : 'text-slate-800'
                      }`}
                    >
                      {item.title}
                    </b>
                    <span
                      className={`text-[11px] font-bold ${
                        item.kind === 'holiday' ? 'text-emerald-700/90' : 'text-slate-500'
                      }`}
                    >
                      {item.sub}{' '}
                      {item.time
                        ? `· ⏰ ${formatDisplayTime(item.time, { timeFormat, numeralStyle })}`
                        : ''}
                      {item.photo ? ' · 📷 صورة مرفقة' : ''}
                    </span>
                  </div>
                </div>

                {item.id && (
                  <button
                    onClick={() => onDeleteEvent(item.id!)}
                    className="p-1 text-slate-300 hover:text-red-500 transition"
                    title="حذف الموعد"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}

                {item.holidayObj && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditHoliday(item.holidayObj!)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-emerald-700 hover:bg-emerald-100 transition"
                      title="تعديل الاسم والتاريخ"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    {item.holidayObj.customId && item.holidayObj.replacesId && (
                      <button
                        type="button"
                        onClick={() =>
                          handleRevertHolidayOverride(
                            item.holidayObj!.customId!,
                            item.holidayObj!.title
                          )
                        }
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-amber-600 hover:bg-amber-100 transition"
                        title="استعادة الاسم والتاريخ الأصلي"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {item.holidayObj.customId && !item.holidayObj.replacesId && (
                      <button
                        type="button"
                        onClick={() =>
                          handleDeleteCustomHoliday(
                            item.holidayObj!.customId!,
                            item.holidayObj!.title
                          )
                        }
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-rose-400 hover:bg-rose-50 hover:text-rose-600 transition"
                        title="حذف المناسبة"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Upcoming Islamic, National & Custom Holidays (Full Year) */}
      <div className="rounded-[26px] border-4 border-white bg-[#fffaf0] p-4 sm:p-5 shadow-[0_0_0_1px_#e9dec4,0_8px_18px_rgba(120,95,40,0.1)] space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-black text-emerald-800 flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-emerald-600" />
              المناسبات والأعياد القادمة
            </h3>
            <p className="text-[11px] font-bold text-slate-500">
              عيد الفطر، عيد الأضحى، رأس السنة الهجرية ومناسبات عيلتك الخاصة — اضغط للانتقال
            </p>
          </div>
          <button
            type="button"
            onClick={openAddHoliday}
            className="flex items-center gap-1 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-black text-emerald-800 hover:bg-emerald-100 active:scale-95 transition"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>أضف مناسبة</span>
          </button>
        </div>

        {/* Category Filter Switcher */}
        <div className="grid grid-cols-4 gap-1 rounded-2xl border border-amber-200/80 bg-white p-1">
          {(
            [
              { id: 'all', label: 'الكل' },
              { id: 'islamic', label: 'إسلامية 🌙' },
              { id: 'custom', label: `مناسباتنا (${convertDigits(pureCustomCount, numeralStyle)})` },
              { id: 'other', label: 'وطنية وعامة' }
            ] as Array<{ id: HolidayFilter; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setHolidayFilter(tab.id)}
              className={`rounded-xl py-1.5 px-1 text-[11px] font-black transition active:scale-95 truncate ${
                holidayFilter === tab.id
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-amber-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {filteredHolidays.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-emerald-200 bg-white/80 py-6 px-4 text-center space-y-2">
            <p className="text-xs font-bold text-slate-500">
              {holidayFilter === 'custom'
                ? 'ما أضفت مناسبات خاصة بعد — أضف ذكرى زواج أو عيد خاص ليظهر هنا تلقائياً كل سنة!'
                : 'لا توجد مناسبات في هذا القسم حالياً.'}
            </p>
            {holidayFilter === 'custom' && (
              <button
                type="button"
                onClick={openAddHoliday}
                className="toy-btn toy-btn-green text-xs py-1.5 px-3.5"
              >
                <Plus className="h-3.5 w-3.5" /> إضافة أول مناسبة
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {filteredHolidays.map((entry) => {
              const formattedDate = formatDisplayDate(entry.date, {
                mode: dateDisplayMode,
                hijriAdjustment,
                numeralStyle,
                separator: ' · '
              });
              const remainingLabel =
                entry.daysRemaining === 0
                  ? 'اليوم 🎉'
                  : entry.daysRemaining === 1
                  ? 'غداً'
                  : `بعد ${convertDigits(entry.daysRemaining, numeralStyle)} يوم`;

              return (
                <div
                  key={`${entry.holiday.id}-${entry.dateStr}`}
                  className="flex items-center justify-between gap-2 rounded-2xl border border-emerald-200/80 bg-white p-3 text-right shadow-2xs hover:border-emerald-400 hover:bg-emerald-50/40 transition"
                >
                  <button
                    type="button"
                    onClick={() => jumpToDate(entry.dateStr)}
                    className="flex items-center gap-2.5 min-w-0 flex-1 text-right"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 border border-emerald-200/70 text-lg">
                      {entry.holiday.icon}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-black text-slate-800 truncate">
                        {entry.holiday.title}
                      </div>
                      <div className="text-[10px] font-bold text-slate-500 truncate mt-0.5">
                        {formattedDate}
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <span className="rounded-lg bg-emerald-100 px-2 py-0.5 text-[10px] font-black text-emerald-800 tabular-nums">
                      {remainingLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => openEditHoliday(entry.holiday)}
                      title="تعديل الاسم والتاريخ"
                      aria-label={`تعديل ${entry.holiday.title}`}
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-[#1f6fe0] hover:bg-blue-50 transition"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    {entry.holiday.customId && entry.holiday.replacesId && (
                      <button
                        type="button"
                        onClick={() =>
                          handleRevertHolidayOverride(entry.holiday.customId!, entry.holiday.title)
                        }
                        title="استعادة الاسم والتاريخ الأصلي"
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-amber-600 hover:bg-amber-50 transition"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {entry.holiday.isCustom &&
                      !entry.holiday.replacesId &&
                      entry.holiday.customId && (
                        <button
                          type="button"
                          onClick={() =>
                            handleDeleteCustomHoliday(entry.holiday.customId!, entry.holiday.title)
                          }
                          title="حذف المناسبة"
                          className="flex h-7 w-7 items-center justify-center rounded-lg text-rose-400 hover:bg-rose-50 hover:text-rose-600 transition"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add / Edit Holiday / Occasion Modal */}
      <AddHolidayModal
        isOpen={showAddHolidayModal}
        initialMonth={selectedD.getMonth() + 1}
        initialDay={selectedD.getDate()}
        editingHoliday={editingHoliday}
        onSave={handleSaveCustomHoliday}
        onClose={() => {
          setShowAddHolidayModal(false);
          setEditingHoliday(null);
        }}
      />
    </div>
  );
};
