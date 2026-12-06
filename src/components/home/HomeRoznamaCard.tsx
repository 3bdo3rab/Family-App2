import React, { useState, useEffect, useMemo, useRef } from 'react';
import { updateWidgetPrayer } from '../../utils/androidWidgetBridge';
import {
  MoreVertical,
  ChevronLeft,
  ChevronRight,
  X,
  Check,
  RotateCcw,
  SlidersHorizontal,
  CalendarDays,
  Compass,
  Plus,
  Trash2,
  Pencil
} from 'lucide-react';
import { AppTab, CustomHoliday, PrayerSettings, RoznamaLayoutStyle } from '../../types';
import { cityCoords } from '../../data/mockData';
import { Storage } from '../../data/storage';
import {
  convertDigits,
  getHijriNumericParts,
  useDisplayPrefs
} from '../../utils/formatPrefs';
import { getUpcomingHolidays } from '../../utils/calendarHolidays';
import { AddHolidayModal, HolidayEditDraft } from '../common/AddHolidayModal';
import { confirmDelete } from '../common/ConfirmDialog';

interface HomeRoznamaCardProps {
  cityKey: string;
  onCityChange: (newCityKey: string) => void;
  onNavigateTab: (tab: AppTab) => void;
  onShowToast: (msg: string) => void;
}

type PrayerKey = 'Fajr' | 'Sunrise' | 'Dhuhr' | 'Asr' | 'Maghrib' | 'Isha';

interface RoznamaPrayer {
  key: PrayerKey;
  label: string;
  time24: string; // HH:mm
}

type ActiveModal =
  | null
  | 'menu'
  | 'goto'
  | 'goto_gregorian'
  | 'goto_hijri'
  | 'goto_holidays'
  | 'style'
  | 'settings';

const WEEKDAY_CALLIGRAPHY = [
  'الأَحَد',
  'الاِثْنَيْن',
  'الثُّلَاثَاء',
  'الأَرْبِعَاء',
  'الخَمِيس',
  'الجُمُعَة',
  'السَّبْت'
];

const WEEKDAY_PLAIN = [
  'الأحد',
  'الاثنين',
  'الثلاثاء',
  'الأربعاء',
  'الخميس',
  'الجمعة',
  'السبت'
];

const LEV_MONTHS = [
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

const HIJRI_MONTHS = [
  'مُحَرَّم',
  'صَفَر',
  'رَبِيع الأَوَّل',
  'رَبِيع الآخِر',
  'جُمَادَى الأُولَى',
  'جُمَادَى الآخِر',
  'رَجَب',
  'شَعْبَان',
  'رَمَضَان',
  'شَوَّال',
  'ذُو القَعْدَة',
  'ذُو الحِجَّة'
];

const SAT_HEADERS_SHORT = ['سبت', 'أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة'];
const SAT_HEADERS_FULL = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];

const LAYOUT_OPTIONS: { id: RoznamaLayoutStyle; label: string }[] = [
  { id: 'original', label: 'الشكل الأصلي' },
  { id: 'large_prayers', label: 'حجم أكبر لأوقات الصلاة' },
  { id: 'gregorian_calendar', label: 'الشكل الأصلي مع تقويم ميلادي' },
  { id: 'hijri_calendar', label: 'الشكل الأصلي مع تقويم هجري' },
  { id: 'analog_clock', label: 'الشكل الأصلي مع ساعة للوقت الحالي' }
];

const DEFAULT_RAW_TIMINGS: Record<PrayerKey, string> = {
  Fajr: '05:15',
  Sunrise: '06:42',
  Dhuhr: '12:18',
  Asr: '15:15',
  Maghrib: '17:48',
  Isha: '19:12'
};

const parseTimeToMinutes = (timeStr: string): number => {
  const clean = timeStr.split(' ')[0];
  const [h, m] = clean.split(':').map(Number);
  if (isNaN(h) || isNaN(m)) return 0;
  return h * 60 + m;
};

const formatMinutesToTime24 = (totalMinutes: number): string => {
  const normalized = ((totalMinutes % 1440) + 1440) % 1440;
  const hh = Math.floor(normalized / 60);
  const mm = normalized % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
};

const applyMinuteOffset = (timeStr: string, offsetMinutes: number): string => {
  return formatMinutesToTime24(parseTimeToMinutes(timeStr) + offsetMinutes);
};

const formatCompactPrayerTime = (
  time24: string,
  timeFormat: '12' | '24',
  numeralStyle: 'arabic' | 'english'
): string => {
  const [hRaw, mRaw] = time24.split(':').map(Number);
  if (isNaN(hRaw) || isNaN(mRaw)) return convertDigits(time24, numeralStyle);
  const mm = String(mRaw).padStart(2, '0');
  if (timeFormat === '24') {
    return convertDigits(`${String(hRaw).padStart(2, '0')}:${mm}`, numeralStyle);
  }
  const h12 = hRaw % 12 === 0 ? 12 : hRaw % 12;
  return convertDigits(`${h12}:${mm}`, numeralStyle);
};

const isSameDay = (a: Date, b: Date): boolean =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

const toSatFirstCol = (d: Date): number => (d.getDay() + 1) % 7;

const pad2 = (n: number): string => String(n).padStart(2, '0');

const buildGregorianMonthCells = (year: number, monthIndex: number): (Date | null)[] => {
  const firstDay = new Date(year, monthIndex, 1);
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const leadBlanks = toSatFirstCol(firstDay);
  const cells: (Date | null)[] = Array(leadBlanks).fill(null);
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(new Date(year, monthIndex, d));
  }
  return cells;
};

const getSafeHijriParts = (
  date: Date,
  hijriAdjustment: number
): { day: number; month: number; year: number } => {
  return getHijriNumericParts(date, hijriAdjustment) || { day: 1, month: 1, year: 1448 };
};

interface HijriCellItem {
  hijriDay: number;
  gregDate: Date;
}

const buildHijriMonthGrid = (
  targetYear: number,
  targetMonth: number,
  hijriAdjustment: number
): { cells: (HijriCellItem | null)[]; firstDate: Date | null } => {
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  const todayH = getSafeHijriParts(today, hijriAdjustment);
  const monthDiff = (targetYear - todayH.year) * 12 + (targetMonth - todayH.month);
  const estDays = Math.round(monthDiff * 29.5306) - (todayH.day - 1);

  const approxStart = new Date(today);
  approxStart.setDate(approxStart.getDate() + estDays);

  let foundDate: Date | null = null;
  for (let delta = 0; delta <= 45; delta++) {
    const candidates = delta === 0 ? [0] : [delta, -delta];
    for (const off of candidates) {
      const probe = new Date(approxStart);
      probe.setDate(probe.getDate() + off);
      const h = getSafeHijriParts(probe, hijriAdjustment);
      if (h.year === targetYear && h.month === targetMonth) {
        foundDate = probe;
        break;
      }
    }
    if (foundDate) break;
  }

  if (!foundDate) {
    return { cells: [], firstDate: null };
  }

  // Walk back to Hijri day 1
  const cursor = new Date(foundDate);
  let guard = 0;
  while (guard < 35) {
    const prev = new Date(cursor);
    prev.setDate(prev.getDate() - 1);
    const prevH = getSafeHijriParts(prev, hijriAdjustment);
    if (prevH.year === targetYear && prevH.month === targetMonth) {
      cursor.setTime(prev.getTime());
    } else {
      break;
    }
    guard++;
  }

  const firstDate = new Date(cursor);
  const leadBlanks = toSatFirstCol(firstDate);
  const cells: (HijriCellItem | null)[] = Array(leadBlanks).fill(null);

  for (let i = 0; i < 31; i++) {
    const d = new Date(firstDate);
    d.setDate(firstDate.getDate() + i);
    const h = getSafeHijriParts(d, hijriAdjustment);
    if (h.year !== targetYear || h.month !== targetMonth) break;
    cells.push({ hijriDay: h.day, gregDate: d });
  }

  return { cells, firstDate };
};

interface HolidayRowItem {
  id: string;
  rawHolidayId: string;
  customId?: string;
  replacesId?: string;
  title: string;
  icon: string;
  date: Date;
  daysUntil: number;
  dateCode: string;
  isHijri: boolean;
  calendar: 'gregorian' | 'hijri';
  month: number;
  day: number;
  note?: string;
  isCustom?: boolean;
}

