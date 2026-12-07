import { useEffect, useState } from 'react';
import { DateDisplayMode, NumeralStyle, TimeFormat } from '../types';
import { Storage } from '../data/storage';

const ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

const LEVANTINE_MONTHS = [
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

const ARABIC_WEEKDAYS = [
  'الأحد',
  'الاثنين',
  'الثلاثاء',
  'الأربعاء',
  'الخميس',
  'الجمعة',
  'السبت'
];

export function toArabicDigits(input: string | number): string {
  return String(input).replace(/[0-9]/g, (d) => ARABIC_DIGITS[Number(d)]);
}

export function toEnglishDigits(input: string | number): string {
  return String(input)
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

export function convertDigits(
  input: string | number,
  style?: NumeralStyle
): string {
  const activeStyle = style ?? Storage.getNumeralStyle();
  return activeStyle === 'arabic' ? toArabicDigits(input) : toEnglishDigits(input);
}

export function formatAppNumber(
  value: number,
  options?: Intl.NumberFormatOptions,
  styleOverride?: NumeralStyle
): string {
  if (!Number.isFinite(value)) return convertDigits('0', styleOverride);
  const style = styleOverride ?? Storage.getNumeralStyle();
  const locale = style === 'arabic' ? 'ar-EG' : 'en-US';
  const formatted = value.toLocaleString(locale, options);
  return convertDigits(formatted, style);
}

function parseDateInput(dateInput?: Date | string): Date {
  if (!dateInput) return new Date();
  if (dateInput instanceof Date) return new Date(dateInput.getTime());
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateInput)) {
    return new Date(`${dateInput}T12:00:00`);
  }
  const parsed = new Date(dateInput);
  return isNaN(parsed.getTime()) ? new Date() : parsed;
}

export function formatGregorianArabicDate(
  dateInput?: Date | string,
  opts?: {
    includeWeekday?: boolean;
    monthYearOnly?: boolean;
    dayMonthOnly?: boolean;
    numeralStyle?: NumeralStyle;
  }
): string {
  const d = parseDateInput(dateInput);
  const weekday = ARABIC_WEEKDAYS[d.getDay()];
  const day = d.getDate();
  const monthName = LEVANTINE_MONTHS[d.getMonth()];
  const year = d.getFullYear();

  let out = '';
  if (opts?.monthYearOnly) {
    out = `${monthName} ${year}`;
  } else if (opts?.dayMonthOnly) {
    out = `${day} ${monthName}`;
  } else {
    out = `${opts?.includeWeekday ? `${weekday}، ` : ''}${day} ${monthName} ${year}`;
  }

  return convertDigits(out, opts?.numeralStyle);
}

