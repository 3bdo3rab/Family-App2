import React, { useMemo, useState } from 'react';
import {
  ChildEducationRecord,
  EducationStage,
  FamilyMember,
  SavedInstitution
} from '../../types';
import {
  Bell,
  Bus,
  CalendarHeart,
  Check,
  ChevronDown,
  ChevronUp,
  GraduationCap,
  Pencil,
  Phone,
  Play,
  Plus,
  School,
  Sparkles,
  Trash2,
  UserPlus,
  Volume2,
  X
} from 'lucide-react';
import {
  convertDigits,
  formatDisplayDate,
  formatDisplayTime,
  useDisplayPrefs
} from '../../utils/formatPrefs';
import { NotificationSettings, Storage } from '../../data/storage';
import {
  BUS_ALERT_TONES,
  previewBusTone,
  sendTestBusNotification
} from '../../utils/nativeNotifications';

interface EducationPageProps {
  members: FamilyMember[];
  records: ChildEducationRecord[];
  savedInstitutions: SavedInstitution[];
  onSaveRecord: (record: Omit<ChildEducationRecord, 'id'> & { id?: string }) => void;
  onDeleteRecord: (id: string) => void;
  onDeleteSavedInstitution: (id: string) => void;
  onOpenAddMember: () => void;
  onBackToHomeAffairs?: () => void;
}

const KG_LEVELS = [
  { id: 'KG1', label: 'KG1', sub: 'روضة أولى' },
  { id: 'KG2', label: 'KG2', sub: 'روضة ثانية' },
  { id: 'KG3', label: 'KG3', sub: 'تحضيري' },
  { id: 'حضانة', label: 'حضانة', sub: 'تمهيدي' }
];

const SCHOOL_GRADES = [
  'الأول',
  'الثاني',
  'الثالث',
  'الرابع',
  'الخامس',
  'السادس',
  'السابع',
  'الثامن',
  'التاسع',
  'العاشر',
  'الحادي عشر',
  'البكالوريا'
];

type AccentKey = 'sun' | 'sky' | 'mint' | 'berry';

const CARD_THEMES: Record<
  AccentKey,
  {
    label: string;
    dot: string;
    headerBg: string;
    badgeBg: string;
    border: string;
    busBg: string;
    busAccent: string;
  }
> = {
  sun: {
    label: 'شمس',
    dot: 'bg-amber-400',
    headerBg: 'from-amber-400 via-orange-400 to-amber-500',
    badgeBg: 'bg-amber-100 text-amber-900 border-amber-300',
    border: 'border-amber-200/90',
    busBg: 'bg-amber-50/75 border-amber-200/80',
    busAccent: 'text-amber-700'
  },
  sky: {
    label: 'سماء',
    dot: 'bg-sky-400',
    headerBg: 'from-sky-400 via-blue-500 to-indigo-500',
    badgeBg: 'bg-sky-100 text-sky-900 border-sky-300',
    border: 'border-sky-200/90',
    busBg: 'bg-sky-50/75 border-sky-200/80',
    busAccent: 'text-sky-700'
  },
  mint: {
    label: 'نعناع',
    dot: 'bg-emerald-400',
    headerBg: 'from-emerald-400 via-teal-500 to-emerald-600',
    badgeBg: 'bg-emerald-100 text-emerald-900 border-emerald-300',
    border: 'border-emerald-200/90',
    busBg: 'bg-emerald-50/75 border-emerald-200/80',
    busAccent: 'text-emerald-700'
  },
  berry: {
    label: 'توت',
    dot: 'bg-rose-400',
    headerBg: 'from-rose-400 via-pink-500 to-fuchsia-500',
    badgeBg: 'bg-rose-100 text-rose-900 border-rose-300',
    border: 'border-rose-200/90',
    busBg: 'bg-rose-50/75 border-rose-200/80',
    busAccent: 'text-rose-700'
  }
};

// Time formatting uses global formatDisplayTime (respects 12/24 setting & numeralStyle)

function getBusLiveStatus(
  depart?: string,
  ret?: string,
  stage: EducationStage = 'kindergarten'
): { label: string; tone: 'wait' | 'active' | 'home' } | null {
  if (!depart && !ret) return null;
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();

  const toMin = (t?: string) => {
    if (!t || !t.includes(':')) return null;
    const [h, m] = t.split(':').map(Number);
    return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null;
  };

  const dMin = toMin(depart);
  const rMin = toMin(ret);

  if (dMin !== null && nowMin < dMin) {
    return { label: 'قبل موعد الذهاب', tone: 'wait' };
  }
  if (dMin !== null && rMin !== null && nowMin >= dMin && nowMin < rMin) {
    return {
      label: stage === 'kindergarten' ? 'بالروضة الآن ✨' : 'بالمدرسة الآن 📚',
      tone: 'active'
    };
  }
  if (rMin !== null && nowMin >= rMin) {
    return { label: 'عاد للبيت 🏠', tone: 'home' };
  }
  return null;
}

