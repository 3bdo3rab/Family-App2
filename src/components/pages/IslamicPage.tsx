import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  WirdItem,
  IslamicSubTab,
  PrayerSettings,
  PrayerOffsets,
  AdhkarCategoryKey,
  CustomDhikr,
  RamadanProgramItem,
  LastThirdMethod
} from '../../types';
import {
  adhkarData,
  cityCoords,
  PRAYER_CALCULATION_METHODS,
  DEFAULT_PRAYER_SETTINGS,
  ramadanDuasData,
  ramadanTasbeehList
} from '../../data/mockData';
import { Storage } from '../../data/storage';
import {
  formatDisplayTime,
  formatGregorianArabicDate,
  convertDigits,
  useDisplayPrefs
} from '../../utils/formatPrefs';
import { confirmDelete } from '../common/ConfirmDialog';
import {
  MoonStar,
  Clock,
  Compass,
  Sparkles,
  ListTodo,
  Bell,
  BellOff,
  RefreshCw,
  Plus,
  Check,
  Trash2,
  Volume1,
  Volume2,
  VolumeX,
  Vibrate,
  Music,
  Play,
  X,
  SlidersHorizontal,
  Copy,
  RotateCcw,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Eye
} from 'lucide-react';

interface IslamicPageProps {
  wirds: WirdItem[];
  subTab?: IslamicSubTab;
  onChangeSubTab?: (tab: IslamicSubTab) => void;
  onToggleWird: (id: string) => void;
  onAddWird: (titles: string | string[]) => void;
  onDeleteWird: (id: string) => void;
  onClearDoneWird: () => void;
  onShowToast: (msg: string) => void;
}

/**
 * Splits a pasted full text into individual paragraphs/items:
 * - If blank lines separate paragraphs, each multi-line paragraph stays together as one item.
 * - Otherwise, each non-empty line becomes its own individual item.
 * - Strips common leading numbering or bullet symbols.
 */
const splitTextIntoParagraphs = (raw: string): string[] => {
  const normalized = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!normalized) return [];

  const hasBlankLineBreaks = /\n\s*\n/.test(normalized);
  const chunks = hasBlankLineBreaks ? normalized.split(/\n\s*\n+/) : normalized.split(/\n+/);

  return chunks
    .map((chunk) =>
      chunk
        .replace(/^\s*(?:[-•●▪▫*✦✧❖🔹🔸▪️▫️]|(?:\d+|[٠-٩]+)\s*[.)-])\s*/, '')
        .trim()
    )
    .filter((chunk) => chunk.length > 0);
};

type PrayerKey = keyof PrayerOffsets;

interface PrayerRowItem {
  key: PrayerKey;
  name: string;
  time: string;
  icon: string;
  offset: number;
}

const parseTimeToMinutes = (timeStr: string): number => {
  const clean = timeStr.split(' ')[0];
  const [h, m] = clean.split(':').map(Number);
  if (isNaN(h) || isNaN(m)) return 0;
  return h * 60 + m;
};

const formatMinutesToTime = (totalMinutes: number): string => {
  const normalized = ((totalMinutes % 1440) + 1440) % 1440;
  const hh = Math.floor(normalized / 60);
  const mm = normalized % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
};

const applyMinuteOffset = (timeStr: string, offsetMinutes: number): string => {
  return formatMinutesToTime(parseTimeToMinutes(timeStr) + offsetMinutes);
};

const PRAYER_ALERTS_STORAGE_KEY = 'family_prayer_row_alerts_v1';
const PRAYER_DETAIL_PREFS_STORAGE_KEY = 'family_prayer_detail_prefs_v1';

type PrayerAlertMode = 'sound_vibrate' | 'sound' | 'vibrate' | 'silent';
type AdhanToneId =
  | 'makkah'
  | 'aleppo'
  | 'aleppo_2'
  | 'afasy'
  | 'afasy_2'
  | 'afasy_asr'
  | 'afasy_isha'
  | 'islam_sobhi'
  | 'abazar'
  | 'turkey'
  | 'mohammed_jazi'
  | 'mohammed_tareq'
  | 'kando_hijaz'
  | 'madinah'
  | 'damascus'
  | 'aqsa'
  | 'takbeer'
  | 'chime';

interface PrayerAlertConfig {
  mode: PrayerAlertMode;
  lastActiveMode: Exclude<PrayerAlertMode, 'silent'>;
  tone: AdhanToneId;
  volume: number; // 0..100
}

const ADHAN_TONE_OPTIONS: Array<{
  id: AdhanToneId;
  label: string;
  subtitle: string;
  audioFile?: string;
  notes: Array<{ freq: number; start: number; dur: number }>;
}> = [
  {
    id: 'makkah',
    label: 'أذان مكة المكرمة',
    subtitle: 'الحرم المكي الشريف 🔊',
    audioFile: '/adhan/adhan_makkah.mp3',
    notes: [
      { freq: 392, start: 0, dur: 0.42 },
      { freq: 440, start: 0.45, dur: 0.36 }
    ]
  },
  {
    id: 'aleppo',
    label: 'أذان حلب',
    subtitle: 'المقام الحلبي الأصيل 🔊',
    audioFile: '/adhan/adhan_aleppo.mp3',
    notes: [
      { freq: 329.63, start: 0, dur: 0.36 },
      { freq: 349.23, start: 0.38, dur: 0.34 }
    ]
  },
  {
    id: 'aleppo_2',
    label: 'أذان حلب ٢',
    subtitle: 'تسجيل حلبي خاشع 🔊',
    audioFile: '/adhan/adhan_aleppo_2.mp3',
    notes: [{ freq: 349.23, start: 0, dur: 0.38 }]
  },
  {
    id: 'afasy',
    label: 'أذان مشاري العفاسي',
    subtitle: 'الشيخ مشاري راشد العفاسي 🔊',
    audioFile: '/adhan/adhan_afasy.mp3',
    notes: [{ freq: 440, start: 0, dur: 0.38 }]
  },
  {
    id: 'afasy_2',
    label: 'أذان مشاري العفاسي ٢',
    subtitle: 'صيغة ثانية — العفاسي 🔊',
    audioFile: '/adhan/adhan_afasy_2.mp3',
    notes: [{ freq: 440, start: 0, dur: 0.38 }]
  },
  {
    id: 'afasy_asr',
    label: 'أذان العصر — العفاسي',
    subtitle: 'مشاري العفاسي 🔊',
    audioFile: '/adhan/adhan_afasy_asr.mp3',
    notes: [{ freq: 440, start: 0, dur: 0.38 }]
  },
  {
    id: 'afasy_isha',
    label: 'أذان العشاء — العفاسي',
    subtitle: 'مشاري العفاسي 🔊',
    audioFile: '/adhan/adhan_afasy_isha.mp3',
    notes: [{ freq: 440, start: 0, dur: 0.38 }]
  },
  {
    id: 'islam_sobhi',
    label: 'أذان إسلام صبحي',
    subtitle: 'القارئ إسلام صبحي 🔊',
    audioFile: '/adhan/adhan_islam_sobhi.mp3',
    notes: [{ freq: 440, start: 0, dur: 0.38 }]
  },
  {
    id: 'kando_hijaz',
    label: 'أذان مقام الحجاز',
    subtitle: 'محمد كندو 🔊',
    audioFile: '/adhan/adhan_kando_hijaz.mp3',
    notes: [{ freq: 440, start: 0, dur: 0.38 }]
  },
  {
    id: 'mohammed_tareq',
    label: 'أذان محمد طارق',
    subtitle: 'القارئ محمد طارق 🔊',
    audioFile: '/adhan/adhan_mohammed_tareq.mp3',
    notes: [{ freq: 440, start: 0, dur: 0.38 }]
  },
  {
    id: 'mohammed_jazi',
    label: 'أذان محمد جازي عبدالله',
    subtitle: 'تسجيل أذان عذب 🔊',
    audioFile: '/adhan/adhan_mohammed_jazi.mp3',
    notes: [{ freq: 440, start: 0, dur: 0.38 }]
  },
  {
    id: 'abazar',
    label: 'أذان أباذر الحلواجي',
    subtitle: 'تسجيل أذان مؤثر 🔊',
    audioFile: '/adhan/adhan_abazar.mp3',
    notes: [{ freq: 440, start: 0, dur: 0.38 }]
  },
  {
    id: 'turkey',
    label: 'أذان تركيا',
    subtitle: 'المقام التركي الهادئ 🔊',
    audioFile: '/adhan/adhan_turkey.mp3',
    notes: [{ freq: 440, start: 0, dur: 0.38 }]
  },
  {
    id: 'madinah',
    label: 'أذان المدينة المنورة',
    subtitle: 'نغمة تنبيه هادئة',
    notes: [
      { freq: 349.23, start: 0, dur: 0.4 },
      { freq: 440, start: 0.44, dur: 0.44 }
    ]
  },
  {
    id: 'damascus',
    label: 'أذان دمشق',
    subtitle: 'الأذان الشامي الأموي',
    notes: [
      { freq: 293.66, start: 0, dur: 0.38 },
      { freq: 329.63, start: 0.42, dur: 0.36 },
      { freq: 392, start: 0.82, dur: 0.46 },
      { freq: 349.23, start: 1.32, dur: 0.35 },
      { freq: 329.63, start: 1.7, dur: 0.5 }
    ]
  },
  {
    id: 'aqsa',
    label: 'أذان المسجد الأقصى',
    subtitle: 'القدس الشريف',
    notes: [
      { freq: 392, start: 0, dur: 0.36 },
      { freq: 415.3, start: 0.4, dur: 0.38 },
      { freq: 493.88, start: 0.82, dur: 0.48 },
      { freq: 415.3, start: 1.34, dur: 0.34 },
      { freq: 392, start: 1.72, dur: 0.54 }
    ]
  },
  {
    id: 'takbeer',
    label: 'تكبير فقط',
    subtitle: 'الله أكبر، الله أكبر',
    notes: [
      { freq: 440, start: 0, dur: 0.28 },
      { freq: 523.25, start: 0.32, dur: 0.38 },
      { freq: 440, start: 0.82, dur: 0.28 },
      { freq: 523.25, start: 1.14, dur: 0.42 }
    ]
  },
  {
    id: 'chime',
    label: 'نغمة تنبيه هادئة',
    subtitle: 'تنبيه لطيف ومختصر',
    notes: [
      { freq: 659.25, start: 0, dur: 0.22 },
      { freq: 783.99, start: 0.24, dur: 0.26 },
      { freq: 659.25, start: 0.54, dur: 0.3 }
    ]
  }
];

const getDefaultPrayerAlertConfigs = (): Record<PrayerKey, PrayerAlertConfig> => {
  let legacy: Partial<Record<PrayerKey, boolean>> = {};
  try {
    const raw = localStorage.getItem(PRAYER_ALERTS_STORAGE_KEY);
    if (raw) legacy = JSON.parse(raw);
  } catch {
    // Ignore legacy storage parse errors
  }

  const build = (key: PrayerKey, defaultOn: boolean, defaultTone: AdhanToneId): PrayerAlertConfig => {
    const isOn = typeof legacy[key] === 'boolean' ? Boolean(legacy[key]) : defaultOn;
    return {
      mode: isOn ? 'sound_vibrate' : 'silent',
      lastActiveMode: 'sound_vibrate',
      tone: defaultTone,
      volume: 80
    };
  };

  return {
    Fajr: build('Fajr', true, 'makkah'),
    Sunrise: build('Sunrise', false, 'chime'),
    Dhuhr: build('Dhuhr', true, 'makkah'),
    Asr: build('Asr', true, 'madinah'),
    Maghrib: build('Maghrib', true, 'aleppo'),
    Isha: build('Isha', true, 'makkah')
  };
};

const loadPrayerAlertConfigs = (): Record<PrayerKey, PrayerAlertConfig> => {
  const defaults = getDefaultPrayerAlertConfigs();
  try {
    const raw = localStorage.getItem(PRAYER_DETAIL_PREFS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<Record<PrayerKey, Partial<PrayerAlertConfig>>>;
    const keys: PrayerKey[] = ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
    const merged = { ...defaults };
    for (const k of keys) {
      if (parsed[k]) {
        merged[k] = {
          ...defaults[k],
          ...parsed[k],
          volume:
            typeof parsed[k]?.volume === 'number'
              ? Math.max(0, Math.min(100, parsed[k]!.volume!))
              : defaults[k].volume
        };
      }
    }
    return merged;
  } catch {
    return defaults;
  }
};

const savePrayerAlertConfigs = (configs: Record<PrayerKey, PrayerAlertConfig>) => {
  try {
    localStorage.setItem(PRAYER_DETAIL_PREFS_STORAGE_KEY, JSON.stringify(configs));
    const simpleMap: Record<PrayerKey, boolean> = {
      Fajr: configs.Fajr.mode !== 'silent',
      Sunrise: configs.Sunrise.mode !== 'silent',
      Dhuhr: configs.Dhuhr.mode !== 'silent',
      Asr: configs.Asr.mode !== 'silent',
      Maghrib: configs.Maghrib.mode !== 'silent',
      Isha: configs.Isha.mode !== 'silent'
    };
    localStorage.setItem(PRAYER_ALERTS_STORAGE_KEY, JSON.stringify(simpleMap));
  } catch {
    // Ignore storage quota errors
  }
};

const splitTimeDisplay = (
  time24: string,
  timeFormat: '12' | '24',
  numeralStyle: 'arabic' | 'english'
): { digits: string; period: string } => {
  const clean = time24.split(' ')[0];
  const [hRaw, mRaw] = clean.split(':').map(Number);
  const h = Number.isFinite(hRaw) ? ((hRaw % 24) + 24) % 24 : 0;
  const m = Number.isFinite(mRaw) ? Math.max(0, Math.min(59, mRaw)) : 0;
  const mm = String(m).padStart(2, '0');
  if (timeFormat === '24') {
    return {
      digits: convertDigits(`${String(h).padStart(2, '0')}:${mm}`, numeralStyle),
      period: ''
    };
  }
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return {
    digits: convertDigits(`${String(h12).padStart(2, '0')}:${mm}`, numeralStyle),
    period: h >= 12 ? 'م' : 'ص'
  };
};

interface HijriParts {
  day: number;
  month: number; // 1..12 (9 = رمضان)
  year: number;
}

const getLocalHijriParts = (adjustmentDays: number, baseDate?: Date): HijriParts => {
  const d = baseDate ? new Date(baseDate.getTime()) : new Date();
  d.setDate(d.getDate() + adjustmentDays);
  const calendars = ['en-u-ca-islamic-umalqura', 'en-u-ca-islamic'];
  for (const locale of calendars) {
    try {
      const parts = new Intl.DateTimeFormat(locale, {
        day: 'numeric',
        month: 'numeric',
        year: 'numeric'
      }).formatToParts(d);
      const day = parseInt(parts.find((p) => p.type === 'day')?.value || '', 10);
      const month = parseInt(parts.find((p) => p.type === 'month')?.value || '', 10);
      const year = parseInt(parts.find((p) => p.type === 'year')?.value || '', 10);
      if (!isNaN(day) && !isNaN(month) && !isNaN(year)) {
        return { day, month, year };
      }
    } catch {
      // Try next calendar locale
    }
  }
  return { day: 1, month: 1, year: 1448 };
};

const computeDaysUntilRamadan = (adjustmentDays: number, currentHijri: HijriParts): number => {
  if (currentHijri.month === 9) return 0;
  try {
    const today = new Date();
    for (let offset = 1; offset <= 360; offset++) {
      const probe = new Date(today.getTime());
      probe.setDate(today.getDate() + offset);
      const parts = getLocalHijriParts(adjustmentDays, probe);
      if (parts.month === 9 && parts.day === 1) {
        return offset;
      }
    }
  } catch {
    // Fallback below
  }
  const monthsAhead = currentHijri.month < 9 ? 9 - currentHijri.month : 12 - currentHijri.month + 9;
  return Math.max(1, Math.round(monthsAhead * 29.5 - currentHijri.day));
};

const formatFallbackHijriDate = (adjustmentDays: number): string => {
  try {
    const d = new Date();
    d.setDate(d.getDate() + adjustmentDays);
    return new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    }).format(d);
  } catch {
    try {
      const d = new Date();
      d.setDate(d.getDate() + adjustmentDays);
      return new Intl.DateTimeFormat('ar-SA-u-ca-islamic', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      }).format(d);
    } catch {
      return 'التقويم الهجري';
    }
  }
};