export function formatHijriArabicDate(
  dateInput?: Date | string,
  opts?: {
    includeWeekday?: boolean;
    monthYearOnly?: boolean;
    dayMonthOnly?: boolean;
    dayOnly?: boolean;
    hijriAdjustment?: number;
    numeralStyle?: NumeralStyle;
  }
): string {
  const base = parseDateInput(dateInput);
  const adj = opts?.hijriAdjustment ?? Storage.getPrayerSettings().hijriAdjustment ?? 0;
  const shifted = new Date(base.getTime() + adj * 86400000);

  const tryFormat = (locale: string, formatOpts: Intl.DateTimeFormatOptions) => {
    return new Intl.DateTimeFormat(locale, formatOpts).format(shifted);
  };

  let raw = '';
  const calendars = ['ar-SA-u-ca-islamic-umalqura', 'ar-SA-u-ca-islamic-civil', 'ar-SA-u-ca-islamic'];

  for (const cal of calendars) {
    try {
      if (opts?.dayOnly) {
        const parts = new Intl.DateTimeFormat(cal, { day: 'numeric' }).formatToParts(shifted);
        const dayVal = parts.find((p) => p.type === 'day')?.value;
        if (dayVal) {
          raw = dayVal;
          break;
        }
      } else if (opts?.monthYearOnly) {
        const parts = new Intl.DateTimeFormat(cal, { month: 'long', year: 'numeric' }).formatToParts(shifted);
        const m = parts.find((p) => p.type === 'month')?.value || '';
        const y = parts.find((p) => p.type === 'year')?.value || '';
        if (m && y) {
          raw = `${m} ${y} هـ`;
          break;
        }
      } else if (opts?.dayMonthOnly) {
        const parts = new Intl.DateTimeFormat(cal, { day: 'numeric', month: 'long' }).formatToParts(shifted);
        const dPart = parts.find((p) => p.type === 'day')?.value || '';
        const mPart = parts.find((p) => p.type === 'month')?.value || '';
        if (dPart && mPart) {
          raw = `${dPart} ${mPart}`;
          break;
        }
      } else {
        const parts = new Intl.DateTimeFormat(cal, {
          weekday: opts?.includeWeekday ? 'long' : undefined,
          day: 'numeric',
          month: 'long',
          year: 'numeric'
        }).formatToParts(shifted);
        const w = parts.find((p) => p.type === 'weekday')?.value;
        const dPart = parts.find((p) => p.type === 'day')?.value || '';
        const mPart = parts.find((p) => p.type === 'month')?.value || '';
        const yPart = parts.find((p) => p.type === 'year')?.value || '';
        if (dPart && mPart && yPart) {
          raw = `${opts?.includeWeekday && w ? `${w}، ` : ''}${dPart} ${mPart} ${yPart} هـ`;
          break;
        }
        raw = tryFormat(cal, { day: 'numeric', month: 'long', year: 'numeric' });
        if (raw) break;
      }
    } catch {
      // Try next fallback calendar
    }
  }

  if (!raw) {
    raw = formatGregorianArabicDate(shifted, {
      includeWeekday: opts?.includeWeekday,
      monthYearOnly: opts?.monthYearOnly,
      dayMonthOnly: opts?.dayMonthOnly,
      numeralStyle: opts?.numeralStyle
    });
  }

  return convertDigits(raw, opts?.numeralStyle);
}

export function getHijriNumericParts(
  dateInput?: Date | string,
  hijriAdjustment?: number
): { day: number; month: number; year: number } | null {
  const base = parseDateInput(dateInput);
  const adj = hijriAdjustment ?? Storage.getPrayerSettings().hijriAdjustment ?? 0;
  const shifted = new Date(base.getTime() + adj * 86400000);

  const calendars = [
    'en-u-ca-islamic-umalqura',
    'en-u-ca-islamic-civil',
    'en-u-ca-islamic',
    'ar-SA-u-ca-islamic-umalqura'
  ];

  for (const cal of calendars) {
    try {
      const parts = new Intl.DateTimeFormat(cal, {
        day: 'numeric',
        month: 'numeric',
        year: 'numeric'
      }).formatToParts(shifted);

      const dRaw = parts.find((p) => p.type === 'day')?.value;
      const mRaw = parts.find((p) => p.type === 'month')?.value;
      const yRaw = parts.find((p) => p.type === 'year')?.value;

      if (dRaw && mRaw && yRaw) {
        const day = parseInt(toEnglishDigits(dRaw), 10);
        const month = parseInt(toEnglishDigits(mRaw), 10);
        const year = parseInt(toEnglishDigits(yRaw), 10);
        if (Number.isFinite(day) && Number.isFinite(month) && Number.isFinite(year)) {
          return { day, month, year };
        }
      }
    } catch {
      // Try next calendar fallback
    }
  }

  return null;
}

