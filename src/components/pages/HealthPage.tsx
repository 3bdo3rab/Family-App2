import React, { useState } from 'react';
import { HealthEvent, GrowthRecord, VaccineRecord, FamilyMember } from '../../types';
import {
  HeartPulse,
  Plus,
  Trash2,
  CheckCircle2,
  TrendingUp,
  Syringe,
  CalendarPlus,
  Ruler,
  Scale,
  Check,
  X,
  Camera
} from 'lucide-react';
import { formatDisplayDate, formatDisplayTime, useDisplayPrefs } from '../../utils/formatPrefs';

interface HealthPageProps {
  events: HealthEvent[];
  members: FamilyMember[];
  growthRecords: GrowthRecord[];
  vaccines: VaccineRecord[];
  onOpenAddEvent: (presetType?: 'health' | 'medicine') => void;
  onDeleteEvent: (id: string) => void;
  onAddGrowthRecord: (record: Omit<GrowthRecord, 'id'>) => void;
  onDeleteGrowthRecord: (id: string) => void;
  onToggleVaccine: (id: string) => void;
  onScheduleVaccineInCalendar: (vaccine: VaccineRecord) => void;
}

type HealthSubTab = 'appointments' | 'growth' | 'vaccines';

export const HealthPage: React.FC<HealthPageProps> = ({
  events,
  members,
  growthRecords,
  vaccines,
  onOpenAddEvent,
  onDeleteEvent,
  onAddGrowthRecord,
  onDeleteGrowthRecord,
  onToggleVaccine,
  onScheduleVaccineInCalendar
}) => {
  const [subTab, setSubTab] = useState<HealthSubTab>('appointments');
  const [previewPhoto, setPreviewPhoto] = useState<{ title: string; url: string } | null>(null);
  const { numeralStyle, dateDisplayMode, timeFormat, hijriAdjustment } = useDisplayPrefs();

  // Child filter for Growth & Vaccines (default to kids)
  const kidMembers = members.filter((m) => m.role === 'ابن' || m.role === 'ابنة');
  const defaultChild = kidMembers[0]?.name || members[0]?.name || '';
  const [selectedChild, setSelectedChild] = useState<string>(defaultChild);

  // Growth Form State
  const [ageMonths, setAgeMonths] = useState<string>('12');
  const [weightKg, setWeightKg] = useState<string>('9.8');
  const [heightCm, setHeightCm] = useState<string>('76');
  const [growthDate, setGrowthDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [growthNotes, setGrowthNotes] = useState<string>('');

  const healthEvents = events.filter((e) => e.type === 'health' || e.type === 'medicine');
  const todayStr = new Date().toISOString().slice(0, 10);

  const upcomingList = healthEvents
    .filter((e) => e.date >= todayStr)
    .sort((a, b) => a.date.localeCompare(b.date));

  const pastList = healthEvents
    .filter((e) => e.date < todayStr)
    .sort((a, b) => b.date.localeCompare(a.date));

  // Filtered Growth Records sorted by ageMonths
  const childGrowth = growthRecords
    .filter((r) => r.child === selectedChild)
    .sort((a, b) => a.ageMonths - b.ageMonths);

  // Filtered Vaccines
  const childVaccines = vaccines.filter((v) => v.child === selectedChild);
  const completedVaccinesCount = childVaccines.filter((v) => v.completed).length;

  const handleAddGrowthSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const w = parseFloat(weightKg);
    const h = parseFloat(heightCm);
    const m = parseInt(ageMonths, 10);
    if (isNaN(w) || isNaN(h) || isNaN(m) || w <= 0 || h <= 0) return;

    onAddGrowthRecord({
      child: selectedChild,
      date: growthDate,
      ageMonths: m,
      weightKg: w,
      heightCm: h,
      notes: growthNotes.trim() || 'فحص دوري للنمو'
    });
    setGrowthNotes('');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-black text-[#1553b8] flex items-center gap-2">
            <HeartPulse className="h-6 w-6 text-red-500" />
            الصحة، نمو الطفل، واللقاحات
          </h2>
          <p className="text-xs font-bold text-[#7b8496]">
            متابعة المواعيد الطبية، منحنى الوزن والطول، وجدول اللقاحات الأساسي
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => onOpenAddEvent('health')}
            className="toy-btn toy-btn-blue text-xs py-2 px-3"
          >
            <Plus className="h-4 w-4" /> موعد طبيب
          </button>
          <button
            onClick={() => onOpenAddEvent('medicine')}
            className="toy-btn toy-btn-red text-xs py-2 px-3"
          >
            <Plus className="h-4 w-4" /> موعد دواء
          </button>
        </div>
      </div>

      {/* Interactive Segmented Tabs */}
      <div className="flex flex-wrap gap-2 rounded-2xl border-2 border-white bg-[#fffaf0] p-2 shadow-sm">
        <button
          onClick={() => setSubTab('appointments')}
          className={`flex-1 min-w-[130px] flex items-center justify-center gap-2 rounded-xl py-2.5 px-4 text-xs font-black transition whitespace-nowrap ${
            subTab === 'appointments'
              ? 'bg-[#1f6fe0] text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-blue-50'
          }`}
        >
          <HeartPulse className="h-4 w-4" />
          <span>المواعيد والأدوية ({upcomingList.length})</span>
        </button>

        <button
          onClick={() => setSubTab('growth')}
          className={`flex-1 min-w-[130px] flex items-center justify-center gap-2 rounded-xl py-2.5 px-4 text-xs font-black transition whitespace-nowrap ${
            subTab === 'growth'
              ? 'bg-[#2fa84f] text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-emerald-50'
          }`}
        >
          <TrendingUp className="h-4 w-4" />
          <span>مخطط نمو الطفل 📈</span>
        </button>

        <button
          onClick={() => setSubTab('vaccines')}
          className={`flex-1 min-w-[130px] flex items-center justify-center gap-2 rounded-xl py-2.5 px-4 text-xs font-black transition whitespace-nowrap ${
            subTab === 'vaccines'
              ? 'bg-[#7a4fd6] text-white shadow-sm'
              : 'bg-white text-slate-700 hover:bg-purple-50'
          }`}
        >
          <Syringe className="h-4 w-4" />
          <span>جدول اللقاحات 💉</span>
        </button>
      </div>

      {/* TAB 1: APPOINTMENTS & MEDICINES */}
      {subTab === 'appointments' && (
        <div className="space-y-6">
          {/* Stats Cards */}
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-2xl border-2 border-white bg-white p-4 text-center shadow-sm">
              <b className="block text-xl font-black text-[#1553b8] tabular-nums">{healthEvents.length}</b>
              <span className="text-xs font-bold text-slate-500">إجمالي المواعيد</span>
            </div>
            <div className="rounded-2xl border-2 border-white bg-emerald-50/70 p-4 text-center shadow-sm">
              <b className="block text-xl font-black text-emerald-700 tabular-nums">{upcomingList.length}</b>
              <span className="text-xs font-bold text-emerald-600">مواعيد قادمة</span>
            </div>
            <div className="rounded-2xl border-2 border-white bg-slate-50 p-4 text-center shadow-sm">
              <b className="block text-xl font-black text-slate-500 tabular-nums">{pastList.length}</b>
              <span className="text-xs font-bold text-slate-400">منتهية / سابقة</span>
            </div>
          </div>

          {/* Upcoming Appointments */}
          <div className="rounded-[26px] border-4 border-white bg-[#fffaf0] p-5 shadow-[0_0_0_1px_#e9dec4,0_8px_18px_rgba(120,95,40,0.1)]">
            <h3 className="font-display text-base font-black text-[#1553b8] mb-4">
              المواعيد والأدوية القادمة
            </h3>

            <div className="space-y-3">
              {upcomingList.length === 0 ? (
                <div className="py-8 text-center text-xs font-bold text-slate-400">
                  ما في مواعيد صحية قادمة. أضيفي موعد طبيب أو دواء جديد ✨
                </div>
              ) : (
                upcomingList.map((ev) => {
                  const days = Math.ceil(
                    (new Date(ev.date + 'T12:00:00').getTime() - new Date(todayStr + 'T12:00:00').getTime()) /
                      86400000
                  );
                  const countdown = days === 0 ? 'اليوم ⏰' : days === 1 ? 'غداً' : `بعد ${days} أيام`;

                  return (
                    <div
                      key={ev.id}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-amber-200/90 bg-white p-3.5 shadow-sm hover:border-blue-300 transition"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {ev.photo ? (
                          <button
                            type="button"
                            onClick={() => setPreviewPhoto({ title: ev.title, url: ev.photo! })}
                            title="عرض الصورة المرفقة"
                            className="relative h-12 w-12 shrink-0 overflow-hidden rounded-2xl border-2 border-rose-200 bg-rose-50 shadow-xs hover:scale-105 transition"
                          >
                            <img src={ev.photo} alt={ev.title} className="h-full w-full object-cover" />
                            <span className="absolute bottom-0.5 right-0.5 rounded-md bg-black/60 p-0.5 text-white">
                              <Camera className="h-2.5 w-2.5" />
                            </span>
                          </button>
                        ) : (
                          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-purple-100 text-2xl shadow-inner">
                            {ev.type === 'health' ? '🩺' : '💊'}
                          </span>
                        )}
                        <div className="min-w-0">
                          <b className="block text-sm font-black text-slate-800 truncate">{ev.title}</b>
                          <span className="text-xs font-bold text-slate-500 tabular-nums">
                            {ev.child} ·{' '}
                            {formatDisplayDate(ev.date, {
                              mode: dateDisplayMode,
                              dayMonthOnly: true,
                              hijriAdjustment,
                              numeralStyle
                            })}
                            {ev.time
                              ? ` · ⏰ ${formatDisplayTime(ev.time, { timeFormat, numeralStyle })}`
                              : ''}
                          </span>
                          {ev.notes && (
                            <p className="text-[11px] font-normal text-slate-400 mt-0.5">{ev.notes}</p>
                          )}
                          {ev.photo && (
                            <button
                              type="button"
                              onClick={() => setPreviewPhoto({ title: ev.title, url: ev.photo! })}
                              className="mt-1 inline-flex items-center gap-1 rounded-lg bg-rose-50 border border-rose-200 px-2 py-0.5 text-[10px] font-black text-rose-700 hover:bg-rose-100 transition"
                            >
                              <Camera className="h-3 w-3" />
                              <span>عرض صورة {ev.type === 'medicine' ? 'الدواء' : 'الموعد'}</span>
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs font-black text-[#1553b8] tabular-nums">
                          {countdown}
                        </span>
                        <button
                          onClick={() => onDeleteEvent(ev.id)}
                          className="p-1.5 text-slate-300 hover:text-red-500 transition"
                          title="حذف"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Past health logs */}
          <div className="rounded-[26px] border-4 border-white bg-[#fffaf0] p-5 shadow-[0_0_0_1px_#e9dec4,0_8px_18px_rgba(120,95,40,0.1)]">
            <h3 className="font-display text-base font-black text-[#1553b8] mb-4">
              سجل المواعيد السابقة
            </h3>

            <div className="space-y-2.5">
              {pastList.length === 0 ? (
                <div className="py-6 text-center text-xs font-bold text-slate-400">
                  ما في مواعيد سابقة مسجلة.
                </div>
              ) : (
                pastList.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white/70 p-3 text-slate-500"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {ev.photo ? (
                        <button
                          type="button"
                          onClick={() => setPreviewPhoto({ title: ev.title, url: ev.photo! })}
                          className="h-10 w-10 shrink-0 overflow-hidden rounded-xl border border-slate-300"
                          title="عرض الصورة المرفقة"
                        >
                          <img src={ev.photo} alt={ev.title} className="h-full w-full object-cover" />
                        </button>
                      ) : (
                        <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />
                      )}
                      <div className="min-w-0">
                        <b className="block text-xs font-bold text-slate-700 truncate">{ev.title}</b>
                        <span className="text-[11px] tabular-nums">
                          {ev.child} ·{' '}
                          {formatDisplayDate(ev.date, {
                            mode: dateDisplayMode,
                            dayMonthOnly: true,
                            hijriAdjustment,
                            numeralStyle
                          })}
                          {ev.time
                            ? ` · ${formatDisplayTime(ev.time, { timeFormat, numeralStyle })}`
                            : ''}
                        </span>
                      </div>
                    </div>
                    <button
                      onClick={() => onDeleteEvent(ev.id)}
                      className="p-1 text-slate-300 hover:text-red-500 transition"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: CHILD GROWTH TRACKER (WEIGHT & HEIGHT) */}
      {subTab === 'growth' && (
        <div className="space-y-6">
          {/* Child Selector */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-white bg-[#fffaf0] p-4 shadow-sm">
            <div className="flex items-center gap-2">
              <span className="text-xs font-black text-slate-600">اختاري الطفل:</span>
              <div className="flex flex-wrap gap-2">
                {members.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => setSelectedChild(m.name)}
                    className={`flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-black transition ${
                      selectedChild === m.name
                        ? 'bg-[#2fa84f] text-white shadow-sm'
                        : 'bg-white text-slate-700 border border-amber-200 hover:bg-emerald-50'
                    }`}
                  >
                    <span>{m.emoji}</span>
                    <span>{m.name}</span>
                  </button>
                ))}
              </div>
            </div>

            {childGrowth.length > 0 && (
              <div className="text-xs font-bold text-emerald-800">
                آخر قياس: {childGrowth[childGrowth.length - 1].weightKg} كغ · {childGrowth[childGrowth.length - 1].heightCm} سم
              </div>
            )}
          </div>

          {/* Visual Growth Chart Card */}
          <div className="rounded-[26px] border-4 border-white bg-[#fffaf0] p-5 shadow-[0_0_0_1px_#e9dec4,0_8px_18px_rgba(120,95,40,0.1)]">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="font-display text-base font-black text-[#1553b8]">
                  منحنى تطور الوزن والطول — {selectedChild}
                </h3>
                <p className="text-xs font-bold text-slate-500">
                  مقارنة تطور القياسات مع المعدل الطبيعي لمنظمة الصحة العالمية (WHO)
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs font-bold">
                <span className="flex items-center gap-1.5 text-[#1f6fe0]">
                  <Scale className="h-3.5 w-3.5" /> الوزن (كغ)
                </span>
                <span className="flex items-center gap-1.5 text-[#2fa84f]">
                  <Ruler className="h-3.5 w-3.5" /> الطول (سم)
                </span>
              </div>
            </div>

            {childGrowth.length === 0 ? (
              <div className="py-10 text-center text-xs font-bold text-slate-400">
                لا توجد قراءات مسجلة لـ {selectedChild} بعد. أضيفي أول قياس بالأسفل 📈
              </div>
            ) : (
              <div className="space-y-4">
                {/* Interactive Bar/Curve Visual Representation */}
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 pt-2">
                  {childGrowth.map((rec) => {
                    const weightPercent = Math.min(100, Math.round((rec.weightKg / 16) * 100));
                    const heightPercent = Math.min(100, Math.round((rec.heightCm / 100) * 100));
                    return (
                      <div
                        key={rec.id}
                        className="rounded-2xl border border-amber-200 bg-white p-3.5 shadow-sm flex flex-col justify-between"
                      >
                        <div className="flex items-center justify-between border-b border-slate-100 pb-2 mb-2.5">
                          <span className="font-display text-sm font-black text-[#1553b8]">
                            عمر {rec.ageMonths} شهر
                          </span>
                          <span className="text-[11px] font-bold text-slate-400 tabular-nums">
                            {rec.date}
                          </span>
                        </div>

                        <div className="space-y-2.5">
                          {/* Weight Bar */}
                          <div>
                            <div className="flex justify-between text-xs font-bold mb-1">
                              <span className="text-slate-600">الوزن</span>
                              <span className="text-[#1f6fe0] font-black tabular-nums">{rec.weightKg} كغ</span>
                            </div>
                            <div className="h-2.5 w-full rounded-full bg-blue-100 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-gradient-to-l from-[#4a9aff] to-[#1f6fe0]"
                                style={{ width: `${weightPercent}%` }}
                              />
                            </div>
                          </div>

                          {/* Height Bar */}
                          <div>
                            <div className="flex justify-between text-xs font-bold mb-1">
                              <span className="text-slate-600">الطول</span>
                              <span className="text-[#2fa84f] font-black tabular-nums">{rec.heightCm} سم</span>
                            </div>
                            <div className="h-2.5 w-full rounded-full bg-emerald-100 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-gradient-to-l from-[#5fdc7f] to-[#2fa84f]"
                                style={{ width: `${heightPercent}%` }}
                              />
                            </div>
                          </div>
                        </div>

                        <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                          <span className="truncate">{rec.notes || 'ضمن المعدل الطبيعي ✓'}</span>
                          <button
                            onClick={() => onDeleteGrowthRecord(rec.id)}
                            className="text-slate-300 hover:text-red-500 p-1"
                            title="حذف القياس"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Add New Growth Record Form */}
          <form
            onSubmit={handleAddGrowthSubmit}
            className="rounded-[26px] border-4 border-white bg-[#fffaf0] p-5 shadow-[0_0_0_1px_#e9dec4,0_8px_18px_rgba(120,95,40,0.1)] space-y-4"
          >
            <h3 className="font-display text-base font-black text-[#1553b8]">
              + تسجيل قياس وزن وطول جديد لـ {selectedChild}
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-black text-slate-700 mb-1">العمر (بالأشهر)</label>
                <input
                  type="number"
                  min="0"
                  max="180"
                  value={ageMonths}
                  onChange={(e) => setAgeMonths(e.target.value)}
                  className="w-full rounded-xl border-2 border-[#e9dec4] bg-white p-2.5 text-xs font-bold text-slate-800 outline-none focus:border-blue-500 tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-black text-slate-700 mb-1">الوزن (كغ)</label>
                <input
                  type="number"
                  step="0.1"
                  min="1"
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  className="w-full rounded-xl border-2 border-[#e9dec4] bg-white p-2.5 text-xs font-bold text-slate-800 outline-none focus:border-blue-500 tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-black text-slate-700 mb-1">الطول (سم)</label>
                <input
                  type="number"
                  step="0.5"
                  min="30"
                  value={heightCm}
                  onChange={(e) => setHeightCm(e.target.value)}
                  className="w-full rounded-xl border-2 border-[#e9dec4] bg-white p-2.5 text-xs font-bold text-slate-800 outline-none focus:border-blue-500 tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-black text-slate-700 mb-1">التاريخ</label>
                <input
                  type="date"
                  value={growthDate}
                  onChange={(e) => setGrowthDate(e.target.value)}
                  className="w-full rounded-xl border-2 border-[#e9dec4] bg-white p-2.5 text-xs font-bold text-slate-800 outline-none focus:border-blue-500 tabular-nums"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={growthNotes}
                onChange={(e) => setGrowthNotes(e.target.value)}
                placeholder="ملاحظة الطبيب (مثلاً: نمو ممتاز، بدأ المشي...)"
                className="flex-1 min-w-[200px] rounded-xl border-2 border-[#e9dec4] bg-white px-3.5 py-2.5 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
              />
              <button type="submit" className="toy-btn toy-btn-green text-xs py-2.5 px-5">
                <Plus className="h-4 w-4" /> حفظ القياس
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 3: VACCINATION SCHEDULE */}
      {subTab === 'vaccines' && (
        <div className="space-y-6">
          {/* Child Selector & Progress */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-white bg-[#fffaf0] p-4 shadow-sm">
            <div className="flex items-center gap-2">
              <span className="text-xs font-black text-slate-600">دفتر لقاحات:</span>
              <div className="flex flex-wrap gap-2">
                {members.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => setSelectedChild(m.name)}
                    className={`flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-black transition ${
                      selectedChild === m.name
                        ? 'bg-[#7a4fd6] text-white shadow-sm'
                        : 'bg-white text-slate-700 border border-amber-200 hover:bg-purple-50'
                    }`}
                  >
                    <span>{m.emoji}</span>
                    <span>{m.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="text-xs font-black text-purple-800 tabular-nums">
              المكتمل: {completedVaccinesCount} من {childVaccines.length} لقاحات
            </div>
          </div>

          {/* Vaccines Checklist */}
          <div className="rounded-[26px] border-4 border-white bg-[#fffaf0] p-5 shadow-[0_0_0_1px_#e9dec4,0_8px_18px_rgba(120,95,40,0.1)] space-y-3">
            <h3 className="font-display text-base font-black text-[#1553b8] mb-2">
              جدول اللقاحات الأساسي لـ {selectedChild}
            </h3>

            {childVaccines.length === 0 ? (
              <div className="py-8 text-center text-xs font-bold text-slate-400">
                لا توجد لقاحات مسجلة لهذا الفرد حالياً.
              </div>
            ) : (
              childVaccines.map((vac) => (
                <div
                  key={vac.id}
                  className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border p-4 transition ${
                    vac.completed
                      ? 'border-emerald-200 bg-emerald-50/50'
                      : 'border-amber-200 bg-white hover:border-purple-300'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <button
                      onClick={() => onToggleVaccine(vac.id)}
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2 transition ${
                        vac.completed
                          ? 'border-emerald-600 bg-emerald-500 text-white'
                          : 'border-slate-300 bg-white'
                      }`}
                    >
                      {vac.completed && <Check className="h-4 w-4 stroke-[3]" />}
                    </button>

                    <div>
                      <div className="text-[11px] font-bold text-purple-700 mb-0.5">
                        <span>{vac.ageStage}</span>
                        {vac.dateCompleted && (
                          <>
                            <span className="mx-1.5">·</span>
                            <span className="text-emerald-700 tabular-nums">تم بتاريخ {vac.dateCompleted}</span>
                          </>
                        )}
                      </div>
                      <b className="block text-sm font-black text-slate-800">{vac.vaccineName}</b>
                      {vac.description && (
                        <p className="text-xs text-slate-500 mt-0.5">{vac.description}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                    {!vac.completed && (
                      <button
                        onClick={() => onScheduleVaccineInCalendar(vac)}
                        className="toy-btn toy-btn-purple text-xs py-1.5 px-3 whitespace-nowrap"
                      >
                        <CalendarPlus className="h-3.5 w-3.5" /> جدولة بالروزنامة
                      </button>
                    )}
                    <button
                      onClick={() => onToggleVaccine(vac.id)}
                      className="text-xs font-black text-slate-500 hover:text-slate-800 px-2 py-1"
                    >
                      {vac.completed ? 'تم الإعطاء ✓' : 'تحديد كمكتمل'}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
      {/* Fullscreen Lightbox for Attached Medicine/Health Photo */}
      {previewPhoto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm animate-fade-in"
          onClick={() => setPreviewPhoto(null)}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-[26px] border-4 border-white bg-[#fffaf0] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-amber-200 px-4 py-3">
              <h4 className="font-display text-sm font-black text-[#1553b8] truncate">
                📷 {previewPhoto.title}
              </h4>
              <button
                type="button"
                onClick={() => setPreviewPhoto(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-100 text-slate-700 hover:bg-amber-200 transition"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="bg-slate-900/5 p-2">
              <img
                src={previewPhoto.url}
                alt={previewPhoto.title}
                className="max-h-[70vh] w-full rounded-2xl object-contain bg-white"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
