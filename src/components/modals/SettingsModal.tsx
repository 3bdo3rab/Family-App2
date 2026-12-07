import React, { useEffect, useState, useRef } from 'react';
import {
  AppTab,
  DateDisplayMode,
  FontSize,
  LastThirdMethod,
  NumeralStyle,
  PrayerOffsets,
  PrayerSettings,
  TimeFormat
} from '../../types';
import { Storage, NotificationSettings } from '../../data/storage';
import { sendNativeNotification } from '../../utils/nativeNotifications';
import { cityCoords, PRAYER_CALCULATION_METHODS, DEFAULT_PRAYER_SETTINGS } from '../../data/mockData';
import {
  convertDigits,
  formatAppNumber,
  formatDisplayDate,
  formatDisplayTime,
  formatGregorianArabicDate,
  formatHijriArabicDate,
  getLocalISODate
} from '../../utils/formatPrefs';
import {
  X,
  Bell,
  Settings,
  Lock,
  Unlock,
  MapPin,
  Wallet,
  Download,
  Upload,
  Code2,
  Volume2,
  SlidersHorizontal,
  Calculator,
  Calendar,
  Hash,
  Clock,
  Activity,
  Copy,
  Trash2,
  ChevronRight,
  RefreshCw
} from 'lucide-react';
import {
  SyncLogEntry,
  addSyncLog,
  clearSyncLogs,
  formatSyncLogsAsText,
  getDomainLabelAr,
  getSyncLogs,
  subscribeSyncLogs
} from '../../utils/syncLogger';
import { PWAInstallButton } from '../common/PWAInstallButton';
import { CalculatorKeypadModal } from '../common/CalculatorKeypadModal';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  monthlyBudgetCap: number;
  onUpdateBudgetCap: (cap: number) => void;
  onRestoreBackupSuccess: () => void;
  onNavigateTab: (tab: AppTab) => void;
  onOpenCloudSync?: () => void;
  cloudWorkspaceName?: string | null;
  pendingSyncCount?: number;
  onFlushSyncQueueNow?: () => Promise<void>;
  onShowToast: (msg: string) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  monthlyBudgetCap,
  onUpdateBudgetCap,
  onRestoreBackupSuccess,
  onNavigateTab,
  onOpenCloudSync,
  cloudWorkspaceName,
  pendingSyncCount = 0,
  onFlushSyncQueueNow,
  onShowToast
}) => {
  const [city, setCity] = useState<string>(() => Storage.getCity());
  const [fontSize, setFontSize] = useState<FontSize>(() => Storage.getFontSize());
  const [numeralStyle, setNumeralStyle] = useState<NumeralStyle>(() => Storage.getNumeralStyle());
  const [dateDisplayMode, setDateDisplayMode] = useState<DateDisplayMode>(() =>
    Storage.getDateDisplayMode()
  );
  const [timeFormat, setTimeFormat] = useState<TimeFormat>(() => Storage.getTimeFormat());
  const [isSavedLocked, setIsSavedLocked] = useState<boolean>(() => Storage.getIsSavedLocked());
  const [hasExistingPin, setHasExistingPin] = useState<boolean>(() => Storage.hasSavedPin());
  const [currentPin, setCurrentPin] = useState<string>('');
  const [savedPin, setSavedPin] = useState<string>('');
  const [pinFailedAttempts, setPinFailedAttempts] = useState<number>(() =>
    Storage.getSavedPinFailedAttempts()
  );
  const [pinLockoutSeconds, setPinLockoutSeconds] = useState<number>(() =>
    Storage.getSavedPinLockoutSeconds()
  );
  const [showBudgetKeypad, setShowBudgetKeypad] = useState<boolean>(false);
  const [adhanEnabled, setAdhanEnabled] = useState<boolean>(() => Storage.getAdhanEnabled());
  const [notifSettings, setNotifSettings] = useState<NotificationSettings>(() =>
    Storage.getNotificationSettings()
  );
  const [prayerSettings, setPrayerSettings] = useState<PrayerSettings>(() =>
    Storage.getPrayerSettings()
  );
  const [showSyncLogModal, setShowSyncLogModal] = useState(false);
  const [syncLogs, setSyncLogs] = useState<SyncLogEntry[]>(() => getSyncLogs());
  const [syncingNow, setSyncingNow] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    setSyncLogs(getSyncLogs());
    setPinFailedAttempts(Storage.getSavedPinFailedAttempts());
    setPinLockoutSeconds(Storage.getSavedPinLockoutSeconds());
    void Storage.migrateLegacySavedPin().then((exists) => setHasExistingPin(exists));
    const unsub = subscribeSyncLogs(() => setSyncLogs(getSyncLogs()));
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      unsub();
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [isOpen]);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const updatePrayerSettings = (updater: (prev: PrayerSettings) => PrayerSettings) => {
    setPrayerSettings((prev) => {
      const next = updater(prev);
      Storage.setPrayerSettings(next);
      return next;
    });
  };

  if (!isOpen) return null;

  const handleFontSizeChange = (size: FontSize) => {
    setFontSize(size);
    Storage.setFontSize(size);
    const labels: Record<FontSize, string> = {
      normal: 'عادي (طبيعي)',
      medium: 'متوسط (+10%)',
      large: 'كبير ومريح (+20%)',
      xlarge: 'كبير جداً (+35%)'
    };
    onShowToast(`🔤 تم تغيير حجم الخط إلى: ${labels[size]}`);
  };

  const handleNumeralStyleChange = (style: NumeralStyle) => {
    setNumeralStyle(style);
    Storage.setNumeralStyle(style);
    onShowToast(
      style === 'arabic'
        ? '🔢 تم تفعيل الأرقام العربية (٠١٢٣٤٥٦٧٨٩)'
        : '🔢 تم تفعيل الأرقام الإنجليزية (0123456789)'
    );
  };

  const handleDateDisplayModeChange = (mode: DateDisplayMode) => {
    setDateDisplayMode(mode);
    Storage.setDateDisplayMode(mode);
    const labels: Record<DateDisplayMode, string> = {
      gregorian: 'الميلادي العربي',
      hijri: 'الهجري',
      both: 'الميلادي العربي والهجري معاً'
    };
    onShowToast(`📅 تم ضبط نمط التاريخ إلى: ${labels[mode]}`);
  };

  const handleTimeFormatChange = (fmt: TimeFormat) => {
    setTimeFormat(fmt);
    Storage.setTimeFormat(fmt);
    onShowToast(
      fmt === '12'
        ? '🕒 تم تفعيل نظام ١٢ ساعة (صباحاً / مساءً)'
        : '🕒 تم تفعيل نظام ٢٤ ساعة'
    );
  };

  const handleCityChange = (newCity: string) => {
    setCity(newCity);
    Storage.setCity(newCity);
    onShowToast(`📍 تم تحديث المدينة إلى ${cityCoords[newCity]?.name || newCity}`);
  };

  const handleToggleLock = () => {
    const next = !isSavedLocked;
    setIsSavedLocked(next);
    Storage.setIsSavedLocked(next);
    onShowToast(next ? '🔒 تم تفعيل قفل المحفوظات برمز PIN' : '🔓 تم إيقاف قفل المحفوظات');
  };

  useEffect(() => {
    if (pinLockoutSeconds <= 0) return;
    const t = window.setTimeout(() => {
      const remaining = Storage.getSavedPinLockoutSeconds();
      if (remaining <= 0) {
        Storage.clearSavedPinLockout();
        setPinFailedAttempts(0);
        setPinLockoutSeconds(0);
      } else {
        setPinLockoutSeconds(remaining);
      }
    }, 1000);
    return () => window.clearTimeout(t);
  }, [pinLockoutSeconds]);

  const handlePinSave = async () => {
    const activeLockout = Storage.getSavedPinLockoutSeconds();
    if (activeLockout > 0) {
      setPinLockoutSeconds(activeLockout);
      onShowToast(`⏳ يرجى الانتظار ${activeLockout} ثانية قبل المحاولة مجدداً`);
      return;
    }
    if (hasExistingPin) {
      const cleanCurrent = currentPin.replace(/\D/g, '').slice(0, 4);
      if (cleanCurrent.length !== 4) {
        onShowToast('⚠️ يرجى إدخال الرمز الحالي أولاً (4 أرقام)');
        return;
      }
      const matches = await Storage.verifySavedPin(cleanCurrent);
      if (!matches) {
        const res = Storage.recordSavedPinFailedAttempt();
        setPinFailedAttempts(res.failedAttempts);
        setCurrentPin('');
        if (res.lockoutSeconds > 0) {
          setPinLockoutSeconds(res.lockoutSeconds);
          onShowToast('⏳ تم تجاوز 5 محاولات خاطئة، انتظر 30 ثانية');
        } else {
          onShowToast(`❌ الرمز الحالي غير صحيح (${res.failedAttempts}/5)`);
        }
        return;
      }
    }
    const cleanPin = savedPin.replace(/\D/g, '').slice(0, 4);
    if (cleanPin.length !== 4) {
      onShowToast('⚠️ يرجى إدخال رمز PIN جديد مكون من 4 أرقام');
      return;
    }
    await Storage.setSavedPin(cleanPin);
    Storage.clearSavedPinLockout();
    setHasExistingPin(true);
    setCurrentPin('');
    setSavedPin('');
    setPinFailedAttempts(0);
    setPinLockoutSeconds(0);
    onShowToast('✅ تم حفظ رمز الـ PIN الجديد بنجاح');
  };

  const handleToggleAdhan = () => {
    const next = !adhanEnabled;
    setAdhanEnabled(next);
    Storage.setAdhanEnabled(next);
    onShowToast(next ? '🕌 تم تفعيل تنبيه الأذان تلقائياً' : '🔕 تم إيقاف تنبيه الأذان التلقائي');
  };

  const handleExportBackup = () => {
    const jsonStr = Storage.exportAllBackupData();
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `family-notebook-backup-${getLocalISODate()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onShowToast('📦 تم تنزيل ملف النسخة الاحتياطية بنجاح');
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '');
      const ok = Storage.importAllBackupData(content);
      if (ok) {
        onRestoreBackupSuccess();
        onShowToast('✅ تمت استعادة بيانات العائلة من النسخة الاحتياطية!');
        onClose();
      } else {
        onShowToast('❌ ملف النسخة الاحتياطية غير صالح');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-3 backdrop-blur-xs animate-fade-in">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-[32px] border-4 border-white bg-[#fffaf0] p-5 shadow-[0_20px_50px_rgba(36,48,68,0.35)]">
        {/* Header */}
        <div className="mb-4 flex items-center justify-between border-b-2 border-amber-200/80 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-b from-[#1f6fe0] to-[#1553b8] text-white shadow-md">
              <Settings className="h-6 w-6" />
            </div>
            <div>
              <h3 className="text-lg font-black text-slate-800">إعدادات دفتر العيلة</h3>
              <p className="text-xs font-bold text-slate-500">حجم الخط، الخصوصية، المدينة، الميزانية والنسخ الاحتياطي</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-100 text-slate-700 hover:bg-amber-200 active:scale-95 transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4">
          {/* 1. Display & Formatting Dropdowns (حجم الخط، الأرقام، التاريخ، الساعة) */}
          <div className="rounded-2xl border-2 border-amber-200/80 bg-white p-4 shadow-xs space-y-3">
            {/* Font Size */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700 font-black text-sm shadow-inner">
                  أA
                </div>
                <div className="min-w-0">
                  <h4 className="text-xs sm:text-sm font-black text-slate-800">حجم الخط</h4>
                  <p className="text-[10px] font-bold text-slate-500 truncate">حجم النصوص في التطبيق</p>
                </div>
              </div>
              <select
                value={fontSize}
                onChange={(e) => handleFontSizeChange(e.target.value as FontSize)}
                className="rounded-xl border-2 border-amber-200 bg-amber-50/60 px-3 py-1.5 text-xs font-black text-slate-800 outline-none focus:border-blue-500"
              >
                <option value="normal">عادي (100%)</option>
                <option value="medium">متوسط (110%)</option>
                <option value="large">كبير (120%)</option>
                <option value="xlarge">كبير جداً (135%)</option>
              </select>
            </div>

            {/* Numeral Style */}
            <div className="flex items-center justify-between gap-3 border-t border-amber-100 pt-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-100 text-teal-700 shadow-inner">
                  <Hash className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-xs sm:text-sm font-black text-slate-800">نمط الأرقام</h4>
                  <p className="text-[10px] font-bold text-slate-500 truncate">عربية (١٢٣) أو إنجليزية (123)</p>
                </div>
              </div>
              <select
                value={numeralStyle}
                onChange={(e) => handleNumeralStyleChange(e.target.value as NumeralStyle)}
                data-no-numeral-convert="true"
                className="rounded-xl border-2 border-amber-200 bg-amber-50/60 px-3 py-1.5 text-xs font-black text-slate-800 outline-none focus:border-blue-500"
              >
                <option value="arabic">أرقام عربية (١٢٣)</option>
                <option value="english">أرقام إنجليزية (123)</option>
              </select>
            </div>

            {/* Date Display Mode */}
            <div className="flex items-center justify-between gap-3 border-t border-amber-100 pt-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-[#1553b8] shadow-inner">
                  <Calendar className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-xs sm:text-sm font-black text-slate-800">نمط التاريخ</h4>
                  <p className="text-[10px] font-bold text-slate-500 truncate">ميلادي أو هجري أو معاً</p>
                </div>
              </div>
              <select
                value={dateDisplayMode}
                onChange={(e) => handleDateDisplayModeChange(e.target.value as DateDisplayMode)}
                className="rounded-xl border-2 border-amber-200 bg-amber-50/60 px-3 py-1.5 text-xs font-black text-slate-800 outline-none focus:border-blue-500"
              >
                <option value="gregorian">ميلادي عربي</option>
                <option value="hijri">هجري</option>
                <option value="both">النمطان معاً</option>
              </select>
            </div>

            {/* Time Format (12 / 24) */}
            <div className="flex items-center justify-between gap-3 border-t border-amber-100 pt-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-800 shadow-inner">
                  <Clock className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-xs sm:text-sm font-black text-slate-800">نمط الساعة</h4>
                  <p className="text-[10px] font-bold text-slate-500 truncate">١٢ ساعة أو ٢٤ ساعة</p>
                </div>
              </div>
              <select
                value={timeFormat}
                onChange={(e) => handleTimeFormatChange(e.target.value as TimeFormat)}
                className="rounded-xl border-2 border-amber-200 bg-amber-50/60 px-3 py-1.5 text-xs font-black text-slate-800 outline-none focus:border-blue-500"
              >
                <option value="12">نظام 12 ساعة (ص/م)</option>
                <option value="24">نظام 24 ساعة</option>
              </select>
            </div>

            {/* Live Preview Box */}
            <div className="rounded-xl border border-blue-200/80 bg-gradient-to-l from-blue-50/70 to-amber-50/60 px-3 py-2 text-[11px] font-bold text-slate-700 flex flex-wrap items-center justify-between gap-2">
              <span>
                معاينة:{' '}
                <b className="text-[#1553b8]">
                  {formatDisplayDate(new Date(), {
                    mode: dateDisplayMode,
                    includeWeekday: true,
                    hijriAdjustment: prayerSettings.hijriAdjustment,
                    numeralStyle
                  })}
                </b>{' '}
                ·{' '}
                <b className="text-amber-800 tabular-nums">
                  {formatDisplayTime(new Date(), { timeFormat, numeralStyle })}
                </b>
              </span>
              <span className="rounded-lg bg-white border border-emerald-200 px-2 py-0.5 text-emerald-700 font-black tabular-nums">
                {formatAppNumber(25000, undefined, numeralStyle)} ل.س جديدة
              </span>
            </div>
          </div>

          {/* 2. Syrian City & Adhan + Expanded Prayer Calculation Settings */}
          <div className="rounded-2xl border-2 border-amber-200/80 bg-white p-3.5 shadow-xs space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MapPin className="h-5 w-5 text-rose-500" />
                <div>
                  <h4 className="text-sm font-black text-slate-800">المدينة السورية (الطقس ومواقيت الصلاة)</h4>
                  <p className="text-[11px] font-bold text-slate-500">اختر محافظتك أو مدينتك في سوريا</p>
                </div>
              </div>
              <select
                value={city}
                onChange={(e) => handleCityChange(e.target.value)}
                className="rounded-xl border-2 border-amber-300 bg-amber-50/70 px-3 py-1.5 text-xs font-black text-slate-800 focus:border-blue-500 focus:outline-none"
              >
                {Object.entries(cityCoords).map(([key, item]) => (
                  <option key={key} value={key}>
                    {item.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-between border-t border-amber-100 pt-2.5">
              <div className="flex items-center gap-2">
                <Volume2 className="h-4 w-4 text-emerald-600" />
                <span className="text-xs font-bold text-slate-700">تنبيه صوت الأذان في أوقات الصلاة</span>
              </div>
              <button
                onClick={handleToggleAdhan}
                className={`rounded-xl px-3 py-1 text-xs font-black transition ${
                  adhanEnabled
                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                    : 'bg-slate-100 text-slate-600 border border-slate-300'
                }`}
              >
                {adhanEnabled ? 'مفعّل 🕌' : 'متوقف'}
              </button>
            </div>

            {/* Notification & Bus Alert Settings */}
            <div className="border-t border-amber-100 pt-3 space-y-2.5">
              <div className="text-xs font-black text-[#1553b8] flex items-center gap-1.5">
                <Bell className="h-4 w-4 text-amber-500" />
                <span>إعدادات التنبيه والإشعارات</span>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-amber-100 bg-amber-50/40 px-3 py-2">
                <span className="text-xs font-bold text-slate-700">إشعارات الرسائل والتاغات (@)</span>
                <button
                  type="button"
                  onClick={() => {
                    const next: NotificationSettings = {
                      ...notifSettings,
                      notificationsEnabled: !notifSettings.notificationsEnabled
                    };
                    setNotifSettings(next);
                    Storage.setNotificationSettings(next);
                    onShowToast(
                      next.notificationsEnabled
                        ? '🔔 تم تفعيل إشعارات التطبيق'
                        : '🔕 تم إيقاف إشعارات التطبيق'
                    );
                  }}
                  className={`rounded-xl px-3 py-1 text-xs font-black transition ${
                    notifSettings.notificationsEnabled
                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                      : 'bg-slate-100 text-slate-600 border border-slate-300'
                  }`}
                >
                  {notifSettings.notificationsEnabled ? 'مفعّل 🔔' : 'متوقف'}
                </button>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-amber-100 bg-amber-50/40 px-3 py-2">
                <span className="text-xs font-bold text-slate-700">تنبيه قبل موعد الأوتوكار 🚌</span>
                <button
                  type="button"
                  onClick={() => {
                    const next: NotificationSettings = {
                      ...notifSettings,
                      busAlertEnabled: !notifSettings.busAlertEnabled
                    };
                    setNotifSettings(next);
                    Storage.setNotificationSettings(next);
                    onShowToast(
                      next.busAlertEnabled
                        ? `🚌 تم تفعيل التنبيه قبل الأوتوكار بـ ${next.busAlertMinutesBefore} دقائق`
                        : '🔕 تم إيقاف تنبيه الأوتوكار'
                    );
                  }}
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
                <div className="flex items-center justify-between gap-2 px-1">
                  <span className="text-xs font-bold text-slate-600">وقت التنبيه قبل الموعد:</span>
                  <select
                    value={notifSettings.busAlertMinutesBefore}
                    onChange={(e) => {
                      const next: NotificationSettings = {
                        ...notifSettings,
                        busAlertMinutesBefore: Number(e.target.value)
                      };
                      setNotifSettings(next);
                      Storage.setNotificationSettings(next);
                      onShowToast(`⏰ سيتم التنبيه قبل الأوتوكار بـ ${next.busAlertMinutesBefore} دقائق`);
                    }}
                    className="rounded-xl border-2 border-amber-200 bg-white px-3 py-1 text-xs font-black text-slate-800 outline-none focus:border-blue-500"
                  >
                    <option value={5}>5 دقائق</option>
                    <option value={10}>10 دقائق</option>
                    <option value={15}>15 دقيقة</option>
                  </select>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  void sendNativeNotification(
                    '🔔 تجربة تنبيه دفتر العيلة',
                    'الإشعارات والتنبيه قبل موعد الأوتوكار تعمل بنجاح ✓',
                    true
                  );
                  onShowToast('🔔 تم إرسال إشعار تجريبي');
                }}
                className="w-full rounded-xl border border-blue-200 bg-blue-50/70 py-2 text-xs font-black text-[#1553b8] hover:bg-blue-100 transition"
              >
                تجربة إشعار التنبيه الآن 🔔
              </button>
            </div>

            {/* Expanded Prayer Calculation Settings */}
            <div className="border-t border-amber-100 pt-3 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-[#1553b8] flex items-center gap-1.5">
                  <SlidersHorizontal className="h-4 w-4 text-blue-600" />
                  إعدادات حساب أوقات الصلاة والتاريخ الهجري
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setPrayerSettings(DEFAULT_PRAYER_SETTINGS);
                    Storage.setPrayerSettings(DEFAULT_PRAYER_SETTINGS);
                    onShowToast('تمت إعادة إعدادات الصلاة للافتراضي');
                  }}
                  className="text-[10px] font-black text-rose-600 hover:underline"
                >
                  تصفير
                </button>
              </div>

              {/* Calculation Method */}
              <div>
                <label className="block text-[11px] font-black text-slate-600 mb-1">طريقة الحساب</label>
                <select
                  value={prayerSettings.method}
                  onChange={(e) => {
                    updatePrayerSettings((prev) => ({ ...prev, method: Number(e.target.value) }));
                    onShowToast('تم تحديث طريقة حساب أوقات الصلاة');
                  }}
                  className="w-full rounded-xl border border-amber-200 bg-amber-50/40 px-2.5 py-1.5 text-xs font-bold text-slate-800"
                >
                  {PRAYER_CALCULATION_METHODS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Asr School */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => updatePrayerSettings((prev) => ({ ...prev, asrSchool: 0 }))}
                  className={`rounded-xl border py-1.5 text-[11px] font-black transition ${
                    prayerSettings.asrSchool === 0
                      ? 'border-[#1f6fe0] bg-blue-50 text-[#1553b8]'
                      : 'border-amber-200 bg-white text-slate-600'
                  }`}
                >
                  العصر: الجمهور (الشافعي)
                </button>
                <button
                  type="button"
                  onClick={() => updatePrayerSettings((prev) => ({ ...prev, asrSchool: 1 }))}
                  className={`rounded-xl border py-1.5 text-[11px] font-black transition ${
                    prayerSettings.asrSchool === 1
                      ? 'border-[#1f6fe0] bg-blue-50 text-[#1553b8]'
                      : 'border-amber-200 bg-white text-slate-600'
                  }`}
                >
                  العصر: المذهب الحنفي
                </button>
              </div>

              {/* Last Third of Night */}
              <div>
                <label className="block text-[11px] font-black text-slate-600 mb-1">حساب الثلث الأخير من الليل</label>
                <select
                  value={prayerSettings.lastThirdMethod}
                  onChange={(e) =>
                    updatePrayerSettings((prev) => ({
                      ...prev,
                      lastThirdMethod: e.target.value as LastThirdMethod
                    }))
                  }
                  className="w-full rounded-xl border border-amber-200 bg-amber-50/40 px-2.5 py-1.5 text-xs font-bold text-slate-800"
                >
                  <option value="maghrib_to_fajr">من المغرب إلى الفجر (الأرجح شرعياً)</option>
                  <option value="isha_to_fajr">من العشاء إلى الفجر</option>
                  <option value="sunset_to_sunrise">من الغروب إلى الشروق</option>
                </select>
              </div>

              {/* Offsets */}
              <div>
                <label className="block text-[11px] font-black text-slate-600 mb-1">إزاحة أوقات الصلاة (دقيقة ±)</label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {(
                    [
                      { key: 'Fajr', label: 'الفجر' },
                      { key: 'Sunrise', label: 'الشروق' },
                      { key: 'Dhuhr', label: 'الظهر' },
                      { key: 'Asr', label: 'العصر' },
                      { key: 'Maghrib', label: 'المغرب' },
                      { key: 'Isha', label: 'العشاء' }
                    ] as Array<{ key: keyof PrayerOffsets; label: string }>
                  ).map((p) => {
                    const val = prayerSettings.offsets[p.key];
                    return (
                      <div
                        key={p.key}
                        className="flex items-center justify-between rounded-lg border border-amber-200/80 bg-[#fffdfa] px-2 py-1"
                      >
                        <span className="text-[11px] font-black text-slate-700">{p.label}</span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              updatePrayerSettings((prev) => ({
                                ...prev,
                                offsets: { ...prev.offsets, [p.key]: Math.max(-30, prev.offsets[p.key] - 1) }
                              }))
                            }
                            className="h-5 w-5 rounded bg-slate-200 text-[11px] font-black text-slate-700"
                          >
                            -
                          </button>
                          <span className="w-7 text-center text-[11px] font-black text-[#1553b8] tabular-nums">
                            {val > 0 ? `+${val}` : val}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updatePrayerSettings((prev) => ({
                                ...prev,
                                offsets: { ...prev.offsets, [p.key]: Math.min(30, prev.offsets[p.key] + 1) }
                              }))
                            }
                            className="h-5 w-5 rounded bg-blue-100 text-[11px] font-black text-blue-800"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Hijri Adjustment */}
              <div>
                <label className="block text-[11px] font-black text-slate-600 mb-1">تعديل التاريخ الهجري</label>
                <div className="grid grid-cols-5 gap-1">
                  {[-2, -1, 0, 1, 2].map((adj) => (
                    <button
                      key={adj}
                      type="button"
                      onClick={() => {
                        updatePrayerSettings((prev) => ({ ...prev, hijriAdjustment: adj }));
                        onShowToast(`تم تعديل التاريخ الهجري (${adj > 0 ? `+${adj}` : adj} يوم)`);
                      }}
                      className={`rounded-lg border py-1 text-[11px] font-black tabular-nums ${
                        prayerSettings.hijriAdjustment === adj
                          ? 'border-amber-500 bg-amber-100 text-amber-950'
                          : 'border-amber-200 bg-white text-slate-600'
                      }`}
                    >
                      {adj === 0 ? '0' : adj > 0 ? `+${adj}` : adj}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* 4. Security & PIN for Saved Items */}
          <div className="rounded-2xl border-2 border-amber-200/80 bg-white p-3.5 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {isSavedLocked ? (
                  <Lock className="h-5 w-5 text-purple-600" />
                ) : (
                  <Unlock className="h-5 w-5 text-slate-500" />
                )}
                <div>
                  <h4 className="text-sm font-black text-slate-800">حماية قسم المحفوظات (رمز PIN)</h4>
                  <p className="text-[11px] font-bold text-slate-500">قفل الوثائق والأوراق العائلية المهمة</p>
                </div>
              </div>
              <button
                onClick={handleToggleLock}
                className={`rounded-xl px-3 py-1.5 text-xs font-black transition ${
                  isSavedLocked
                    ? 'bg-purple-600 text-white shadow-xs'
                    : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                }`}
              >
                {isSavedLocked ? 'مقفل 🔒' : 'مفتوح 🔓'}
              </button>
            </div>

            <div className="space-y-2 border-t border-amber-100 pt-2.5">
              {hasExistingPin && (
                <div className="flex items-center gap-2">
                  <label className="text-xs font-bold text-slate-600 whitespace-nowrap">الرمز الحالي:</label>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    disabled={pinLockoutSeconds > 0}
                    value={currentPin}
                    placeholder="••••"
                    onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    className="w-24 rounded-xl border-2 border-amber-200 bg-amber-50/50 px-3 py-1 text-center text-sm font-black tracking-widest text-slate-800 disabled:opacity-45"
                  />
                </div>
              )}
              <div className="flex items-center gap-2">
                <label className="text-xs font-bold text-slate-600 whitespace-nowrap">
                  {hasExistingPin ? 'الرمز الجديد (4 أرقام):' : 'إنشاء رمز PIN (4 أرقام):'}
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  disabled={pinLockoutSeconds > 0}
                  value={savedPin}
                  placeholder="••••"
                  onChange={(e) => setSavedPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  className="w-24 rounded-xl border-2 border-amber-200 bg-amber-50/50 px-3 py-1 text-center text-sm font-black tracking-widest text-slate-800 disabled:opacity-45"
                />
                <button
                  disabled={pinLockoutSeconds > 0}
                  onClick={() => void handlePinSave()}
                  className="rounded-xl bg-amber-500 px-3 py-1 text-xs font-black text-amber-950 hover:bg-amber-400 active:scale-95 transition disabled:opacity-45"
                >
                  {pinLockoutSeconds > 0 ? `${pinLockoutSeconds}ث` : 'حفظ الرمز'}
                </button>
              </div>
            </div>
          </div>

          {/* 5. Monthly Budget Cap */}
          <div className="rounded-2xl border-2 border-amber-200/80 bg-white p-3.5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Wallet className="h-5 w-5 text-amber-600" />
                <div>
                  <h4 className="text-sm font-black text-slate-800">سقف ميزانية المصروف الشهري</h4>
                  <p className="text-[11px] font-bold text-slate-500">لتنبيه العائلة عند اقتراب المصاريف من الحد</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowBudgetKeypad(true)}
                className="flex items-center gap-2 rounded-xl border-2 border-amber-300 bg-amber-50/70 px-3 py-1.5 text-xs font-black text-slate-800 hover:border-emerald-400 hover:bg-emerald-50/60 transition tabular-nums"
              >
                <span>{monthlyBudgetCap.toLocaleString('ar-SY')} ل.س جديدة</span>
                <Calculator className="h-4 w-4 text-emerald-600" />
              </button>
            </div>
          </div>

          {/* 6. Family Private Cloud Storage & Backup */}
          <div className="rounded-2xl border-2 border-blue-200 bg-gradient-to-br from-blue-50/70 to-indigo-50/70 p-4 shadow-xs space-y-3">
            <div className="flex items-center gap-2">
              <span className="text-xl">☁️</span>
              <div>
                <h4 className="text-sm font-black text-[#1553b8]">سحابة العائلة الخاصة (الصور والصوتيات والذكريات)</h4>
                <p className="text-[11px] font-bold text-slate-600 leading-relaxed">
                  تخزين سحابي محمي ومشفّر خاص بعائلتك فقط لحفظ تسجيلات صوت الأطفال، الصور، والوثائق للأبد.
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-white p-3 border border-blue-100 text-xs text-slate-700 space-y-2 font-bold">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#1553b8] font-black">
                  {cloudWorkspaceName
                    ? `🟢 متصل بـ «${cloudWorkspaceName}»`
                    : '☁️ المزامنة الحقيقية بين جوالات العائلة'}
                </span>
              </div>
              {onOpenCloudSync && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenCloudSync();
                  }}
                  className="toy-btn toy-btn-blue w-full justify-center py-2 text-xs"
                >
                  {cloudWorkspaceName
                    ? 'إدارة المزامنة وكود الدعوة ☁️'
                    : 'تفعيل المزامنة بين الجوالات الآن ☁️'}
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowSyncLogModal(true)}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2 text-xs font-black text-slate-700 hover:bg-slate-50 transition"
              >
                <Activity className="h-3.5 w-3.5 text-[#1553b8]" />
                <span>سجل المزامنة ({syncLogs.length})</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={handleExportBackup}
                className="flex items-center justify-center gap-1.5 rounded-xl border-2 border-blue-300 bg-white py-2 text-xs font-black text-blue-800 hover:bg-blue-50 active:scale-95 transition shadow-xs"
              >
                <Download className="h-4 w-4 text-blue-600" />
                <span>تحميل نسخة السحابة (JSON)</span>
              </button>

              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center justify-center gap-1.5 rounded-xl border-2 border-emerald-300 bg-white py-2 text-xs font-black text-emerald-800 hover:bg-emerald-50 active:scale-95 transition shadow-xs"
              >
                <Upload className="h-4 w-4 text-emerald-600" />
                <span>استعادة الذكريات السحابية</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json"
                onChange={handleImportFile}
                className="hidden"
              />
            </div>

            <button
              onClick={() => {
                onClose();
                onNavigateTab('هندسة_فلاتر');
              }}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 py-2.5 text-xs font-black text-amber-950 shadow-xs hover:brightness-105 active:scale-95 transition"
            >
              <Code2 className="h-4 w-4" />
              <span>معاينة ودجت أندرويد وكود Flutter Clean Architecture</span>
            </button>
          </div>
        </div>
      </div>

      <CalculatorKeypadModal
        isOpen={showBudgetKeypad}
        initialValue={monthlyBudgetCap}
        title="سقف ميزانية المصروف الشهري"
        currencyLabel="ل.س جديدة"
        quickAdds={[500, 1000, 5000, 10000]}
        onConfirm={(val) => {
          if (val > 0) onUpdateBudgetCap(val);
        }}
        onClose={() => setShowBudgetKeypad(false)}
      />

      {/* Sync Log Diagnostic Modal */}
      {showSyncLogModal && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-3.5 backdrop-blur-xs"
          onClick={() => setShowSyncLogModal(false)}
        >
          <div
            className="max-h-[88vh] w-full max-w-md flex flex-col rounded-[26px] border-4 border-white bg-[#fffdf8] p-4 shadow-2xl text-right space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-amber-200 pb-2.5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowSyncLogModal(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-100 text-slate-700"
                  aria-label="رجوع"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <div>
                  <h4 className="font-display text-base font-black text-[#1553b8]">
                    سجل المزامنة
                  </h4>
                  <p className="text-[10px] font-bold text-slate-500">
                    آخر 30 حدث مزامنة للتشخيص
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowSyncLogModal(false)}
                className="text-slate-400 hover:text-slate-600"
                aria-label="إغلاق"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Connection & Queue Status */}
            <div className="grid grid-cols-2 gap-2">
              <div
                className={`rounded-xl border px-3 py-2 text-xs font-black ${
                  isOnline
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-rose-200 bg-rose-50 text-rose-700'
                }`}
              >
                {isOnline ? '🌐 متصل بالإنترنت' : '📴 غير متصل'}
              </div>
              <div className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-black text-[#1553b8] tabular-nums">
                المعلّق في الصف: {pendingSyncCount}
              </div>
            </div>

            {/* Logs List */}
            <div className="flex-1 overflow-y-auto space-y-1.5 rounded-2xl border border-[#e9dec4] bg-[#fffaf0] p-2.5 min-h-[200px] max-h-[48vh]">
              {syncLogs.length === 0 ? (
                <div className="py-10 text-center text-xs font-bold text-slate-400">
                  لا توجد أحداث مزامنة مسجلة في هذه الجلسة بعد.
                </div>
              ) : (
                syncLogs.map((entry) => (
                  <div
                    key={entry.id}
                    className={`rounded-xl border px-2.5 py-2 text-[11px] font-bold space-y-0.5 ${
                      entry.type === 'push_err'
                        ? 'border-rose-200 bg-rose-50 text-rose-800'
                        : entry.type === 'push_ok'
                        ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
                        : entry.type === 'info'
                        ? 'border-amber-200 bg-amber-50/70 text-amber-900'
                        : 'border-blue-200 bg-white text-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-black">{getDomainLabelAr(entry.domainId)}</span>
                      <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                        {entry.time}
                      </span>
                    </div>
                    <div className="break-words leading-relaxed">{entry.summary}</div>
                  </div>
                ))
              )}
            </div>

            {/* Sync Now, Copy & Clear Buttons */}
            <div className="grid grid-cols-3 gap-2 pt-1">
              <button
                type="button"
                disabled={syncingNow || !onFlushSyncQueueNow}
                onClick={async () => {
                  if (!onFlushSyncQueueNow) return;
                  setSyncingNow(true);
                  addSyncLog({
                    type: 'info',
                    domainId: 'system',
                    summary: 'تشغيل مزامنة يدوية (مزامنة الآن)'
                  });
                  try {
                    await onFlushSyncQueueNow();
                    addSyncLog({
                      type: 'info',
                      domainId: 'system',
                      summary: 'انتهت المزامنة اليدوية'
                    });
                    onShowToast('انتهت محاولة المزامنة — راجع السجل ✓');
                  } catch (err) {
                    const msg = err instanceof Error ? err.message : 'خطأ غير معروف';
                    addSyncLog({
                      type: 'push_err',
                      domainId: 'system',
                      summary: `خطأ في المزامنة اليدوية: ${msg}`
                    });
                    onShowToast(`تعذرت المزامنة: ${msg}`);
                  } finally {
                    setSyncingNow(false);
                  }
                }}
                className="toy-btn toy-btn-green py-2 text-xs justify-center disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${syncingNow ? 'animate-spin' : ''}`} />
                <span>{syncingNow ? 'جاري...' : 'مزامنة الآن'}</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  const text = formatSyncLogsAsText(pendingSyncCount, isOnline);
                  try {
                    await navigator.clipboard.writeText(text);
                    onShowToast('تم نسخ سجل المزامنة ✓');
                  } catch {
                    onShowToast('تعذر النسخ التلقائي');
                  }
                }}
                className="toy-btn toy-btn-blue py-2 text-xs justify-center"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>نسخ السجل</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  clearSyncLogs();
                  onShowToast('تم مسح سجل المزامنة');
                }}
                className="toy-btn toy-btn-secondary py-2 text-xs justify-center"
              >
                <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                <span>مسح السجل</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