function getStartDateMilestone(
  startDate?: string,
  numeralStyle?: 'arabic' | 'english'
): string | null {
  if (!startDate) return null;
  const start = new Date(startDate + 'T12:00:00');
  if (isNaN(start.getTime())) return null;
  const today = new Date();
  const todayMid = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12, 0, 0);
  const diffDays = Math.round((todayMid.getTime() - start.getTime()) / 86400000);

  if (diffDays === 0) return 'اليوم أول يوم! 🎉';
  if (diffDays < 0) {
    const abs = Math.abs(diffDays);
    return abs === 1
      ? 'يبدأ غداً 🌟'
      : `يبدأ بعد ${convertDigits(abs, numeralStyle)} يوم`;
  }
  if (diffDays < 30) {
    return `مضى ${convertDigits(diffDays, numeralStyle)} يوم منذ البداية`;
  }
  const months = Math.floor(diffDays / 30);
  const remDays = diffDays % 30;
  if (months < 12) {
    return remDays > 0
      ? `منذ ${convertDigits(months, numeralStyle)} شهر و${convertDigits(remDays, numeralStyle)} يوم`
      : `منذ ${convertDigits(months, numeralStyle)} شهر`;
  }
  const years = Math.floor(months / 12);
  const remMonths = months % 12;
  return remMonths > 0
    ? `منذ ${convertDigits(years, numeralStyle)} سنة و${convertDigits(remMonths, numeralStyle)} شهر`
    : `منذ ${convertDigits(years, numeralStyle)} سنة`;
}

function getEndDateBadge(
  endDate?: string,
  numeralStyle?: 'arabic' | 'english'
): { label: string; tone: 'expired' | 'soon' | 'active' } | null {
  if (!endDate) return null;
  const end = new Date(`${endDate}T12:00:00`);
  if (isNaN(end.getTime())) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0);
  const diffDays = Math.round((end.getTime() - today.getTime()) / 86400000);
  if (diffDays < 0) return { label: 'انتهى التسجيل', tone: 'expired' };
  if (diffDays === 0) return { label: 'ينتهي اليوم ⏰', tone: 'soon' };
  if (diffDays === 1) return { label: 'ينتهي غداً ⏰', tone: 'soon' };
  if (diffDays <= 14) {
    return {
      label: `باقي ${convertDigits(diffDays, numeralStyle)} يوم`,
      tone: 'soon'
    };
  }
  return {
    label: `متبقي ${convertDigits(diffDays, numeralStyle)} يوم`,
    tone: 'active'
  };
}