export function formatDisplayDate(
  dateInput?: Date | string,
  opts?: {
    mode?: DateDisplayMode;
    includeWeekday?: boolean;
    monthYearOnly?: boolean;
    dayMonthOnly?: boolean;
    hijriAdjustment?: number;
    numeralStyle?: NumeralStyle;
    separator?: string;
  }
): string {
  const mode = opts?.mode ?? Storage.getDateDisplayMode();
  const greg = formatGregorianArabicDate(dateInput, {
    includeWeekday: opts?.includeWeekday,
    monthYearOnly: opts?.monthYearOnly,
    dayMonthOnly: opts?.dayMonthOnly,
    numeralStyle: opts?.numeralStyle
  });
  if (mode === 'gregorian') return greg;

  const hijri = formatHijriArabicDate(dateInput, {
    includeWeekday: mode === 'hijri' ? opts?.includeWeekday : false,
    monthYearOnly: opts?.monthYearOnly,
    dayMonthOnly: opts?.dayMonthOnly,
    hijriAdjustment: opts?.hijriAdjustment,
    numeralStyle: opts?.numeralStyle
  });
  if (mode === 'hijri') return hijri;

  return `${greg}${opts?.separator ?? ' · '}${hijri}`;
}

export function getDisplayDateParts(
  dateInput?: Date | string,
  opts?: {
    mode?: DateDisplayMode;
    includeWeekday?: boolean;
    monthYearOnly?: boolean;
    dayMonthOnly?: boolean;
    hijriAdjustment?: number;
    numeralStyle?: NumeralStyle;
  }
) {
  const mode = opts?.mode ?? Storage.getDateDisplayMode();
  const gregorian = formatGregorianArabicDate(dateInput, {
    includeWeekday: opts?.includeWeekday,
    monthYearOnly: opts?.monthYearOnly,
    dayMonthOnly: opts?.dayMonthOnly,
    numeralStyle: opts?.numeralStyle
  });
  const hijri = formatHijriArabicDate(dateInput, {
    includeWeekday: mode === 'hijri' ? opts?.includeWeekday : false,
    monthYearOnly: opts?.monthYearOnly,
    dayMonthOnly: opts?.dayMonthOnly,
    hijriAdjustment: opts?.hijriAdjustment,
    numeralStyle: opts?.numeralStyle
  });
  return { mode, gregorian, hijri };
}

export function formatDisplayTime(
  timeInput?: string | Date,
  opts?: {
    timeFormat?: TimeFormat;
    numeralStyle?: NumeralStyle;
  }
): string {
  if (!timeInput) return '';
  const fmt = opts?.timeFormat ?? Storage.getTimeFormat();
  const numStyle = opts?.numeralStyle ?? Storage.getNumeralStyle();

  let hours: number | null = null;
  let minutes: number | null = null;

  if (timeInput instanceof Date) {
    if (isNaN(timeInput.getTime())) return '';
    hours = timeInput.getHours();
    minutes = timeInput.getMinutes();
  } else {
    const clean = toEnglishDigits(String(timeInput)).trim();
    if (!clean) return '';

    // Match formats like "07:30", "19:45", "9:00 ص", "3:15 م", "2026-11-28T14:30"
    const isoMatch = clean.match(/T(\d{1,2}):(\d{2})/);
    const hmMatch = isoMatch || clean.match(/(\d{1,2}):(\d{2})/);
    if (!hmMatch) return convertDigits(timeInput, numStyle);

    let h = parseInt(hmMatch[1], 10);
    const m = parseInt(hmMatch[2], 10);
    if (!Number.isFinite(h) || !Number.isFinite(m)) return convertDigits(timeInput, numStyle);

    const hasPm = /(?:م|PM|pm)/.test(clean);
    const hasAm = /(?:ص|AM|am)/.test(clean);
    if (hasPm && h < 12) h += 12;
    if (hasAm && h === 12) h = 0;

    hours = ((h % 24) + 24) % 24;
    minutes = Math.max(0, Math.min(59, m));
  }

  const mm = String(minutes).padStart(2, '0');
  if (fmt === '24') {
    const hh = String(hours).padStart(2, '0');
    return convertDigits(`${hh}:${mm}`, numStyle);
  }

  const period = hours >= 12 ? 'م' : 'ص';
  const h12 = hours % 12 === 0 ? 12 : hours % 12;
  return convertDigits(`${h12}:${mm} ${period}`, numStyle);
}

