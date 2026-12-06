import React, { useEffect, useState } from 'react';
import { CalendarHeart, X } from 'lucide-react';
import { CustomHoliday } from '../../types';
import { GREGORIAN_MONTHS_AR, HIJRI_MONTHS_AR } from '../../utils/calendarHolidays';
import { convertDigits, useDisplayPrefs } from '../../utils/formatPrefs';

export interface HolidayEditDraft {
  id?: string; // existing CustomHoliday.id when editing custom/override
  replacesId?: string; // built-in holiday id when overriding a built-in holiday
  title: string;
  calendar: 'gregorian' | 'hijri';
  month: number;
  day: number;
  icon: string;
  note?: string;
}

interface AddHolidayModalProps {
  isOpen: boolean;
  initialCalendar?: 'gregorian' | 'hijri';
  initialMonth?: number;
  initialDay?: number;
  editingHoliday?: HolidayEditDraft | null;
  onSave: (holiday: Omit<CustomHoliday, 'id'> & { id?: string }) => void;
  onClose: () => void;
}

const HOLIDAY_ICONS = ['🎉', '🌙', '🕌', '🎂', '💍', '💐', '🎓', '🏡', '⭐', '❤️'];

export const AddHolidayModal: React.FC<AddHolidayModalProps> = ({
  isOpen,
  initialCalendar = 'gregorian',
  initialMonth,
  initialDay,
  editingHoliday,
  onSave,
  onClose
}) => {
  const { numeralStyle } = useDisplayPrefs();
  const [title, setTitle] = useState('');
  const [calendar, setCalendar] = useState<'gregorian' | 'hijri'>(initialCalendar);
  const [month, setMonth] = useState<number>(initialMonth ?? new Date().getMonth() + 1);
  const [day, setDay] = useState<number>(initialDay ?? new Date().getDate());
  const [icon, setIcon] = useState<string>('🎉');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (editingHoliday) {
      setTitle(editingHoliday.title);
      setCalendar(editingHoliday.calendar);
      setMonth(editingHoliday.month);
      setDay(editingHoliday.day);
      setIcon(editingHoliday.icon || '🎉');
      setNote(editingHoliday.note || '');
    } else {
      const now = new Date();
      setTitle('');
      setCalendar(initialCalendar);
      setMonth(initialMonth ?? now.getMonth() + 1);
      setDay(initialDay ?? now.getDate());
      setIcon(initialCalendar === 'hijri' ? '🌙' : '🎉');
      setNote('');
    }
  }, [isOpen, editingHoliday, initialCalendar, initialMonth, initialDay]);

  if (!isOpen) return null;

  const isEditing = Boolean(editingHoliday);
  const monthsList = calendar === 'hijri' ? HIJRI_MONTHS_AR : GREGORIAN_MONTHS_AR;
  const maxDay = calendar === 'hijri' ? 30 : 31;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;
    onSave({
      id: editingHoliday?.id,
      replacesId: editingHoliday?.replacesId,
      title: cleanTitle,
      calendar,
      month: Math.max(1, Math.min(12, month)),
      day: Math.max(1, Math.min(maxDay, day)),
      icon,
      note: note.trim() || undefined
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-slate-900/55 p-0 sm:p-4 backdrop-blur-[2px] animate-fade-in"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-t-[28px] sm:rounded-[28px] border-t-4 sm:border-4 border-white bg-[#fffdf8] p-5 shadow-2xl text-right space-y-4"
      >
        <div className="flex items-center justify-between border-b border-amber-200/80 pb-3">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <CalendarHeart className="h-5 w-5" />
            </span>
            <div>
              <h3 className="font-display text-base sm:text-lg font-black text-[#1553b8]">
                {isEditing ? 'تعديل المناسبة أو العيد' : 'إضافة مناسبة أو عيد'}
              </h3>
              <p className="text-[11px] font-bold text-slate-500">
                {isEditing
                  ? 'يمكنك تعديل الاسم والتاريخ ونوع التقويم بسهولة'
                  : 'تتكرر سنوياً وتظهر تلقائياً في الروزنامة'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-100 text-slate-700 hover:bg-amber-200 transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Title */}
        <div>
          <label className="block text-xs font-black text-slate-700 mb-1">اسم المناسبة أو العيد</label>
          <input
            type="text"
            required
            maxLength={60}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="مثلاً: عيد زواجنا، ذكرى تخرّج، مناسبة عائلية..."
            className="w-full rounded-xl border-2 border-amber-200 bg-white px-3 py-2.5 text-sm font-bold text-slate-800 focus:border-blue-500 focus:outline-none"
          />
        </div>

        {/* Calendar Type Switcher */}
        <div className="space-y-1.5">
          <label className="block text-xs font-black text-slate-700">حسب التقويم</label>
          <div className="grid grid-cols-2 gap-1.5 rounded-2xl border-2 border-amber-200/80 bg-[#fffaf0] p-1">
            <button
              type="button"
              onClick={() => {
                setCalendar('gregorian');
                if (!isEditing) setIcon((prev) => (prev === '🌙' ? '🎉' : prev));
              }}
              className={`rounded-xl py-2 text-xs font-black transition active:scale-95 ${
                calendar === 'gregorian'
                  ? 'bg-[#1f6fe0] text-white shadow-xs'
                  : 'text-slate-600 hover:bg-white'
              }`}
            >
              📅 ميلادي
            </button>
            <button
              type="button"
              onClick={() => {
                setCalendar('hijri');
                if (day > 30) setDay(30);
                if (!isEditing) setIcon((prev) => (prev === '🎉' ? '🌙' : prev));
              }}
              className={`rounded-xl py-2 text-xs font-black transition active:scale-95 ${
                calendar === 'hijri'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-white'
              }`}
            >
              🌙 هجري
            </button>
          </div>
        </div>

        {/* Month & Day Selectors */}
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-xs font-black text-slate-700 mb-1">
              {calendar === 'hijri' ? 'الشهر الهجري' : 'الشهر الميلادي'}
            </label>
            <select
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              className="w-full rounded-xl border-2 border-amber-200 bg-white px-2.5 py-2.5 text-sm font-black text-slate-800 focus:border-blue-500 focus:outline-none"
            >
              {monthsList.map((mName, idx) => (
                <option key={mName} value={idx + 1}>
                  {convertDigits(String(idx + 1), numeralStyle)} - {mName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-black text-slate-700 mb-1">اليوم</label>
            <select
              value={Math.min(day, maxDay)}
              onChange={(e) => setDay(Number(e.target.value))}
              className="w-full rounded-xl border-2 border-amber-200 bg-white px-2.5 py-2.5 text-sm font-black text-slate-800 focus:border-blue-500 focus:outline-none tabular-nums"
            >
              {Array.from({ length: maxDay }, (_, i) => i + 1).map((d) => (
                <option key={d} value={d}>
                  يوم {convertDigits(String(d), numeralStyle)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Icon Picker */}
        <div className="space-y-1.5">
          <label className="block text-xs font-black text-slate-700">أيقونة المناسبة</label>
          <div className="grid grid-cols-5 gap-1.5">
            {HOLIDAY_ICONS.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => setIcon(em)}
                className={`flex h-10 items-center justify-center rounded-xl border-2 text-xl transition active:scale-95 ${
                  icon === em
                    ? 'border-[#1f6fe0] bg-blue-50 shadow-xs'
                    : 'border-amber-200/70 bg-white hover:bg-amber-50'
                }`}
              >
                {em}
              </button>
            ))}
          </div>
        </div>

        {/* Optional Note */}
        <div>
          <label className="block text-xs font-black text-slate-700 mb-1">
            وصف قصير (اختياري)
          </label>
          <input
            type="text"
            maxLength={80}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="مثلاً: مناسبة عائلية سعيدة..."
            className="w-full rounded-xl border-2 border-amber-200 bg-white px-3 py-2 text-xs font-bold text-slate-800 focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2 pt-1">
          <button type="submit" className="toy-btn toy-btn-green flex-1 justify-center py-2.5 text-sm">
            {isEditing ? 'حفظ التعديلات ✓' : 'حفظ المناسبة ✓'}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border-2 border-amber-200 bg-white px-4 py-2.5 text-xs font-black text-slate-600 hover:bg-amber-50"
          >
            إلغاء
          </button>
        </div>
      </form>
    </div>
  );
};
