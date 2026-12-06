import { CustomHoliday } from '../types';
import { Storage } from '../data/storage';
import { getHijriNumericParts } from './formatPrefs';

export const GREGORIAN_MONTHS_AR = [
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

export const HIJRI_MONTHS_AR = [
  'محرم',
  'صفر',
  'ربيع الأول',
  'ربيع الآخر',
  'جمادى الأولى',
  'جمادى الآخرة',
  'رجب',
  'شعبان',
  'رمضان',
  'شوال',
  'ذو القعدة',
  'ذو الحجة'
];

export interface CalendarHoliday {
  id: string;
  title: string;
  subtitle: string;
  icon: string;
  category: 'islamic' | 'national' | 'social' | 'custom';
  calendarType: 'hijri' | 'gregorian';
  month: number;
  day: number;
  note?: string;
  isContinuation?: boolean;
  isCustom?: boolean;
  customId?: string;
  replacesId?: string;
}

export interface UpcomingHolidayItem {
  dateStr: string;
  date: Date;
  daysRemaining: number;
  holiday: CalendarHoliday;
}

interface HijriHolidayRule {
  id: string;
  month: number; // 1 = Muharram ... 12 = Dhul Hijjah
  day: number;
  title: string;
  subtitle: string;
  icon: string;
  isContinuation?: boolean;
}

interface GregorianHolidayRule {
  id: string;
  month: number; // 1 = Jan ... 12 = Dec
  day: number;
  title: string;
  subtitle: string;
  icon: string;
  category: 'national' | 'social';
}

const HIJRI_HOLIDAYS: HijriHolidayRule[] = [
  {
    id: 'hijri-new-year',
    month: 1,
    day: 1,
    title: 'رأس السنة الهجرية',
    subtitle: 'مناسبة إسلامية · 1 محرم',
    icon: '🌙'
  },
  {
    id: 'ashura',
    month: 1,
    day: 10,
    title: 'يوم عاشوراء',
    subtitle: 'مناسبة إسلامية · 10 محرم',
    icon: '🕌'
  },
  {
    id: 'mawlid',
    month: 3,
    day: 12,
    title: 'المولد النبوي الشريف',
    subtitle: 'مناسبة إسلامية · 12 ربيع الأول',
    icon: '🕌'
  },
  {
    id: 'isra-miraj',
    month: 7,
    day: 27,
    title: 'ذكرى الإسراء والمعراج',
    subtitle: 'مناسبة إسلامية · 27 رجب',
    icon: '✨'
  },
  {
    id: 'mid-shaban',
    month: 8,
    day: 15,
    title: 'ليلة النصف من شعبان',
    subtitle: 'مناسبة إسلامية · 15 شعبان',
    icon: '🌕'
  },
  {
    id: 'ramadan-start',
    month: 9,
    day: 1,
    title: 'بداية شهر رمضان المبارك',
    subtitle: 'شهر الصيام والبركة · 1 رمضان',
    icon: '🌙'
  },
  {
    id: 'laylat-al-qadr',
    month: 9,
    day: 27,
    title: 'ليلة القدر',
    subtitle: 'مناسبة إسلامية · 27 رمضان',
    icon: '⭐'
  },
  {
    id: 'eid-fitr-1',
    month: 10,
    day: 1,
    title: 'عيد الفطر السعيد',
    subtitle: 'عيد إسلامي · 1 شوال',
    icon: '🎉'
  },
  {
    id: 'eid-fitr-2',
    month: 10,
    day: 2,
    title: 'ثاني أيام عيد الفطر السعيد',
    subtitle: 'عيد إسلامي · 2 شوال',
    icon: '🎉',
    isContinuation: true
  },
  {
    id: 'eid-fitr-3',
    month: 10,
    day: 3,
    title: 'ثالث أيام عيد الفطر السعيد',
    subtitle: 'عيد إسلامي · 3 شوال',
    icon: '🎉',
    isContinuation: true
  },
  {
    id: 'arafah',
    month: 12,
    day: 9,
    title: 'يوم عرفة (وقفة عيد الأضحى)',
    subtitle: 'مناسبة إسلامية · 9 ذو الحجة',
    icon: '🕋'
  },
  {
    id: 'eid-adha-1',
    month: 12,
    day: 10,
    title: 'عيد الأضحى المبارك',
    subtitle: 'عيد إسلامي · 10 ذو الحجة',
    icon: '🐑'
  },
  {
    id: 'eid-adha-2',
    month: 12,
    day: 11,
    title: 'ثاني أيام عيد الأضحى المبارك',
    subtitle: 'عيد إسلامي · 11 ذو الحجة',
    icon: '🐑',
    isContinuation: true
  },
  {
    id: 'eid-adha-3',
    month: 12,
    day: 12,
    title: 'ثالث أيام عيد الأضحى المبارك',
    subtitle: 'عيد إسلامي · 12 ذو الحجة',
    icon: '🐑',
    isContinuation: true
  },
  {
    id: 'eid-adha-4',
    month: 12,
    day: 13,
    title: 'رابع أيام عيد الأضحى المبارك',
    subtitle: 'عيد إسلامي · 13 ذو الحجة',
    icon: '🐑',
    isContinuation: true
  }
];

const GREGORIAN_HOLIDAYS: GregorianHolidayRule[] = [
  {
    id: 'syria-liberation',
    month: 12,
    day: 8,
    title: 'ذكرى التحرير',
    subtitle: 'عيد النصر والتحرير · 8 كانون الأول',
    icon: '🇸🇾',
    category: 'national'
  },
  {
    id: 'syria-revolution',
    month: 3,
    day: 18,
    title: 'ذكرى انطلاق الثورة السورية',
    subtitle: 'مناسبة وطنية سورية · 18 آذار',
    icon: '🕊️',
    category: 'national'
  },
  {
    id: 'evacuation-day',
    month: 4,
    day: 17,
    title: 'عيد الجلاء',
    subtitle: 'مناسبة وطنية سورية · 17 نيسان',
    icon: '🇸🇾',
    category: 'national'
  },
  {
    id: 'mothers-day',
    month: 3,
    day: 21,
    title: 'عيد الأم',
    subtitle: 'مناسبة عائلية · 21 آذار',
    icon: '💐',
    category: 'social'
  },
  {
    id: 'labour-day',
    month: 5,
    day: 1,
    title: 'عيد العمال العالمي',
    subtitle: 'مناسبة عامة · 1 أيار',
    icon: '🛠️',
    category: 'social'
  },
  {
    id: 'gregorian-new-year',
    month: 1,
    day: 1,
    title: 'رأس السنة الميلادية',
    subtitle: 'مناسبة عامة · 1 كانون الثاني',
    icon: '🎆',
    category: 'social'
  }
];

function resolveCustomCategory(c: CustomHoliday): CalendarHoliday['category'] {
  if (c.replacesId) {
    if (HIJRI_HOLIDAYS.some((h) => h.id === c.replacesId)) return 'islamic';
    const gregMatch = GREGORIAN_HOLIDAYS.find((h) => h.id === c.replacesId);
    if (gregMatch) return gregMatch.category;
  }
  return 'custom';
}

export function getHolidaysForDate(
  date: Date,
  hijriAdjustment = 0,
  customHolidays?: CustomHoliday[]
): CalendarHoliday[] {
  const results: CalendarHoliday[] = [];
  const customs = customHolidays ?? Storage.getCustomHolidays();
  const replacedIds = new Set(customs.map((c) => c.replacesId).filter(Boolean) as string[]);

  const gMonth = date.getMonth() + 1;
  const gDay = date.getDate();

  for (const h of GREGORIAN_HOLIDAYS) {
    if (replacedIds.has(h.id)) continue;
    if (h.month === gMonth && h.day === gDay) {
      results.push({
        id: h.id,
        title: h.title,
        subtitle: h.subtitle,
        icon: h.icon,
        category: h.category,
        calendarType: 'gregorian',
        month: h.month,
        day: h.day
      });
    }
  }

  for (const c of customs) {
    if (c.calendar === 'gregorian' && c.month === gMonth && c.day === gDay) {
      const mLabel = GREGORIAN_MONTHS_AR[(c.month - 1 + 12) % 12];
      results.push({
        id: c.replacesId || `custom-${c.id}`,
        customId: c.id,
        replacesId: c.replacesId,
        title: c.title,
        subtitle: c.note ? `${c.note} · ${c.day} ${mLabel}` : `${c.day} ${mLabel}`,
        note: c.note,
        icon: c.icon || '🎉',
        category: resolveCustomCategory(c),
        calendarType: 'gregorian',
        month: c.month,
        day: c.day,
        isCustom: true
      });
    }
  }

  const hijri = getHijriNumericParts(date, hijriAdjustment);
  if (hijri) {
    for (const h of HIJRI_HOLIDAYS) {
      if (replacedIds.has(h.id)) continue;
      if (h.month === hijri.month && h.day === hijri.day) {
        results.push({
          id: h.id,
          title: h.title,
          subtitle: h.subtitle,
          icon: h.icon,
          category: 'islamic',
          calendarType: 'hijri',
          month: h.month,
          day: h.day,
          isContinuation: h.isContinuation
        });
      }
    }

    for (const c of customs) {
      if (c.calendar === 'hijri' && c.month === hijri.month && c.day === hijri.day) {
        const hmLabel = HIJRI_MONTHS_AR[(c.month - 1 + 12) % 12];
        results.push({
          id: c.replacesId || `custom-${c.id}`,
          customId: c.id,
          replacesId: c.replacesId,
          title: c.title,
          subtitle: c.note ? `${c.note} · ${c.day} ${hmLabel}` : `${c.day} ${hmLabel}`,
          note: c.note,
          icon: c.icon || '🌙',
          category: resolveCustomCategory(c),
          calendarType: 'hijri',
          month: c.month,
          day: c.day,
          isCustom: true
        });
      }
    }
  }

  return results;
}

export function getUpcomingHolidays(
  fromDate: Date,
  hijriAdjustment = 0,
  limit = 30,
  customHolidays?: CustomHoliday[]
): UpcomingHolidayItem[] {
  const base = new Date(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate(), 12, 0, 0);
  const customs = customHolidays ?? Storage.getCustomHolidays();
  const upcoming: UpcomingHolidayItem[] = [];
  const seenIds = new Set<string>();

  for (let offset = 0; offset <= 366 && upcoming.length < limit; offset++) {
    const candidate = new Date(base.getTime() + offset * 86400000);
    const holidays = getHolidaysForDate(candidate, hijriAdjustment, customs);

    for (const holiday of holidays) {
      if (holiday.isContinuation) continue;
      if (seenIds.has(holiday.id)) continue;
      seenIds.add(holiday.id);

      const y = candidate.getFullYear();
      const m = String(candidate.getMonth() + 1).padStart(2, '0');
      const d = String(candidate.getDate()).padStart(2, '0');

      upcoming.push({
        dateStr: `${y}-${m}-${d}`,
        date: candidate,
        daysRemaining: offset,
        holiday
      });

      if (upcoming.length >= limit) break;
    }
  }

  return upcoming;
}