export function formatCurrentTimeNow(opts?: {
  timeFormat?: TimeFormat;
  numeralStyle?: NumeralStyle;
}): string {
  return formatDisplayTime(new Date(), opts);
}

export interface DisplayPrefsState {
  numeralStyle: NumeralStyle;
  dateDisplayMode: DateDisplayMode;
  timeFormat: TimeFormat;
  hijriAdjustment: number;
}

export function useDisplayPrefs(): DisplayPrefsState {
  const [prefs, setPrefs] = useState<DisplayPrefsState>(() => ({
    numeralStyle: Storage.getNumeralStyle(),
    dateDisplayMode: Storage.getDateDisplayMode(),
    timeFormat: Storage.getTimeFormat(),
    hijriAdjustment: Storage.getPrayerSettings().hijriAdjustment
  }));

  useEffect(() => {
    const sync = () => {
      setPrefs({
        numeralStyle: Storage.getNumeralStyle(),
        dateDisplayMode: Storage.getDateDisplayMode(),
        timeFormat: Storage.getTimeFormat(),
        hijriAdjustment: Storage.getPrayerSettings().hijriAdjustment
      });
    };
    window.addEventListener('family-display-prefs-changed', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('family-display-prefs-changed', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return prefs;
}

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'CODE', 'PRE', 'INPUT', 'TEXTAREA', 'OPTION', 'NOSCRIPT']);

function shouldSkipElement(el: Element | null): boolean {
  let curr: Element | null = el;
  while (curr) {
    if (SKIP_TAGS.has(curr.tagName)) return true;
    if (curr.getAttribute('data-no-numeral-convert') === 'true') return true;
    curr = curr.parentElement;
  }
  return false;
}

function normalizeTextNodeDigits(node: Text, style: NumeralStyle) {
  const text = node.nodeValue;
  if (!text) return;
  // Skip URLs or emails so technical links stay untouched
  if (/https?:\/\/|@[\w.-]+\.[a-z]{2,}/i.test(text)) return;
  const hasDigits = style === 'arabic' ? /[0-9]/.test(text) : /[٠-٩۰-۹]/.test(text);
  if (!hasDigits) return;
  if (shouldSkipElement(node.parentElement)) return;
  const converted = style === 'arabic' ? toArabicDigits(text) : toEnglishDigits(text);
  if (converted !== text) {
    node.nodeValue = converted;
  }
}

export function useGlobalNumeralSync(numeralStyle: NumeralStyle) {
  useEffect(() => {
    const root = document.getElementById('root');
    if (!root) return;

    const walkAndConvert = (startNode: Node) => {
      if (startNode.nodeType === Node.TEXT_NODE) {
        normalizeTextNodeDigits(startNode as Text, numeralStyle);
        return;
      }
      if (startNode.nodeType !== Node.ELEMENT_NODE) return;
      if (shouldSkipElement(startNode as Element)) return;

      const walker = document.createTreeWalker(startNode, NodeFilter.SHOW_TEXT);
      let current = walker.nextNode();
      while (current) {
        normalizeTextNodeDigits(current as Text, numeralStyle);
        current = walker.nextNode();
      }
    };

    walkAndConvert(root);

    let isUpdating = false;
    const observer = new MutationObserver((mutations) => {
      if (isUpdating) return;
      isUpdating = true;
      try {
        for (const m of mutations) {
          if (m.type === 'characterData' && m.target.nodeType === Node.TEXT_NODE) {
            normalizeTextNodeDigits(m.target as Text, numeralStyle);
          } else if (m.type === 'childList') {
            m.addedNodes.forEach((n) => walkAndConvert(n));
          }
        }
      } finally {
        isUpdating = false;
      }
    });

    observer.observe(root, {
      subtree: true,
      childList: true,
      characterData: true
    });

    return () => observer.disconnect();
  }, [numeralStyle]);
}

/**
 * Returns local calendar date as YYYY-MM-DD without UTC midnight shift.
 */
export function getLocalISODate(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