export const IslamicPage: React.FC<IslamicPageProps> = ({
  wirds,
  subTab: controlledSubTab,
  onChangeSubTab,
  onToggleWird,
  onAddWird,
  onDeleteWird,
  onClearDoneWird,
  onShowToast
}) => {
  const { numeralStyle, timeFormat } = useDisplayPrefs();
  const [internalSubTab, setInternalSubTab] = useState<IslamicSubTab>('home');
  const subTab = controlledSubTab ?? internalSubTab;
  const setSubTab = (next: IslamicSubTab) => {
    setInternalSubTab(next);
    onChangeSubTab?.(next);
  };

  // Adhkar & Custom Adhkar state
  const [adhkarCategory, setAdhkarCategory] = useState<AdhkarCategoryKey | 'counter'>('morning');
  const [focusViewer, setFocusViewer] = useState<{
    mode: 'adhkar' | 'wird';
    index: number;
  } | null>(null);
  const [customAdhkar, setCustomAdhkar] = useState<CustomDhikr[]>(() => Storage.getCustomAdhkar());
  const [showAddDhikrForm, setShowAddDhikrForm] = useState(false);
  const [newDhikrText, setNewDhikrText] = useState('');
  const [newDhikrCount, setNewDhikrCount] = useState('٣ مرات');
  const [newDhikrCategory, setNewDhikrCategory] = useState<AdhkarCategoryKey>('custom');

  // Tasbeeh & Wird state
  const [tasbeehCount, setTasbeehCount] = useState<number>(() => Storage.getTasbeeh());
  const [newWirdInput, setNewWirdInput] = useState('');

  // Ramadan Mode state
  const [ramadanTab, setRamadanTab] = useState<'program' | 'duas' | 'tasbeeh'>('program');
  const [ramadanProgram, setRamadanProgram] = useState<RamadanProgramItem[]>(() =>
    Storage.getRamadanProgram()
  );
  const [newRamadanTask, setNewRamadanTask] = useState('');
  const [newRamadanTime, setNewRamadanTime] = useState('خلال اليوم');
  const [selectedRamadanTasbeehId, setSelectedRamadanTasbeehId] = useState<string>(
    ramadanTasbeehList[0].id
  );
  const [ramadanTasbeehCounts, setRamadanTasbeehCounts] = useState<Record<string, number>>(() =>
    Storage.getRamadanTasbeeh()
  );

  // Adhan alarm state
  const [adhanEnabled, setAdhanEnabled] = useState<boolean>(() => Storage.getAdhanEnabled());
  const [adhanSoundEnabled, setAdhanSoundEnabled] = useState<boolean>(() =>
    Storage.getAdhanSoundEnabled()
  );

  // Prayer settings, city, day offset & per-prayer alert/tone/volume configs
  const [prayerSettings, setPrayerSettings] = useState<PrayerSettings>(() =>
    Storage.getPrayerSettings()
  );
  const [selectedCityKey, setSelectedCityKey] = useState<string>(() => Storage.getCity());
  const [prayerDayOffset, setPrayerDayOffset] = useState<number>(0);
  const [prayerAlertConfigs, setPrayerAlertConfigs] = useState<Record<PrayerKey, PrayerAlertConfig>>(
    () => loadPrayerAlertConfigs()
  );
  const [activePrayerModalKey, setActivePrayerModalKey] = useState<PrayerKey | null>(null);
  const [showPrayerSettingsPanel, setShowPrayerSettingsPanel] = useState(false);
  const previewAudioCtxRef = useRef<AudioContext | null>(null);

  // Live clock tick (1s on Prayer Times tab for analog clock & live countdown, 60s elsewhere)
  const [nowTick, setNowTick] = useState<Date>(() => new Date());
  useEffect(() => {
    const intervalMs = subTab === 'prayer' ? 1000 : 60000;
    const id = window.setInterval(() => setNowTick(new Date()), intervalMs);
    return () => window.clearInterval(id);
  }, [subTab]);

  // Prayer times & Hijri date state
  const [prayerTimes, setPrayerTimes] = useState<PrayerRowItem[]>([]);
  const [nextPrayerInfo, setNextPrayerInfo] = useState<{
    name: string;
    time: string;
    remainText: string;
  } | null>(null);
  const [hijriDateLabel, setHijriDateLabel] = useState<string>(() =>
    formatFallbackHijriDate(Storage.getPrayerSettings().hijriAdjustment)
  );
  const [hijriParts, setHijriParts] = useState<HijriParts>(() =>
    getLocalHijriParts(Storage.getPrayerSettings().hijriAdjustment)
  );
  const [nightTimes, setNightTimes] = useState<{
    midnight: string;
    lastThird: string;
    imsak: string;
    maghrib: string;
    fajr: string;
  }>({
    midnight: '23:45',
    lastThird: '01:25',
    imsak: '04:42',
    maghrib: '18:50',
    fajr: '04:52'
  });
  const [prayerLoading, setPrayerLoading] = useState(false);
  const [prayerLocationText, setPrayerLocationText] = useState('دمشق');

  // Qibla state
  const [qiblaDegree, setQiblaDegree] = useState(165);

  const previewAudioElRef = useRef<HTMLAudioElement | null>(null);

  const stopPreviewAudio = () => {
    if (previewAudioElRef.current) {
      previewAudioElRef.current.pause();
      previewAudioElRef.current.currentTime = 0;
      previewAudioElRef.current = null;
    }
    if (previewAudioCtxRef.current) {
      previewAudioCtxRef.current.close().catch(() => {});
      previewAudioCtxRef.current = null;
    }
  };

  useEffect(() => {
    return () => stopPreviewAudio();
  }, []);

  const playTonePreview = (
    toneId: AdhanToneId,
    volumePct: number,
    options?: { playSound?: boolean; vibrate?: boolean }
  ) => {
    const shouldSound = options?.playSound ?? true;
    const shouldVibrate = options?.vibrate ?? false;

    if (shouldVibrate && typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate([200, 90, 200]);
    }

    if (!shouldSound || volumePct <= 0) return;

    try {
      stopPreviewAudio();
      const preset =
        ADHAN_TONE_OPTIONS.find((t) => t.id === toneId) || ADHAN_TONE_OPTIONS[0];

      if (preset.audioFile) {
        const audio = new Audio(preset.audioFile);
        audio.volume = Math.max(0.05, Math.min(1, volumePct / 100));
        previewAudioElRef.current = audio;
        void audio.play().catch((err) => console.warn('Audio play error:', err));
        return;
      }

      const AudioContextClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioContextClass();
      previewAudioCtxRef.current = ctx;
      const peakGain = Math.max(0.02, Math.min(0.45, (volumePct / 100) * 0.35));

      preset.notes.forEach((n) => {
        const osc = ctx.createOscillator();
        const overtone = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = toneId === 'chime' ? 'sine' : 'triangle';
        osc.frequency.value = n.freq;

        overtone.type = 'sine';
        overtone.frequency.value = n.freq * 2;

        const overtoneGain = ctx.createGain();
        overtoneGain.gain.value = toneId === 'chime' ? 0.15 : 0.22;

        osc.connect(gain);
        overtone.connect(overtoneGain);
        overtoneGain.connect(gain);
        gain.connect(ctx.destination);

        const startAt = ctx.currentTime + n.start;
        gain.gain.setValueAtTime(0.001, startAt);
        gain.gain.exponentialRampToValueAtTime(peakGain, startAt + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.001, startAt + n.dur);

        osc.start(startAt);
        overtone.start(startAt);
        osc.stop(startAt + n.dur + 0.05);
        overtone.stop(startAt + n.dur + 0.05);
      });
    } catch (e) {
      console.warn(e);
    }
  };

  const playChime = () => {
    playTonePreview('chime', 75, { playSound: true, vibrate: false });
  };

  // Compute Last Third of the Night & Midnight accurately based on selected setting
  const computeNightDetails = (
    prayers: PrayerRowItem[],
    method: LastThirdMethod
  ): { midnight: string; lastThird: string; imsak: string; maghrib: string; fajr: string } => {
    const fajrStr = prayers.find((p) => p.key === 'Fajr')?.time || '04:52';
    const sunriseStr = prayers.find((p) => p.key === 'Sunrise')?.time || '06:18';
    const maghribStr = prayers.find((p) => p.key === 'Maghrib')?.time || '18:50';
    const ishaStr = prayers.find((p) => p.key === 'Isha')?.time || '20:15';

    const startMin =
      method === 'isha_to_fajr'
        ? parseTimeToMinutes(ishaStr)
        : parseTimeToMinutes(maghribStr);
    const endMin =
      method === 'sunset_to_sunrise'
        ? parseTimeToMinutes(sunriseStr)
        : parseTimeToMinutes(fajrStr);

    const nightDuration = ((endMin - startMin) % 1440 + 1440) % 1440;
    const midnightMin = startMin + Math.round(nightDuration / 2);
    const lastThirdMin = startMin + Math.round((nightDuration * 2) / 3);
    const imsakMin = parseTimeToMinutes(fajrStr) - 10;

    return {
      midnight: formatMinutesToTime(midnightMin),
      lastThird: formatMinutesToTime(lastThirdMin),
      imsak: formatMinutesToTime(imsakMin),
      maghrib: maghribStr,
      fajr: fajrStr
    };
  };

  // Fetch Prayer Times from AlAdhan API using user's full prayer settings, city, and day offset
  const fetchPrayerTimes = useCallback(
    async (settingsOverride?: PrayerSettings, dayOffsetOverride?: number, cityOverride?: string) => {
      const activeSettings = settingsOverride || Storage.getPrayerSettings();
      const activeDayOffset = dayOffsetOverride ?? prayerDayOffset;
      setPrayerLoading(true);
      const cityKey = cityOverride || Storage.getCity();
      const city = cityCoords[cityKey] || cityCoords.damascus;
      const methodObj =
        PRAYER_CALCULATION_METHODS.find((m) => m.id === activeSettings.method) ||
        PRAYER_CALCULATION_METHODS[0];
      const asrLabel = activeSettings.asrSchool === 1 ? 'الحنفي' : 'الجمهور';
      setPrayerLocationText(`📍 ${city.name} · ${methodObj.name} · العصر: ${asrLabel}`);

      // Calculate Qibla bearing
      const kaabaLat = 21.4225;
      const kaabaLon = 39.8262;
      const toRad = (d: number) => (d * Math.PI) / 180;
      const toDeg = (r: number) => (r * 180) / Math.PI;
      const dLon = toRad(kaabaLon - city.lon);
      const y = Math.sin(dLon);
      const x =
        Math.cos(toRad(city.lat)) * Math.tan(toRad(kaabaLat)) -
        Math.sin(toRad(city.lat)) * Math.cos(dLon);
      let bearing = toDeg(Math.atan2(y, x));
      bearing = (bearing + 360) % 360;
      setQiblaDegree(Math.round(bearing));

      const applyOffsetsAndFinalize = (
        rawTimings: Record<PrayerKey, string>,
        hijriText?: string,
        apiHijriParts?: HijriParts
      ) => {
        const prayers: PrayerRowItem[] = [
          {
            key: 'Fajr',
            name: 'الفجر',
            icon: '🌅',
            time: applyMinuteOffset(rawTimings.Fajr, activeSettings.offsets.Fajr),
            offset: activeSettings.offsets.Fajr
          },
          {
            key: 'Sunrise',
            name: 'الشروق',
            icon: '🌄',
            time: applyMinuteOffset(rawTimings.Sunrise, activeSettings.offsets.Sunrise),
            offset: activeSettings.offsets.Sunrise
          },
          {
            key: 'Dhuhr',
            name: 'الظهر',
            icon: '☀️',
            time: applyMinuteOffset(rawTimings.Dhuhr, activeSettings.offsets.Dhuhr),
            offset: activeSettings.offsets.Dhuhr
          },
          {
            key: 'Asr',
            name: 'العصر',
            icon: '🌤️',
            time: applyMinuteOffset(rawTimings.Asr, activeSettings.offsets.Asr),
            offset: activeSettings.offsets.Asr
          },
          {
            key: 'Maghrib',
            name: 'المغرب',
            icon: '🌇',
            time: applyMinuteOffset(rawTimings.Maghrib, activeSettings.offsets.Maghrib),
            offset: activeSettings.offsets.Maghrib
          },
          {
            key: 'Isha',
            name: 'العشاء',
            icon: '🌙',
            time: applyMinuteOffset(rawTimings.Isha, activeSettings.offsets.Isha),
            offset: activeSettings.offsets.Isha
          }
        ];

        setPrayerTimes(prayers);
        setNightTimes(computeNightDetails(prayers, activeSettings.lastThirdMethod));
        setHijriDateLabel(hijriText || formatFallbackHijriDate(activeSettings.hijriAdjustment));
        setHijriParts(apiHijriParts || getLocalHijriParts(activeSettings.hijriAdjustment));

        // Calculate Next Prayer
        const now = new Date();
        const currentMin = now.getHours() * 60 + now.getMinutes();
        let nextP = null;

        for (const p of prayers) {
          const pMin = parseTimeToMinutes(p.time);
          if (pMin > currentMin) {
            const diff = pMin - currentMin;
            const hh = Math.floor(diff / 60);
            const mm = diff % 60;
            nextP = {
              name: p.name,
              time: p.time,
              remainText: `بعد ${hh > 0 ? `${hh} س و ` : ''}${mm} دقيقة`
            };
            break;
          }
        }

        if (!nextP) {
          nextP = {
            name: 'الفجر',
            time: prayers[0].time,
            remainText: 'غداً صباحاً'
          };
        }

        setNextPrayerInfo(nextP);
      };

      try {
        const targetDate = new Date();
        targetDate.setDate(targetDate.getDate() + activeDayOffset);
        const dd = String(targetDate.getDate()).padStart(2, '0');
        const mm = String(targetDate.getMonth() + 1).padStart(2, '0');
        const yyyy = targetDate.getFullYear();
        const dateParam = `${dd}-${mm}-${yyyy}`;
        const url = `https://api.aladhan.com/v1/timings/${dateParam}?latitude=${city.lat}&longitude=${city.lon}&method=${activeSettings.method}&school=${activeSettings.asrSchool}&adjustment=${activeSettings.hijriAdjustment}`;
        const res = await fetch(url);
        if (!res.ok) throw new Error('تعذر جلب أوقات الصلاة');
        const data = await res.json();
        const timings = data.data.timings;
        const hijri = data.data?.date?.hijri;
        const hijriText = hijri
          ? `${hijri.day} ${hijri.month?.ar || ''} ${hijri.year} هـ`
          : undefined;
        const apiHijriParts: HijriParts | undefined = hijri
          ? {
              day: parseInt(String(hijri.day), 10) || 1,
              month: Number(hijri.month?.number) || 1,
              year: parseInt(String(hijri.year), 10) || 1448
            }
          : undefined;

        applyOffsetsAndFinalize(
          {
            Fajr: timings.Fajr.slice(0, 5),
            Sunrise: timings.Sunrise.slice(0, 5),
            Dhuhr: timings.Dhuhr.slice(0, 5),
            Asr: timings.Asr.slice(0, 5),
            Maghrib: timings.Maghrib.slice(0, 5),
            Isha: timings.Isha.slice(0, 5)
          },
          hijriText,
          apiHijriParts
        );
      } catch {
        applyOffsetsAndFinalize({
          Fajr: '04:52',
          Sunrise: '06:18',
          Dhuhr: '12:35',
          Asr: activeSettings.asrSchool === 1 ? '16:45' : '16:05',
          Maghrib: '18:50',
          Isha: '20:15'
        });
      } finally {
        setPrayerLoading(false);
      }
    },
    [prayerDayOffset]
  );

  useEffect(() => {
    fetchPrayerTimes(prayerSettings, prayerDayOffset, selectedCityKey);
  }, [fetchPrayerTimes, prayerSettings, prayerDayOffset, selectedCityKey]);

  const handleCityChange = (nextCityKey: string) => {
    setSelectedCityKey(nextCityKey);
    Storage.setCity(nextCityKey);
    const cityName = cityCoords[nextCityKey]?.name || nextCityKey;
    onShowToast(`تم تحديث المدينة إلى ${cityName}`);
  };

  const updatePrayerAlertConfig = (
    key: PrayerKey,
    updater: (prev: PrayerAlertConfig) => PrayerAlertConfig
  ) => {
    setPrayerAlertConfigs((prev) => {
      const updatedItem = updater(prev[key]);
      const next = { ...prev, [key]: updatedItem };
      savePrayerAlertConfigs(next);
      return next;
    });
  };

  const handleApplyToneAndVolumeToAll = (sourceKey: PrayerKey) => {
    const src = prayerAlertConfigs[sourceKey];
    setPrayerAlertConfigs((prev) => {
      const keys: PrayerKey[] = ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
      const next = { ...prev };
      for (const k of keys) {
        next[k] = {
          ...prev[k],
          tone: src.tone,
          volume: src.volume,
          mode: k === 'Sunrise' && prev[k].mode === 'silent' ? 'silent' : src.mode,
          lastActiveMode: src.mode === 'silent' ? prev[k].lastActiveMode : src.mode
        };
      }
      savePrayerAlertConfigs(next);
      return next;
    });
    onShowToast('تم تطبيق النغمة ومستوى الصوت على باقي الصلوات ✓');
  };

  const handleTogglePrayerRowAlert = (key: PrayerKey, name: string) => {
    setPrayerAlertConfigs((prev) => {
      const current = prev[key];
      const nextMode: PrayerAlertMode =
        current.mode === 'silent' ? current.lastActiveMode || 'sound_vibrate' : 'silent';
      const next = {
        ...prev,
        [key]: {
          ...current,
          mode: nextMode
        }
      };
      savePrayerAlertConfigs(next);
      onShowToast(nextMode !== 'silent' ? `تم تفعيل تنبيه ${name}` : `تم كتم تنبيه ${name}`);
      return next;
    });
  };

  const updatePrayerSettings = (updater: (prev: PrayerSettings) => PrayerSettings) => {
    setPrayerSettings((prev) => {
      const next = updater(prev);
      Storage.setPrayerSettings(next);
      return next;
    });
  };

  const handleAdjustOffset = (key: PrayerKey, delta: number) => {
    updatePrayerSettings((prev) => ({
      ...prev,
      offsets: {
        ...prev.offsets,
        [key]: Math.max(-30, Math.min(30, prev.offsets[key] + delta))
      }
    }));
  };

  const handleResetPrayerSettings = () => {
    setPrayerSettings(DEFAULT_PRAYER_SETTINGS);
    Storage.setPrayerSettings(DEFAULT_PRAYER_SETTINGS);
    onShowToast('تمت إعادة إعدادات أوقات الصلاة للوضع الافتراضي');
  };

  // Custom Adhkar handlers (supports single dhikr or pasting a full multi-paragraph text)
  const parsedDhikrParagraphs = splitTextIntoParagraphs(newDhikrText);
  const parsedWirdParagraphs = splitTextIntoParagraphs(newWirdInput);

  const handleAddCustomDhikr = (e: React.FormEvent) => {
    e.preventDefault();
    const paragraphs = splitTextIntoParagraphs(newDhikrText);
    if (paragraphs.length === 0) return;

    const base = Date.now();
    const countLabel = newDhikrCount.trim() || 'مرة';
    const createdItems: CustomDhikr[] = paragraphs.map((text, idx) => ({
      id: `dhikr-${base}-${idx}`,
      category: newDhikrCategory,
      text,
      count: countLabel
    }));
    const updated = [...createdItems, ...customAdhkar];
    setCustomAdhkar(updated);
    Storage.setCustomAdhkar(updated);
    setNewDhikrText('');
    setNewDhikrCount('٣ مرات');
    setShowAddDhikrForm(false);
    setAdhkarCategory(newDhikrCategory);
    onShowToast(
      createdItems.length === 1
        ? 'تمت إضافة الذكر بنجاح 🤍'
        : `تمت إضافة ${createdItems.length} أذكار منفردة بنجاح 🤍`
    );
  };

  const handleDeleteCustomDhikr = async (id: string) => {
    const target = customAdhkar.find((d) => d.id === id);
    const ok = await confirmDelete({
      title: 'حذف الذكر؟',
      itemName: target?.text.slice(0, 40),
      message: 'هل تريد إزالة هذا الذكر من أذكارك الخاصة؟'
    });
    if (!ok) return;
    const updated = customAdhkar.filter((d) => d.id !== id);
    setCustomAdhkar(updated);
    Storage.setCustomAdhkar(updated);
    onShowToast('تم حذف الذكر');
  };

  const handleCopyText = (text: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    onShowToast('تم نسخ الدعاء ✦');
  };

  const handleSaveDuaToCustomAdhkar = (duaTitle: string, duaText: string) => {
    const item: CustomDhikr = {
      id: `dhikr-ram-${Date.now()}`,
      category: 'custom',
      text: `${duaTitle}: ${duaText}`,
      count: 'رمضان'
    };
    const updated = [item, ...customAdhkar];
    setCustomAdhkar(updated);
    Storage.setCustomAdhkar(updated);
    onShowToast('تم حفظ الدعاء في قسم «أذكاري الخاصة» 🤍');
  };

  // Ramadan Program handlers
  const handleToggleRamadanTask = (id: string) => {
    const updated = ramadanProgram.map((item) =>
      item.id === id ? { ...item, done: !item.done } : item
    );
    setRamadanProgram(updated);
    Storage.setRamadanProgram(updated);
  };

  const handleAddRamadanTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRamadanTask.trim()) return;
    const item: RamadanProgramItem = {
      id: `ram-${Date.now()}`,
      title: newRamadanTask.trim(),
      timeLabel: newRamadanTime.trim() || 'خلال اليوم',
      done: false
    };
    const updated = [...ramadanProgram, item];
    setRamadanProgram(updated);
    Storage.setRamadanProgram(updated);
    setNewRamadanTask('');
    onShowToast('انضافت الفقرة لبرنامج رمضان 🌙');
  };

  const handleDeleteRamadanTask = async (id: string) => {
    const target = ramadanProgram.find((i) => i.id === id);
    const ok = await confirmDelete({
      title: 'حذف الفقرة؟',
      itemName: target?.title,
      message: 'هل تريد إزالة هذه الفقرة من برنامج رمضان؟'
    });
    if (!ok) return;
    const updated = ramadanProgram.filter((i) => i.id !== id);
    setRamadanProgram(updated);
    Storage.setRamadanProgram(updated);
  };

  const handleResetRamadanToday = () => {
    const updated = ramadanProgram.map((i) => ({ ...i, done: false }));
    setRamadanProgram(updated);
    Storage.setRamadanProgram(updated);
    onShowToast('تم تصفير برنامج اليوم لبداية يوم رمضاني جديد 🌙');
  };

  // Automatic Ramadan activation & automatic completed-day calculation (no manual clicking required)
  const isRamadanNow = hijriParts.month === 9;
  const currentRamadanDay = isRamadanNow ? Math.min(30, Math.max(1, hijriParts.day)) : 0;
  const currentMinutesNow = nowTick.getHours() * 60 + nowTick.getMinutes();
  const hasMaghribPassedToday = currentMinutesNow >= parseTimeToMinutes(nightTimes.maghrib);
  const autoCompletedRamadanCount = isRamadanNow
    ? Math.min(30, hasMaghribPassedToday ? currentRamadanDay : Math.max(0, currentRamadanDay - 1))
    : 0;
  const daysUntilRamadan = isRamadanNow
    ? 0
    : computeDaysUntilRamadan(prayerSettings.hijriAdjustment, hijriParts);

  // Ramadan Tasbeeh handlers
  const activeRamadanTasbeeh =
    ramadanTasbeehList.find((t) => t.id === selectedRamadanTasbeehId) || ramadanTasbeehList[0];
  const currentRamadanTasbeehCount = ramadanTasbeehCounts[activeRamadanTasbeeh.id] || 0;
  const totalRamadanTasbeeh = Object.values(ramadanTasbeehCounts).reduce((sum, v) => sum + v, 0);

  const handleRamadanTasbeehTap = () => {
    const next = {
      ...ramadanTasbeehCounts,
      [activeRamadanTasbeeh.id]: currentRamadanTasbeehCount + 1
    };
    setRamadanTasbeehCounts(next);
    Storage.setRamadanTasbeeh(next);
    if (navigator.vibrate) navigator.vibrate(20);
  };

  const handleResetRamadanTasbeeh = () => {
    const next = { ...ramadanTasbeehCounts, [activeRamadanTasbeeh.id]: 0 };
    setRamadanTasbeehCounts(next);
    Storage.setRamadanTasbeeh(next);
    onShowToast('تم تصفير عدّاد هذا التسبيح');
  };

  // Digital Tasbeeh & Adhan & Wird handlers
  const handleTasbeehClick = () => {
    const next = tasbeehCount + 1;
    setTasbeehCount(next);
    Storage.setTasbeeh(next);
    if (navigator.vibrate) navigator.vibrate(20);
  };

  const handleResetTasbeeh = () => {
    setTasbeehCount(0);
    Storage.setTasbeeh(0);
    onShowToast('تم تصفير عداد التسبيح');
  };

  const handleToggleAdhan = () => {
    const next = !adhanEnabled;
    setAdhanEnabled(next);
    Storage.setAdhanEnabled(next);
    onShowToast(next ? 'تم تفعيل منبّه الأذان 🔔' : 'تم إيقاف المنبه');
  };

  const handleToggleAdhanSound = () => {
    const next = !adhanSoundEnabled;
    setAdhanSoundEnabled(next);
    Storage.setAdhanSoundEnabled(next);
  };

  const handleTestAdhan = () => {
    playChime();
    onShowToast('🔔 تجربة صوت التنبيه');
  };

  const handleAddWirdSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const paragraphs = splitTextIntoParagraphs(newWirdInput);
    if (paragraphs.length === 0) return;
    onAddWird(paragraphs);
    setNewWirdInput('');
    onShowToast(
      paragraphs.length === 1
        ? 'انضاف الورد اليومي ♡'
        : `تمت إضافة ${paragraphs.length} أوراد منفردة بنجاح ♡`
    );
  };

  // Built-in + Custom adhkar for selected category
  const displayedBuiltInAdhkar =
    adhkarCategory === 'morning' || adhkarCategory === 'evening' || adhkarCategory === 'sleep'
      ? adhkarData[adhkarCategory]
      : [];
  const displayedCustomAdhkar =
    adhkarCategory !== 'counter'
      ? customAdhkar.filter((d) => d.category === adhkarCategory)
      : [];
  const allDisplayedAdhkar = [
    ...displayedCustomAdhkar.map((d) => ({
      text: d.text,
      count: d.count,
      isCustom: true
    })),
    ...displayedBuiltInAdhkar.map((d) => ({
      text: d.text,
      count: d.count,
      isCustom: false
    }))
  ];

  const ramadanDoneCount = ramadanProgram.filter((i) => i.done).length;
  const ramadanProgressPct =
    ramadanProgram.length > 0 ? Math.round((ramadanDoneCount / ramadanProgram.length) * 100) : 0;

  // Live Prayer Countdown, Progress Bar, and Analog Clock angles
  const viewedPrayerDate = new Date(nowTick.getTime());
  viewedPrayerDate.setDate(viewedPrayerDate.getDate() + prayerDayOffset);
  const viewedGregorianLabel = formatGregorianArabicDate(viewedPrayerDate, {
    includeWeekday: true,
    numeralStyle
  });
  const viewedShortDayLabel =
    prayerDayOffset === 0
      ? 'اليوم'
      : prayerDayOffset === 1
      ? 'غداً'
      : prayerDayOffset === -1
      ? 'أمس'
      : formatGregorianArabicDate(viewedPrayerDate, { dayMonthOnly: true, numeralStyle });

  const livePrayerStats = (() => {
    if (prayerTimes.length === 0) {
      return {
        nextKey: null as PrayerKey | null,
        nextName: nextPrayerInfo?.name || 'الفجر',
        nextTime: nextPrayerInfo?.time || '05:00',
        prevTime: '00:00',
        countdown: '--:--',
        progressPct: 0
      };
    }

    const nowSec = nowTick.getHours() * 3600 + nowTick.getMinutes() * 60 + nowTick.getSeconds();
    let nextIdx = prayerTimes.findIndex((p) => parseTimeToMinutes(p.time) * 60 > nowSec);
    let nextSec = 0;
    let prevSec = 0;
    let prevTimeStr = prayerTimes[prayerTimes.length - 1].time;

    if (nextIdx === -1) {
      nextIdx = 0;
      nextSec = parseTimeToMinutes(prayerTimes[0].time) * 60 + 86400;
      prevSec = parseTimeToMinutes(prayerTimes[prayerTimes.length - 1].time) * 60;
      prevTimeStr = prayerTimes[prayerTimes.length - 1].time;
    } else if (nextIdx === 0) {
      nextSec = parseTimeToMinutes(prayerTimes[0].time) * 60;
      prevSec = parseTimeToMinutes(prayerTimes[prayerTimes.length - 1].time) * 60 - 86400;
      prevTimeStr = prayerTimes[prayerTimes.length - 1].time;
    } else {
      nextSec = parseTimeToMinutes(prayerTimes[nextIdx].time) * 60;
      prevSec = parseTimeToMinutes(prayerTimes[nextIdx - 1].time) * 60;
      prevTimeStr = prayerTimes[nextIdx - 1].time;
    }

    const diffSec = Math.max(0, nextSec - nowSec);
    const hh = Math.floor(diffSec / 3600);
    const mm = Math.floor((diffSec % 3600) / 60);
    const ss = diffSec % 60;
    const countdownRaw =
      hh > 0
        ? `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`
        : `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;

    const span = Math.max(1, nextSec - prevSec);
    const elapsed = Math.max(0, Math.min(span, nowSec - prevSec));
    const progressPct = Math.round((elapsed / span) * 100);

    return {
      nextKey: prayerTimes[nextIdx].key,
      nextName: prayerTimes[nextIdx].name,
      nextTime: prayerTimes[nextIdx].time,
      prevTime: prevTimeStr,
      countdown: convertDigits(countdownRaw, numeralStyle),
      progressPct
    };
  })();

  const clockHours = nowTick.getHours();
  const clockMinutes = nowTick.getMinutes();
  const clockSeconds = nowTick.getSeconds();
  const hourAngle = ((clockHours % 12) + clockMinutes / 60) * 30;
  const minuteAngle = (clockMinutes + clockSeconds / 60) * 6;
  const secondAngle = clockSeconds * 6;
  const liveDigitalClock = (() => {
    const ss = String(clockSeconds).padStart(2, '0');
    const mm = String(clockMinutes).padStart(2, '0');
    if (timeFormat === '24') {
      return convertDigits(`${String(clockHours).padStart(2, '0')}:${mm}:${ss}`, numeralStyle);
    }
    const h12 = clockHours % 12 === 0 ? 12 : clockHours % 12;
    const period = clockHours >= 12 ? 'م' : 'ص';
    return convertDigits(`${String(h12).padStart(2, '0')}:${mm}:${ss} ${period}`, numeralStyle);
  })();

  return (
    <div className={subTab === 'prayer' ? 'space-y-1.5' : 'space-y-3.5'}>
      {/* Header (hidden on prayer sub-tab so all 6 prayer times fit in one viewport without scrolling) */}
      {subTab !== 'prayer' && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-black text-[#1553b8] flex items-center gap-2">
              <MoonStar className="h-6 w-6 text-[#14a3a3]" />
              إسلاميات العيلة
            </h2>
            <p className="text-xs font-bold text-[#7b8496]">
              وضع رمضان، أوقات الصلاة الدقيقة، اتجاه القبلة، الأذكار المخصصة، الأوراد، ومنبّه الأذان
            </p>
          </div>
        </div>
      )}

      {/* Main 6 Tool Cards Grid (Identical design to HomeAffairsPage) */}
      {subTab === 'home' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 sm:gap-4">
          {[
            {
              id: 'ramadan' as IslamicSubTab,
              title: 'وضع رمضان',
              desc: isRamadanNow
                ? `مفعّل تلقائياً · اليوم ${currentRamadanDay} من رمضان المبارك`
                : `يبدأ تلقائياً بدخول رمضان · متبقي ${daysUntilRamadan} يوم`,
              emoji: '🌙',
              badge: isRamadanNow ? `اليوم ${currentRamadanDay}` : `بعد ${daysUntilRamadan} يوم`,
              bgGradient: 'from-[#f59e0b] to-[#d97706]',
              borderColor: 'border-[#92400e]',
              badgeColor: isRamadanNow
                ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                : 'bg-amber-100 text-amber-900 border-amber-300',
              onClick: () => setSubTab('ramadan')
            },
            {
              id: 'prayer' as IslamicSubTab,
              title: 'أوقات الصلاة',
              desc: 'المواقيت، الثلث الأخير، وإعدادات الحساب',
              emoji: '🕐',
              badge: 'مواقيت',
              bgGradient: 'from-[#4a9aff] to-[#1f6fe0]',
              borderColor: 'border-[#1553b8]',
              badgeColor: 'bg-blue-100 text-blue-900 border-blue-300',
              onClick: () => {
                setSubTab('prayer');
                fetchPrayerTimes();
              }
            },
            {
              id: 'qibla' as IslamicSubTab,
              title: 'اتجاه القبلة',
              desc: 'بوصلة الكعبة المشرفة بدقة',
              emoji: '🧭',
              badge: 'بوصلة',
              bgGradient: 'from-[#3fc7c7] to-[#14a3a3]',
              borderColor: 'border-[#0d7a7a]',
              badgeColor: 'bg-teal-100 text-teal-900 border-teal-300',
              onClick: () => setSubTab('qibla')
            },
            {
              id: 'adhkar' as IslamicSubTab,
              title: 'الأذكار والتسبيح',
              desc: 'صباح، مساء، نوم، إضافة أذكار وعدّاد',
              emoji: '📿',
              badge: 'تسبيح',
              bgGradient: 'from-[#a07cf0] to-[#7a4fd6]',
              borderColor: 'border-[#5a35b0]',
              badgeColor: 'bg-purple-100 text-purple-900 border-purple-300',
              onClick: () => setSubTab('adhkar')
            },
            {
              id: 'wird' as IslamicSubTab,
              title: 'أوراد العيلة',
              desc: 'متابعة الورد والذكر اليومي',
              emoji: '📝',
              badge: 'يومي',
              bgGradient: 'from-[#5fdc7f] to-[#2fa84f]',
              borderColor: 'border-[#1f7c38]',
              badgeColor: 'bg-emerald-100 text-emerald-900 border-emerald-300',
              onClick: () => setSubTab('wird')
            },
            {
              id: 'adhan' as IslamicSubTab,
              title: 'منبّه الأذان',
              desc: 'تنبيهات صوتية بدخول وقت الصلاة',
              emoji: '🔔',
              badge: 'منبّه',
              bgGradient: 'from-[#ff6b5e] to-[#e5473b]',
              borderColor: 'border-[#b82f26]',
              badgeColor: 'bg-rose-100 text-rose-900 border-rose-300',
              onClick: () => setSubTab('adhan')
            }
          ].map((item) => (
            <button
              key={item.id}
              onClick={item.onClick}
              className="group relative flex flex-col items-start justify-between rounded-[24px] border-4 border-white bg-[#fffaf0] p-4 sm:p-5 text-right shadow-[0_0_0_1px_#e9dec4,0_8px_18px_rgba(120,95,40,0.1)] transition hover:-translate-y-1.5 hover:shadow-xl active:scale-98"
            >
              {/* Top Row: Icon + Badge */}
              <div className="w-full flex items-center justify-between mb-3">
                <div
                  className={`flex h-13 w-13 sm:h-14 sm:w-14 items-center justify-center rounded-2xl bg-gradient-to-b ${item.bgGradient} text-3xl sm:text-4xl text-white border-b-4 ${item.borderColor} shadow-sm group-hover:scale-105 transition-transform`}
                >
                  {item.emoji}
                </div>
                <span
                  className={`rounded-xl border px-2.5 py-0.5 text-[11px] font-black ${item.badgeColor}`}
                >
                  {item.badge}
                </span>
              </div>

              {/* Title & Description */}
              <div className="w-full">
                <h3 className="font-display text-base sm:text-lg font-black text-[#1553b8] group-hover:text-blue-700 transition-colors">
                  {item.title}
                </h3>
                <p className="mt-1 text-xs text-[#7b8496] font-bold leading-relaxed">
                  {item.desc}
                </p>
              </div>

              {/* Bottom Subtle Action Link */}
              <div className="mt-3 w-full pt-2 border-t border-amber-200/50 flex items-center justify-between text-xs font-black text-[#1f6fe0]">
                <span>فتح القسم</span>
                <span className="text-sm font-bold group-hover:translate-x-1 transition-transform">
                  ←
                </span>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* 1. Ramadan Mode Sub-tab */}
      {subTab === 'ramadan' && (
        <div className="space-y-4">
          {/* Festive Ramadan Banner */}
          <div className="rounded-[26px] border-4 border-white bg-gradient-to-l from-[#1e293b] via-[#1e3a5f] to-[#0f4c5c] p-5 text-white shadow-[0_12px_28px_rgba(15,40,70,0.28)]">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 border border-amber-300/40 px-3 py-0.5 text-[11px] font-black text-amber-200">
                    <span>✨</span>
                    <span>{hijriDateLabel}</span>
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-3 py-0.5 text-[11px] font-black ${
                      isRamadanNow
                        ? 'bg-emerald-400/25 border-emerald-300/60 text-emerald-200'
                        : 'bg-sky-400/20 border-sky-300/40 text-sky-100'
                    }`}
                  >
                    {isRamadanNow
                      ? `🟢 مفعّل تلقائياً · اليوم ${currentRamadanDay} من رمضان`
                      : `⏳ يبدأ تلقائياً بدخول رمضان (متبقي ${daysUntilRamadan} يوم)`}
                  </span>
                </div>
                <h3 className="font-display text-xl sm:text-2xl font-black text-white flex items-center gap-2">
                  <span>🌙</span>
                  <span>
                    {isRamadanNow
                      ? `رمضان كريم — اليوم ${currentRamadanDay} من رمضان`
                      : 'وضع رمضان المبارك'}
                  </span>
                </h3>
                <p className="text-xs font-bold text-sky-100/90 mt-0.5">
                  {isRamadanNow
                    ? 'متابعة الأيام مفعّلة تلقائياً ويتم احتساب كل يوم فور انتهائه عند أذان المغرب'
                    : 'يتفعّل وضع رمضان وتتبع الأيام تلقائياً فور حلول 1 رمضان دون الحاجة لأي ضغط يدوي'}
                </p>
              </div>
              <div className="text-left rounded-2xl bg-white/10 border border-white/20 px-4 py-2.5">
                <div className="text-[10px] font-bold text-amber-200">
                  {isRamadanNow ? 'الأيام المنتهية تلقائياً' : 'متبقي لدخول رمضان'}
                </div>
                <div className="font-display text-xl font-black text-white tabular-nums">
                  {isRamadanNow ? `${autoCompletedRamadanCount} / 30` : `${daysUntilRamadan} يوم`}
                </div>
              </div>
            </div>

            {/* Ramadan Key Times Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="rounded-2xl bg-white/10 border border-white/15 p-3 text-center">
                <div className="text-[10px] font-bold text-sky-200">وقت الإمساك</div>
                <div className="font-display text-lg font-black text-amber-300 tabular-nums mt-0.5">
                  {nightTimes.imsak}
                </div>
              </div>
              <div className="rounded-2xl bg-white/10 border border-white/15 p-3 text-center">
                <div className="text-[10px] font-bold text-sky-200">أذان الفجر</div>
                <div className="font-display text-lg font-black text-white tabular-nums mt-0.5">
                  {nightTimes.fajr}
                </div>
              </div>
              <div className="rounded-2xl bg-amber-400/20 border border-amber-300/40 p-3 text-center">
                <div className="text-[10px] font-bold text-amber-200">أذان المغرب (الإفطار)</div>
                <div className="font-display text-lg font-black text-amber-300 tabular-nums mt-0.5">
                  {nightTimes.maghrib}
                </div>
              </div>
              <div className="rounded-2xl bg-white/10 border border-white/15 p-3 text-center">
                <div className="text-[10px] font-bold text-sky-200">بداية الثلث الأخير</div>
                <div className="font-display text-lg font-black text-emerald-300 tabular-nums mt-0.5">
                  {nightTimes.lastThird}
                </div>
              </div>
            </div>
          </div>

          {/* Ramadan Sub-Navigation */}
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'program', label: '📋 برنامج رمضان اليومي' },
              { id: 'duas', label: '🤲 أذكار وأدعية رمضان' },
              { id: 'tasbeeh', label: '📿 التسابيح الرمضانية' }
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setRamadanTab(tab.id as typeof ramadanTab)}
                className={`flex-1 sm:flex-initial rounded-2xl px-4 py-2.5 text-xs font-black transition ${
                  ramadanTab === tab.id
                    ? 'bg-gradient-to-b from-amber-400 to-amber-500 text-amber-950 shadow-[0_3px_0_#b45309]'
                    : 'bg-[#fffaf0] text-slate-700 border-2 border-[#e9dec4] hover:border-amber-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Ramadan Tab A: Daily Program & 30-Day Tracker */}
          {ramadanTab === 'program' && (
            <div className="space-y-4">
              <div className="rounded-[26px] border-4 border-white bg-[#fffaf0] p-5 shadow-[0_0_0_1px_#e9dec4,0_8px_18px_rgba(120,95,40,0.1)] space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="font-display text-base font-black text-[#1553b8]">
                      جدول العبادات اليومي في رمضان
                    </h4>
                    <p className="text-[11px] font-bold text-slate-500">
                      مكتمل {ramadanDoneCount} من {ramadanProgram.length} فقرات
                    </p>
                  </div>
                  <button
                    onClick={handleResetRamadanToday}
                    className="flex items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-[11px] font-black text-amber-900 hover:bg-amber-100"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> تصفير اليوم
                  </button>
                </div>

                {/* Progress Bar */}
                <div className="h-3 w-full overflow-hidden rounded-full bg-amber-100 border border-amber-200">
                  <div
                    className="h-full rounded-full bg-gradient-to-l from-emerald-500 to-amber-400 transition-all duration-300"
                    style={{ width: `${ramadanProgressPct}%` }}
                  />
                </div>

                {/* Add Program Item */}
                <form onSubmit={handleAddRamadanTask} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <input
                    type="text"
                    value={newRamadanTask}
                    onChange={(e) => setNewRamadanTask(e.target.value)}
                    placeholder="أضف فقرة لبرنامج رمضان (مثلاً: صلة رحم، درس ديني مع الأطفال...)"
                    className="sm:col-span-7 rounded-xl border-2 border-[#e9dec4] bg-white px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
                  />
                  <input
                    type="text"
                    value={newRamadanTime}
                    onChange={(e) => setNewRamadanTime(e.target.value)}
                    placeholder="الوقت (مثلاً: بعد العصر)"
                    className="sm:col-span-3 rounded-xl border-2 border-[#e9dec4] bg-white px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
                  />
                  <button
                    type="submit"
                    className="sm:col-span-2 toy-btn toy-btn-green text-xs py-2 px-3 rounded-xl justify-center"
                  >
                    <Plus className="h-4 w-4" /> إضافة
                  </button>
                </form>

                {/* Checklist */}
                <div className="space-y-2">
                  {ramadanProgram.map((item) => (
                    <div
                      key={item.id}
                      onClick={() => handleToggleRamadanTask(item.id)}
                      className={`flex items-center justify-between gap-3 rounded-2xl border p-3 text-xs font-bold transition cursor-pointer ${
                        item.done
                          ? 'border-emerald-200 bg-emerald-50/70 text-slate-400'
                          : 'border-amber-200/80 bg-white text-slate-800 hover:border-amber-400'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2 transition ${
                            item.done
                              ? 'border-emerald-600 bg-emerald-500 text-white'
                              : 'border-slate-300 bg-white'
                          }`}
                        >
                          {item.done && <Check className="h-4 w-4 stroke-[3]" />}
                        </div>
                        <div className="min-w-0">
                          <span className={item.done ? 'line-through' : 'font-black'}>
                            {item.title}
                          </span>
                          {item.timeLabel && (
                            <span className="mr-2 inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-black text-amber-800">
                              {item.timeLabel}
                            </span>
                          )}
                        </div>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteRamadanTask(item.id);
                        }}
                        className="p-1 text-slate-300 hover:text-red-500 transition"
                        title="حذف"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Automatic 30-Day Ramadan Tracker (No Manual Clicking) */}
              <div className="rounded-[26px] border-4 border-white bg-[#fffaf0] p-5 shadow-[0_0_0_1px_#e9dec4,0_8px_18px_rgba(120,95,40,0.1)] space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="font-display text-sm font-black text-[#1553b8] flex items-center gap-1.5">
                      <CalendarDays className="h-4 w-4 text-amber-600" />
                      متابعة أيام شهر رمضان تلقائياً ({autoCompletedRamadanCount} / 30 يوماً)
                    </h4>
                    <p className="text-[11px] font-bold text-slate-500 mt-0.5">
                      يتفعّل اليوم المنتهي تلقائياً حسب التاريخ الهجري وأذان المغرب — لا داعي للضغط اليدوي
                    </p>
                  </div>
                  <span
                    className={`rounded-full border px-2.5 py-1 text-[10px] font-black ${
                      isRamadanNow
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                        : 'border-amber-300 bg-amber-50 text-amber-900'
                    }`}
                  >
                    {isRamadanNow ? '⚡ تتبع تلقائي نشط الآن' : `⏳ يبدأ بعد ${daysUntilRamadan} يوم`}
                  </span>
                </div>

                {!isRamadanNow && (
                  <div className="rounded-2xl border-2 border-dashed border-amber-300 bg-amber-50/70 px-3.5 py-2.5 text-xs font-bold text-amber-950 flex flex-wrap items-center justify-between gap-2">
                    <span>
                      🌙 لم يدخل شهر رمضان المبارك بعد — سيبدأ العدّ وتفعيل الأيام المنتهية تلقائياً فور دخول 1 رمضان إن شاء الله.
                    </span>
                    <span className="text-[11px] font-black text-amber-800">
                      (يتبع إعداد تعديل التاريخ الهجري)
                    </span>
                  </div>
                )}

                {/* Automatic Progress Legend */}
                <div className="flex flex-wrap items-center gap-3 text-[10px] font-black text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                    انتهى تلقائياً
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                    اليوم الحالي
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-full bg-slate-200 border border-slate-300" />
                    قادم
                  </span>
                </div>

                <div className="grid grid-cols-6 sm:grid-cols-10 gap-2">
                  {Array.from({ length: 30 }, (_, idx) => idx + 1).map((day) => {
                    const status: 'completed' | 'today' | 'upcoming' = !isRamadanNow
                      ? 'upcoming'
                      : day < currentRamadanDay || (day === currentRamadanDay && hasMaghribPassedToday)
                      ? 'completed'
                      : day === currentRamadanDay
                      ? 'today'
                      : 'upcoming';

                    return (
                      <div
                        key={day}
                        title={
                          status === 'completed'
                            ? `اليوم ${day} من رمضان — انتهى تلقائياً`
                            : status === 'today'
                            ? `اليوم ${day} من رمضان — اليوم الحالي (يتفعّل تلقائياً بعد المغرب)`
                            : `اليوم ${day} من رمضان — قادم`
                        }
                        className={`flex flex-col items-center justify-center rounded-xl border-2 py-2 text-xs font-black select-none transition ${
                          status === 'completed'
                            ? 'border-emerald-500 bg-emerald-500 text-white shadow-xs'
                            : status === 'today'
                            ? 'border-amber-500 bg-gradient-to-b from-amber-100 to-amber-200 text-amber-950 shadow-sm ring-2 ring-amber-300/70'
                            : 'border-amber-200/70 bg-white/80 text-slate-400'
                        }`}
                      >
                        <span className="tabular-nums">{day}</span>
                        <span className="text-[9px] font-black">
                          {status === 'completed' ? '✓' : status === 'today' ? 'اليوم' : '🌙'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Ramadan Tab B: Ramadan Adhkar & Duas */}
          {ramadanTab === 'duas' && (
            <div className="rounded-[26px] border-4 border-white bg-[#fffaf0] p-5 shadow-[0_0_0_1px_#e9dec4,0_8px_18px_rgba(120,95,40,0.1)] space-y-3">
              <div className="flex items-center justify-between mb-1">
                <h4 className="font-display text-base font-black text-[#1553b8]">
                  أذكار وأدعية رمضان المباركة
                </h4>
                <span className="text-[11px] font-bold text-amber-800 bg-amber-100 px-2.5 py-0.5 rounded-full">
                  {ramadanDuasData.length} أدعية مأثورة
                </span>
              </div>

              {ramadanDuasData.map((dua, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl border-2 border-amber-200/80 bg-white p-4 shadow-2xs space-y-2 text-right"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-display text-sm font-black text-[#1553b8]">
                        {dua.title}
                      </span>
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-black text-amber-900">
                        {dua.occasion}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleCopyText(dua.text)}
                        className="flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-[10px] font-black text-slate-700 hover:bg-blue-100 hover:text-blue-800 transition"
                      >
                        <Copy className="h-3 w-3" /> نسخ
                      </button>
                      <button
                        onClick={() => handleSaveDuaToCustomAdhkar(dua.title, dua.text)}
                        className="rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[10px] font-black text-emerald-800 hover:bg-emerald-100 transition"
                      >
                        + حفظ في أذكاري
                      </button>
                    </div>
                  </div>
                  <p className="text-sm font-bold leading-loose text-slate-800">{dua.text}</p>
                </div>
              ))}
            </div>
          )}

          {/* Ramadan Tab C: Ramadan Tasbeeh */}
          {ramadanTab === 'tasbeeh' && (
            <div className="rounded-[26px] border-4 border-white bg-[#fffaf0] p-5 shadow-[0_0_0_1px_#e9dec4,0_8px_18px_rgba(120,95,40,0.1)] space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-display text-base font-black text-[#1553b8]">
                  التسابيح الرمضانية
                </h4>
                <span className="rounded-full bg-emerald-100 border border-emerald-200 px-3 py-1 text-xs font-black text-emerald-900 tabular-nums">
                  مجموع تسابيح رمضان: {totalRamadanTasbeeh}
                </span>
              </div>

              {/* Phrase selector */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {ramadanTasbeehList.map((item) => {
                  const count = ramadanTasbeehCounts[item.id] || 0;
                  const isSelected = item.id === activeRamadanTasbeeh.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => setSelectedRamadanTasbeehId(item.id)}
                      className={`flex items-center justify-between gap-2 rounded-2xl border-2 p-3 text-right text-xs font-black transition ${
                        isSelected
                          ? 'border-amber-500 bg-amber-50 text-amber-950 shadow-xs'
                          : 'border-[#e9dec4] bg-white text-slate-700 hover:border-amber-300'
                      }`}
                    >
                      <span className="leading-relaxed">{item.text}</span>
                      <span className="shrink-0 rounded-xl bg-white border border-amber-200 px-2.5 py-1 text-[11px] font-black text-[#1553b8] tabular-nums">
                        {count}/{item.target}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Interactive Counter */}
              <div className="py-4 flex flex-col items-center justify-center text-center space-y-4">
                <p className="max-w-md rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm font-black text-amber-950 leading-relaxed">
                  {activeRamadanTasbeeh.text}
                </p>

                <button
                  onClick={handleRamadanTasbeehTap}
                  className="group relative flex h-44 w-44 flex-col items-center justify-center rounded-full bg-gradient-to-b from-amber-400 via-amber-500 to-orange-500 font-display text-white shadow-[0_0_0_8px_#fff,0_10px_0_#b45309,0_20px_35px_rgba(217,119,6,0.35)] transition active:translate-y-2 active:shadow-[0_0_0_8px_#fff,0_4px_0_#b45309] select-none cursor-pointer"
                >
                  <span className="text-5xl font-black tabular-nums">
                    {currentRamadanTasbeehCount}
                  </span>
                  <span className="text-xs font-bold text-amber-100 mt-1 tabular-nums">
                    الهدف: {activeRamadanTasbeeh.target}
                  </span>
                </button>

                <button
                  onClick={handleResetRamadanTasbeeh}
                  className="toy-btn toy-btn-secondary text-xs py-2 px-4"
                >
                  تصفير عدّاد هذا التسبيح
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 2. Prayer Times Sub-tab — Bold, Wider & Fuller Rows */}
      {subTab === 'prayer' && (
        <div className="rounded-[22px] border-3 border-white bg-[#fffaf0] p-1.5 sm:p-3 shadow-[0_0_0_1px_#e9dec4,0_8px_18px_rgba(120,95,40,0.1)] space-y-1.5">
          {/* Compact Top Bar: City Selector + Date + Settings & Refresh */}
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 min-w-0">
                <MapPin className="h-4 w-4 text-[#1f6fe0] shrink-0" />
                <select
                  aria-label="اختيار المدينة"
                  value={selectedCityKey}
                  onChange={(e) => handleCityChange(e.target.value)}
                  className="bg-transparent font-display text-xl sm:text-2xl font-black leading-none text-[#1553b8] outline-none cursor-pointer truncate max-w-[165px]"
                >
                  {Object.entries(cityCoords).map(([key, c]) => (
                    <option key={key} value={key}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <p className="text-[13px] sm:text-sm font-extrabold text-[#475569] truncate leading-snug mt-0.5">
                {viewedGregorianLabel} · <span className="text-[#1553b8]">{hijriDateLabel}</span>
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowPrayerSettingsPanel(!showPrayerSettingsPanel)}
                className={`flex h-9 items-center justify-center gap-1 rounded-xl border-2 px-2.5 text-xs font-black whitespace-nowrap transition ${
                  showPrayerSettingsPanel
                    ? 'border-[#1f6fe0] bg-blue-50 text-[#1553b8]'
                    : 'border-[#e9dec4] bg-white text-slate-700 hover:border-blue-300'
                }`}
              >
                <SlidersHorizontal className="h-4 w-4 shrink-0" />
                <span>إعدادات</span>
              </button>

              <button
                type="button"
                onClick={() => fetchPrayerTimes(prayerSettings, prayerDayOffset, selectedCityKey)}
                title="تحديث أوقات الصلاة"
                aria-label="تحديث أوقات الصلاة"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-blue-200 bg-white text-blue-600 hover:bg-blue-50 transition"
              >
                <RefreshCw className={`h-4 w-4 ${prayerLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {/* Expandable Prayer Calculation Settings Panel */}
          {showPrayerSettingsPanel && (
            <div className="rounded-2xl border-2 border-blue-200 bg-white p-4 shadow-sm space-y-4 text-right">
              <div className="flex items-center justify-between border-b border-blue-100 pb-2">
                <h4 className="text-sm font-black text-[#1553b8] flex items-center gap-1.5">
                  <SlidersHorizontal className="h-4 w-4 text-blue-600" />
                  إعدادات حساب أوقات الصلاة والتاريخ الهجري
                </h4>
                <button
                  type="button"
                  onClick={handleResetPrayerSettings}
                  className="text-[11px] font-black text-rose-600 hover:underline"
                >
                  إعادة للافتراضي
                </button>
              </div>

              {/* 1. Calculation Method */}
              <div className="space-y-1">
                <label className="block text-xs font-black text-slate-700">
                  1. طريقة الحساب المعتمدة
                </label>
                <select
                  value={prayerSettings.method}
                  onChange={(e) =>
                    updatePrayerSettings((prev) => ({ ...prev, method: Number(e.target.value) }))
                  }
                  className="w-full rounded-xl border-2 border-[#e9dec4] bg-[#fffdfa] px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
                >
                  {PRAYER_CALCULATION_METHODS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.desc})
                    </option>
                  ))}
                </select>
              </div>

              {/* 2. Asr Juristic Method */}
              <div className="space-y-1.5">
                <label className="block text-xs font-black text-slate-700">
                  2. مذهب حساب صلاة العصر
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => updatePrayerSettings((prev) => ({ ...prev, asrSchool: 0 }))}
                    className={`rounded-xl border-2 p-2.5 text-xs font-black transition ${
                      prayerSettings.asrSchool === 0
                        ? 'border-[#1f6fe0] bg-blue-50 text-[#1553b8]'
                        : 'border-[#e9dec4] bg-white text-slate-600'
                    }`}
                  >
                    الجمهور (الشافعي، المالكي، الحنبلي)
                  </button>
                  <button
                    type="button"
                    onClick={() => updatePrayerSettings((prev) => ({ ...prev, asrSchool: 1 }))}
                    className={`rounded-xl border-2 p-2.5 text-xs font-black transition ${
                      prayerSettings.asrSchool === 1
                        ? 'border-[#1f6fe0] bg-blue-50 text-[#1553b8]'
                        : 'border-[#e9dec4] bg-white text-slate-600'
                    }`}
                  >
                    المذهب الحنفي
                  </button>
                </div>
              </div>

              {/* 3. Last Third of the Night Calculation */}
              <div className="space-y-1.5">
                <label className="block text-xs font-black text-slate-700">
                  3. طريقة حساب الثلث الأخير من الليل
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {[
                    { id: 'maghrib_to_fajr', label: 'من المغرب إلى الفجر (الأرجح)' },
                    { id: 'isha_to_fajr', label: 'من العشاء إلى الفجر' },
                    { id: 'sunset_to_sunrise', label: 'من الغروب إلى الشروق' }
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        updatePrayerSettings((prev) => ({
                          ...prev,
                          lastThirdMethod: opt.id as LastThirdMethod
                        }))
                      }
                      className={`rounded-xl border-2 p-2 text-[11px] font-black transition ${
                        prayerSettings.lastThirdMethod === opt.id
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-900'
                          : 'border-[#e9dec4] bg-white text-slate-600'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 4. Manual Prayer Time Offsets */}
              <div className="space-y-2">
                <label className="block text-xs font-black text-slate-700">
                  4. إزاحة أوقات الصلاة يدوياً (بالدقائق ±)
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {(
                    [
                      { key: 'Fajr', label: 'الفجر' },
                      { key: 'Sunrise', label: 'الشروق' },
                      { key: 'Dhuhr', label: 'الظهر' },
                      { key: 'Asr', label: 'العصر' },
                      { key: 'Maghrib', label: 'المغرب' },
                      { key: 'Isha', label: 'العشاء' }
                    ] as Array<{ key: PrayerKey; label: string }>
                  ).map((p) => {
                    const val = prayerSettings.offsets[p.key];
                    return (
                      <div
                        key={p.key}
                        className="flex items-center justify-between rounded-xl border border-[#e9dec4] bg-[#fffdfa] px-2.5 py-2"
                      >
                        <span className="text-xs font-black text-slate-700">{p.label}</span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleAdjustOffset(p.key, -1)}
                            className="flex h-6 w-6 items-center justify-center rounded-lg bg-slate-200 text-xs font-black text-slate-700 hover:bg-slate-300"
                          >
                            -
                          </button>
                          <span className="w-9 text-center text-xs font-black text-[#1553b8] tabular-nums">
                            {val > 0 ? `+${val}` : val}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleAdjustOffset(p.key, 1)}
                            className="flex h-6 w-6 items-center justify-center rounded-lg bg-blue-100 text-xs font-black text-blue-800 hover:bg-blue-200"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 5. Hijri Date Adjustment */}
              <div className="space-y-1.5">
                <label className="block text-xs font-black text-slate-700">
                  5. تعديل التاريخ الهجري (أيام)
                </label>
                <div className="grid grid-cols-5 gap-1.5">
                  {[-2, -1, 0, 1, 2].map((adj) => (
                    <button
                      key={adj}
                      type="button"
                      onClick={() =>
                        updatePrayerSettings((prev) => ({ ...prev, hijriAdjustment: adj }))
                      }
                      className={`rounded-xl border-2 py-2 text-xs font-black transition tabular-nums ${
                        prayerSettings.hijriAdjustment === adj
                          ? 'border-amber-500 bg-amber-100 text-amber-950'
                          : 'border-[#e9dec4] bg-white text-slate-600'
                      }`}
                    >
                      {adj === 0 ? 'تلقائي (0)' : adj > 0 ? `+${adj} يوم` : `${adj} يوم`}
                    </button>
                  ))}
                </div>
              </div>

              <p className="text-[11px] font-bold text-slate-400 pt-1">{prayerLocationText}</p>
            </div>
          )}

          {/* Live Hero Countdown + Analog Clock Card */}
          <div className="rounded-[18px] border border-[#c8dcf6] bg-gradient-to-l from-[#e7f1ff] via-[#f2f7ff] to-[#e2f5f1] px-3 py-2">
            <div className="flex items-center justify-between gap-2.5">
              {/* Right: Giant Next Prayer Countdown */}
              <div className="min-w-0 flex-1 text-right">
                <div className="text-base sm:text-lg font-black text-[#1d5ec4] leading-tight">
                  {prayerDayOffset === 0
                    ? `${livePrayerStats.nextName} بعد`
                    : `مواقيت ${viewedShortDayLabel}`}
                </div>
                <div
                  dir="ltr"
                  className="mt-0.5 font-display text-[42px] sm:text-[50px] font-black leading-[0.95] tracking-tight text-[#0d2d62] tabular-nums inline-block"
                >
                  {livePrayerStats.countdown}
                </div>
                <div className="mt-1.5 flex items-center gap-1.5 text-sm sm:text-base font-extrabold text-[#1e3a6e]">
                  <span>الأذان</span>
                  <span className="font-display text-base sm:text-lg font-black text-[#0f3470] tabular-nums" dir="ltr">
                    {formatDisplayTime(livePrayerStats.nextTime, { timeFormat, numeralStyle })}
                  </span>
                </div>
              </div>

              {/* Left: Crisp Live SVG Analog Clock + Large Digital Clock */}
              <div className="flex flex-col items-center shrink-0">
                <svg
                  viewBox="0 0 100 100"
                  className="h-[88px] w-[88px] sm:h-[102px] sm:w-[102px] drop-shadow-2xs"
                  aria-label="الساعة الحالية"
                >
                  <circle
                    cx="50"
                    cy="50"
                    r="46"
                    fill="#ffffff"
                    stroke="#b9d2f4"
                    strokeWidth="3"
                  />
                  {Array.from({ length: 12 }).map((_, i) => {
                    const deg = i * 30;
                    const isQuarter = i % 3 === 0;
                    return (
                      <line
                        key={i}
                        x1="50"
                        y1={isQuarter ? 7 : 9}
                        x2="50"
                        y2={isQuarter ? 15 : 14}
                        stroke={isQuarter ? '#1553b8' : '#94a3b8'}
                        strokeWidth={isQuarter ? 2.6 : 1.5}
                        strokeLinecap="round"
                        transform={`rotate(${deg} 50 50)`}
                      />
                    );
                  })}
                  {[12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((num, idx) => {
                    const angleRad = ((idx * 30 - 90) * Math.PI) / 180;
                    const x = 50 + 31 * Math.cos(angleRad);
                    const y = 50 + 31 * Math.sin(angleRad) + 3.2;
                    return (
                      <text
                        key={num}
                        x={x}
                        y={y}
                        textAnchor="middle"
                        fontSize={num % 3 === 0 ? '9.5' : '7.5'}
                        fontWeight={num % 3 === 0 ? '900' : '700'}
                        fill={num % 3 === 0 ? '#0f3470' : '#475569'}
                      >
                        {num}
                      </text>
                    );
                  })}
                  {/* Hour hand */}
                  <line
                    x1="50"
                    y1="50"
                    x2="50"
                    y2="27"
                    stroke="#0d2d62"
                    strokeWidth="3.8"
                    strokeLinecap="round"
                    transform={`rotate(${hourAngle} 50 50)`}
                  />
                  {/* Minute hand */}
                  <line
                    x1="50"
                    y1="50"
                    x2="50"
                    y2="18"
                    stroke="#1f6fe0"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                    transform={`rotate(${minuteAngle} 50 50)`}
                  />
                  {/* Second hand */}
                  <line
                    x1="50"
                    y1="56"
                    x2="50"
                    y2="15"
                    stroke="#0d9488"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                    transform={`rotate(${secondAngle} 50 50)`}
                  />
                  <circle cx="50" cy="50" r="3.2" fill="#0d2d62" />
                </svg>
                <span
                  dir="ltr"
                  className="mt-1 text-sm sm:text-base font-black text-[#0f3470] tabular-nums leading-none"
                >
                  {liveDigitalClock}
                </span>
              </div>
            </div>

            {/* Elapsed Time Progress Strip */}
            <div className="mt-1.5 flex items-center gap-2">
              <span className="text-xs font-black text-[#3b5b8c] tabular-nums leading-none" dir="ltr">
                {splitTimeDisplay(livePrayerStats.prevTime, timeFormat, numeralStyle).digits}
              </span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#c9dcf7]">
                <div
                  className="h-full rounded-full bg-gradient-to-l from-[#1f6fe0] to-[#14a3a3] transition-all duration-500"
                  style={{ width: `${livePrayerStats.progressPct}%` }}
                />
              </div>
              <span className="text-xs font-black text-[#1553b8] tabular-nums leading-none" dir="ltr">
                {splitTimeDisplay(livePrayerStats.nextTime, timeFormat, numeralStyle).digits}
              </span>
            </div>
          </div>

          {/* Day Navigation Strip (< اليوم >) */}
          <div className="flex items-center justify-between px-1">
            <button
              type="button"
              onClick={() => setPrayerDayOffset((d) => d - 1)}
              aria-label="اليوم السابق"
              className="flex h-7 w-9 items-center justify-center rounded-lg text-[#1553b8] hover:bg-blue-50 active:scale-95 transition"
            >
              <ChevronRight className="h-5 w-5 stroke-[2.5]" />
            </button>

            <button
              type="button"
              onClick={() => prayerDayOffset !== 0 && setPrayerDayOffset(0)}
              className={`text-sm sm:text-base font-black leading-none transition ${
                prayerDayOffset === 0
                  ? 'text-[#1e293b] cursor-default'
                  : 'text-[#1f6fe0] hover:underline'
              }`}
            >
              {prayerDayOffset === 0 ? 'اليوم' : `${viewedShortDayLabel} · العودة لليوم`}
            </button>

            <button
              type="button"
              onClick={() => setPrayerDayOffset((d) => d + 1)}
              aria-label="اليوم التالي"
              className="flex h-7 w-9 items-center justify-center rounded-lg text-[#1553b8] hover:bg-blue-50 active:scale-95 transition"
            >
              <ChevronLeft className="h-5 w-5 stroke-[2.5]" />
            </button>
          </div>

          {/* All 6 Prayer Times — Wider, Fuller, High-Clarity Interactive Rows */}
          <div className="space-y-2">
            {prayerTimes.map((p) => {
              const isNext = prayerDayOffset === 0 && livePrayerStats.nextKey === p.key;
              const cfg = prayerAlertConfigs[p.key];
              const isAlertOn = cfg.mode !== 'silent';
              const isVibrateOnly = cfg.mode === 'vibrate';
              const timeParts = splitTimeDisplay(p.time, timeFormat, numeralStyle);
              const isSunrise = p.key === 'Sunrise';
              const activeToneLabel =
                ADHAN_TONE_OPTIONS.find((t) => t.id === cfg.tone)?.label || 'أذان مكة المكرمة';

              return (
                <div
                  key={p.key}
                  role="button"
                  tabIndex={0}
                  onClick={() => setActivePrayerModalKey(p.key)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setActivePrayerModalKey(p.key);
                    }
                  }}
                  title={`اضغط لتعديل وقت وتنبيه ${p.name}`}
                  className={`flex h-[62px] sm:h-[68px] w-full cursor-pointer items-center justify-between rounded-[18px] border-2 px-4 sm:px-5 transition hover:border-[#1f6fe0]/70 active:scale-[0.99] ${
                    isNext
                      ? 'border-[#1f6fe0] bg-gradient-to-l from-[#d6e9ff] via-[#eaf3ff] to-[#def4ef] text-[#0d2d62] shadow-[0_2px_8px_rgba(31,111,224,0.16)]'
                      : 'border-[#e5d9be] bg-white text-[#1e293b]'
                  }`}
                >
                  {/* Right: Huge Clear Prayer Name + Subtle Offset / Mode Cue */}
                  <div className="flex flex-col justify-center min-w-0">
                    <div className="flex items-baseline gap-2 min-w-0">
                      <span className="font-display text-[28px] sm:text-[32px] font-black leading-none tracking-tight">
                        {p.name}
                      </span>
                      {p.offset !== 0 && (
                        <span className="text-xs font-black text-amber-700 tabular-nums">
                          ({p.offset > 0 ? `+${p.offset}` : p.offset} د)
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Left: Huge Tabular Time + Mode-Aware Alert Toggle */}
                  <div className="flex items-center gap-3 sm:gap-4 shrink-0">
                    <div
                      dir="ltr"
                      className={`flex items-baseline gap-1 font-display leading-none tabular-nums ${
                        isNext ? 'text-[#0d2d62]' : 'text-[#0f3470]'
                      }`}
                    >
                      <span className="text-[30px] sm:text-[34px] font-black tracking-tight">
                        {timeParts.digits}
                      </span>
                      {timeParts.period && (
                        <span className="text-sm sm:text-base font-extrabold opacity-75">
                          {timeParts.period}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleTogglePrayerRowAlert(p.key, p.name);
                      }}
                      aria-label={isAlertOn ? `كتم تنبيه ${p.name}` : `تفعيل تنبيه ${p.name}`}
                      title={
                        isAlertOn
                          ? isVibrateOnly
                            ? `تنبيه ${p.name}: اهتزاز فقط`
                            : `تنبيه ${p.name}: ${activeToneLabel}`
                          : `تنبيه ${p.name} مكتوم`
                      }
                      className={`flex h-10 w-10 -ml-1.5 items-center justify-center rounded-xl transition active:scale-95 ${
                        isAlertOn
                          ? isVibrateOnly
                            ? 'text-amber-600 hover:bg-amber-50'
                            : isNext
                            ? 'text-[#1553b8] hover:bg-white/60'
                            : 'text-[#14a3a3] hover:bg-teal-50'
                          : 'text-slate-300 hover:bg-slate-100 hover:text-slate-500'
                      }`}
                    >
                      {!isAlertOn ? (
                        isSunrise ? (
                          <BellOff className="h-6 w-6" />
                        ) : (
                          <VolumeX className="h-6 w-6" />
                        )
                      ) : isVibrateOnly ? (
                        <Vibrate className="h-6 w-6" />
                      ) : isSunrise ? (
                        <Bell className="h-6 w-6" />
                      ) : (
                        <Volume2 className="h-6 w-6" />
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Compact Night Footer Strip (منتصف الليل | الثلث الأخير) */}
          <div className="grid grid-cols-2 divide-x divide-x-reverse divide-[#e2d5b7] rounded-[14px] border border-[#e5d9be] bg-[#f8f1df]/90 py-1.5 px-2 text-center">
            <div className="flex items-center justify-center gap-1.5 px-1">
              <span className="text-sm sm:text-base font-extrabold text-[#334155]">منتصف الليل</span>
              <span
                dir="ltr"
                className="font-display text-lg sm:text-xl font-black text-[#0f3470] tabular-nums"
              >
                {splitTimeDisplay(nightTimes.midnight, timeFormat, numeralStyle).digits}
              </span>
            </div>

            <div className="flex items-center justify-center gap-1.5 px-1">
              <span className="text-sm sm:text-base font-extrabold text-[#334155]">الثلث الأخير</span>
              <span
                dir="ltr"
                className="font-display text-lg sm:text-xl font-black text-[#0f3470] tabular-nums"
              >
                {splitTimeDisplay(nightTimes.lastThird, timeFormat, numeralStyle).digits}
              </span>
            </div>
          </div>

          {/* Per-Prayer Time & Alert Settings Card Modal */}
          {activePrayerModalKey && (() => {
            const selectedPrayer = prayerTimes.find((item) => item.key === activePrayerModalKey);
            if (!selectedPrayer) return null;
            const cfg = prayerAlertConfigs[activePrayerModalKey];
            const offsetVal = prayerSettings.offsets[activePrayerModalKey];
            const hasSound = cfg.mode === 'sound_vibrate' || cfg.mode === 'sound';
            const hasVibrate = cfg.mode === 'sound_vibrate' || cfg.mode === 'vibrate';
            const displayTime = formatDisplayTime(selectedPrayer.time, { timeFormat, numeralStyle });

            const alertModeOptions: Array<{
              id: PrayerAlertMode;
              label: string;
              desc: string;
              icon: React.ReactNode;
            }> = [
              {
                id: 'sound_vibrate',
                label: 'اهتزاز مع نغمة',
                desc: 'أذان وصوت + اهتزاز',
                icon: <Volume2 className="h-4 w-4" />
              },
              {
                id: 'sound',
                label: 'نغمة فقط',
                desc: 'صوت الأذان بدون اهتزاز',
                icon: <Music className="h-4 w-4" />
              },
              {
                id: 'vibrate',
                label: 'اهتزاز فقط',
                desc: 'تنبيه بالاهتزاز صامت',
                icon: <Vibrate className="h-4 w-4" />
              },
              {
                id: 'silent',
                label: 'إيقاف التنبيه',
                desc: 'كتم هذه الصلاة',
                icon: <VolumeX className="h-4 w-4" />
              }
            ];

            return (
              <div
                className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/55 p-0 sm:p-4 backdrop-blur-[2px] animate-fade-in"
                onClick={() => {
                  stopPreviewAudio();
                  setActivePrayerModalKey(null);
                }}
              >
                <div
                  className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-[28px] sm:rounded-[28px] border-t-4 sm:border-4 border-white bg-[#fffdf8] p-4 sm:p-5 shadow-2xl text-right space-y-4"
                  onClick={(e) => e.stopPropagation()}
                >
                  {/* Modal Header: Prayer Name + Live Time */}
                  <div className="flex items-center justify-between gap-3 border-b border-amber-200/80 pb-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-b from-[#4a9aff] to-[#1f6fe0] text-2xl shadow-sm">
                        {selectedPrayer.icon}
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-display text-xl font-black text-[#1553b8] leading-tight">
                          {selectedPrayer.key === 'Sunrise'
                            ? `وقت ${selectedPrayer.name}`
                            : `صلاة ${selectedPrayer.name}`}
                        </h3>
                        <div className="mt-0.5 flex items-center gap-2">
                          <span
                            dir="ltr"
                            className="font-display text-lg font-black text-[#0d2d62] tabular-nums"
                          >
                            {displayTime}
                          </span>
                          {offsetVal !== 0 && (
                            <span className="rounded-lg bg-amber-100 px-2 py-0.5 text-[11px] font-black text-amber-800 tabular-nums">
                              {offsetVal > 0 ? `+${offsetVal}` : offsetVal} دقيقة
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        stopPreviewAudio();
                        setActivePrayerModalKey(null);
                      }}
                      aria-label="إغلاق"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-100 text-slate-700 hover:bg-amber-200 transition"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>

                  {/* 1. Time Offset Adjustment */}
                  <div className="rounded-2xl border-2 border-[#e9dec4] bg-white p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-black text-slate-800 flex items-center gap-1.5">
                        <Clock className="h-4 w-4 text-[#1f6fe0]" />
                        تعديل وقت {selectedPrayer.name}
                      </span>
                      {offsetVal !== 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            updatePrayerSettings((prev) => ({
                              ...prev,
                              offsets: { ...prev.offsets, [activePrayerModalKey]: 0 }
                            }))
                          }
                          className="text-xs font-black text-[#1f6fe0] hover:underline"
                        >
                          إعادة للأصل
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-5 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleAdjustOffset(activePrayerModalKey, -5)}
                        className="rounded-xl border-2 border-slate-200 bg-slate-50 py-2 text-xs font-black text-slate-700 hover:bg-slate-100 active:scale-95 transition tabular-nums"
                      >
                        -5 د
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAdjustOffset(activePrayerModalKey, -1)}
                        className="rounded-xl border-2 border-slate-200 bg-slate-50 py-2 text-xs font-black text-slate-700 hover:bg-slate-100 active:scale-95 transition tabular-nums"
                      >
                        -1 د
                      </button>
                      <div className="rounded-xl border-2 border-blue-200 bg-blue-50/70 py-2 text-center text-xs font-black text-[#1553b8] tabular-nums">
                        {offsetVal === 0
                          ? 'أصلي'
                          : offsetVal > 0
                          ? `+${offsetVal} د`
                          : `${offsetVal} د`}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleAdjustOffset(activePrayerModalKey, 1)}
                        className="rounded-xl border-2 border-blue-200 bg-blue-50 py-2 text-xs font-black text-[#1553b8] hover:bg-blue-100 active:scale-95 transition tabular-nums"
                      >
                        +1 د
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAdjustOffset(activePrayerModalKey, 5)}
                        className="rounded-xl border-2 border-blue-200 bg-blue-50 py-2 text-xs font-black text-[#1553b8] hover:bg-blue-100 active:scale-95 transition tabular-nums"
                      >
                        +5 د
                      </button>
                    </div>
                  </div>

                  {/* 2. Alert Mode Selection */}
                  <div className="rounded-2xl border-2 border-[#e9dec4] bg-white p-3.5 space-y-2.5">
                    <span className="text-sm font-black text-slate-800 flex items-center gap-1.5">
                      <Bell className="h-4 w-4 text-teal-600" />
                      التنبيه وطريقة التنبيه
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      {alertModeOptions.map((opt) => {
                        const active = cfg.mode === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              updatePrayerAlertConfig(activePrayerModalKey, (prev) => ({
                                ...prev,
                                mode: opt.id,
                                lastActiveMode:
                                  opt.id === 'silent' ? prev.lastActiveMode : opt.id
                              }));
                              if (opt.id === 'vibrate' && navigator.vibrate) {
                                navigator.vibrate([160, 80, 160]);
                              }
                            }}
                            className={`flex flex-col items-start gap-0.5 rounded-xl border-2 p-2.5 text-right transition active:scale-[0.98] ${
                              active
                                ? opt.id === 'silent'
                                  ? 'border-rose-400 bg-rose-50 text-rose-800'
                                  : 'border-[#1f6fe0] bg-blue-50 text-[#1553b8]'
                                : 'border-[#efe5cf] bg-[#fffdfa] text-slate-700 hover:border-blue-200'
                            }`}
                          >
                            <div className="flex w-full items-center justify-between gap-1">
                              <span className="flex items-center gap-1.5 text-xs font-black">
                                {opt.icon}
                                <span>{opt.label}</span>
                              </span>
                              {active && <Check className="h-4 w-4 shrink-0" />}
                            </div>
                            <span className="text-[11px] font-bold opacity-75">{opt.desc}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 3. Adhan Tone Picker */}
                  <div
                    className={`rounded-2xl border-2 border-[#e9dec4] bg-white p-3.5 space-y-2.5 transition ${
                      !hasSound ? 'opacity-55' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-black text-slate-800 flex items-center gap-1.5">
                        <Music className="h-4 w-4 text-purple-600" />
                        نغمة الأذان والتنبيه
                      </span>
                      {!hasSound && (
                        <span className="text-[11px] font-bold text-slate-500">
                          فعّل النغمة لاختيار صوت
                        </span>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      {ADHAN_TONE_OPTIONS.map((tone) => {
                        const selected = cfg.tone === tone.id;
                        return (
                          <div
                            key={tone.id}
                            onClick={() => {
                              updatePrayerAlertConfig(activePrayerModalKey, (prev) => ({
                                ...prev,
                                tone: tone.id,
                                mode:
                                  prev.mode === 'silent' || prev.mode === 'vibrate'
                                    ? 'sound_vibrate'
                                    : prev.mode,
                                lastActiveMode:
                                  prev.mode === 'sound' ? 'sound' : 'sound_vibrate'
                              }));
                            }}
                            className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border-2 px-3 py-2 transition ${
                              selected
                                ? 'border-emerald-400 bg-emerald-50/70'
                                : 'border-[#efe5cf] bg-[#fffdfa] hover:border-blue-200'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <div
                                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                                  selected
                                    ? 'border-emerald-600 bg-emerald-600 text-white'
                                    : 'border-slate-300 bg-white'
                                }`}
                              >
                                {selected && <Check className="h-3 w-3 stroke-[3]" />}
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs font-black text-slate-800 truncate">
                                  {tone.label}
                                </div>
                                <div className="text-[11px] font-bold text-slate-500 truncate">
                                  {tone.subtitle}
                                </div>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                playTonePreview(tone.id, Math.max(20, cfg.volume), {
                                  playSound: true,
                                  vibrate: hasVibrate
                                });
                              }}
                              aria-label={`تجربة ${tone.label}`}
                              title={`تجربة ${tone.label}`}
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-blue-200 bg-white text-[#1f6fe0] hover:bg-blue-50 active:scale-95 transition"
                            >
                              <Play className="h-3.5 w-3.5 fill-current" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* 4. Volume Slider + Live Test */}
                  <div
                    className={`rounded-2xl border-2 border-[#e9dec4] bg-white p-3.5 space-y-3 transition ${
                      !hasSound ? 'opacity-55' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-black text-slate-800 flex items-center gap-1.5">
                        <Volume2 className="h-4 w-4 text-[#1f6fe0]" />
                        مستوى الصوت
                      </span>
                      <span
                        dir="ltr"
                        className="rounded-lg bg-blue-50 px-2.5 py-0.5 text-xs font-black text-[#1553b8] tabular-nums"
                      >
                        {convertDigits(String(cfg.volume), numeralStyle)}%
                      </span>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <Volume1 className="h-4 w-4 text-slate-400 shrink-0" />
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        disabled={!hasSound}
                        value={cfg.volume}
                        onChange={(e) => {
                          const nextVol = Number(e.target.value);
                          updatePrayerAlertConfig(activePrayerModalKey, (prev) => ({
                            ...prev,
                            volume: nextVol
                          }));
                        }}
                        className="h-2.5 flex-1 cursor-pointer accent-[#1f6fe0]"
                      />
                      <Volume2 className="h-5 w-5 text-[#1f6fe0] shrink-0" />
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={cfg.mode === 'silent'}
                        onClick={() => {
                          playTonePreview(cfg.tone, cfg.volume, {
                            playSound: hasSound,
                            vibrate: hasVibrate
                          });
                          const toneName =
                            ADHAN_TONE_OPTIONS.find((t) => t.id === cfg.tone)?.label || 'التنبيه';
                          onShowToast(
                            hasSound && hasVibrate
                              ? `🔔 تجربة ${toneName} مع الاهتزاز (${cfg.volume}%)`
                              : hasSound
                              ? `🔔 تجربة ${toneName} (${cfg.volume}%)`
                              : '📳 تجربة الاهتزاز فقط'
                          );
                        }}
                        className="flex-1 flex items-center justify-center gap-1.5 rounded-xl border-2 border-emerald-300 bg-emerald-50 py-2 text-xs font-black text-emerald-800 hover:bg-emerald-100 disabled:opacity-50 active:scale-95 transition"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        <span>تجربة تنبيه {selectedPrayer.name} الآن</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => stopPreviewAudio()}
                        className="rounded-xl border-2 border-rose-200 bg-rose-50 px-3 py-2 text-xs font-black text-rose-700 hover:bg-rose-100 active:scale-95 transition"
                      >
                        إيقاف
                      </button>
                    </div>
                  </div>

                  {/* Footer Actions */}
                  <div className="space-y-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleApplyToneAndVolumeToAll(activePrayerModalKey)}
                      className="w-full rounded-xl border-2 border-[#e9dec4] bg-white py-2 text-xs font-black text-slate-700 hover:bg-amber-50 transition"
                    >
                      تطبيق النغمة وطريقة التنبيه والصوت على باقي الصلوات
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        stopPreviewAudio();
                        setActivePrayerModalKey(null);
                        onShowToast(`تم حفظ إعدادات وقت ${selectedPrayer.name} ✓`);
                      }}
                      className="toy-btn toy-btn-blue w-full justify-center py-2.5 text-sm"
                    >
                      تم وحفظ ✓
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* 3. Qibla Sub-tab */}
      {subTab === 'qibla' && (
        <div className="rounded-[26px] border-4 border-white bg-[#fffaf0] p-6 shadow-[0_0_0_1px_#e9dec4,0_8px_18px_rgba(120,95,40,0.1)] text-center">
          <h3 className="font-display text-lg font-black text-[#1553b8] mb-4 flex items-center justify-center gap-2">
            <Compass className="h-5 w-5 text-teal-600" />
            بوصلة اتجاه القبلة المشرفة
          </h3>

          <div className="relative mx-auto my-6 flex h-64 w-64 items-center justify-center rounded-full border-8 border-white bg-gradient-to-b from-white to-[#f3ead6] shadow-[0_12px_30px_rgba(0,0,0,0.12),inset_0_2px_4px_rgba(0,0,0,0.05)]">
            <span className="absolute top-2 text-xs font-black text-red-600 font-display">ش</span>
            <span className="absolute bottom-2 text-xs font-black text-slate-700 font-display">ج</span>
            <span className="absolute right-3 text-xs font-black text-slate-700 font-display">ق</span>
            <span className="absolute left-3 text-xs font-black text-slate-700 font-display">غ</span>

            <div
              className="absolute h-44 w-1.5 rounded-full bg-gradient-to-t from-emerald-600 to-emerald-400 shadow-md transition-transform duration-700"
              style={{
                transform: `rotate(${qiblaDegree}deg)`
              }}
            >
              <div className="absolute -top-6 left-1/2 -translate-x-1/2 text-2xl">🕋</div>
            </div>

            <div className="h-4 w-4 rounded-full bg-slate-800 ring-4 ring-white z-10" />
          </div>

          <div className="mt-4 rounded-2xl bg-amber-50 p-4 border border-amber-200/80 max-w-sm mx-auto">
            <b className="block text-base font-black text-[#1553b8]">
              زاوية القبلة: {qiblaDegree}° درجة
            </b>
            <span className="text-xs text-slate-600 font-bold">
              باتجاه مكة المكرمة (الكعبة المشرفة) حسب مدينتك المختارة
            </span>
          </div>
        </div>
      )}

      {/* 4. Adhkar & Digital Tasbeeh Sub-tab (with Add Custom Adhkar support) */}
      {subTab === 'adhkar' && (
        <div className="rounded-[26px] border-4 border-white bg-[#fffaf0] p-5 shadow-[0_0_0_1px_#e9dec4,0_8px_18px_rgba(120,95,40,0.1)] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              {[
                { id: 'morning', label: 'أذكار الصباح ☀️' },
                { id: 'evening', label: 'أذكار المساء 🌙' },
                { id: 'sleep', label: 'أذكار النوم 🛏️' },
                { id: 'custom', label: `أذكاري الخاصة 🤍 (${customAdhkar.filter((d) => d.category === 'custom').length})` },
                { id: 'counter', label: 'عدّاد التسبيح 📿' }
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setAdhkarCategory(tab.id as typeof adhkarCategory)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-black transition ${
                    adhkarCategory === tab.id
                      ? 'bg-[#1f6fe0] text-white shadow-sm'
                      : 'bg-white text-slate-700 border border-[#e9dec4] hover:bg-slate-50'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {adhkarCategory !== 'counter' && (
              <div className="flex items-center gap-2">
                {allDisplayedAdhkar.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setFocusViewer({ mode: 'adhkar', index: 0 })}
                    className="toy-btn toy-btn-blue text-xs py-2 px-3.5 rounded-xl"
                  >
                    <Eye className="h-4 w-4" />
                    <span>عرض</span>
                  </button>
                )}
                <button
                  onClick={() => {
                    setNewDhikrCategory(adhkarCategory);
                    setShowAddDhikrForm(!showAddDhikrForm);
                  }}
                  className="toy-btn toy-btn-green text-xs py-2 px-3.5 rounded-xl"
                >
                  <Plus className="h-4 w-4" />
                  <span>{showAddDhikrForm ? 'إغلاق' : 'إضافة ذكر جديد'}</span>
                </button>
              </div>
            )}
          </div>

          {/* Add Custom Dhikr Inline Form (Supports full pasted text -> split by paragraph) */}
          {showAddDhikrForm && adhkarCategory !== 'counter' && (
            <form
              onSubmit={handleAddCustomDhikr}
              className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/50 p-4 space-y-3 text-right"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-black text-emerald-900 flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 text-emerald-600" />
                  إضافة ذكر أو لصق نص أذكار كامل
                </h4>
                <span className="text-[11px] font-bold text-emerald-700">
                  كل فقرة أو سطر يُضاف كذكر منفرد تلقائياً
                </span>
              </div>
              <textarea
                rows={4}
                required
                value={newDhikrText}
                onChange={(e) => setNewDhikrText(e.target.value)}
                placeholder="اكتب ذكراً واحداً، أو الصق نصاً كاملاً من عدة فقرات — كل فقرة ستتحول تلقائياً إلى ذكر منفرد..."
                className="w-full rounded-xl border-2 border-emerald-200 bg-white px-3 py-2.5 text-xs font-bold leading-relaxed text-slate-800 outline-none focus:border-emerald-500"
              />
              {parsedDhikrParagraphs.length > 1 && (
                <div className="rounded-xl border border-emerald-300 bg-white px-3 py-2 text-xs font-black text-emerald-800 flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                  <span>
                    تم اكتشاف {parsedDhikrParagraphs.length} فقرات — ستُضاف تلقائياً كـ{' '}
                    {parsedDhikrParagraphs.length} أذكار منفردة
                  </span>
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <select
                  value={newDhikrCategory}
                  onChange={(e) => setNewDhikrCategory(e.target.value as AdhkarCategoryKey)}
                  className="sm:col-span-5 rounded-xl border-2 border-emerald-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 outline-none focus:border-emerald-500"
                >
                  <option value="custom">أذكاري الخاصة 🤍</option>
                  <option value="morning">أذكار الصباح ☀️</option>
                  <option value="evening">أذكار المساء 🌙</option>
                  <option value="sleep">أذكار النوم 🛏️</option>
                </select>
                <input
                  type="text"
                  value={newDhikrCount}
                  onChange={(e) => setNewDhikrCount(e.target.value)}
                  placeholder="عدد التكرار (مثلاً: ٣ مرات)"
                  className="sm:col-span-4 rounded-xl border-2 border-emerald-200 bg-white px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:border-emerald-500"
                />
                <button
                  type="submit"
                  className="sm:col-span-3 toy-btn toy-btn-blue text-xs py-2 px-4 rounded-xl justify-center"
                >
                  {parsedDhikrParagraphs.length > 1
                    ? `حفظ ${parsedDhikrParagraphs.length} أذكار`
                    : 'حفظ الذكر'}
                </button>
              </div>
            </form>
          )}

          {/* Interactive Digital Tasbeeh */}
          {adhkarCategory === 'counter' ? (
            <div className="py-6 flex flex-col items-center justify-center text-center space-y-4">
              <button
                onClick={handleTasbeehClick}
                className="group relative flex h-48 w-48 items-center justify-center rounded-full bg-gradient-to-b from-[#4a9aff] to-[#1f6fe0] font-display text-5xl font-black text-white shadow-[0_0_0_8px_#fff,0_10px_0_#1553b8,0_20px_35px_rgba(31,111,224,0.35)] transition active:translate-y-2 active:shadow-[0_0_0_8px_#fff,0_4px_0_#1553b8,0_10px_20px_rgba(31,111,224,0.3)] select-none cursor-pointer"
              >
                {tasbeehCount}
              </button>
              <p className="text-xs font-bold text-slate-500">
                اضغط الدائرة الكبيرة للتسبيح (سُبْحَانَ اللَّهِ وَبِحَمْدِهِ)
              </p>
              <button
                onClick={handleResetTasbeeh}
                className="toy-btn toy-btn-secondary text-xs py-2 px-4"
              >
                تصفير العدّاد
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Custom User-Added Adhkar for this category */}
              {displayedCustomAdhkar.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl border-2 border-emerald-200 bg-emerald-50/40 p-4 shadow-sm text-right leading-loose text-sm font-bold text-slate-800"
                >
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="inline-block rounded-full bg-emerald-600 px-3 py-0.5 text-[11px] font-black text-white">
                        {item.count}
                      </span>
                      <span className="rounded-full bg-white border border-emerald-200 px-2.5 py-0.5 text-[10px] font-black text-emerald-700">
                        ذكر مضاف ✦
                      </span>
                    </div>
                    <button
                      onClick={() => handleDeleteCustomDhikr(item.id)}
                      className="p-1 text-slate-400 hover:text-red-500 transition"
                      title="حذف الذكر"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <p className="mt-1 whitespace-pre-line">{item.text}</p>
                </div>
              ))}

              {/* Built-in Adhkar */}
              {displayedBuiltInAdhkar.map((item, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl border border-amber-200/80 bg-white p-4 shadow-sm text-right leading-loose text-sm font-bold text-slate-800"
                >
                  <span className="mb-2 inline-block rounded-full bg-emerald-600 px-3 py-0.5 text-[11px] font-black text-white">
                    {item.count}
                  </span>
                  <p className="mt-1">{item.text}</p>
                </div>
              ))}

              {/* Empty state for Custom Adhkar tab */}
              {adhkarCategory === 'custom' && displayedCustomAdhkar.length === 0 && (
                <div className="py-10 text-center space-y-2">
                  <div className="text-4xl">🤍</div>
                  <p className="text-xs font-bold text-slate-500">
                    لا توجد أذكار خاصة مضافة بعد — اضغط «إضافة ذكر جديد» لحفظ أذكارك وأدعيتك المفضلة.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* 5. Wird Checklist Sub-tab */}
      {subTab === 'wird' && (
        <div className="rounded-[26px] border-4 border-white bg-[#fffaf0] p-5 shadow-[0_0_0_1px_#e9dec4,0_8px_18px_rgba(120,95,40,0.1)]">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h3 className="font-display text-lg font-black text-[#1553b8] flex items-center gap-2">
              <ListTodo className="h-5 w-5 text-amber-500" />
              أوراد العائلة اليومية
            </h3>
            <div className="flex items-center gap-2">
              {wirds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setFocusViewer({ mode: 'wird', index: 0 })}
                  className="toy-btn toy-btn-blue text-xs py-1.5 px-3 rounded-xl"
                >
                  <Eye className="h-4 w-4" />
                  <span>عرض</span>
                </button>
              )}
              {wirds.some((w) => w.done) && (
                <button
                  onClick={onClearDoneWird}
                  className="toy-btn toy-btn-secondary text-xs py-1.5 px-3"
                >
                  مسح المنجز
                </button>
              )}
            </div>
          </div>

          <form onSubmit={handleAddWirdSubmit} className="mb-5 space-y-2.5">
            <textarea
              rows={3}
              value={newWirdInput}
              onChange={(e) => setNewWirdInput(e.target.value)}
              placeholder="اكتب ورداً واحداً، أو الصق نصاً كاملاً من عدة فقرات — كل فقرة ستُضاف تلقائياً كورد منفرد..."
              className="w-full rounded-xl border-2 border-[#e9dec4] bg-white px-3.5 py-2.5 text-xs font-bold leading-relaxed text-slate-800 outline-none focus:border-blue-500 shadow-sm"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[11px] font-bold text-slate-500">
                {parsedWirdParagraphs.length > 1 ? (
                  <span className="inline-flex items-center gap-1 text-emerald-700 font-black">
                    <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
                    تم اكتشاف {parsedWirdParagraphs.length} فقرات — ستُضاف كـ{' '}
                    {parsedWirdParagraphs.length} أوراد منفردة
                  </span>
                ) : (
                  <span>يمكنك لصق عدة فقرات دفعة واحدة لإضافة كل فقرة كورد منفرد</span>
                )}
              </div>
              <button
                type="submit"
                className="toy-btn toy-btn-green text-xs py-2 px-4 rounded-xl shrink-0"
              >
                <Plus className="h-4 w-4" />
                <span>
                  {parsedWirdParagraphs.length > 1
                    ? `إضافة ${parsedWirdParagraphs.length} أوراد`
                    : 'إضافة ورد'}
                </span>
              </button>
            </div>
          </form>

          <div className="space-y-2.5">
            {wirds.length === 0 ? (
              <div className="py-8 text-center text-xs font-bold text-slate-400">
                ما في أوراد مضافة حالياً. أضف وردك اليومي 📝
              </div>
            ) : (
              wirds.map((item) => (
                <div
                  key={item.id}
                  onClick={() => onToggleWird(item.id)}
                  className={`flex items-start justify-between gap-3 rounded-2xl border p-3 text-xs font-bold transition cursor-pointer ${
                    item.done
                      ? 'border-emerald-200 bg-emerald-50/60 text-slate-400 line-through'
                      : 'border-amber-200/80 bg-white text-slate-800 hover:border-blue-300'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2 transition ${
                        item.done
                          ? 'border-emerald-600 bg-emerald-500 text-white'
                          : 'border-slate-300 bg-white'
                      }`}
                    >
                      {item.done && <Check className="h-4 w-4 stroke-[3]" />}
                    </div>
                    <span className="whitespace-pre-line leading-relaxed">{item.title}</span>
                  </div>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteWird(item.id);
                    }}
                    className="p-1 text-slate-300 hover:text-red-500 transition"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* 6. Adhan Alarm Sub-tab */}
      {subTab === 'adhan' && (
        <div className="rounded-[26px] border-4 border-white bg-[#fffaf0] p-5 shadow-[0_0_0_1px_#e9dec4,0_8px_18px_rgba(120,95,40,0.1)]">
          <h3 className="font-display text-lg font-black text-[#1553b8] mb-2 flex items-center gap-2">
            <Bell className="h-5 w-5 text-red-500" />
            منبّه الأذان وتذكير الصلاة
          </h3>
          <p className="text-xs text-slate-500 font-bold mb-5">
            تفعيل التنبيهات المسموعة عند دخول وقت الصلاة داخل التطبيق
          </p>

          <div className="space-y-3">
            <div className="flex items-center justify-between rounded-2xl border border-amber-200/80 bg-white p-4 shadow-sm">
              <div>
                <b className="block text-sm font-black text-slate-800">تفعيل منبّه الأذان</b>
                <span className="text-xs text-slate-500">يعمل أوتوماتيكياً حسب مواقيت الصلاة</span>
              </div>
              <button
                onClick={handleToggleAdhan}
                className={`relative h-7 w-12 rounded-full transition ${
                  adhanEnabled ? 'bg-emerald-500' : 'bg-slate-300'
                }`}
              >
                <div
                  className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-all shadow-sm ${
                    adhanEnabled ? 'right-1' : 'right-6'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between rounded-2xl border border-amber-200/80 bg-white p-4 shadow-sm">
              <div>
                <b className="block text-sm font-black text-slate-800">نغمة التنبيه الهادئة</b>
                <span className="text-xs text-slate-500">نغمة لطيفة عند دخول الوقت</span>
              </div>
              <button
                onClick={handleToggleAdhanSound}
                className={`relative h-7 w-12 rounded-full transition ${
                  adhanSoundEnabled ? 'bg-emerald-500' : 'bg-slate-300'
                }`}
              >
                <div
                  className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-all shadow-sm ${
                    adhanSoundEnabled ? 'right-1' : 'right-6'
                  }`}
                />
              </button>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button onClick={handleTestAdhan} className="toy-btn toy-btn-teal text-xs py-2 px-4">
              <Volume2 className="h-4 w-4" /> تجربة صوت التنبيه
            </button>
            <span className="text-xs font-bold text-slate-400">
              {adhanEnabled ? '✅ المنبّه مفعّل' : '⭕ المنبّه متوقف'}
            </span>
          </div>
        </div>
      )}

      {/* Single-Item Focus Viewer for Adhkar & Wird */}
      {focusViewer && (() => {
        const isAdhkar = focusViewer.mode === 'adhkar';
        const totalItems = isAdhkar ? allDisplayedAdhkar.length : wirds.length;
        if (totalItems === 0) return null;
        const safeIndex = Math.min(Math.max(focusViewer.index, 0), totalItems - 1);
        const currentDhikr = isAdhkar ? allDisplayedAdhkar[safeIndex] : null;
        const currentWird = !isAdhkar ? wirds[safeIndex] : null;

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
            onClick={() => setFocusViewer(null)}
          >
            <div
              className="w-full max-w-lg rounded-[28px] border-4 border-white bg-[#fffaf0] p-5 shadow-2xl space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-[#1f6fe0] px-3 py-1 text-xs font-black text-white">
                    {isAdhkar ? 'عرض الذكر' : 'عرض الورد'}
                  </span>
                  {currentDhikr && (
                    <span className="rounded-full bg-emerald-600 px-3 py-1 text-xs font-black text-white">
                      {currentDhikr.count}
                    </span>
                  )}
                  {currentWird && (
                    <button
                      type="button"
                      onClick={() => onToggleWird(currentWird.id)}
                      className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-black transition ${
                        currentWird.done
                          ? 'bg-emerald-600 text-white'
                          : 'bg-white border border-amber-300 text-slate-700'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>{currentWird.done ? 'تم الإنجاز' : 'تحديد كمنجز'}</span>
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setFocusViewer(null)}
                  aria-label="إغلاق"
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#e9dec4] bg-white text-slate-600 hover:bg-slate-50"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Body */}
              <div className="max-h-[55vh] overflow-y-auto rounded-2xl border-2 border-amber-200/80 bg-white p-5 text-right shadow-inner">
                <p className="whitespace-pre-line text-base sm:text-lg font-bold leading-loose text-slate-800">
                  {currentDhikr ? currentDhikr.text : currentWird?.title}
                </p>
              </div>

              {/* Right / Left Navigation */}
              <div className="flex items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  disabled={safeIndex <= 0}
                  onClick={() =>
                    setFocusViewer({
                      mode: focusViewer.mode,
                      index: Math.max(0, safeIndex - 1)
                    })
                  }
                  className={`toy-btn text-xs py-2.5 px-4 rounded-xl flex items-center gap-1.5 ${
                    safeIndex <= 0
                      ? 'toy-btn-secondary opacity-45 cursor-not-allowed'
                      : 'toy-btn-blue'
                  }`}
                >
                  <ChevronRight className="h-4 w-4" />
                  <span>السابق</span>
                </button>

                <span className="rounded-xl border border-[#e9dec4] bg-white px-3.5 py-1.5 text-xs font-black text-[#1553b8]">
                  {convertDigits(safeIndex + 1, numeralStyle)} / {convertDigits(totalItems, numeralStyle)}
                </span>

                <button
                  type="button"
                  disabled={safeIndex >= totalItems - 1}
                  onClick={() =>
                    setFocusViewer({
                      mode: focusViewer.mode,
                      index: Math.min(totalItems - 1, safeIndex + 1)
                    })
                  }
                  className={`toy-btn text-xs py-2.5 px-4 rounded-xl flex items-center gap-1.5 ${
                    safeIndex >= totalItems - 1
                      ? 'toy-btn-secondary opacity-45 cursor-not-allowed'
                      : 'toy-btn-blue'
                  }`}
                >
                  <span>التالي</span>
                  <ChevronLeft className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