const buildRoznamaHolidays = (
  fromDate: Date,
  hijriAdjustment: number,
  customHolidays: CustomHoliday[]
): HolidayRowItem[] => {
  const base = new Date(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate());
  const upcoming = getUpcomingHolidays(base, hijriAdjustment, 36, customHolidays);

  const items: HolidayRowItem[] = upcoming.map((u, idx) => {
    const isHijri = u.holiday.calendarType === 'hijri';
    let dateCode = `${u.date.getFullYear()} / ${pad2(u.date.getMonth() + 1)} / ${pad2(u.date.getDate())}`;
    if (isHijri) {
      const h = getSafeHijriParts(u.date, hijriAdjustment);
      dateCode = `${h.year} / ${pad2(h.month)} / ${pad2(h.day)} هـ`;
    }
    return {
      id: `${u.holiday.id}-${idx}`,
      rawHolidayId: u.holiday.id,
      customId: u.holiday.customId,
      replacesId: u.holiday.replacesId,
      title: u.holiday.title,
      icon: u.holiday.icon,
      date: u.date,
      daysUntil: u.daysRemaining,
      dateCode,
      isHijri,
      calendar: u.holiday.calendarType,
      month: u.holiday.month,
      day: u.holiday.day,
      note: u.holiday.note,
      isCustom: u.holiday.isCustom
    };
  });

  // Add Christmas (Dec 25) if not already present or overridden
  const hasChristmas = items.some(
    (it) => it.title.includes('الميلاد') || it.replacesId === 'greg-christmas'
  );
  if (!hasChristmas) {
    let xmas = new Date(base.getFullYear(), 11, 25);
    if (xmas < base) {
      xmas = new Date(base.getFullYear() + 1, 11, 25);
    }
    const diffDays = Math.round((xmas.getTime() - base.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays <= 365) {
      items.push({
        id: 'greg-christmas',
        rawHolidayId: 'greg-christmas',
        title: 'عيد الميلاد',
        icon: '🎄',
        date: xmas,
        daysUntil: diffDays,
        dateCode: `${xmas.getFullYear()} / 12 / 25`,
        isHijri: false,
        calendar: 'gregorian',
        month: 12,
        day: 25
      });
    }
  }

  return items.sort((a, b) => a.daysUntil - b.daysUntil);
};

// Live Analog Clock SVG Widget
const AnalogClockWidget: React.FC<{
  now: Date;
  timeFormat: '12' | '24';
  numeralStyle: 'arabic' | 'english';
  compact?: boolean;
}> = ({ now, timeFormat, numeralStyle, compact }) => {
  const hours = now.getHours();
  const minutes = now.getMinutes();
  const seconds = now.getSeconds();

  const secondAngle = seconds * 6;
  const minuteAngle = minutes * 6 + seconds * 0.1;
  const hourAngle = (hours % 12) * 30 + minutes * 0.5;

  const digitalText = useMemo(() => {
    const ss = pad2(seconds);
    const mm = pad2(minutes);
    if (timeFormat === '24') {
      return convertDigits(`${pad2(hours)}:${mm}:${ss}`, numeralStyle);
    }
    const h12 = hours % 12 === 0 ? 12 : hours % 12;
    const ampm = hours >= 12 ? 'PM' : 'AM';
    return `${convertDigits(`${h12}:${mm}:${ss}`, numeralStyle)} ${ampm}`;
  }, [hours, minutes, seconds, timeFormat, numeralStyle]);

  return (
    <div className="flex flex-col items-center justify-center h-full w-full py-1.5 px-1 select-none">
      <svg
        viewBox="0 0 150 150"
        className={compact ? 'w-[96px] h-[96px]' : 'w-[106px] h-[106px] sm:w-[116px] sm:h-[116px]'}
        aria-label="ساعة الوقت الحالي"
      >
        {/* Outer soft warm face */}
        <circle
          cx="75"
          cy="75"
          r="70"
          fill="#fffdf8"
          stroke="#e4d5b4"
          strokeWidth="3.5"
        />
        <circle
          cx="75"
          cy="75"
          r="65"
          fill="none"
          stroke="#f3e8cf"
          strokeWidth="1"
        />

        {/* 60 Tick Marks */}
        {Array.from({ length: 60 }).map((_, idx) => {
          const isHour = idx % 5 === 0;
          const angleRad = ((idx * 6 - 90) * Math.PI) / 180;
          const rOuter = 63.5;
          const rInner = isHour ? 57.5 : 61;
          return (
            <line
              key={idx}
              x1={75 + rInner * Math.cos(angleRad)}
              y1={75 + rInner * Math.sin(angleRad)}
              x2={75 + rOuter * Math.cos(angleRad)}
              y2={75 + rOuter * Math.sin(angleRad)}
              stroke={isHour ? '#1553b8' : '#b7a98c'}
              strokeWidth={isHour ? '2' : '1'}
              strokeLinecap="round"
            />
          );
        })}

        {/* 12 Hour Numerals */}
        {Array.from({ length: 12 }).map((_, i) => {
          const num = i === 0 ? 12 : i;
          const angleRad = ((i * 30 - 90) * Math.PI) / 180;
          const r = 48.5;
          const x = 75 + r * Math.cos(angleRad);
          const y = 75 + r * Math.sin(angleRad);
          return (
            <text
              key={num}
              x={x}
              y={y}
              textAnchor="middle"
              dominantBaseline="central"
              fill="#243044"
              fontSize="11.5"
              fontWeight="800"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {convertDigits(String(num), numeralStyle)}
            </text>
          );
        })}

        {/* Hour Hand */}
        <line
          x1="75"
          y1="75"
          x2="75"
          y2="42"
          stroke="#243044"
          strokeWidth="3.4"
          strokeLinecap="round"
          transform={`rotate(${hourAngle} 75 75)`}
        />

        {/* Minute Hand */}
        <line
          x1="75"
          y1="75"
          x2="75"
          y2="29"
          stroke="#243044"
          strokeWidth="2.5"
          strokeLinecap="round"
          transform={`rotate(${minuteAngle} 75 75)`}
        />

        {/* Second Hand */}
        <line
          x1="75"
          y1="86"
          x2="75"
          y2="24"
          stroke="#1f6fe0"
          strokeWidth="1.8"
          strokeLinecap="round"
          transform={`rotate(${secondAngle} 75 75)`}
        />

        {/* Center Pin */}
        <circle cx="75" cy="75" r="4.5" fill="#f2892a" />
        <circle cx="75" cy="75" r="2" fill="#ffffff" />
      </svg>

      <div
        dir="ltr"
        className={`mt-1 font-black text-[#1553b8] tabular-nums tracking-tight ${
          compact ? 'text-xs' : 'text-sm sm:text-base'
        }`}
      >
        {digitalText}
      </div>
    </div>
  );
};

// Reusable Paper Roznama View (renders all 5 layouts — used on Home and in Layout Picker preview)
interface RoznamaPaperViewProps {
  layout: RoznamaLayoutStyle;
  selectedDate: Date;
  now: Date;
  hijriParts: { day: number; month: number; year: number };
  hijriAdjustment: number;
  prayers: RoznamaPrayer[];
  nextPrayer: { key: PrayerKey; label: string; remainHHMM: string } | null;
  timeFormat: '12' | '24';
  numeralStyle: 'arabic' | 'english';
  isViewingToday: boolean;
  previewMode?: boolean;
  onShiftDay?: (delta: number) => void;
  onSelectDate?: (date: Date) => void;
  onResetToday?: () => void;
}

const RoznamaPaperView: React.FC<RoznamaPaperViewProps> = ({
  layout,
  selectedDate,
  now,
  hijriParts,
  hijriAdjustment,
  prayers,
  nextPrayer,
  timeFormat,
  numeralStyle,
  isViewingToday,
  previewMode = false,
  onShiftDay,
  onSelectDate,
  onResetToday
}) => {
  const [miniGregMonth, setMiniGregMonth] = useState<{ year: number; month: number }>({
    year: selectedDate.getFullYear(),
    month: selectedDate.getMonth()
  });

  const [miniHijriMonth, setMiniHijriMonth] = useState<{ year: number; month: number }>({
    year: hijriParts.year,
    month: hijriParts.month
  });

  useEffect(() => {
    setMiniGregMonth({ year: selectedDate.getFullYear(), month: selectedDate.getMonth() });
  }, [selectedDate]);

  useEffect(() => {
    setMiniHijriMonth({ year: hijriParts.year, month: hijriParts.month });
  }, [hijriParts.year, hijriParts.month]);

  const weekdayCalligraphy = WEEKDAY_CALLIGRAPHY[selectedDate.getDay()];
  const gregMonthName = LEV_MONTHS[selectedDate.getMonth()];
  const hijriMonthName = HIJRI_MONTHS[(hijriParts.month - 1 + 12) % 12];

  const miniGregCells = useMemo(
    () =>
      layout === 'gregorian_calendar'
        ? buildGregorianMonthCells(miniGregMonth.year, miniGregMonth.month)
        : [],
    [layout, miniGregMonth.year, miniGregMonth.month]
  );

  const miniHijriData = useMemo(
    () =>
      layout === 'hijri_calendar'
        ? buildHijriMonthGrid(miniHijriMonth.year, miniHijriMonth.month, hijriAdjustment)
        : { cells: [], firstDate: null },
    [layout, miniHijriMonth.year, miniHijriMonth.month, hijriAdjustment]
  );

  const shiftMiniGreg = (delta: number) => {
    setMiniGregMonth((prev) => {
      const d = new Date(prev.year, prev.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  };

  const shiftMiniHijri = (delta: number) => {
    setMiniHijriMonth((prev) => {
      let m = prev.month + delta;
      let y = prev.year;
      if (m > 12) {
        m = 1;
        y += 1;
      } else if (m < 1) {
        m = 12;
        y -= 1;
      }
      return { year: y, month: m };
    });
  };

  const isSplitLayout =
    layout === 'gregorian_calendar' ||
    layout === 'hijri_calendar' ||
    layout === 'analog_clock';

  const countdownLabel = useMemo(() => {
    if (!isViewingToday) {
      return `مواقيت الصلاة ليوم ${WEEKDAY_PLAIN[selectedDate.getDay()]} ${convertDigits(
        String(selectedDate.getDate()),
        numeralStyle
      )} ${gregMonthName}`;
    }
    if (!nextPrayer) return 'مواقيت الصلاة اليوم';
    return nextPrayer.key === 'Sunrise'
      ? 'باقي لشروق الشمس'
      : `باقي لآذان ${nextPrayer.label}`;
  }, [isViewingToday, nextPrayer, selectedDate, gregMonthName, numeralStyle]);

  return (
    <div className="relative pb-1.5">
      {/* Subtle stacked tear-off warm notebook paper edges */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-3 bottom-0 h-3.5 rounded-b-[18px] bg-[#b9d4fa]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-1.5 bottom-0.5 h-3.5 rounded-b-[18px] bg-[#eadcc0]"
      />

      {/* Main Compact Warm-Framed Roznama Paper */}
      <div className="relative overflow-hidden rounded-[18px] border-[1.5px] border-[#e6d7b6] bg-[#fffefb] shadow-[0_4px_12px_rgba(120,95,40,0.08)]">
        {/* TOP SECTION: Full-width OR Split (Roznama Right + Mini Calendar / Clock Left) */}
        {!isSplitLayout ? (
          <div>
            {/* Row 1: Hijri Year | Large Calligraphic Weekday | Gregorian Year */}
            <div className="flex items-stretch border-b border-[#eadec4]">
              <div className="flex w-9 sm:w-11 shrink-0 items-center justify-center border-l border-[#eadec4] bg-[#fff9ec] py-0.5">
                <span className="inline-block rotate-90 text-sm sm:text-base font-black tracking-wide text-[#243044] tabular-nums select-none">
                  {convertDigits(String(hijriParts.year), numeralStyle)}
                </span>
              </div>

              <div className="flex flex-1 min-w-0 items-center justify-center px-3 pt-2 pb-3 sm:pt-2.5 sm:pb-3.5 min-h-[76px] sm:min-h-[92px] bg-gradient-to-b from-[#ffffff] to-[#fffcf5]">
                <span
                  className={`inline-block font-roznama-calligraphy font-bold leading-[1.68] whitespace-nowrap text-[#1553b8] select-none overflow-visible ${
                    previewMode
                      ? 'text-[32px]'
                      : 'text-[clamp(2.55rem,11vw,3.55rem)]'
                  }`}
                >
                  {weekdayCalligraphy}
                </span>
              </div>

              <div className="flex w-9 sm:w-11 shrink-0 items-center justify-center border-r border-[#eadec4] bg-[#fff9ec] py-0.5">
                <span className="inline-block rotate-90 text-sm sm:text-base font-black tracking-wide text-[#243044] tabular-nums select-none">
                  {convertDigits(String(selectedDate.getFullYear()), numeralStyle)}
                </span>
              </div>
            </div>

            {/* Row 2: Hijri Month | Gregorian Month */}
            <div className="grid grid-cols-2 border-b border-[#eadec4] bg-[#fffaf0]/80 text-center">
              <div className="border-l border-[#eadec4] px-2 py-0.5 sm:py-1 text-sm sm:text-base font-black text-[#243044] leading-snug">
                {hijriMonthName}
              </div>
              <div className="px-2 py-0.5 sm:py-1 text-sm sm:text-base font-black text-[#243044] leading-snug">
                {gregMonthName}
              </div>
            </div>

            {/* Row 3: Hijri Day (> arrow) | Gregorian Day (< arrow) */}
            <div className="grid grid-cols-2 items-center border-b border-[#eadec4] bg-white">
              <div className="relative flex items-center justify-center border-l border-[#eadec4] py-0.5 sm:py-1">
                {!previewMode && onShiftDay && (
                  <button
                    type="button"
                    onClick={() => onShiftDay(-1)}
                    aria-label="اليوم السابق"
                    title="اليوم السابق"
                    className="absolute right-1 flex h-8 w-8 items-center justify-center rounded-xl text-[#1f6fe0]/70 transition hover:bg-[#e8f2ff] hover:text-[#1553b8] active:scale-95"
                  >
                    <ChevronRight className="h-5 w-5 stroke-[2.8]" />
                  </button>
                )}
                <span
                  className={`font-black leading-none text-[#1f6fe0] tabular-nums ${
                    previewMode ? 'text-4xl' : 'text-[38px] sm:text-[48px]'
                  }`}
                >
                  {convertDigits(String(hijriParts.day), numeralStyle)}
                </span>
              </div>

              <div className="relative flex items-center justify-center py-0.5 sm:py-1">
                <span
                  className={`font-black leading-none text-[#1f6fe0] tabular-nums ${
                    previewMode ? 'text-4xl' : 'text-[38px] sm:text-[48px]'
                  }`}
                >
                  {convertDigits(String(selectedDate.getDate()), numeralStyle)}
                </span>
                {!previewMode && onShiftDay && (
                  <button
                    type="button"
                    onClick={() => onShiftDay(1)}
                    aria-label="اليوم التالي"
                    title="اليوم التالي"
                    className="absolute left-1 flex h-8 w-8 items-center justify-center rounded-xl text-[#1f6fe0]/70 transition hover:bg-[#e8f2ff] hover:text-[#1553b8] active:scale-95"
                  >
                    <ChevronLeft className="h-5 w-5 stroke-[2.8]" />
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* SPLIT LAYOUT: Right Half = Compact Bold Roznama, Left Half = Mini Gregorian / Mini Hijri / Analog Clock */
          <div className="grid grid-cols-12 border-b border-[#eadec4]">
            {/* Right Half: Compact Bold Roznama (6 cols) */}
            <div className="col-span-6 flex flex-col border-l border-[#eadec4]">
              {/* Compact Row 1 */}
              <div className="flex flex-1 items-stretch border-b border-[#eadec4]">
                <div className="flex w-7 sm:w-8 shrink-0 items-center justify-center border-l border-[#eadec4] bg-[#fff9ec] py-0.5">
                  <span className="inline-block rotate-90 text-xs sm:text-sm font-black text-[#243044] tabular-nums">
                    {convertDigits(String(hijriParts.year), numeralStyle)}
                  </span>
                </div>
                <div className="flex flex-1 min-w-0 items-center justify-center px-2 pt-1.5 pb-2.5 sm:pt-2 sm:pb-3 min-h-[66px] sm:min-h-[78px] bg-white">
                  <span
                    className={`inline-block font-roznama-calligraphy font-bold leading-[1.68] whitespace-nowrap text-[#1553b8] overflow-visible ${
                      previewMode
                        ? 'text-[26px]'
                        : 'text-[clamp(1.75rem,6.6vw,2.45rem)]'
                    }`}
                  >
                    {weekdayCalligraphy}
                  </span>
                </div>
                <div className="flex w-7 sm:w-8 shrink-0 items-center justify-center border-r border-[#eadec4] bg-[#fff9ec] py-0.5">
                  <span className="inline-block rotate-90 text-xs sm:text-sm font-black text-[#243044] tabular-nums">
                    {convertDigits(String(selectedDate.getFullYear()), numeralStyle)}
                  </span>
                </div>
              </div>

              {/* Compact Row 2: Months */}
              <div className="grid grid-cols-2 border-b border-[#eadec4] bg-[#fffaf0]/80 text-center">
                <div className="border-l border-[#eadec4] px-1 py-1 text-xs sm:text-sm font-black text-[#243044] truncate">
                  {hijriMonthName}
                </div>
                <div className="px-1 py-1 text-xs sm:text-sm font-black text-[#243044] truncate">
                  {gregMonthName}
                </div>
              </div>

              {/* Compact Row 3: Days */}
              <div className="grid grid-cols-2 items-center bg-white">
                <div className="relative flex items-center justify-center border-l border-[#eadec4] py-1">
                  {!previewMode && onShiftDay && (
                    <button
                      type="button"
                      onClick={() => onShiftDay(-1)}
                      aria-label="اليوم السابق"
                      className="absolute right-0.5 flex h-8 w-6 items-center justify-center rounded-lg text-[#1f6fe0]/75 hover:bg-[#e8f2ff] hover:text-[#1553b8]"
                    >
                      <ChevronRight className="h-4 w-4 stroke-[2.8]" />
                    </button>
                  )}
                  <span className="text-3xl sm:text-4xl font-black leading-none text-[#1f6fe0] tabular-nums">
                    {convertDigits(String(hijriParts.day), numeralStyle)}
                  </span>
                </div>
                <div className="relative flex items-center justify-center py-1">
                  <span className="text-3xl sm:text-4xl font-black leading-none text-[#1f6fe0] tabular-nums">
                    {convertDigits(String(selectedDate.getDate()), numeralStyle)}
                  </span>
                  {!previewMode && onShiftDay && (
                    <button
                      type="button"
                      onClick={() => onShiftDay(1)}
                      aria-label="اليوم التالي"
                      className="absolute left-0.5 flex h-8 w-6 items-center justify-center rounded-lg text-[#1f6fe0]/75 hover:bg-[#e8f2ff] hover:text-[#1553b8]"
                    >
                      <ChevronLeft className="h-4 w-4 stroke-[2.8]" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Left Half: Mini Gregorian / Mini Hijri / Analog Clock (6 cols) */}
            <div className="col-span-6 flex flex-col justify-between bg-[#fffcf5] p-1.5">
              {layout === 'gregorian_calendar' && (
                <>
                  <div className="grid grid-cols-7 gap-0.5 text-center mb-0.5">
                    {SAT_HEADERS_SHORT.map((h) => (
                      <span
                        key={h}
                        className="text-[9px] sm:text-[10px] font-black text-[#1553b8] truncate"
                      >
                        {h}
                      </span>
                    ))}
                  </div>
                  <div className="grid grid-cols-7 gap-0.5 flex-1 content-start">
                    {miniGregCells.map((cell, idx) => {
                      if (!cell) return <span key={`b-${idx}`} className="h-5 sm:h-6" />;
                      const selected = isSameDay(cell, selectedDate);
                      return (
                        <button
                          key={cell.toISOString()}
                          type="button"
                          disabled={previewMode}
                          onClick={() => onSelectDate?.(cell)}
                          className={`flex h-5 sm:h-6 items-center justify-center rounded-[5px] border text-[11px] sm:text-xs font-black tabular-nums transition ${
                            selected
                              ? 'border-[#1553b8] bg-[#1f6fe0] text-white shadow-2xs'
                              : 'border-[#eadec4] bg-white text-[#243044] hover:border-[#1f6fe0] hover:bg-[#e8f2ff]'
                          }`}
                        >
                          {convertDigits(String(cell.getDate()), numeralStyle)}
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-1">
                    <button
                      type="button"
                      disabled={previewMode}
                      onClick={() => shiftMiniGreg(-1)}
                      aria-label="الشهر الميلادي السابق"
                      className="flex h-6 w-6 items-center justify-center rounded-md text-[#1f6fe0] hover:bg-[#e8f2ff]"
                    >
                      <ChevronRight className="h-4 w-4 stroke-[2.6]" />
                    </button>
                    <span className="text-xs sm:text-sm font-black text-[#243044] truncate">
                      {LEV_MONTHS[miniGregMonth.month]}
                    </span>
                    <button
                      type="button"
                      disabled={previewMode}
                      onClick={() => shiftMiniGreg(1)}
                      aria-label="الشهر الميلادي التالي"
                      className="flex h-6 w-6 items-center justify-center rounded-md text-[#1f6fe0] hover:bg-[#e8f2ff]"
                    >
                      <ChevronLeft className="h-4 w-4 stroke-[2.6]" />
                    </button>
                  </div>
                </>
              )}

              {layout === 'hijri_calendar' && (
                <>
                  <div className="grid grid-cols-7 gap-0.5 text-center mb-0.5">
                    {SAT_HEADERS_SHORT.map((h) => (
                      <span
                        key={h}
                        className="text-[9px] sm:text-[10px] font-black text-[#1553b8] truncate"
                      >
                        {h}
                      </span>
                    ))}
                  </div>
                  <div className="grid grid-cols-7 gap-0.5 flex-1 content-start">
                    {miniHijriData.cells.map((cell, idx) => {
                      if (!cell) return <span key={`hb-${idx}`} className="h-5 sm:h-6" />;
                      const selected = isSameDay(cell.gregDate, selectedDate);
                      return (
                        <button
                          key={`${miniHijriMonth.year}-${miniHijriMonth.month}-${cell.hijriDay}`}
                          type="button"
                          disabled={previewMode}
                          onClick={() => onSelectDate?.(cell.gregDate)}
                          className={`flex h-5 sm:h-6 items-center justify-center rounded-[5px] border text-[11px] sm:text-xs font-black tabular-nums transition ${
                            selected
                              ? 'border-[#1553b8] bg-[#1f6fe0] text-white shadow-2xs'
                              : 'border-[#eadec4] bg-white text-[#243044] hover:border-[#1f6fe0] hover:bg-[#e8f2ff]'
                          }`}
                        >
                          {convertDigits(String(cell.hijriDay), numeralStyle)}
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-1">
                    <button
                      type="button"
                      disabled={previewMode}
                      onClick={() => shiftMiniHijri(-1)}
                      aria-label="الشهر الهجري السابق"
                      className="flex h-6 w-6 items-center justify-center rounded-md text-[#1f6fe0] hover:bg-[#e8f2ff]"
                    >
                      <ChevronRight className="h-4 w-4 stroke-[2.6]" />
                    </button>
                    <span className="text-xs sm:text-sm font-black text-[#243044] truncate">
                      {HIJRI_MONTHS[(miniHijriMonth.month - 1 + 12) % 12]}
                    </span>
                    <button
                      type="button"
                      disabled={previewMode}
                      onClick={() => shiftMiniHijri(1)}
                      aria-label="الشهر الهجري التالي"
                      className="flex h-6 w-6 items-center justify-center rounded-md text-[#1f6fe0] hover:bg-[#e8f2ff]"
                    >
                      <ChevronLeft className="h-4 w-4 stroke-[2.6]" />
                    </button>
                  </div>
                </>
              )}

              {layout === 'analog_clock' && (
                <AnalogClockWidget
                  now={now}
                  timeFormat={timeFormat}
                  numeralStyle={numeralStyle}
                  compact={previewMode}
                />
              )}
            </div>
          </div>
        )}

        {/* COUNTDOWN STRIP */}
        <div className="flex items-center justify-center gap-2.5 border-b border-[#eadec4] bg-gradient-to-l from-[#e5f1ff] via-[#eef6ff] to-[#fff5d8] px-3 py-1.5">
          <span
            className={`font-black text-[#1553b8] ${
              previewMode ? 'text-xs' : 'text-sm sm:text-base'
            }`}
          >
            {countdownLabel}
          </span>
          {isViewingToday && nextPrayer && (
            <span
              dir="ltr"
              className={`rounded-lg border border-[#c6dffc] bg-white/90 px-2 py-0.5 font-black text-[#1553b8] tabular-nums shadow-2xs ${
                previewMode ? 'text-xs' : 'text-sm sm:text-base'
              }`}
            >
              {convertDigits(nextPrayer.remainHHMM, numeralStyle)}
            </span>
          )}
          {!isViewingToday && !previewMode && onResetToday && (
            <button
              type="button"
              onClick={onResetToday}
              className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-0.5 text-xs font-black text-[#1553b8] border border-[#c6dffc] hover:bg-[#1f6fe0] hover:text-white transition"
            >
              <RotateCcw className="h-3 w-3" />
              اليوم
            </button>
          )}
        </div>

        {/* PRAYER TIMES FOOTER: Either 2x3 Large Grid OR Compact Bold 1x6 Row */}
        {layout === 'large_prayers' ? (
          <div className="grid grid-cols-3 bg-[#fffefb]">
            {prayers.map((prayer, index) => {
              const isNext = isViewingToday && nextPrayer?.key === prayer.key;
              const isTopRow = index < 3;
              const isNotLastInRow = index % 3 !== 2;
              return (
                <div
                  key={prayer.key}
                  className={`p-1 ${isTopRow ? 'border-b border-[#efe3cb]' : ''} ${
                    isNotLastInRow ? 'border-l border-[#efe3cb]' : ''
                  }`}
                >
                  <div
                    className={`flex flex-col items-center justify-center rounded-xl py-1 transition ${
                      isNext
                        ? 'border-[1.5px] border-[#f2b830] bg-[#fff4d4] shadow-2xs'
                        : 'border border-transparent'
                    }`}
                  >
                    <span
                      className={`font-black leading-tight ${
                        previewMode ? 'text-xs' : 'text-sm sm:text-base'
                      } ${isNext ? 'text-[#7c4700]' : 'text-[#4e5b73]'}`}
                    >
                      {prayer.label}
                    </span>
                    <span
                      dir="ltr"
                      className={`mt-0.5 font-black leading-none tabular-nums ${
                        previewMode ? 'text-base' : 'text-xl sm:text-2xl'
                      } ${isNext ? 'text-[#1553b8]' : 'text-[#243044]'}`}
                    >
                      {formatCompactPrayerTime(prayer.time24, timeFormat, numeralStyle)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-6 gap-0.5 bg-[#fffefb] p-1 sm:p-1.5">
            {prayers.map((prayer) => {
              const isNext = isViewingToday && nextPrayer?.key === prayer.key;
              return (
                <div
                  key={prayer.key}
                  className={`flex flex-col items-center justify-center rounded-xl py-1 sm:py-1.5 px-0.5 transition ${
                    isNext
                      ? 'border-[1.5px] border-[#f2b830] bg-[#fff4d4] shadow-2xs'
                      : 'border border-transparent'
                  }`}
                >
                  <span
                    className={`font-black leading-tight ${
                      previewMode ? 'text-[11px]' : 'text-xs sm:text-[13px]'
                    } ${isNext ? 'text-[#7c4700]' : 'text-[#4e5b73]'}`}
                  >
                    {prayer.label}
                  </span>
                  <span
                    dir="ltr"
                    className={`mt-0.5 font-black leading-none tabular-nums ${
                      previewMode ? 'text-xs' : 'text-[13px] sm:text-[15px]'
                    } ${isNext ? 'text-[#1553b8]' : 'text-[#243044]'}`}
                  >
                    {formatCompactPrayerTime(prayer.time24, timeFormat, numeralStyle)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export const HomeRoznamaCard: React.FC<HomeRoznamaCardProps> = ({
  cityKey,
  onCityChange,
  onNavigateTab,
  onShowToast
}) => {
  const { numeralStyle, timeFormat } = useDisplayPrefs();

  const [layout, setLayout] = useState<RoznamaLayoutStyle>(() => Storage.getRoznamaLayout());
  const [draftLayout, setDraftLayout] = useState<RoznamaLayoutStyle>(() =>
    Storage.getRoznamaLayout()
  );

  const [selectedDate, setSelectedDate] = useState<Date>(() => {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    return d;
  });

  const [now, setNow] = useState<Date>(() => new Date());
  const [prayerSettings, setPrayerSettings] = useState<PrayerSettings>(() =>
    Storage.getPrayerSettings()
  );
  const [rawTimings, setRawTimings] = useState<Record<PrayerKey, string>>(DEFAULT_RAW_TIMINGS);
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [customHolidays, setCustomHolidays] = useState<CustomHoliday[]>(() =>
    Storage.getCustomHolidays()
  );
  const [showAddHolidayModal, setShowAddHolidayModal] = useState(false);
  const [editingHoliday, setEditingHoliday] = useState<HolidayEditDraft | null>(null);

  // Gregorian date picker state
  const [pickerGregDate, setPickerGregDate] = useState<Date>(() => new Date());
  const [pickerGregView, setPickerGregView] = useState<{ year: number; month: number }>(() => {
    const d = new Date();
    return { year: d.getFullYear(), month: d.getMonth() };
  });

  // Hijri date picker state
  const [pickerHijriDate, setPickerHijriDate] = useState<Date>(() => new Date());
  const [pickerHijriView, setPickerHijriView] = useState<{ year: number; month: number }>(() => {
    const h = getSafeHijriParts(new Date(), Storage.getPrayerSettings().hijriAdjustment);
    return { year: h.year, month: h.month };
  });

  // In-memory cache for fetched prayer times per (date + city + settings)
  const timingsCacheRef = useRef<Map<string, Record<PrayerKey, string>>>(new Map());

  // Live 1-second timer for countdown & analog clock
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Listen for settings & custom holidays changes made elsewhere in the app
  useEffect(() => {
    const syncSettings = () => {
      setPrayerSettings(Storage.getPrayerSettings());
    };
    const syncHolidays = () => {
      setCustomHolidays(Storage.getCustomHolidays());
    };
    window.addEventListener('family-display-prefs-changed', syncSettings);
    window.addEventListener('family-custom-holidays-changed', syncHolidays);
    return () => {
      window.removeEventListener('family-display-prefs-changed', syncSettings);
      window.removeEventListener('family-custom-holidays-changed', syncHolidays);
    };
  }, []);

  // Fetch accurate Aladhan timings for selectedDate & cityKey
  useEffect(() => {
    const city = cityCoords[cityKey] || cityCoords.damascus;
    const dd = pad2(selectedDate.getDate());
    const mm = pad2(selectedDate.getMonth() + 1);
    const yyyy = selectedDate.getFullYear();
    const cacheKey = `${dd}-${mm}-${yyyy}|${cityKey}|${prayerSettings.method}|${prayerSettings.asrSchool}|${prayerSettings.hijriAdjustment}`;

    const cached = timingsCacheRef.current.get(cacheKey);
    if (cached) {
      setRawTimings(cached);
      return;
    }

    let cancelled = false;
    const url = `https://api.aladhan.com/v1/timings/${dd}-${mm}-${yyyy}?latitude=${city.lat}&longitude=${city.lon}&method=${prayerSettings.method}&school=${prayerSettings.asrSchool}&adjustment=${prayerSettings.hijriAdjustment}`;

    fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error('aladhan error');
        return res.json();
      })
      .then((data) => {
        if (cancelled) return;
        const t = data?.data?.timings;
        if (t?.Fajr && t?.Sunrise && t?.Dhuhr && t?.Asr && t?.Maghrib && t?.Isha) {
          const parsed: Record<PrayerKey, string> = {
            Fajr: String(t.Fajr).split(' ')[0],
            Sunrise: String(t.Sunrise).split(' ')[0],
            Dhuhr: String(t.Dhuhr).split(' ')[0],
            Asr: String(t.Asr).split(' ')[0],
            Maghrib: String(t.Maghrib).split(' ')[0],
            Isha: String(t.Isha).split(' ')[0]
          };
          timingsCacheRef.current.set(cacheKey, parsed);
          setRawTimings(parsed);
        }
      })
      .catch(() => {
        // Keep previous/fallback timings silently when offline
      });

    return () => {
      cancelled = true;
    };
  }, [selectedDate, cityKey, prayerSettings.method, prayerSettings.asrSchool, prayerSettings.hijriAdjustment]);

  const prayers: RoznamaPrayer[] = useMemo(
    () => [
      {
        key: 'Fajr',
        label: 'الفجر',
        time24: applyMinuteOffset(rawTimings.Fajr, prayerSettings.offsets.Fajr)
      },
      {
        key: 'Sunrise',
        label: 'الشمس',
        time24: applyMinuteOffset(rawTimings.Sunrise, prayerSettings.offsets.Sunrise)
      },
      {
        key: 'Dhuhr',
        label: 'الظهر',
        time24: applyMinuteOffset(rawTimings.Dhuhr, prayerSettings.offsets.Dhuhr)
      },
      {
        key: 'Asr',
        label: 'العصر',
        time24: applyMinuteOffset(rawTimings.Asr, prayerSettings.offsets.Asr)
      },
      {
        key: 'Maghrib',
        label: 'المغرب',
        time24: applyMinuteOffset(rawTimings.Maghrib, prayerSettings.offsets.Maghrib)
      },
      {
        key: 'Isha',
        label: 'العشاء',
        time24: applyMinuteOffset(rawTimings.Isha, prayerSettings.offsets.Isha)
      }
    ],
    [rawTimings, prayerSettings.offsets]
  );

  const isViewingToday = useMemo(() => isSameDay(selectedDate, now), [selectedDate, now]);

  const nextPrayer = useMemo(() => {
    const currentMin = now.getHours() * 60 + now.getMinutes();
    for (const p of prayers) {
      const pMin = parseTimeToMinutes(p.time24);
      if (pMin > currentMin) {
        const diff = pMin - currentMin;
        const hh = Math.floor(diff / 60);
        const mm = diff % 60;
        return {
          key: p.key,
          label: p.label,
          remainHHMM: `${pad2(hh)}:${pad2(mm)}`
        };
      }
    }
    const fajrMin = parseTimeToMinutes(prayers[0].time24);
    const diff = 1440 - currentMin + fajrMin;
    const hh = Math.floor(diff / 60);
    const mm = diff % 60;
    return {
      key: 'Fajr' as PrayerKey,
      label: 'الفجر',
      remainHHMM: `${pad2(hh)}:${pad2(mm)}`
    };
  }, [prayers, now]);

  useEffect(() => {
    if (!isViewingToday) return;
    const targetPrayer = prayers.find((p) => p.key === nextPrayer.key);
    const timePart = targetPrayer?.time24 ? ` ${targetPrayer.time24}` : '';
    updateWidgetPrayer(`${nextPrayer.label}${timePart}\nباقي ${nextPrayer.remainHHMM}`);
  }, [isViewingToday, nextPrayer.key, nextPrayer.label, nextPrayer.remainHHMM, prayers]);

  const hijriParts = useMemo(
    () => getSafeHijriParts(selectedDate, prayerSettings.hijriAdjustment),
    [selectedDate, prayerSettings.hijriAdjustment]
  );

  const handleShiftDay = (delta: number) => {
    setSelectedDate((prev) => {
      const next = new Date(prev);
      next.setDate(next.getDate() + delta);
      return next;
    });
  };

  const handleSelectDate = (date: Date) => {
    const next = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12, 0, 0);
    setSelectedDate(next);
  };

  const handleResetToday = () => {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    setSelectedDate(d);
  };

  const openGregorianPicker = () => {
    setPickerGregDate(selectedDate);
    setPickerGregView({ year: selectedDate.getFullYear(), month: selectedDate.getMonth() });
    setActiveModal('goto_gregorian');
  };

  const openHijriPicker = () => {
    const h = getSafeHijriParts(selectedDate, prayerSettings.hijriAdjustment);
    setPickerHijriDate(selectedDate);
    setPickerHijriView({ year: h.year, month: h.month });
    setActiveModal('goto_hijri');
  };

  const openStyleModal = () => {
    setDraftLayout(layout);
    setActiveModal('style');
  };

  const handleSaveLayout = () => {
    setLayout(draftLayout);
    Storage.setRoznamaLayout(draftLayout);
    setActiveModal(null);
    onShowToast('تم حفظ شكل الروزنامة ✨');
  };

  const handleShareRoznama = async () => {
    setActiveModal(null);
    const cityName = (cityCoords[cityKey] || cityCoords.damascus).name;
    const weekday = WEEKDAY_PLAIN[selectedDate.getDay()];
    const hijriMonth = HIJRI_MONTHS[(hijriParts.month - 1 + 12) % 12];
    const gregMonth = LEV_MONTHS[selectedDate.getMonth()];
    const lines = [
      `📅 الروزنامة - ${weekday}`,
      `🌙 الهجري: ${convertDigits(String(hijriParts.day), numeralStyle)} ${hijriMonth} ${convertDigits(String(hijriParts.year), numeralStyle)} هـ`,
      `📆 الميلادي: ${convertDigits(String(selectedDate.getDate()), numeralStyle)} ${gregMonth} ${convertDigits(String(selectedDate.getFullYear()), numeralStyle)} م`,
      `📍 مواقيت الصلاة (${cityName}):`,
      ...prayers.map(
        (p) => `• ${p.label}: ${formatCompactPrayerTime(p.time24, timeFormat, numeralStyle)}`
      )
    ].join('\n');

    try {
      if (navigator.share) {
        await navigator.share({ title: `الروزنامة - ${weekday}`, text: lines });
        return;
      }
    } catch {
      // Fall back to clipboard
    }

    try {
      await navigator.clipboard.writeText(lines);
      onShowToast('تم نسخ صفحة الروزنامة للمشاركة 📋');
    } catch {
      onShowToast('تعذر نسخ نص الروزنامة');
    }
  };

  const handleAdjustHijri = (adj: number) => {
    const next: PrayerSettings = { ...prayerSettings, hijriAdjustment: adj };
    setPrayerSettings(next);
    Storage.setPrayerSettings(next);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('family-display-prefs-changed'));
    }
    onShowToast('تم تعديل التاريخ الهجري بنجاح 🌙');
  };

  const pickerGregCells = useMemo(
    () =>
      activeModal === 'goto_gregorian'
        ? buildGregorianMonthCells(pickerGregView.year, pickerGregView.month)
        : [],
    [activeModal, pickerGregView.year, pickerGregView.month]
  );

  const pickerHijriData = useMemo(
    () =>
      activeModal === 'goto_hijri'
        ? buildHijriMonthGrid(
            pickerHijriView.year,
            pickerHijriView.month,
            prayerSettings.hijriAdjustment
          )
        : { cells: [], firstDate: null },
    [activeModal, pickerHijriView.year, pickerHijriView.month, prayerSettings.hijriAdjustment]
  );

  const openAddHoliday = () => {
    setEditingHoliday(null);
    setShowAddHolidayModal(true);
  };

  const openEditHoliday = (item: HolidayRowItem) => {
    setEditingHoliday({
      id: item.customId,
      replacesId: item.replacesId ?? (item.isCustom ? undefined : item.rawHolidayId),
      title: item.title,
      calendar: item.calendar,
      month: item.month,
      day: item.day,
      icon: item.icon,
      note: item.note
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
      onShowToast(`تم تعديل المناسبة «${data.title}» ✓`);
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
    onShowToast(
      created.replacesId
        ? `تم تعديل المناسبة «${created.title}» ✓`
        : `تمت إضافة «${created.title}» إلى المناسبات والأعياد 🎉`
    );
  };

  const handleDeleteCustomHoliday = async (customId: string, title: string) => {
    const ok = await confirmDelete({
      title: 'حذف المناسبة؟',
      itemName: title,
      message: 'هل تريد حذف هذه المناسبة من الروزنامة؟'
    });
    if (!ok) return;
    const next = customHolidays.filter((c) => c.id !== customId);
    setCustomHolidays(next);
    Storage.setCustomHolidays(next);
    onShowToast('تم حذف المناسبة');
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
    onShowToast('تمت استعادة الاسم والتاريخ الأصلي');
  };

  const upcomingHolidays = useMemo(
    () =>
      activeModal === 'goto_holidays'
        ? buildRoznamaHolidays(now, prayerSettings.hijriAdjustment, customHolidays)
        : [],
    [activeModal, now, prayerSettings.hijriAdjustment, customHolidays]
  );

  const pickerHijriSelectedParts = useMemo(
    () => getSafeHijriParts(pickerHijriDate, prayerSettings.hijriAdjustment),
    [pickerHijriDate, prayerSettings.hijriAdjustment]
  );

  return (
    <>
      {/* Home Page Roznama Card — Compact & Harmonized with دفتر العيلة */}
      <section className="rounded-[22px] border-4 border-white bg-gradient-to-br from-[#fffdf7] via-[#fff7e2] to-[#e8f3ff] p-2 sm:p-2.5 shadow-[0_0_0_1px_#e9dec4,0_8px_18px_rgba(120,95,40,0.1)]">
        {/* Compact Card Header */}
        <div className="mb-1 flex items-center justify-between px-1">
          <div className="flex items-center gap-1.5">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-white/90 text-xs shadow-2xs border border-[#eadec4]">
              📅
            </span>
            <h2 className="font-display text-sm font-black text-[#1553b8]">
              الروزنامة
            </h2>
            {!isViewingToday && (
              <button
                type="button"
                onClick={handleResetToday}
                className="inline-flex items-center gap-1 rounded-full bg-white/95 border border-[#c6dffc] px-2 py-0.5 text-[10px] font-black text-[#1553b8] hover:bg-[#1f6fe0] hover:text-white transition"
              >
                <RotateCcw className="h-3 w-3" />
                اليوم
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setActiveModal('menu')}
            aria-label="خيارات الروزنامة"
            title="خيارات وإعدادات الروزنامة"
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#d6e5fb] bg-white/90 text-[#1f6fe0] shadow-2xs transition hover:bg-[#e1efff] active:scale-95"
          >
            <MoreVertical className="h-4 w-4" />
          </button>
        </div>

        {/* Active Roznama Layout */}
        <RoznamaPaperView
          layout={layout}
          selectedDate={selectedDate}
          now={now}
          hijriParts={hijriParts}
          hijriAdjustment={prayerSettings.hijriAdjustment}
          prayers={prayers}
          nextPrayer={nextPrayer}
          timeFormat={timeFormat}
          numeralStyle={numeralStyle}
          isViewingToday={isViewingToday}
          onShiftDay={handleShiftDay}
          onSelectDate={handleSelectDate}
          onResetToday={handleResetToday}
        />
      </section>

      {/* ==================== 1. MAIN THREE-DOTS BOTTOM SHEET ==================== */}
      {activeModal === 'menu' && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/55 backdrop-blur-[2px]"
          onClick={() => setActiveModal(null)}
        >
          <div
            className="w-full max-w-md rounded-t-[28px] sm:rounded-[28px] border-t-4 sm:border-4 border-white bg-[#fffdf8] px-5 pt-4 pb-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative mb-4 flex items-center justify-center">
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                aria-label="إغلاق"
                className="absolute right-0 flex h-10 w-10 items-center justify-center rounded-full text-slate-700 hover:bg-[#f3ead6]"
              >
                <X className="h-6 w-6" />
              </button>
              <h3 className="font-display text-base font-black text-[#e5841f]">الروزنامة</h3>
            </div>

            <div className="divide-y divide-[#efe5cf]">
              <button
                type="button"
                onClick={() => setActiveModal('goto')}
                className="flex w-full min-h-[54px] items-center justify-between py-3 text-right text-[15px] font-extrabold text-[#243044] hover:text-[#1f6fe0] transition"
              >
                <span>الذهاب إلى تاريخ</span>
                <ChevronLeft className="h-5 w-5 text-slate-400" />
              </button>

              <button
                type="button"
                onClick={handleShareRoznama}
                className="flex w-full min-h-[54px] items-center justify-between py-3 text-right text-[15px] font-extrabold text-[#243044] hover:text-[#1f6fe0] transition"
              >
                <span>مشاركة صفحة الروزنامة</span>
                <ChevronLeft className="h-5 w-5 text-slate-400" />
              </button>

              <button
                type="button"
                onClick={openStyleModal}
                className="flex w-full min-h-[54px] items-center justify-between py-3 text-right text-[15px] font-extrabold text-[#243044] hover:text-[#1f6fe0] transition"
              >
                <span>تغيير شكل الروزنامة</span>
                <ChevronLeft className="h-5 w-5 text-slate-400" />
              </button>

              <button
                type="button"
                onClick={() => setActiveModal('settings')}
                className="flex w-full min-h-[54px] items-center justify-between py-3 text-right text-[15px] font-extrabold text-[#243044] hover:text-[#1f6fe0] transition"
              >
                <span>إعدادات الروزنامة</span>
                <ChevronLeft className="h-5 w-5 text-slate-400" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 2. GO TO DATE HUB SHEET ==================== */}
      {activeModal === 'goto' && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/55 backdrop-blur-[2px]"
          onClick={() => setActiveModal(null)}
        >
          <div
            className="w-full max-w-md rounded-t-[28px] sm:rounded-[28px] border-t-4 sm:border-4 border-white bg-[#fffdf8] px-5 pt-4 pb-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative mb-4 flex items-center justify-center">
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                aria-label="إغلاق"
                className="absolute right-0 flex h-10 w-10 items-center justify-center rounded-full text-slate-700 hover:bg-[#f3ead6]"
              >
                <X className="h-6 w-6" />
              </button>
              <h3 className="font-display text-base font-black text-[#1553b8]">الذهاب إلى تاريخ</h3>
            </div>

            <div className="divide-y divide-[#efe5cf]">
              <button
                type="button"
                onClick={openGregorianPicker}
                className="flex w-full min-h-[54px] items-center justify-between py-3 text-right text-[15px] font-extrabold text-[#243044] hover:text-[#1f6fe0] transition"
              >
                <span>تاريخ ميلادي</span>
                <ChevronLeft className="h-5 w-5 text-slate-400" />
              </button>

              <button
                type="button"
                onClick={openHijriPicker}
                className="flex w-full min-h-[54px] items-center justify-between py-3 text-right text-[15px] font-extrabold text-[#243044] hover:text-[#1f6fe0] transition"
              >
                <span>تاريخ هجري</span>
                <ChevronLeft className="h-5 w-5 text-slate-400" />
              </button>

              <button
                type="button"
                onClick={() => setActiveModal('goto_holidays')}
                className="flex w-full min-h-[54px] items-center justify-between py-3 text-right text-[15px] font-extrabold text-[#243044] hover:text-[#1f6fe0] transition"
              >
                <span>المناسبات والأعياد</span>
                <ChevronLeft className="h-5 w-5 text-slate-400" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 3. GREGORIAN DATE PICKER SHEET ==================== */}
      {activeModal === 'goto_gregorian' && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/55 backdrop-blur-[2px]"
          onClick={() => setActiveModal(null)}
        >
          <div
            className="w-full max-w-md rounded-t-[28px] sm:rounded-[28px] border-t-4 sm:border-4 border-white bg-[#fffdf8] pt-4 pb-5 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="relative mb-4 flex items-center justify-center px-5">
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                aria-label="إغلاق"
                className="absolute right-4 flex h-10 w-10 items-center justify-center rounded-full text-slate-700 hover:bg-[#f3ead6]"
              >
                <X className="h-6 w-6" />
              </button>
              <h3 className="font-display text-base font-black text-[#1553b8]">
                الذهاب إلى تاريخ ميلادي
              </h3>
            </div>

            {/* Year Dropdown + Month Switcher */}
            <div className="mb-3 flex items-center justify-between px-5">
              <select
                value={pickerGregView.year}
                onChange={(e) =>
                  setPickerGregView((prev) => ({ ...prev, year: Number(e.target.value) }))
                }
                aria-label="اختيار السنة الميلادية"
                className="rounded-xl border border-[#e6d7b6] bg-[#fffaf0] px-3 py-1.5 text-sm font-black text-[#243044] outline-none focus:border-[#1f6fe0] tabular-nums"
              >
                {Array.from({ length: 21 }).map((_, idx) => {
                  const y = 2018 + idx;
                  return (
                    <option key={y} value={y}>
                      {convertDigits(String(y), numeralStyle)}
                    </option>
                  );
                })}
              </select>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setPickerGregView((prev) => {
                      const d = new Date(prev.year, prev.month - 1, 1);
                      return { year: d.getFullYear(), month: d.getMonth() };
                    })
                  }
                  aria-label="الشهر السابق"
                  className="flex h-9 w-9 items-center justify-center rounded-full text-[#1f6fe0] hover:bg-[#e1efff]"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
                <span className="min-w-[96px] text-center text-sm font-black text-[#243044]">
                  {LEV_MONTHS[pickerGregView.month]}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setPickerGregView((prev) => {
                      const d = new Date(prev.year, prev.month + 1, 1);
                      return { year: d.getFullYear(), month: d.getMonth() };
                    })
                  }
                  aria-label="الشهر التالي"
                  className="flex h-9 w-9 items-center justify-center rounded-full text-[#1f6fe0] hover:bg-[#e1efff]"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Royal Blue Selected Date Banner */}
            <div className="bg-gradient-to-l from-[#1f6fe0] to-[#1553b8] py-2.5 text-center text-sm font-black text-white">
              {WEEKDAY_PLAIN[pickerGregDate.getDay()]} /{' '}
              {convertDigits(String(pickerGregDate.getDate()), numeralStyle)} /{' '}
              {LEV_MONTHS[pickerGregDate.getMonth()]} /{' '}
              {convertDigits(String(pickerGregDate.getFullYear()), numeralStyle)}
            </div>

            {/* Calendar Grid */}
            <div className="px-4 pt-3 pb-4">
              <div className="mb-2 grid grid-cols-7 text-center">
                {SAT_HEADERS_FULL.map((day) => (
                  <span key={day} className="text-[11px] font-bold text-[#6e7b91]">
                    {day}
                  </span>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-y-1.5 text-center">
                {pickerGregCells.map((cell, idx) => {
                  if (!cell) return <span key={`gb-${idx}`} className="h-10" />;
                  const selected = isSameDay(cell, pickerGregDate);
                  return (
                    <button
                      key={cell.toISOString()}
                      type="button"
                      onClick={() => setPickerGregDate(cell)}
                      className={`mx-auto flex h-10 w-10 items-center justify-center rounded-full text-sm font-extrabold tabular-nums transition ${
                        selected
                          ? 'bg-[#1f6fe0] text-white shadow-md'
                          : 'text-[#243044] hover:bg-[#e1efff]'
                      }`}
                    >
                      {convertDigits(String(cell.getDate()), numeralStyle)}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="space-y-2.5 px-5">
              <button
                type="button"
                onClick={() => {
                  handleSelectDate(pickerGregDate);
                  setActiveModal(null);
                }}
                className="toy-btn toy-btn-blue w-full h-12 rounded-2xl text-sm font-black"
              >
                الذهاب إلى تاريخ
              </button>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="toy-btn toy-btn-secondary w-full h-12 rounded-2xl text-sm font-black"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 4. HIJRI DATE PICKER SHEET ==================== */}
      {activeModal === 'goto_hijri' && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/55 backdrop-blur-[2px]"
          onClick={() => setActiveModal(null)}
        >
          <div
            className="w-full max-w-md rounded-t-[28px] sm:rounded-[28px] border-t-4 sm:border-4 border-white bg-[#fffdf8] pt-4 pb-5 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="relative mb-4 flex items-center justify-center px-5">
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                aria-label="إغلاق"
                className="absolute right-4 flex h-10 w-10 items-center justify-center rounded-full text-slate-700 hover:bg-[#f3ead6]"
              >
                <X className="h-6 w-6" />
              </button>
              <h3 className="font-display text-base font-black text-[#1553b8]">
                الذهاب إلى تاريخ هجري
              </h3>
            </div>

            {/* Hijri Year Dropdown + Month Switcher */}
            <div className="mb-3 flex items-center justify-between px-5">
              <select
                value={pickerHijriView.year}
                onChange={(e) =>
                  setPickerHijriView((prev) => ({ ...prev, year: Number(e.target.value) }))
                }
                aria-label="اختيار السنة الهجرية"
                className="rounded-xl border border-[#e6d7b6] bg-[#fffaf0] px-3 py-1.5 text-sm font-black text-[#243044] outline-none focus:border-[#1f6fe0] tabular-nums"
              >
                {Array.from({ length: 16 }).map((_, idx) => {
                  const y = 1442 + idx;
                  return (
                    <option key={y} value={y}>
                      {convertDigits(String(y), numeralStyle)} هـ
                    </option>
                  );
                })}
              </select>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setPickerHijriView((prev) => {
                      let m = prev.month - 1;
                      let y = prev.year;
                      if (m < 1) {
                        m = 12;
                        y -= 1;
                      }
                      return { year: y, month: m };
                    })
                  }
                  aria-label="الشهر الهجري السابق"
                  className="flex h-9 w-9 items-center justify-center rounded-full text-[#1f6fe0] hover:bg-[#e1efff]"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
                <span className="min-w-[104px] text-center text-sm font-black text-[#243044]">
                  {HIJRI_MONTHS[(pickerHijriView.month - 1 + 12) % 12]}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setPickerHijriView((prev) => {
                      let m = prev.month + 1;
                      let y = prev.year;
                      if (m > 12) {
                        m = 1;
                        y += 1;
                      }
                      return { year: y, month: m };
                    })
                  }
                  aria-label="الشهر الهجري التالي"
                  className="flex h-9 w-9 items-center justify-center rounded-full text-[#1f6fe0] hover:bg-[#e1efff]"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Royal Blue Selected Hijri Date Banner */}
            <div className="bg-gradient-to-l from-[#1f6fe0] to-[#1553b8] py-2.5 text-center text-sm font-black text-white">
              {WEEKDAY_PLAIN[pickerHijriDate.getDay()]} /{' '}
              {convertDigits(String(pickerHijriSelectedParts.day), numeralStyle)} /{' '}
              {HIJRI_MONTHS[(pickerHijriSelectedParts.month - 1 + 12) % 12]} /{' '}
              {convertDigits(String(pickerHijriSelectedParts.year), numeralStyle)} هـ
            </div>

            {/* Hijri Calendar Grid */}
            <div className="px-4 pt-3 pb-4">
              <div className="mb-2 grid grid-cols-7 text-center">
                {SAT_HEADERS_FULL.map((day) => (
                  <span key={day} className="text-[11px] font-bold text-[#6e7b91]">
                    {day}
                  </span>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-y-1.5 text-center">
                {pickerHijriData.cells.map((cell, idx) => {
                  if (!cell) return <span key={`hb-${idx}`} className="h-10" />;
                  const selected = isSameDay(cell.gregDate, pickerHijriDate);
                  return (
                    <button
                      key={`${pickerHijriView.year}-${pickerHijriView.month}-${cell.hijriDay}`}
                      type="button"
                      onClick={() => setPickerHijriDate(cell.gregDate)}
                      className={`mx-auto flex h-10 w-10 items-center justify-center rounded-full text-sm font-extrabold tabular-nums transition ${
                        selected
                          ? 'bg-[#1f6fe0] text-white shadow-md'
                          : 'text-[#243044] hover:bg-[#e1efff]'
                      }`}
                    >
                      {convertDigits(String(cell.hijriDay), numeralStyle)}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="space-y-2.5 px-5">
              <button
                type="button"
                onClick={() => {
                  handleSelectDate(pickerHijriDate);
                  setActiveModal(null);
                }}
                className="toy-btn toy-btn-blue w-full h-12 rounded-2xl text-sm font-black"
              >
                الذهاب إلى تاريخ
              </button>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="toy-btn toy-btn-secondary w-full h-12 rounded-2xl text-sm font-black"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 5. HOLIDAYS & OCCASIONS SHEET ==================== */}
      {activeModal === 'goto_holidays' && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/55 backdrop-blur-[2px]"
          onClick={() => setActiveModal(null)}
        >
          <div
            className="flex max-h-[85vh] w-full max-w-md flex-col rounded-t-[28px] sm:rounded-[28px] border-t-4 sm:border-4 border-white bg-[#fffdf8] pt-4 pb-5 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative mb-3 flex items-center justify-between px-4">
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                aria-label="إغلاق"
                className="flex h-10 w-10 items-center justify-center rounded-full text-slate-700 hover:bg-[#f3ead6]"
              >
                <X className="h-6 w-6" />
              </button>
              <h3 className="font-display text-base font-black text-[#1553b8]">المناسبات والأعياد</h3>
              <button
                type="button"
                onClick={openAddHoliday}
                className="flex items-center gap-1 rounded-xl bg-[#1f6fe0] px-2.5 py-1.5 text-xs font-black text-white shadow-xs hover:bg-[#1553b8] active:scale-95 transition"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>إضافة</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-[#efe5cf] px-5">
              {upcomingHolidays.map((item) => (
                <div
                  key={item.id}
                  className="flex w-full min-h-[64px] items-center justify-between gap-2 py-2.5 hover:bg-[#fff7e2] transition rounded-xl px-1.5"
                >
                  <button
                    type="button"
                    onClick={() => {
                      handleSelectDate(item.date);
                      setActiveModal(null);
                      onShowToast(`تم الانتقال إلى ${item.title} 📅`);
                    }}
                    className="flex items-center gap-2.5 min-w-0 flex-1 text-right"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#fff7e2] border border-[#eadec4] text-lg">
                      {item.icon}
                    </span>
                    <div className="min-w-0">
                      <div className="text-[14px] font-black text-[#243044] truncate">
                        {item.title}
                      </div>
                      <div
                        dir="ltr"
                        className="mt-0.5 text-right text-xs font-extrabold text-[#1f6fe0] tabular-nums"
                      >
                        {convertDigits(item.dateCode, numeralStyle)}
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <span className="rounded-lg bg-[#fff3cf] px-2 py-0.5 text-xs font-black text-[#8a5200] tabular-nums">
                      {item.daysUntil === 0
                        ? 'اليوم'
                        : `باقي ${convertDigits(String(item.daysUntil), numeralStyle)} يوم`}
                    </span>
                    <button
                      type="button"
                      onClick={() => openEditHoliday(item)}
                      title="تعديل الاسم والتاريخ"
                      aria-label={`تعديل ${item.title}`}
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-[#1f6fe0] hover:bg-[#e1efff] transition"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    {item.customId && item.replacesId && (
                      <button
                        type="button"
                        onClick={() => handleRevertHolidayOverride(item.customId!, item.title)}
                        title="استعادة الاسم والتاريخ الأصلي"
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-amber-600 hover:bg-amber-50 transition"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {item.isCustom && !item.replacesId && item.customId && (
                      <button
                        type="button"
                        onClick={() => handleDeleteCustomHoliday(item.customId!, item.title)}
                        title="حذف المناسبة"
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-rose-500 hover:bg-rose-50 transition"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <AddHolidayModal
        isOpen={showAddHolidayModal}
        editingHoliday={editingHoliday}
        onSave={handleSaveCustomHoliday}
        onClose={() => {
          setShowAddHolidayModal(false);
          setEditingHoliday(null);
        }}
      />

      {/* ==================== 6. CHANGE ROZNAMA STYLE MODAL ==================== */}
      {activeModal === 'style' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-0 sm:p-4 backdrop-blur-[2px]"
          onClick={() => setActiveModal(null)}
        >
          <div
            className="flex h-full sm:h-auto sm:max-h-[92vh] w-full max-w-md flex-col sm:rounded-[28px] sm:border-4 sm:border-white bg-[#fbf6ea] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top Signature Blue Bar */}
            <div className="relative flex h-14 shrink-0 items-center justify-center rounded-b-[22px] bg-gradient-to-l from-[#1f6fe0] to-[#1553b8] px-4 text-white shadow-sm">
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                aria-label="رجوع"
                className="absolute right-3 flex h-10 w-10 items-center justify-center rounded-full text-white hover:bg-white/15"
              >
                <ChevronRight className="h-6 w-6 stroke-[2.6]" />
              </button>
              <h3 className="font-display text-base font-black">تغيير شكل الروزنامة</h3>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-3.5">
              <p className="text-center text-sm font-extrabold text-[#243044]">
                يمكنك اختيار شكل الروزنامة الذي تفضل
              </p>

              {/* Live Preview Card */}
              <div className="mx-auto max-w-[330px]">
                <RoznamaPaperView
                  layout={draftLayout}
                  selectedDate={selectedDate}
                  now={now}
                  hijriParts={hijriParts}
                  hijriAdjustment={prayerSettings.hijriAdjustment}
                  prayers={prayers}
                  nextPrayer={nextPrayer}
                  timeFormat={timeFormat}
                  numeralStyle={numeralStyle}
                  isViewingToday={isViewingToday}
                  previewMode
                />
              </div>

              {/* 5 Radio Style Options */}
              <div className="space-y-2 pt-0.5">
                {LAYOUT_OPTIONS.map((opt) => {
                  const selected = draftLayout === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDraftLayout(opt.id)}
                      className={`flex w-full min-h-[50px] items-center justify-between rounded-2xl px-4 py-2.5 text-right transition ${
                        selected
                          ? 'border-2 border-[#1f6fe0] bg-[#e1efff] text-[#1553b8] shadow-xs'
                          : 'border-2 border-[#eadec4] bg-white text-[#243044] hover:border-[#9ec4f8]'
                      }`}
                    >
                      <span className="text-sm font-black">{opt.label}</span>
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition ${
                          selected
                            ? 'border-[#1f6fe0] bg-[#1f6fe0] text-white'
                            : 'border-[#d2c4a6] bg-white'
                        }`}
                      >
                        {selected && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Sticky Bottom Save CTA */}
            <div className="shrink-0 bg-[#fbf6ea] px-4 pt-2 pb-4 border-t border-[#eadec4]">
              <button
                type="button"
                onClick={handleSaveLayout}
                className="toy-btn toy-btn-blue w-full h-12 rounded-2xl text-base font-black"
              >
                حفظ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 7. ROZNAMA SETTINGS SHEET ==================== */}
      {activeModal === 'settings' && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/55 backdrop-blur-[2px]"
          onClick={() => setActiveModal(null)}
        >
          <div
            className="max-h-[88vh] w-full max-w-md overflow-y-auto rounded-t-[28px] sm:rounded-[28px] border-t-4 sm:border-4 border-white bg-[#fffdf8] px-5 pt-4 pb-6 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative flex items-center justify-center">
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                aria-label="إغلاق"
                className="absolute right-0 flex h-10 w-10 items-center justify-center rounded-full text-slate-700 hover:bg-[#f3ead6]"
              >
                <X className="h-6 w-6" />
              </button>
              <h3 className="font-display text-base font-black text-[#1553b8]">إعدادات الروزنامة</h3>
            </div>

            {/* City Selection */}
            <div className="space-y-1.5">
              <label className="block text-xs font-black text-slate-600">
                المدينة (لمواقيت الصلاة والطقس)
              </label>
              <select
                value={cityKey}
                onChange={(e) => {
                  onCityChange(e.target.value);
                  onShowToast('تم تحديث المدينة للروزنامة والطقس 📍');
                }}
                className="w-full h-11 rounded-xl border-2 border-[#e6d7b6] bg-[#fffaf0] px-3 text-sm font-extrabold text-[#243044] outline-none focus:border-[#1f6fe0]"
              >
                {Object.entries(cityCoords).map(([key, c]) => (
                  <option key={key} value={key}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Hijri Adjustment */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-slate-600">تعديل التاريخ الهجري</span>
                <span className="text-xs font-black text-[#1553b8] tabular-nums">
                  {prayerSettings.hijriAdjustment > 0
                    ? `+${convertDigits(String(prayerSettings.hijriAdjustment), numeralStyle)} يوم`
                    : prayerSettings.hijriAdjustment < 0
                    ? `${convertDigits(String(prayerSettings.hijriAdjustment), numeralStyle)} يوم`
                    : 'بدون تعديل'}
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {[-2, -1, 0, 1, 2].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => handleAdjustHijri(val)}
                    className={`h-10 rounded-xl text-xs font-black tabular-nums transition ${
                      prayerSettings.hijriAdjustment === val
                        ? 'bg-[#1f6fe0] text-white shadow-sm'
                        : 'border border-[#e6d7b6] bg-[#fffaf0] text-[#243044] hover:bg-[#e1efff]'
                    }`}
                  >
                    {val > 0
                      ? `+${convertDigits(String(val), numeralStyle)}`
                      : convertDigits(String(val), numeralStyle)}
                  </button>
                ))}
              </div>
            </div>

            {/* Time Format 12 / 24 */}
            <div className="space-y-2">
              <span className="block text-xs font-black text-slate-600">نظام عرض الساعة</span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => Storage.setTimeFormat('12')}
                  className={`h-11 rounded-xl text-xs font-black transition ${
                    timeFormat === '12'
                      ? 'bg-[#1f6fe0] text-white shadow-sm'
                      : 'border border-[#e6d7b6] bg-[#fffaf0] text-[#243044]'
                  }`}
                >
                  نظام ١٢ ساعة
                </button>
                <button
                  type="button"
                  onClick={() => Storage.setTimeFormat('24')}
                  className={`h-11 rounded-xl text-xs font-black transition ${
                    timeFormat === '24'
                      ? 'bg-[#1f6fe0] text-white shadow-sm'
                      : 'border border-[#e6d7b6] bg-[#fffaf0] text-[#243044]'
                  }`}
                >
                  نظام ٢٤ ساعة
                </button>
              </div>
            </div>

            {/* Numeral Style */}
            <div className="space-y-2">
              <span className="block text-xs font-black text-slate-600">شكل الأرقام</span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => Storage.setNumeralStyle('english')}
                  className={`h-11 rounded-xl text-xs font-black transition ${
                    numeralStyle === 'english'
                      ? 'bg-[#1f6fe0] text-white shadow-sm'
                      : 'border border-[#e6d7b6] bg-[#fffaf0] text-[#243044]'
                  }`}
                >
                  123 (إنكليزية)
                </button>
                <button
                  type="button"
                  onClick={() => Storage.setNumeralStyle('arabic')}
                  className={`h-11 rounded-xl text-xs font-black transition ${
                    numeralStyle === 'arabic'
                      ? 'bg-[#1f6fe0] text-white shadow-sm'
                      : 'border border-[#e6d7b6] bg-[#fffaf0] text-[#243044]'
                  }`}
                >
                  ١٢٣ (عربية)
                </button>
              </div>
            </div>

            {/* Quick Shortcuts */}
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#efe5cf]">
              <button
                type="button"
                onClick={() => {
                  setActiveModal(null);
                  onNavigateTab('إسلاميات');
                }}
                className="flex items-center justify-center gap-1.5 h-11 rounded-xl border border-[#c6dffc] bg-[#e8f2ff] px-2 text-xs font-black text-[#1553b8] hover:bg-[#d7e8ff] transition"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                حساب الصلاة
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveModal(null);
                  onNavigateTab('الروزنامة');
                }}
                className="flex items-center justify-center gap-1.5 h-11 rounded-xl border border-[#f2d085] bg-[#fff4d4] px-2 text-xs font-black text-[#8a5200] hover:bg-[#ffe9ad] transition"
              >
                <CalendarDays className="h-3.5 w-3.5" />
                الروزنامة الشهرية
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                openStyleModal();
              }}
              className="toy-btn toy-btn-blue flex w-full items-center justify-center gap-2 h-11 rounded-2xl text-sm font-black"
            >
              <Compass className="h-4 w-4" />
              تغيير شكل بطاقة الروزنامة
            </button>
          </div>
        </div>
      )}
    </>
  );
};