export const EducationPage: React.FC<EducationPageProps> = ({
  members,
  records,
  savedInstitutions,
  onSaveRecord,
  onDeleteRecord,
  onDeleteSavedInstitution,
  onOpenAddMember
}) => {
  const { numeralStyle, dateDisplayMode, timeFormat, hijriAdjustment } = useDisplayPrefs();
  const [activeStage, setActiveStage] = useState<EducationStage>('kindergarten');
  const [showBusAlertSettings, setShowBusAlertSettings] = useState<boolean>(false);
  const [notifSettings, setNotifSettings] = useState<NotificationSettings>(() =>
    Storage.getNotificationSettings()
  );

  const updateBusSettings = (patch: Partial<NotificationSettings>) => {
    const next: NotificationSettings = { ...notifSettings, ...patch };
    setNotifSettings(next);
    Storage.setNotificationSettings(next);
  };

  // Add / Edit Child Card Modal State
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formStage, setFormStage] = useState<EducationStage>('kindergarten');
  const [selectedMemberId, setSelectedMemberId] = useState<string>('');
  const [childEmoji, setChildEmoji] = useState('🧒🏻');
  const [institutionName, setInstitutionName] = useState('');
  const [level, setLevel] = useState('KG1');
  const [section, setSection] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [busDepartTime, setBusDepartTime] = useState('07:30');
  const [busReturnTime, setBusReturnTime] = useState('13:30');
  const [busDriverPhone, setBusDriverPhone] = useState('');
  const [teacherName, setTeacherName] = useState('');
  const [notes, setNotes] = useState('');
  const [accentColor, setAccentColor] = useState<AccentKey>('sun');
  const [showExtraFields, setShowExtraFields] = useState(false);

  // Strictly show only family children (ابن / ابنة) — never parents or adults
  const childMembers = useMemo(
    () => members.filter((m) => m.role === 'ابن' || m.role === 'ابنة'),
    [members]
  );

  const kgCount = useMemo(
    () => records.filter((r) => r.stage === 'kindergarten').length,
    [records]
  );
  const schoolCount = useMemo(
    () => records.filter((r) => r.stage === 'school').length,
    [records]
  );

  const visibleRecords = useMemo(
    () => records.filter((r) => r.stage === activeStage),
    [records, activeStage]
  );

  const stageSavedInstitutions = useMemo(
    () => savedInstitutions.filter((inst) => inst.stage === formStage),
    [savedInstitutions, formStage]
  );

  const activeTabInstitutions = useMemo(
    () => savedInstitutions.filter((inst) => inst.stage === activeStage),
    [savedInstitutions, activeStage]
  );

  const openAddModal = (stage: EducationStage = activeStage) => {
    setEditingId(null);
    setFormStage(stage);
    const defaultChild = childMembers[0];
    setSelectedMemberId(defaultChild?.id || '');
    setChildEmoji(defaultChild?.emoji || (stage === 'kindergarten' ? '👶🏻' : '🎒'));

    setInstitutionName('');
    setLevel(stage === 'kindergarten' ? 'KG1' : 'الأول');
    setSection('');
    setStartDate('');
    setEndDate('');
    setBusDepartTime(stage === 'kindergarten' ? '07:45' : '07:15');
    setBusReturnTime(stage === 'kindergarten' ? '13:30' : '13:00');
    setBusDriverPhone('');
    setTeacherName('');
    setNotes('');
    const colorPool: AccentKey[] = ['sun', 'sky', 'mint', 'berry'];
    setAccentColor(colorPool[records.length % colorPool.length]);
    setShowExtraFields(false);
    setShowModal(true);
  };

  const openEditModal = (rec: ChildEducationRecord) => {
    setEditingId(rec.id);
    setFormStage(rec.stage);
    const matchedChild = rec.memberId
      ? childMembers.find((m) => m.id === rec.memberId)
      : childMembers.find((m) => m.name === rec.childName);
    setSelectedMemberId(matchedChild?.id || childMembers[0]?.id || '');
    setChildEmoji(rec.childEmoji || matchedChild?.emoji || '🧒🏻');
    setInstitutionName(rec.institutionName);
    setLevel(rec.level);
    setSection(rec.section || '');
    setStartDate(rec.startDate || '');
    setEndDate(rec.endDate || '');
    setBusDepartTime(rec.busDepartTime || '');
    setBusReturnTime(rec.busReturnTime || '');
    setBusDriverPhone(rec.busDriverPhone || '');
    setTeacherName(rec.teacherName || '');
    setNotes(rec.notes || '');
    setAccentColor(rec.accentColor || 'sun');
    setShowExtraFields(Boolean(rec.section || rec.teacherName || rec.busDriverPhone || rec.notes));
    setShowModal(true);
  };

  const handleSelectSavedInstitution = (inst: SavedInstitution) => {
    setInstitutionName(inst.name);
    if (inst.defaultBusDepart) setBusDepartTime(inst.defaultBusDepart);
    if (inst.defaultBusReturn) setBusReturnTime(inst.defaultBusReturn);
    if (inst.phone && !busDriverPhone) setBusDriverPhone(inst.phone);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const chosenMember = childMembers.find((m) => m.id === selectedMemberId);
    const finalInstitution = institutionName.trim();
    if (!chosenMember || !finalInstitution) return;

    onSaveRecord({
      id: editingId || undefined,
      stage: formStage,
      memberId: chosenMember.id,
      childName: chosenMember.name,
      childEmoji: chosenMember.emoji || childEmoji || '🧒🏻',
      institutionName: finalInstitution,
      level,
      section: section.trim() || undefined,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      busDepartTime: busDepartTime || undefined,
      busReturnTime: busReturnTime || undefined,
      busDriverPhone: busDriverPhone.trim() || undefined,
      teacherName: teacherName.trim() || undefined,
      notes: notes.trim() || undefined,
      accentColor
    });

    setActiveStage(formStage);
    setShowModal(false);
  };

  return (
    <div className="space-y-4 text-right animate-fade-in">
      {/* Compact Header */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-black text-[#1553b8] flex items-center gap-2">
            <span className="text-2xl">🚌</span>
            الروضة والمدرسة
          </h2>
          <p className="text-xs font-bold text-[#7b8496]">
            بطاقات أطفال العيلة، مواعيد الأوتوكار، ويوم البداية
          </p>
        </div>

        <button
          type="button"
          onClick={() => openAddModal(activeStage)}
          className="toy-btn toy-btn-blue text-xs py-2 px-3.5"
        >
          <Plus className="h-4 w-4" />
          <span>{activeStage === 'kindergarten' ? 'إضافة طفل للروضة' : 'إضافة طالب للمدرسة'}</span>
        </button>
      </div>

      {/* Two Main Stage Tabs: الروضة | المدرسة */}
      <div className="grid grid-cols-2 gap-2 rounded-[22px] border-3 border-white bg-[#fffaf0] p-1.5 shadow-[0_0_0_1px_#e9dec4,0_6px_14px_rgba(120,95,40,0.08)]">
        <button
          type="button"
          onClick={() => setActiveStage('kindergarten')}
          className={`flex items-center justify-center gap-2 rounded-2xl py-2.5 px-3 text-xs sm:text-sm font-black transition ${
            activeStage === 'kindergarten'
              ? 'bg-gradient-to-b from-amber-400 to-orange-400 text-white shadow-sm'
              : 'text-slate-600 hover:bg-amber-50'
          }`}
        >
          <span className="text-lg">🎨</span>
          <span>الروضة</span>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-black tabular-nums ${
              activeStage === 'kindergarten'
                ? 'bg-white/25 text-white'
                : 'bg-amber-100 text-amber-900'
            }`}
          >
            {convertDigits(kgCount, numeralStyle)}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveStage('school')}
          className={`flex items-center justify-center gap-2 rounded-2xl py-2.5 px-3 text-xs sm:text-sm font-black transition ${
            activeStage === 'school'
              ? 'bg-gradient-to-b from-sky-500 to-blue-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-blue-50'
          }`}
        >
          <span className="text-lg">🎒</span>
          <span>المدرسة</span>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-black tabular-nums ${
              activeStage === 'school'
                ? 'bg-white/25 text-white'
                : 'bg-blue-100 text-[#1553b8]'
            }`}
          >
            {convertDigits(schoolCount, numeralStyle)}
          </span>
        </button>
      </div>

      {/* Bus Alert & Tone Settings Card */}
      <div className="rounded-[22px] border-3 border-white bg-[#fffaf0] shadow-[0_0_0_1px_#e9dec4,0_6px_14px_rgba(120,95,40,0.08)] overflow-hidden">
        <button
          type="button"
          onClick={() => setShowBusAlertSettings((v) => !v)}
          className="flex w-full items-center justify-between gap-2 px-4 py-3 text-right hover:bg-amber-50/60 transition"
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-[#1553b8]">
              <Bell className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-black text-[#1553b8]">
                إعدادات تنبيه الأوتوكار والنغمة
              </div>
              <div className="text-[10px] font-bold text-slate-500 truncate">
                {notifSettings.busAlertEnabled
                  ? `مفعّل · قبل الموعد بـ ${convertDigits(notifSettings.busAlertMinutesBefore, numeralStyle)} دقائق · ${
                      BUS_ALERT_TONES.find((t) => t.id === notifSettings.busAlertSound)?.label ||
                      'نغمة النظام'
                    }`
                  : 'التنبيه متوقف حالياً'}
              </div>
            </div>
          </div>
          {showBusAlertSettings ? (
            <ChevronUp className="h-4 w-4 shrink-0 text-slate-400" />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
          )}
        </button>

        {showBusAlertSettings && (
          <div className="border-t border-[#efe4cc] px-4 py-3.5 space-y-3 bg-white/60">
            {/* Enable/Disable Toggle */}
            <div className="flex items-center justify-between rounded-xl border border-amber-100 bg-amber-50/50 px-3 py-2">
              <span className="text-xs font-black text-slate-700">تفعيل التنبيه قبل الأوتوكار</span>
              <button
                type="button"
                onClick={() =>
                  updateBusSettings({ busAlertEnabled: !notifSettings.busAlertEnabled })
                }
                className={`rounded-xl px-3 py-1 text-xs font-black transition ${
                  notifSettings.busAlertEnabled
                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                    : 'bg-slate-100 text-slate-600 border border-slate-300'
                }`}
              >
                {notifSettings.busAlertEnabled ? 'مفعّل 🚌' : 'متوقف'}
              </button>
            </div>

            {notifSettings.busAlertEnabled && (
              <>
                {/* Minutes Before */}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-700">وقت التنبيه قبل الموعد:</span>
                  <select
                    value={notifSettings.busAlertMinutesBefore}
                    onChange={(e) =>
                      updateBusSettings({ busAlertMinutesBefore: Number(e.target.value) })
                    }
                    className="rounded-xl border-2 border-[#e9dec4] bg-white px-3 py-1.5 text-xs font-black text-slate-800 outline-none focus:border-blue-500"
                  >
                    <option value={5}>5 دقائق</option>
                    <option value={10}>10 دقائق</option>
                    <option value={15}>15 دقيقة</option>
                    <option value={20}>20 دقيقة</option>
                    <option value={30}>30 دقيقة</option>
                  </select>
                </div>

                {/* Tone Selector + Preview */}
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                    <Volume2 className="h-3.5 w-3.5 text-[#1553b8]" />
                    <span>نغمة تنبيه الأوتوكار:</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={notifSettings.busAlertSound}
                      onChange={(e) => {
                        const val = e.target.value;
                        updateBusSettings({ busAlertSound: val });
                        previewBusTone(val);
                      }}
                      className="flex-1 rounded-xl border-2 border-[#e9dec4] bg-white px-3 py-1.5 text-xs font-black text-slate-800 outline-none focus:border-blue-500"
                    >
                      {BUS_ALERT_TONES.map((tone) => (
                        <option key={tone.id} value={tone.id}>
                          {tone.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => previewBusTone(notifSettings.busAlertSound)}
                      className="inline-flex items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-black text-amber-900 hover:bg-amber-100 transition"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>معاينة</span>
                    </button>
                  </div>
                </div>

                {/* Test Notification Button */}
                <button
                  type="button"
                  onClick={() => {
                    previewBusTone(notifSettings.busAlertSound);
                    void sendTestBusNotification(notifSettings.busAlertSound);
                  }}
                  className="w-full rounded-xl border border-blue-200 bg-blue-50/80 py-2 text-xs font-black text-[#1553b8] hover:bg-blue-100 transition"
                >
                  تجربة إشعار الأوتوكار الآن 🔔
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Saved Kindergartens / Schools Strip (Shows remembered institutions for quick reference) */}
      {activeTabInstitutions.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-amber-200/80 bg-white/80 px-3 py-2">
          <span className="text-[11px] font-black text-slate-500 flex items-center gap-1 ml-1">
            <School className="h-3.5 w-3.5 text-amber-500" />
            {activeStage === 'kindergarten' ? 'الروضات المحفوظة:' : 'المدارس المحفوظة:'}
          </span>
          {activeTabInstitutions.map((inst) => {
            const enrolledCount = records.filter(
              (r) =>
                r.stage === inst.stage &&
                r.institutionName.trim().toLowerCase() === inst.name.trim().toLowerCase()
            ).length;
            return (
              <span
                key={inst.id}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50/70 px-2.5 py-1 text-[11px] font-black text-slate-700"
              >
                <span>{inst.stage === 'kindergarten' ? '🏫' : '🏛️'}</span>
                <span>{inst.name}</span>
                {enrolledCount > 0 && (
                  <span className="rounded-full bg-white px-1.5 text-[10px] text-[#1553b8] tabular-nums">
                    {convertDigits(enrolledCount, numeralStyle)}
                  </span>
                )}
                {enrolledCount === 0 && (
                  <button
                    type="button"
                    onClick={() => onDeleteSavedInstitution(inst.id)}
                    className="text-slate-400 hover:text-red-500 transition"
                    title="إزالة من المحفوظات"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </span>
            );
          })}
        </div>
      )}

      {/* Child Cards Grid — Innovative Student Pass Design */}
      {visibleRecords.length === 0 ? (
        <div className="rounded-[26px] border-3 border-dashed border-amber-300 bg-[#fffaf0]/90 py-12 px-5 text-center space-y-3">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-amber-100 to-sky-100 text-4xl shadow-inner border-2 border-white">
            {activeStage === 'kindergarten' ? '🎨' : '🎒'}
          </div>
          <div>
            <h3 className="font-display text-base font-black text-slate-800">
              {activeStage === 'kindergarten'
                ? 'ما في أطفال مسجلين بالروضة بعد'
                : 'ما في طلاب مسجلين بالمدرسة بعد'}
            </h3>
            <p className="mt-1 text-xs font-bold text-slate-500 max-w-xs mx-auto">
              {activeStage === 'kindergarten'
                ? 'أنشئ بطاقة لطفلك مع فئته (KG1-KG3) ومواعيد الأوتوكار وتاريخ أول يوم، وسيُحفظ اسم الروضة تلقائياً لإخوته.'
                : 'أنشئ بطاقة مدرسية لكل طفل مع صفه ومواعيد الأوتوكار وتاريخ بداية الدوام.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => openAddModal(activeStage)}
            className="toy-btn toy-btn-orange text-xs py-2 px-5"
          >
            <Plus className="h-4 w-4" />
            {activeStage === 'kindergarten' ? 'إضافة بطاقة روضة' : 'إضافة بطاقة مدرسة'}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleRecords.map((rec) => {
            const theme = CARD_THEMES[rec.accentColor || 'sun'] || CARD_THEMES.sun;
            const busStatus = getBusLiveStatus(rec.busDepartTime, rec.busReturnTime, rec.stage);
            const milestone = getStartDateMilestone(rec.startDate, numeralStyle);
            const formattedStartDate = rec.startDate
              ? formatDisplayDate(rec.startDate, {
                  mode: dateDisplayMode,
                  hijriAdjustment,
                  numeralStyle,
                  separator: ' · '
                })
              : null;
            const endBadge = getEndDateBadge(rec.endDate, numeralStyle);
            const formattedEndDate = rec.endDate
              ? formatDisplayDate(rec.endDate, {
                  mode: dateDisplayMode,
                  hijriAdjustment,
                  numeralStyle,
                  separator: ' · '
                })
              : null;

            return (
              <div
                key={rec.id}
                className={`relative overflow-hidden rounded-[26px] border-4 border-white bg-[#fffdf8] shadow-[0_0_0_1px_#e9dec4,0_10px_22px_rgba(120,95,40,0.12)] transition hover:-translate-y-0.5`}
              >
                {/* Pass Ribbon Header */}
                <div
                  className={`relative bg-gradient-to-l ${theme.headerBg} px-4 pt-3.5 pb-4 text-white`}
                >
                  {/* Decorative Pass Punch Circles */}
                  <span className="pointer-events-none absolute -bottom-2.5 right-3 h-5 w-5 rounded-full bg-[#fffdf8]" />
                  <span className="pointer-events-none absolute -bottom-2.5 left-3 h-5 w-5 rounded-full bg-[#fffdf8]" />

                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border-3 border-white/90 bg-white/95 text-3xl shadow-md">
                        {rec.childEmoji || '🧒🏻'}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3 className="font-display text-lg font-black text-white drop-shadow-xs truncate">
                            {rec.childName}
                          </h3>
                          <span className="rounded-lg bg-white/95 px-2 py-0.5 text-[11px] font-black text-slate-800 shadow-2xs">
                            {rec.stage === 'kindergarten'
                              ? rec.level
                              : rec.level === 'البكالوريا'
                              ? 'البكالوريا'
                              : `الصف ${rec.level}`}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center gap-1.5 text-xs font-bold text-white/95 truncate">
                          <span>{rec.stage === 'kindergarten' ? '🏫' : '🏛️'}</span>
                          <span className="truncate">{rec.institutionName}</span>
                          {rec.section && (
                            <span className="rounded-md bg-white/20 px-1.5 py-0.2 text-[10px] font-black">
                              {rec.section}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Quick Edit & Delete */}
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditModal(rec)}
                        title="تعديل البطاقة"
                        className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/25 text-white backdrop-blur-xs hover:bg-white/40 active:scale-95 transition"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteRecord(rec.id)}
                        title="حذف البطاقة"
                        className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/20 text-white/90 hover:bg-red-500 hover:text-white active:scale-95 transition"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Card Body */}
                <div className="p-4 space-y-3">
                  {/* Innovative Bus Journey Timeline Strip */}
                  {(rec.busDepartTime || rec.busReturnTime) && (
                    <div className={`rounded-2xl border ${theme.busBg} p-3 space-y-2`}>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-[11px] font-black flex items-center gap-1.5 ${theme.busAccent}`}
                        >
                          <Bus className="h-3.5 w-3.5" />
                          <span>مواعيد الأوتوكار</span>
                        </span>
                        {busStatus && (
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                              busStatus.tone === 'active'
                                ? 'bg-emerald-500 text-white'
                                : busStatus.tone === 'wait'
                                ? 'bg-amber-200/90 text-amber-950'
                                : 'bg-white text-slate-600 border border-slate-200'
                            }`}
                          >
                            {busStatus.label}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        {/* Depart Node */}
                        <div className="rounded-xl bg-white border border-amber-200/70 px-2.5 py-1.5 text-center min-w-[82px] shadow-2xs">
                          <span className="block text-[10px] font-bold text-slate-400">ذهاب</span>
                          <b className="font-display text-xs sm:text-sm font-black text-slate-800 tabular-nums">
                            {rec.busDepartTime
                              ? formatDisplayTime(rec.busDepartTime, { timeFormat, numeralStyle })
                              : '—'}
                          </b>
                        </div>

                        {/* Dotted Bus Route Line */}
                        <div className="flex-1 flex items-center gap-1 px-1">
                          <span className="h-2 w-2 rounded-full bg-emerald-400 shrink-0" />
                          <div className="flex-1 border-t-2 border-dashed border-amber-300/90" />
                          <span className="text-lg leading-none">🚌</span>
                          <div className="flex-1 border-t-2 border-dashed border-amber-300/90" />
                          <span className="h-2 w-2 rounded-full bg-sky-400 shrink-0" />
                        </div>

                        {/* Return Node */}
                        <div className="rounded-xl bg-white border border-amber-200/70 px-2.5 py-1.5 text-center min-w-[82px] shadow-2xs">
                          <span className="block text-[10px] font-bold text-slate-400">عودة</span>
                          <b className="font-display text-xs sm:text-sm font-black text-slate-800 tabular-nums">
                            {rec.busReturnTime
                              ? formatDisplayTime(rec.busReturnTime, { timeFormat, numeralStyle })
                              : '—'}
                          </b>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* First Day & Registration End Date Strips */}
                  {formattedStartDate && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200/70 bg-amber-50/50 px-3 py-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <CalendarHeart className="h-4 w-4 text-rose-500 shrink-0" />
                        <div className="min-w-0">
                          <span className="block text-[10px] font-bold text-slate-500">
                            {rec.stage === 'kindergarten' ? 'أول يوم بالروضة' : 'بداية الدوام'}
                          </span>
                          <span className="block text-xs font-black text-slate-800 truncate">
                            {formattedStartDate}
                          </span>
                        </div>
                      </div>
                      {milestone && (
                        <span className="rounded-full bg-white border border-amber-200 px-2.5 py-0.5 text-[10px] font-black text-amber-900">
                          {milestone}
                        </span>
                      )}
                    </div>
                  )}

                  {formattedEndDate && (
                    <div
                      className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
                        endBadge?.tone === 'expired'
                          ? 'border-rose-200 bg-rose-50/70'
                          : endBadge?.tone === 'soon'
                          ? 'border-orange-200 bg-orange-50/70'
                          : 'border-sky-200/80 bg-sky-50/50'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-sm leading-none shrink-0">📌</span>
                        <div className="min-w-0">
                          <span className="block text-[10px] font-bold text-slate-500">
                            تاريخ انتهاء التسجيل
                          </span>
                          <span className="block text-xs font-black text-slate-800 truncate">
                            {formattedEndDate}
                          </span>
                        </div>
                      </div>
                      {endBadge && (
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[10px] font-black ${
                            endBadge.tone === 'expired'
                              ? 'border-rose-300 bg-white text-rose-700'
                              : endBadge.tone === 'soon'
                              ? 'border-orange-300 bg-white text-orange-800'
                              : 'border-sky-200 bg-white text-sky-800'
                          }`}
                        >
                          {endBadge.label}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Optional Teacher / Driver Phone / Notes */}
                  {(rec.teacherName || rec.busDriverPhone || rec.notes) && (
                    <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px] font-bold text-slate-600">
                      {rec.teacherName && (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1">
                          <GraduationCap className="h-3.5 w-3.5 text-blue-500" />
                          <span>{rec.teacherName}</span>
                        </span>
                      )}
                      {rec.busDriverPhone && (
                        <a
                          href={`tel:${rec.busDriverPhone}`}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200 px-2 py-1 text-emerald-800 hover:bg-emerald-100 transition"
                        >
                          <Phone className="h-3 w-3" />
                          <span className="tabular-nums">{rec.busDriverPhone}</span>
                        </a>
                      )}
                      {rec.notes && (
                        <p className="w-full text-[11px] text-slate-500 bg-white rounded-lg border border-amber-100 px-2.5 py-1.5">
                          📝 {rec.notes}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Child Card Modal */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm animate-fade-in"
          onClick={() => setShowModal(false)}
        >
          <form
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md max-h-[90vh] overflow-y-auto rounded-[26px] border-4 border-white bg-[#fffaf0] p-4 sm:p-5 shadow-2xl text-right space-y-3.5"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-2 border-b border-amber-200/80">
              <h3 className="font-display text-lg font-black text-[#1553b8] flex items-center gap-1.5">
                <span>{formStage === 'kindergarten' ? '🎨' : '🎒'}</span>
                <span>
                  {editingId
                    ? 'تعديل بطاقة الطفل'
                    : formStage === 'kindergarten'
                    ? 'بطاقة طفل في الروضة'
                    : 'بطاقة طالب في المدرسة'}
                </span>
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-amber-200 bg-white text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Stage Switcher */}
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-amber-100/70 p-1">
              <button
                type="button"
                onClick={() => {
                  setFormStage('kindergarten');
                  if (!KG_LEVELS.some((k) => k.id === level)) setLevel('KG1');
                }}
                className={`rounded-lg py-1.5 text-xs font-black transition ${
                  formStage === 'kindergarten'
                    ? 'bg-white text-amber-800 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                🎨 روضة
              </button>
              <button
                type="button"
                onClick={() => {
                  setFormStage('school');
                  if (!SCHOOL_GRADES.includes(level)) setLevel('الأول');
                }}
                className={`rounded-lg py-1.5 text-xs font-black transition ${
                  formStage === 'school'
                    ? 'bg-white text-[#1553b8] shadow-2xs'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                🎒 مدرسة
              </button>
            </div>

            {/* Child Picker Strictly from Family Children (ابن / ابنة) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-black text-slate-700">اختر الطفل (من أطفال العيلة)</label>
                <button
                  type="button"
                  onClick={() => {
                    setShowModal(false);
                    onOpenAddMember();
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-black text-[#1f6fe0] hover:underline"
                >
                  <UserPlus className="h-3 w-3" />
                  إضافة طفل للعيلة
                </button>
              </div>

              {childMembers.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {childMembers.map((member) => {
                    const isSelected = selectedMemberId === member.id;
                    return (
                      <button
                        key={member.id}
                        type="button"
                        onClick={() => {
                          setSelectedMemberId(member.id);
                          setChildEmoji(member.emoji || '🧒🏻');
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-xl border-2 px-3 py-1.5 text-xs font-black transition ${
                          isSelected
                            ? 'border-[#1f6fe0] bg-blue-50 text-[#1553b8] shadow-2xs'
                            : 'border-[#e9dec4] bg-white text-slate-700 hover:border-blue-300'
                        }`}
                      >
                        <span>{member.emoji || '🧒🏻'}</span>
                        <span>{member.name}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-2xl border-2 border-dashed border-amber-300 bg-amber-50/70 p-3 text-center space-y-2">
                  <p className="text-xs font-black text-amber-950">
                    لا يوجد أطفال (ابن / ابنة) مسجلين في أفراد العيلة بعد
                  </p>
                  <p className="text-[11px] font-bold text-slate-600">
                    أضف طفلك أولاً ضمن أفراد العيلة (بدور ابن أو ابنة) ليظهر هنا تلقائياً
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setShowModal(false);
                      onOpenAddMember();
                    }}
                    className="toy-btn toy-btn-blue text-xs py-1.5 px-3 mx-auto"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    <span>+ إضافة طفل لأفراد العيلة</span>
                  </button>
                </div>
              )}
            </div>

            {/* Kindergarten / School Name + Saved Institutions Auto-Fill Chips */}
            <div className="space-y-1.5">
              <label className="block text-xs font-black text-slate-700">
                {formStage === 'kindergarten' ? 'اسم الروضة' : 'اسم المدرسة'}
              </label>
              <input
                type="text"
                required
                value={institutionName}
                onChange={(e) => setInstitutionName(e.target.value)}
                placeholder={
                  formStage === 'kindergarten'
                    ? 'مثلاً: روضة البراعم، روضة السنابل...'
                    : 'مثلاً: مدرسة الأمل النموذجية...'
                }
                className="w-full rounded-xl border-2 border-[#e9dec4] bg-white px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
              />

              {stageSavedInstitutions.length > 0 && (
                <div className="space-y-1">
                  <span className="text-[10px] font-bold text-emerald-700 flex items-center gap-1">
                    <Sparkles className="h-3 w-3" />
                    محفوظة مسبقاً (اضغط للاختيار وتعبئة مواعيد الأوتوكار تلقائياً):
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {stageSavedInstitutions.map((inst) => {
                      const active =
                        institutionName.trim().toLowerCase() === inst.name.trim().toLowerCase();
                      return (
                        <button
                          key={inst.id}
                          type="button"
                          onClick={() => handleSelectSavedInstitution(inst)}
                          className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-[11px] font-black transition ${
                            active
                              ? 'border-emerald-500 bg-emerald-500 text-white shadow-2xs'
                              : 'border-emerald-200 bg-emerald-50/70 text-emerald-800 hover:bg-emerald-100'
                          }`}
                        >
                          <span>{formStage === 'kindergarten' ? '🏫' : '🏛️'}</span>
                          <span>{inst.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Level / Class Selector */}
            <div className="space-y-1.5">
              <label className="block text-xs font-black text-slate-700">
                {formStage === 'kindergarten' ? 'الفئة' : 'الصف الدراسي'}
              </label>
              {formStage === 'kindergarten' ? (
                <div className="grid grid-cols-4 gap-1.5">
                  {KG_LEVELS.map((kg) => (
                    <button
                      key={kg.id}
                      type="button"
                      onClick={() => setLevel(kg.id)}
                      className={`rounded-xl border-2 py-2 px-1 text-center transition ${
                        level === kg.id
                          ? 'border-amber-500 bg-amber-400 text-white shadow-xs'
                          : 'border-[#e9dec4] bg-white text-slate-700 hover:border-amber-300'
                      }`}
                    >
                      <span className="block text-xs font-black">{kg.label}</span>
                      <span
                        className={`block text-[9px] font-bold ${
                          level === kg.id ? 'text-white/90' : 'text-slate-400'
                        }`}
                      >
                        {kg.sub}
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {SCHOOL_GRADES.map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setLevel(g)}
                      className={`rounded-xl border px-2.5 py-1.5 text-[11px] font-black transition ${
                        level === g
                          ? 'border-[#1f6fe0] bg-[#1f6fe0] text-white'
                          : 'border-[#e9dec4] bg-white text-slate-700 hover:border-blue-300'
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Bus Depart & Return Schedule */}
            <div className="rounded-2xl border border-amber-200/80 bg-white/85 p-3 space-y-2">
              <span className="text-xs font-black text-slate-700 flex items-center gap-1.5">
                <Bus className="h-4 w-4 text-amber-500" />
                مواعيد الأوتوكار (ذهاب وعودة)
              </span>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">
                    موعد الذهاب 🌅
                  </label>
                  <input
                    type="time"
                    value={busDepartTime}
                    onChange={(e) => setBusDepartTime(e.target.value)}
                    className="w-full rounded-xl border-2 border-[#e9dec4] bg-white px-2.5 py-1.5 text-xs font-black text-slate-800 outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">
                    موعد العودة 🏠
                  </label>
                  <input
                    type="time"
                    value={busReturnTime}
                    onChange={(e) => setBusReturnTime(e.target.value)}
                    className="w-full rounded-xl border-2 border-[#e9dec4] bg-white px-2.5 py-1.5 text-xs font-black text-slate-800 outline-none focus:border-blue-500"
                  />
                </div>
              </div>
            </div>

            {/* Start Date & Registration End Date */}
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-black text-slate-700 mb-1">
                  {formStage === 'kindergarten' ? 'أول يوم بالروضة 🌟' : 'يوم بداية الدوام 🌟'}
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full rounded-xl border-2 border-[#e9dec4] bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-black text-slate-700 mb-1">
                  انتهاء التسجيل 📌
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full rounded-xl border-2 border-[#e9dec4] bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
                />
              </div>
            </div>

            {/* Card Color Picker */}
            <div className="flex items-center justify-between rounded-xl border border-amber-200/70 bg-white/75 px-3 py-2">
              <label className="text-xs font-black text-slate-700">لون البطاقة</label>
              <div className="flex items-center gap-1.5">
                {(Object.keys(CARD_THEMES) as AccentKey[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setAccentColor(key)}
                    title={CARD_THEMES[key].label}
                    className={`flex h-7 w-7 items-center justify-center rounded-full border-2 transition ${
                      accentColor === key
                        ? 'border-slate-800 scale-110 shadow-sm'
                        : 'border-white'
                    } ${CARD_THEMES[key].dot}`}
                  >
                    {accentColor === key && <Check className="h-3.5 w-3.5 text-white stroke-[3]" />}
                  </button>
                ))}
              </div>
            </div>

            {/* Collapsible Extra Details */}
            <div>
              <button
                type="button"
                onClick={() => setShowExtraFields((prev) => !prev)}
                className="flex w-full items-center justify-between rounded-xl border border-amber-200/80 bg-white/70 px-3 py-2 text-[11px] font-black text-slate-600 hover:bg-white transition"
              >
                <span>تفاصيل إضافية (الشعبة، الآنسة، رقم السائق، ملاحظة)</span>
                {showExtraFields ? (
                  <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                )}
              </button>

              {showExtraFields && (
                <div className="mt-2 space-y-2 rounded-2xl border border-amber-200/70 bg-white/85 p-3">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-black text-slate-600 mb-1">
                        الشعبة (اختياري)
                      </label>
                      <input
                        type="text"
                        value={section}
                        onChange={(e) => setSection(e.target.value)}
                        placeholder="فراشات، أ، ب..."
                        className="w-full rounded-xl border border-[#e9dec4] bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-black text-slate-600 mb-1">
                        الآنسة / المعلمة
                      </label>
                      <input
                        type="text"
                        value={teacherName}
                        onChange={(e) => setTeacherName(e.target.value)}
                        placeholder="الآنسة ريم..."
                        className="w-full rounded-xl border border-[#e9dec4] bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-black text-slate-600 mb-1">
                      رقم سائق الأوتوكار / المشرفة
                    </label>
                    <input
                      type="tel"
                      value={busDriverPhone}
                      onChange={(e) => setBusDriverPhone(e.target.value)}
                      placeholder="09xxxxxxxx"
                      className="w-full rounded-xl border border-[#e9dec4] bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-black text-slate-600 mb-1">ملاحظة</label>
                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="مثلاً: حساسية طعام، أيام الرياضة..."
                      className="w-full rounded-xl border border-[#e9dec4] bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Submit Actions */}
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="toy-btn toy-btn-secondary flex-1 py-2 text-xs justify-center"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={childMembers.length === 0 || !selectedMemberId}
                className={`toy-btn toy-btn-green flex-[1.6] py-2 text-xs justify-center ${
                  childMembers.length === 0 || !selectedMemberId ? 'opacity-50 cursor-not-allowed' : ''
                }`}
              >
                <Check className="h-4 w-4" />
                {editingId ? 'حفظ التعديلات' : 'حفظ البطاقة'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
