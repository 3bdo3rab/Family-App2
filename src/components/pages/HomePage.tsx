import React, { useState, useEffect, useMemo } from 'react';
import { updateWidgetWeather } from '../../utils/androidWidgetBridge';
import {
  FamilyMember,
  Memory,
  MemoryType,
  CustomMemoryType,
  AppTab,
  WeatherData,
  HourlyWeatherItem,
  DailyWeatherItem
} from '../../types';
import { cityCoords, DEFAULT_MEMORY_TYPES } from '../../data/mockData';
import { Storage } from '../../data/storage';
import { playMemoryAudio } from '../../utils/audioPlayer';
import {
  formatDisplayDate,
  formatDisplayTime,
  getLocalISODate,
  useDisplayPrefs
} from '../../utils/formatPrefs';
import { TagBadges } from '../common/MemberTagPicker';
import { HomeRoznamaCard } from '../home/HomeRoznamaCard';
import { HomeWeatherCard } from '../home/HomeWeatherCard';
import { HomeQuickShortcutsCard } from '../home/HomeQuickShortcutsCard';
import {
  Plus,
  Check,
  Volume2,
  CalendarHeart,
  Shuffle,
  Sparkles,
  X,
  Droplets,
  Wind,
  Sun,
  Sunrise,
  Sunset,
  Gauge,
  Eye,
  CloudRain,
  Thermometer,
  Compass,
  Clock,
  CalendarDays
} from 'lucide-react';

const memoryTypeLabels: Record<MemoryType, string> = {
  'first-step': 'أول خطوة',
  'first-word': 'أول كلمة',
  'first-tooth': 'أول سن',
  birthday: 'عيد ميلاد',
  school: 'أول يوم مدرسة',
  photo: 'صورة حلوة',
  other: 'ذكرى عائلية'
};

interface TodayMemoryCardProps {
  memories: Memory[];
  customMemoryTypes?: CustomMemoryType[];
  playingMemoryId: string | null;
  onPlayAudio: (e: React.MouseEvent, mem: Memory) => void;
  onViewMemory: (memory: Memory) => void;
}

export const TodayMemoryCard: React.FC<TodayMemoryCardProps> = ({
  memories,
  customMemoryTypes = [],
  playingMemoryId,
  onPlayAudio,
  onViewMemory
}) => {
  // Prioritize memories matching today's day/month from previous years, then fallback to all memories
  const prioritizedPool = useMemo(() => {
    if (!memories.length) return [];
    const now = new Date();
    const todayMonth = now.getMonth() + 1;
    const todayDay = now.getDate();
    const currentYear = now.getFullYear();

    const exactDayMatches = memories.filter((m) => {
      if (!m.date) return false;
      const parts = m.date.split('-').map(Number);
      if (parts.length < 3) return false;
      const [y, month, day] = parts;
      return month === todayMonth && day === todayDay && y <= currentYear;
    });

    if (exactDayMatches.length > 0) return exactDayMatches;

    const sameMonthMatches = memories.filter((m) => {
      if (!m.date) return false;
      const parts = m.date.split('-').map(Number);
      if (parts.length < 2) return false;
      return parts[1] === todayMonth;
    });

    return sameMonthMatches.length > 0 ? sameMonthMatches : memories;
  }, [memories]);

  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    if (prioritizedPool.length > 0) {
      const randomIndex = Math.floor(Math.random() * prioritizedPool.length);
      setCurrentIndex(randomIndex);
    }
  }, [prioritizedPool.length]);

  if (!memories.length) return null;

  const memory = prioritizedPool[currentIndex % prioritizedPool.length] || memories[0];
  const isPlaying = playingMemoryId === memory.id;

  const getYearsAgoLabel = (dateStr?: string) => {
    if (!dateStr) return 'ذكرى خالدة من أرشيف العيلة';
    const parts = dateStr.split('-').map(Number);
    if (parts.length < 3) return 'من أرشيف الذكريات';
    const [year, month, day] = parts;
    const now = new Date();
    const yearDiff = now.getFullYear() - year;
    const isSameDayAndMonth = month === now.getMonth() + 1 && day === now.getDate();

    if (isSameDayAndMonth && yearDiff > 0) {
      return yearDiff === 1 ? 'في مثل هذا اليوم قبل سنة تماماً' : `في مثل هذا اليوم قبل ${yearDiff} سنوات`;
    }
    if (month === now.getMonth() + 1 && yearDiff > 0) {
      return yearDiff === 1 ? 'في مثل هذا الشهر قبل سنة' : `في مثل هذا الشهر قبل ${yearDiff} سنوات`;
    }
    return 'ذكرى مختارة من دفتر العيلة';
  };

  const handleShuffle = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (memories.length <= 1) return;
    setCurrentIndex((prev) => (prev + 1) % prioritizedPool.length);
  };

  return (
    <section
      onClick={() => onViewMemory(memory)}
      className="group relative cursor-pointer overflow-hidden rounded-[26px] border-4 border-white bg-gradient-to-br from-[#fff7dc] via-[#fffdf6] to-[#fce5dc] p-4 sm:p-5 shadow-[0_0_0_1px_#ecd28c,0_12px_28px_rgba(140,100,30,0.14)] transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_0_0_1px_#e2be5a,0_16px_34px_rgba(140,100,30,0.2)]"
    >
      {/* Decorative Nostalgic Background Accents */}
      <div className="pointer-events-none absolute -left-8 -top-8 h-28 w-28 rounded-full bg-amber-300/25 blur-2xl" />
      <div className="pointer-events-none absolute -bottom-8 -right-8 h-28 w-28 rounded-full bg-rose-300/20 blur-2xl" />

      {/* 1. Top Header Strip: Nostalgic Badge + Shuffle Button on the same row */}
      <div className="relative z-10 flex items-center justify-between gap-2 pb-3 mb-3.5 border-b border-dashed border-amber-300/80">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 px-3 py-1 text-[11px] font-black text-white shadow-xs">
            <CalendarHeart className="h-3.5 w-3.5" />
            <span>{getYearsAgoLabel(memory.date)}</span>
          </span>
          <span className="rounded-full bg-white/90 border border-amber-200 px-2.5 py-0.5 text-[11px] font-black text-amber-900 tabular-nums shadow-2xs">
            {memory.date}
          </span>
        </div>

        {memories.length > 1 && (
          <button
            type="button"
            onClick={handleShuffle}
            title="عرض ذكرى أخرى"
            className="flex items-center gap-1.5 rounded-full border-2 border-amber-300 bg-white px-3 py-1 text-[11px] font-black text-amber-900 shadow-xs transition hover:bg-amber-50 hover:border-amber-400 active:scale-95 shrink-0"
          >
            <Shuffle className="h-3 w-3 text-amber-700" />
            <span>ذكرى أخرى</span>
          </button>
        )}
      </div>

      {/* 2. Main Scrapbook Body: Side-by-Side Polaroid Frame + Story */}
      <div className="relative z-10 flex items-start gap-3.5 sm:gap-5">
        {/* Tilted Polaroid Stamp with Washi Tape */}
        <div className="relative shrink-0 mt-1">
          {/* Decorative Washi Tape on top of Polaroid */}
          <div className="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 z-20 h-3 w-11 -rotate-3 rounded-xs bg-amber-300/75 shadow-2xs border border-amber-400/40" />

          <div className="relative -rotate-2 group-hover:rotate-0 transition-transform duration-300 rounded-2xl border-3 border-white bg-white p-2 pb-2.5 shadow-[0_6px_16px_rgba(120,95,40,0.16)] w-[92px] sm:w-[114px]">
            <div className="relative flex h-[76px] sm:h-[90px] w-full items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-amber-100 via-orange-50 to-rose-100 text-4xl sm:text-5xl shadow-inner">
              {memory.photo ? (
                <img
                  src={memory.photo}
                  alt={memory.title}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                />
              ) : (
                <span className="drop-shadow-sm transform group-hover:scale-110 transition-transform">
                  {memory.icon || '📸'}
                </span>
              )}
            </div>

            {/* Polaroid Caption: Child Name & Type */}
            <div className="mt-1.5 text-center">
              <div className="font-display text-xs font-black text-[#1553b8] truncate">
                {memory.child}
              </div>
              <div className="text-[9px] font-extrabold text-rose-600 bg-rose-50 rounded-md px-1.5 py-0.5 mt-0.5 inline-block border border-rose-200/60">
                {customMemoryTypes.find((t) => t.id === memory.type)?.label || memoryTypeLabels[memory.type] || 'ذكرى'}
              </div>
            </div>
          </div>
        </div>

        {/* Memory Title & Notebook Story Quote */}
        <div className="flex-1 min-w-0 text-right space-y-2">
          <h3 className="font-display text-base sm:text-xl font-black text-[#1553b8] leading-snug group-hover:text-blue-700 transition-colors">
            {memory.title}
          </h3>

          <div className="relative overflow-hidden rounded-2xl border border-amber-200/90 bg-white/85 p-3 shadow-inner">
            <span className="pointer-events-none absolute left-2 -bottom-2 font-serif text-4xl text-amber-200/70 select-none">
              ❝
            </span>
            <p className="relative z-10 text-xs sm:text-sm font-bold text-slate-700 leading-relaxed line-clamp-2">
              «{memory.details}»
            </p>
          </div>
          <TagBadges tags={memory.taggedMembers} />
        </div>
      </div>

      {/* 3. Unified Bottom Bar: Audio Cassette Player Pill + Full View Link */}
      <div className="relative z-10 mt-3.5 pt-2.5 border-t border-amber-200/60 flex flex-wrap items-center justify-between gap-2">
        {memory.audioData ? (
          <button
            type="button"
            onClick={(e) => onPlayAudio(e, memory)}
            className={`flex items-center gap-2 rounded-2xl px-3.5 py-1.5 text-xs font-black text-white shadow-sm transition active:scale-95 ${
              isPlaying
                ? 'bg-gradient-to-r from-emerald-500 to-green-600 ring-2 ring-emerald-200'
                : 'bg-gradient-to-r from-[#2b7fff] to-[#1553b8] hover:brightness-105'
            }`}
          >
            <Volume2 className={`h-4 w-4 ${isPlaying ? 'animate-bounce' : ''}`} />
            <span>
              {isPlaying
                ? 'جاري تشغيل الصوت...'
                : `استماع للصوت (${memory.audioDuration || '0:07'})`}
            </span>
            {/* Decorative Soundwave Bars */}
            <span className="flex items-end gap-0.5 h-3 mr-0.5">
              <span className={`w-0.5 bg-white/90 rounded-full ${isPlaying ? 'h-3 animate-pulse' : 'h-1.5'}`} />
              <span className={`w-0.5 bg-white/90 rounded-full ${isPlaying ? 'h-2 animate-pulse' : 'h-3'}`} />
              <span className={`w-0.5 bg-white/90 rounded-full ${isPlaying ? 'h-3 animate-pulse' : 'h-2'}`} />
              <span className={`w-0.5 bg-white/90 rounded-full ${isPlaying ? 'h-1.5 animate-pulse' : 'h-2.5'}`} />
            </span>
          </button>
        ) : (
          <span className="text-[11px] font-bold text-amber-800/80 flex items-center gap-1">
            <span>📸</span> ذكرى موثقة في ألبوم العيلة
          </span>
        )}

        <span className="inline-flex items-center gap-1 rounded-xl bg-white/90 border border-blue-200 px-3 py-1 text-xs font-black text-[#1f6fe0] shadow-2xs group-hover:bg-blue-50 transition">
          <Sparkles className="h-3.5 w-3.5 text-amber-500" />
          <span>فتح بطاقة الذكرى كاملة ←</span>
        </span>
      </div>
    </section>
  );
};

interface HomePageProps {
  members: FamilyMember[];
  memories: Memory[];
  customMemoryTypes?: CustomMemoryType[];
  onOpenAddMemory: () => void;
  onOpenAddMember: () => void;
  onSelectMember: (name: string) => void;
  onNavigateTab: (tab: AppTab) => void;
  onViewMemory: (memory: Memory) => void;
  onShowToast: (msg: string) => void;
}

const weatherCodeMap: Record<number, { icon: string; desc: string }> = {
  0: { icon: '☀️', desc: 'صافي ومشمس' },
  1: { icon: '🌤️', desc: 'صافي غالباً' },
  2: { icon: '⛅', desc: 'غائم جزئياً' },
  3: { icon: '☁️', desc: 'غائم كلياً' },
  45: { icon: '🌫️', desc: 'ضبابي' },
  48: { icon: '🌫️', desc: 'ضباب كثيف' },
  51: { icon: '🌦️', desc: 'رذاذ خفيف' },
  53: { icon: '🌦️', desc: 'رذاذ معتدل' },
  55: { icon: '🌧️', desc: 'رذاذ غزير' },
  56: { icon: '🌧️', desc: 'رذاذ متجمد خفيف' },
  57: { icon: '🌧️', desc: 'رذاذ متجمد غزير' },
  61: { icon: '🌧️', desc: 'مطر خفيف' },
  63: { icon: '🌧️', desc: 'مطر متوسط' },
  65: { icon: '⛈️', desc: 'مطر غزير' },
  66: { icon: '🌧️', desc: 'مطر متجمد خفيف' },
  67: { icon: '⛈️', desc: 'مطر متجمد غزير' },
  71: { icon: '🌨️', desc: 'ثلج خفيف' },
  73: { icon: '❄️', desc: 'ثلج متوسط' },
  75: { icon: '❄️', desc: 'ثلج كثيف' },
  77: { icon: '🌨️', desc: 'حبيبات ثلجية' },
  80: { icon: '🌦️', desc: 'زخات مطر خفيفة' },
  81: { icon: '🌧️', desc: 'زخات مطر متوسطة' },
  82: { icon: '⛈️', desc: 'زخات مطر غزيرة' },
  85: { icon: '🌨️', desc: 'زخات ثلجية خفيفة' },
  86: { icon: '❄️', desc: 'زخات ثلجية غزيرة' },
  95: { icon: '⛈️', desc: 'عاصفة رعدية' },
  96: { icon: '⛈️', desc: 'عاصفة رعدية مع بَرَد' },
  99: { icon: '⛈️', desc: 'عاصفة رعدية مع بَرَد' }
};

const getWindDirectionArabic = (deg?: number) => {
  if (deg === undefined) return 'غربية';
  if (deg >= 337.5 || deg < 22.5) return 'شمالية';
  if (deg >= 22.5 && deg < 67.5) return 'شمالية شرقية';
  if (deg >= 67.5 && deg < 112.5) return 'شرقية';
  if (deg >= 112.5 && deg < 157.5) return 'جنوبية شرقية';
  if (deg >= 157.5 && deg < 202.5) return 'جنوبية';
  if (deg >= 202.5 && deg < 247.5) return 'جنوبية غربية';
  if (deg >= 247.5 && deg < 292.5) return 'غربية';
  return 'شمالية غربية';
};

export const HomePage: React.FC<HomePageProps> = ({
  members,
  memories,
  customMemoryTypes = [],
  onOpenAddMemory,
  onOpenAddMember,
  onNavigateTab,
  onViewMemory,
  onShowToast
}) => {
  const allMemoryTypes = [...DEFAULT_MEMORY_TYPES, ...customMemoryTypes];
  const { numeralStyle, dateDisplayMode, hijriAdjustment } = useDisplayPrefs();
  const [selectedChildFilter, setSelectedChildFilter] = useState('العيلة');
  const [selectedTypeFilter, setSelectedTypeFilter] = useState('all');
  const [playingMemoryId, setPlayingMemoryId] = useState<string | null>(null);

  // Weather State & Detailed Modal State
  const [currentCityKey, setCurrentCityKey] = useState<string>(() => Storage.getCity());
  const [showWeatherModal, setShowWeatherModal] = useState(false);
  const [weather, setWeather] = useState<WeatherData>({
    cityName: 'دمشق',
    temp: 24,
    feelsLike: 23,
    tempMax: 26,
    tempMin: 15,
    icon: '☀️',
    desc: 'صافي ومشمس',
    humidity: 42,
    windSpeed: 12,
    windGusts: 19,
    windDirection: 'غربية',
    pressure: 1014,
    uvIndex: 5,
    precipProb: 5,
    visibilityKm: 10,
    sunrise: '06:15',
    sunset: '18:35',
    loading: false
  });

  // Daily commitments checklist (starts empty, persisted locally)
  const [dailyTodos, setDailyTodos] = useState<Array<{ id: number; text: string; done: boolean }>>(
    () => Storage.getDailyTodos()
  );
  const [newTodoInput, setNewTodoInput] = useState('');

  // Fetch accurate Today + 7-Day Weather from Open-Meteo
  const fetchWeather = async (cityKey: string) => {
    setWeather((prev) => ({ ...prev, loading: true, error: undefined }));
    let city = cityCoords[cityKey];
    if (cityKey === 'custom') {
      const custom = Storage.getCustomCity();
      if (custom) city = custom;
    }
    if (!city) {
      city = cityCoords.damascus;
    }

    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,rain,showers,weather_code,surface_pressure,wind_speed_10m,wind_direction_10m,wind_gusts_10m&hourly=temperature_2m,precipitation_probability,weather_code,wind_speed_10m,visibility&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_probability_max,wind_speed_10m_max&timezone=auto`;
      const res = await fetch(url);
      if (!res.ok) throw new Error('تعذر جلب الطقس');
      const data = await res.json();
      const cur = data.current;
      const daily = data.daily;
      const hourly = data.hourly;

      let wInfo = weatherCodeMap[cur.weather_code] || { icon: '🌤️', desc: 'معتدل' };
      const hasCurrentRain =
        Number(cur.rain || 0) > 0 ||
        Number(cur.showers || 0) > 0 ||
        Number(cur.precipitation || 0) > 0;
      if (hasCurrentRain && !['🌧️', '🌦️', '⛈️', '❄️', '🌨️'].includes(wInfo.icon)) {
        wInfo = { icon: '🌧️', desc: 'ممطر' };
      }

      // Build Today's Hourly Items (8 slots across the next 24 hours, every 3 hours)
      const nowIso = cur.time || new Date().toISOString().slice(0, 13);
      let startIdx = 0;
      if (hourly?.time) {
        const foundIdx = hourly.time.findIndex((t: string) => t >= nowIso);
        startIdx = foundIdx >= 0 ? foundIdx : 0;
      }

      const hourlyItems: HourlyWeatherItem[] = [];
      if (hourly?.time) {
        for (let i = startIdx; i < Math.min(startIdx + 24, hourly.time.length); i += 3) {
          const rawTime = hourly.time[i];
          const hourNum = parseInt(rawTime.slice(11, 13), 10);
          const timeLabel =
            hourNum === 0
              ? '12:00 ص'
              : hourNum === 12
              ? '12:00 م'
              : hourNum > 12
              ? `${hourNum - 12}:00 م`
              : `${hourNum}:00 ص`;
          const hCode = hourly.weather_code?.[i] ?? 0;
          const hInfo = weatherCodeMap[hCode] || { icon: '🌤️', desc: 'معتدل' };
          hourlyItems.push({
            time: timeLabel,
            temp: Math.round(hourly.temperature_2m?.[i] ?? cur.temperature_2m),
            icon: hInfo.icon,
            desc: hInfo.desc,
            precipProb: Math.round(hourly.precipitation_probability?.[i] ?? 0),
            windSpeed: Math.round(hourly.wind_speed_10m?.[i] ?? cur.wind_speed_10m)
          });
        }
      }

      // Build 7-Day Weekly Forecast Items
      const dailyItems: DailyWeatherItem[] = [];
      const dayNamesAr = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
      if (daily?.time) {
        for (let i = 0; i < Math.min(7, daily.time.length); i++) {
          const dStr = daily.time[i];
          const dObj = new Date(dStr + 'T12:00:00');
          const dayName = i === 0 ? 'اليوم' : i === 1 ? 'غداً' : dayNamesAr[dObj.getDay()];
          const dCode = daily.weather_code?.[i] ?? 0;
          const dInfo = weatherCodeMap[dCode] || { icon: '🌤️', desc: 'معتدل' };
          dailyItems.push({
            date: dStr,
            dayName,
            icon: dInfo.icon,
            desc: dInfo.desc,
            tempMax: Math.round(daily.temperature_2m_max?.[i] ?? 25),
            tempMin: Math.round(daily.temperature_2m_min?.[i] ?? 14),
            precipProb: Math.round(daily.precipitation_probability_max?.[i] ?? 0),
            windMax: Math.round(daily.wind_speed_10m_max?.[i] ?? 12),
            uvMax: Math.round(daily.uv_index_max?.[i] ?? 5),
            sunrise: daily.sunrise?.[i]?.slice(11, 16) || '06:10',
            sunset: daily.sunset?.[i]?.slice(11, 16) || '18:30'
          });
        }
      }

      const currentVisMeters = hourly?.visibility?.[startIdx] ?? 10000;

      const tempRounded = Math.round(cur.temperature_2m);
      updateWidgetWeather(`${wInfo.icon} ${city.name} • ${tempRounded}°`);

      setWeather({
        cityName: city.name,
        temp: tempRounded,
        feelsLike: Math.round(cur.apparent_temperature ?? cur.temperature_2m),
        tempMax: dailyItems[0]?.tempMax ?? Math.round(cur.temperature_2m + 3),
        tempMin: dailyItems[0]?.tempMin ?? Math.round(cur.temperature_2m - 6),
        icon: wInfo.icon,
        desc: wInfo.desc,
        humidity: cur.relative_humidity_2m,
        windSpeed: Math.round(cur.wind_speed_10m),
        windGusts: Math.round(cur.wind_gusts_10m ?? cur.wind_speed_10m + 6),
        windDirection: getWindDirectionArabic(cur.wind_direction_10m),
        pressure: Math.round(cur.surface_pressure ?? 1013),
        uvIndex: dailyItems[0]?.uvMax ?? 5,
        precipProb: dailyItems[0]?.precipProb ?? 0,
        visibilityKm: Math.max(1, Math.round(currentVisMeters / 1000)),
        sunrise: dailyItems[0]?.sunrise || '06:12',
        sunset: dailyItems[0]?.sunset || '18:38',
        hourly: hourlyItems,
        daily: dailyItems,
        loading: false
      });
    } catch {
      // Rich fallback data so Today & Weekly Forecast always work offline
      const dayNamesAr = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
      const fallbackDaily: DailyWeatherItem[] = Array.from({ length: 7 }).map((_, idx) => {
        const d = new Date(Date.now() + idx * 86400000);
        return {
          date: getLocalISODate(d),
          dayName: idx === 0 ? 'اليوم' : idx === 1 ? 'غداً' : dayNamesAr[d.getDay()],
          icon: idx % 3 === 0 ? '☀️' : idx % 3 === 1 ? '⛅' : '🌤️',
          desc: idx % 3 === 0 ? 'صافي ومشمس' : idx % 3 === 1 ? 'غائم جزئياً' : 'ربيعي لطيف',
          tempMax: 25 + (idx % 3),
          tempMin: 14 + (idx % 2),
          precipProb: idx === 2 ? 25 : 5,
          windMax: 12 + idx * 2,
          uvMax: 5,
          sunrise: '06:14',
          sunset: '18:35'
        };
      });

      const fallbackHourly: HourlyWeatherItem[] = [
        { time: '9:00 ص', temp: 20, icon: '🌤️', desc: 'صافي غالباً', precipProb: 5, windSpeed: 10 },
        { time: '12:00 م', temp: 24, icon: '☀️', desc: 'مشمس', precipProb: 0, windSpeed: 12 },
        { time: '3:00 م', temp: 26, icon: '☀️', desc: 'دافئ ومشمس', precipProb: 0, windSpeed: 14 },
        { time: '6:00 م', temp: 22, icon: '⛅', desc: 'غائم جزئياً', precipProb: 5, windSpeed: 11 },
        { time: '9:00 م', temp: 18, icon: '🌙', desc: 'لطيف ليلاً', precipProb: 5, windSpeed: 9 },
        { time: '12:00 ص', temp: 16, icon: '🌙', desc: 'بارد نسبياً', precipProb: 10, windSpeed: 8 }
      ];

      setWeather((prev) => ({
        ...prev,
        cityName: city.name,
        feelsLike: prev.temp - 1,
        tempMax: 26,
        tempMin: 15,
        windGusts: 18,
        windDirection: 'غربية',
        pressure: 1015,
        uvIndex: 5,
        precipProb: 5,
        visibilityKm: 10,
        sunrise: '06:14',
        sunset: '18:35',
        hourly: fallbackHourly,
        daily: fallbackDaily,
        loading: false
      }));
    }
  };

  useEffect(() => {
    fetchWeather(currentCityKey);
  }, [currentCityKey]);

  const handleCityChange = (val: string) => {
    if (val === 'custom') {
      const name = prompt('اكتبي اسم المدينة:') || 'مدينتي';
      const lat = parseFloat(prompt('خط العرض (Latitude):') || '33.5');
      const lon = parseFloat(prompt('خط الطول (Longitude):') || '36.2');
      if (!isNaN(lat) && !isNaN(lon)) {
        Storage.setCustomCity({ name, lat, lon });
        setCurrentCityKey('custom');
        Storage.setCity('custom');
      }
      return;
    }
    setCurrentCityKey(val);
    Storage.setCity(val);
  };

  // Smart Family Weather Advice based on current conditions
  const getFamilyWeatherAdvice = () => {
    if ((weather.precipProb || 0) >= 40) {
      return '🌧️ احتمال هطول أمطار اليوم مرتفع — خذي مظلة ومعطف خفيف للأطفال عند الخروج.';
    }
    if (weather.temp >= 32) {
      return '☀️ الجو حار اليوم — احرصي على شرب الماء بكثرة للصغار وتجنب أشعة الشمس وقت الظهر.';
    }
    if (weather.temp <= 14) {
      return '🧥 الجو بارد خاصة في الصباح والمساء — لبّسي الأطفال ملابس دافئة قبل الخروج.';
    }
    return '🌿 الجو معتدل ومثالي اليوم لنزهة عائلية أو اللعب مع الأطفال في الحديقة، مع نسمات لطيفة بالمساء.';
  };

  // Add Daily Task
  const handleAddTodo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTodoInput.trim()) return;
    const updated = [
      ...dailyTodos,
      { id: Date.now(), text: newTodoInput.trim(), done: false }
    ];
    setDailyTodos(updated);
    Storage.setDailyTodos(updated);
    setNewTodoInput('');
    onShowToast('انضاف الالتزام اليومي ♡');
  };

  // Filtered Memories
  const filteredMemories = memories.filter((m) => {
    const matchChild = selectedChildFilter === 'العيلة' || m.child === selectedChildFilter;
    const matchType = selectedTypeFilter === 'all' || m.type === selectedTypeFilter;
    return matchChild && matchType;
  });

  const handlePlayAudio = (e: React.MouseEvent, mem: Memory) => {
    e.stopPropagation();
    if (!mem.audioData) return;
    setPlayingMemoryId(mem.id);
    playMemoryAudio(mem.audioData, () => {
      setPlayingMemoryId((prev) => (prev === mem.id ? null : prev));
    });
  };

  return (
    <div className="space-y-2.5 sm:space-y-3">
      {/* Home Roznama Card (First on Home) */}
      <HomeRoznamaCard
        cityKey={currentCityKey}
        onCityChange={handleCityChange}
        onNavigateTab={onNavigateTab}
        onShowToast={onShowToast}
      />

      {/* Compact Interactive Weather Card (Directly below Roznama Card) */}
      <HomeWeatherCard
        weather={weather}
        currentCityKey={currentCityKey}
        onCityChange={handleCityChange}
        onRefresh={() => fetchWeather(currentCityKey)}
        onOpenDetails={() => setShowWeatherModal(true)}
        familyAdvice={getFamilyWeatherAdvice()}
      />

      {/* Quick Shortcuts Card (5 / 10 / 15 customizable shortcuts) */}
      <HomeQuickShortcutsCard
        onNavigateTab={onNavigateTab}
        onShowToast={onShowToast}
      />

      {/* Detailed Weather Popup Modal (Today & 7-Day Weekly Forecast) */}
      {showWeatherModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 sm:p-4 backdrop-blur-xs animate-fade-in"
          onClick={() => setShowWeatherModal(false)}
        >
          <div
            className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-[30px] border-4 border-white bg-[#fffdf8] p-4 sm:p-6 shadow-[0_24px_60px_rgba(20,40,80,0.4)] text-right space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Top Header */}
            <div className="flex items-center justify-between border-b-2 border-blue-100 pb-3">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-400 to-blue-600 text-3xl text-white shadow-md">
                  {weather.icon}
                </div>
                <div>
                  <h3 className="font-display text-lg sm:text-xl font-black text-[#1553b8]">
                    النشرة الجوية المفصّلة — {weather.cityName}
                  </h3>
                  <p className="text-xs font-bold text-slate-500">
                    تفاصيل الجو الدقيقة لليوم وتوقعات الأسبوع الكامل
                  </p>
                </div>
              </div>

              <button
                onClick={() => setShowWeatherModal(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200 transition"
                aria-label="إغلاق"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Hero Current Weather Banner */}
            <div className="rounded-3xl bg-gradient-to-br from-[#1f6fe0] via-[#2b7fff] to-[#38bdf8] p-5 text-white shadow-lg">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <span className="text-5xl sm:text-6xl drop-shadow-md">{weather.icon}</span>
                  <div>
                    <div className="text-3xl sm:text-4xl font-black tabular-nums">
                      {weather.temp}° م
                    </div>
                    <div className="text-sm font-black text-sky-100 mt-0.5">
                      {weather.desc} · الشعور الفعلي {weather.feelsLike ?? weather.temp}° م
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl bg-white/20 backdrop-blur-xs px-4 py-2.5 text-xs font-black space-y-1 border border-white/25">
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-sky-100">العظمى اليوم:</span>
                    <span className="tabular-nums text-base">{weather.tempMax ?? weather.temp + 2}° م</span>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-sky-100">الصغرى الليلة:</span>
                    <span className="tabular-nums text-base">{weather.tempMin ?? weather.temp - 6}° م</span>
                  </div>
                </div>
              </div>

              {/* Smart Family Advice */}
              <div className="mt-4 rounded-2xl bg-white/95 p-3 text-xs font-black text-[#1553b8] shadow-xs">
                {getFamilyWeatherAdvice()}
              </div>
            </div>

            {/* 8 Detailed Today Metrics Grid */}
            <div>
              <h4 className="font-display text-sm font-black text-[#1553b8] mb-2.5 flex items-center gap-1.5">
                <Thermometer className="h-4 w-4 text-rose-500" />
                <span>المؤشرات الجوية الدقيقة لليوم</span>
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="rounded-2xl border-2 border-blue-100 bg-white p-3 shadow-2xs">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
                    <Droplets className="h-4 w-4 text-sky-500" />
                    <span>الرطوبة النسبية</span>
                  </div>
                  <div className="mt-1 text-base font-black text-slate-800 tabular-nums">
                    {weather.humidity}%
                  </div>
                  <span className="text-[10px] font-bold text-slate-400">
                    {weather.humidity > 65 ? 'رطوبة مرتفعة' : weather.humidity < 30 ? 'جو جاف' : 'معتدلة ومريحة'}
                  </span>
                </div>

                <div className="rounded-2xl border-2 border-blue-100 bg-white p-3 shadow-2xs">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
                    <Wind className="h-4 w-4 text-teal-500" />
                    <span>الرياح والهبات</span>
                  </div>
                  <div className="mt-1 text-base font-black text-slate-800 tabular-nums">
                    {weather.windSpeed} كم/س
                  </div>
                  <span className="text-[10px] font-bold text-slate-400">
                    {weather.windDirection} · هبات {weather.windGusts ?? weather.windSpeed + 5} كم/س
                  </span>
                </div>

                <div className="rounded-2xl border-2 border-blue-100 bg-white p-3 shadow-2xs">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
                    <CloudRain className="h-4 w-4 text-blue-600" />
                    <span>احتمال الأمطار</span>
                  </div>
                  <div className="mt-1 text-base font-black text-slate-800 tabular-nums">
                    {weather.precipProb ?? 0}%
                  </div>
                  <span className="text-[10px] font-bold text-slate-400">
                    {(weather.precipProb ?? 0) > 40 ? 'فرصة هطول واردة' : 'أجواء مستقرة'}
                  </span>
                </div>

                <div className="rounded-2xl border-2 border-blue-100 bg-white p-3 shadow-2xs">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
                    <Sun className="h-4 w-4 text-amber-500" />
                    <span>الأشعة فوق البنفسجية</span>
                  </div>
                  <div className="mt-1 text-base font-black text-slate-800 tabular-nums">
                    UV {weather.uvIndex ?? 5}
                  </div>
                  <span className="text-[10px] font-bold text-slate-400">
                    {(weather.uvIndex ?? 5) >= 6 ? 'مرتفع (يلزم واقي شمس)' : 'متوسط وآمن'}
                  </span>
                </div>

                <div className="rounded-2xl border-2 border-blue-100 bg-white p-3 shadow-2xs">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
                    <Sunrise className="h-4 w-4 text-orange-500" />
                    <span>شروق الشمس</span>
                  </div>
                  <div className="mt-1 text-base font-black text-slate-800 tabular-nums">
                    {weather.sunrise || '06:12'} ص
                  </div>
                  <span className="text-[10px] font-bold text-slate-400">بداية النهار</span>
                </div>

                <div className="rounded-2xl border-2 border-blue-100 bg-white p-3 shadow-2xs">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
                    <Sunset className="h-4 w-4 text-rose-500" />
                    <span>غروب الشمس</span>
                  </div>
                  <div className="mt-1 text-base font-black text-slate-800 tabular-nums">
                    {weather.sunset || '18:35'} م
                  </div>
                  <span className="text-[10px] font-bold text-slate-400">دخول المساء</span>
                </div>

                <div className="rounded-2xl border-2 border-blue-100 bg-white p-3 shadow-2xs">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
                    <Gauge className="h-4 w-4 text-purple-500" />
                    <span>الضغط الجوي</span>
                  </div>
                  <div className="mt-1 text-base font-black text-slate-800 tabular-nums">
                    {weather.pressure ?? 1014} hPa
                  </div>
                  <span className="text-[10px] font-bold text-slate-400">ضغط جوي طبيعي</span>
                </div>

                <div className="rounded-2xl border-2 border-blue-100 bg-white p-3 shadow-2xs">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500">
                    <Eye className="h-4 w-4 text-emerald-500" />
                    <span>مدى الرؤية</span>
                  </div>
                  <div className="mt-1 text-base font-black text-slate-800 tabular-nums">
                    {weather.visibilityKm ?? 10} كم
                  </div>
                  <span className="text-[10px] font-bold text-slate-400">رؤية أفقية واضحة</span>
                </div>
              </div>
            </div>

            {/* Today's Hourly Forecast Strip */}
            {weather.hourly && weather.hourly.length > 0 && (
              <div>
                <h4 className="font-display text-sm font-black text-[#1553b8] mb-2.5 flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-blue-600" />
                  <span>تفصيل الطقس خلال ساعات اليوم</span>
                </h4>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {weather.hourly.slice(0, 6).map((h, i) => (
                    <div
                      key={i}
                      className="flex flex-col items-center justify-between rounded-2xl border-2 border-[#e9dec4] bg-white p-2.5 text-center shadow-2xs"
                    >
                      <span className="text-[11px] font-black text-slate-600 tabular-nums">
                        {formatDisplayTime(h.time)}
                      </span>
                      <span className="my-1.5 text-2xl">{h.icon}</span>
                      <span className="text-sm font-black text-[#1553b8] tabular-nums">{h.temp}° م</span>
                      <span className="text-[10px] font-bold text-slate-500 truncate w-full">{h.desc}</span>
                      <div className="mt-1 flex items-center gap-1 text-[10px] font-black text-sky-700">
                        <span>💧{h.precipProb}%</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 7-Day Weekly Forecast List */}
            {weather.daily && weather.daily.length > 0 && (
              <div>
                <h4 className="font-display text-sm font-black text-[#1553b8] mb-2.5 flex items-center gap-1.5">
                  <CalendarDays className="h-4 w-4 text-emerald-600" />
                  <span>توقعات الطقس لـ 7 أيام القادمة</span>
                </h4>
                <div className="space-y-2">
                  {weather.daily.map((d, idx) => (
                    <div
                      key={d.date}
                      className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 px-3.5 py-2.5 transition ${
                        idx === 0
                          ? 'border-blue-300 bg-blue-50/70 font-black'
                          : 'border-[#e9dec4] bg-white'
                      }`}
                    >
                      {/* Day & Date */}
                      <div className="w-28">
                        <div className="text-xs sm:text-sm font-black text-slate-800">
                          {d.dayName}
                        </div>
                        <div className="text-[10px] font-bold text-slate-400 tabular-nums">
                          {d.date}
                        </div>
                      </div>

                      {/* Weather Icon & Desc */}
                      <div className="flex items-center gap-2 min-w-[120px]">
                        <span className="text-2xl">{d.icon}</span>
                        <div>
                          <div className="text-xs font-black text-slate-700">{d.desc}</div>
                          <div className="text-[10px] font-bold text-sky-700">
                            ☔ مطر {d.precipProb}% · 💨 {d.windMax} كم/س
                          </div>
                        </div>
                      </div>

                      {/* Min / Max Temperature Bar */}
                      <div className="flex items-center gap-2.5 ml-auto sm:ml-0">
                        <span className="text-xs font-bold text-slate-500 tabular-nums">
                          الصغرى {d.tempMin}°
                        </span>
                        <div className="h-2 w-16 sm:w-24 rounded-full bg-slate-200 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-sky-400 via-amber-400 to-orange-500"
                            style={{
                              width: `${Math.min(100, Math.max(30, ((d.tempMax - d.tempMin) / 18) * 100))}%`
                            }}
                          />
                        </div>
                        <span className="text-xs sm:text-sm font-black text-[#1553b8] tabular-nums">
                          العظمى {d.tempMax}°
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setShowWeatherModal(false)}
                className="toy-btn toy-btn-blue py-2 px-6 text-xs font-black w-full sm:w-auto"
              >
                إغلاق النشرة الجوية ♡
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Archive Memory of the Day Section */}
      <div className="space-y-3 pt-1">
        <div className="flex items-center justify-between gap-3 px-1">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-lg shadow-2xs">✨</span>
            <div>
              <h2 className="text-base sm:text-lg font-black text-[#1553b8]">لحظة اليوم من الأرشيف</h2>
              <p className="text-[11px] font-bold text-slate-500">ذكرى مميزة من نفس اليوم في السنوات الماضية</p>
            </div>
          </div>
          <button
            onClick={onOpenAddMemory}
            className="toy-btn toy-btn-red py-1.5 px-3.5 text-xs font-black rounded-xl shadow-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>ذكرى جديدة</span>
          </button>
        </div>

        <TodayMemoryCard
          memories={memories}
          customMemoryTypes={customMemoryTypes}
          playingMemoryId={playingMemoryId}
          onPlayAudio={handlePlayAudio}
          onViewMemory={onViewMemory}
        />
      </div>

      {/* Birthdays Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {members.map((member) => {
          const birth = new Date(member.birthDate + 'T12:00:00');
          const today = new Date();
          let next = new Date(today.getFullYear(), birth.getMonth(), birth.getDate(), 12);
          if (next < today) next = new Date(today.getFullYear() + 1, birth.getMonth(), birth.getDate(), 12);
          const days = Math.ceil((next.getTime() - today.getTime()) / 86400000);
          const nextAge = next.getFullYear() - birth.getFullYear();

          return (
            <div
              key={`bday-${member.id}`}
              className="flex items-center justify-between rounded-2xl border-2 border-white bg-[#fff8df] px-4 py-3 shadow-[0_0_0_1px_#f0dfa8,0_4px_10px_rgba(0,0,0,0.04)]"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-lg shadow-sm">
                  🎂
                </span>
                <div>
                  <b className="block text-xs font-black text-slate-800">عيد ميلاد {member.name}</b>
                  <span className="text-[11px] font-bold text-slate-500">
                    {formatDisplayDate(next, {
                      mode: dateDisplayMode,
                      dayMonthOnly: true,
                      hijriAdjustment,
                      numeralStyle
                    })}{' '}
                    · يصير عمره {nextAge} سنوات
                  </span>
                </div>
              </div>
              <span className="text-xs font-black text-[#cf8462] tabular-nums">
                {days === 0 ? 'اليوم 🎉' : `بعد ${days} يوم`}
              </span>
            </div>
          );
        })}
      </div>

      {/* Quick Tools Grid: شو بدك تعملي اليوم؟ */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-display text-lg font-black text-[#1553b8]">شو بدك تعملي اليوم؟</h3>
          <button
            onClick={() => onNavigateTab('الأقسام')}
            className="text-xs font-black text-[#1f6fe0] hover:underline"
          >
            كل الأدوات ←
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          <button
            onClick={() => onNavigateTab('ذكرياتنا')}
            className="rounded-2xl border-2 border-white bg-[#fffaf0] p-4 text-right shadow-[0_0_0_1px_#e9dec4,0_8px_16px_rgba(120,95,40,0.08)] transition hover:-translate-y-1"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-b from-[#ff6b5e] to-[#e5473b] text-xl text-white border-b-4 border-[#b82f26] shadow-sm">
              🎙️
            </div>
            <h4 className="mt-3 text-sm font-black text-[#1553b8]">ذكريات وألبوم صوتي</h4>
            <p className="text-[11px] font-bold text-[#7b8496] leading-relaxed">تسجيلات صوتية، صور، وألبوم مطبوع</p>
          </button>

          <button
            onClick={onOpenAddMember}
            className="rounded-2xl border-2 border-white bg-[#fffaf0] p-4 text-right shadow-[0_0_0_1px_#e9dec4,0_8px_16px_rgba(120,95,40,0.08)] transition hover:-translate-y-1"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-b from-[#ffd25a] to-[#f7b928] text-xl text-amber-950 border-b-4 border-[#c76a14] shadow-sm">
              🎂
            </div>
            <h4 className="mt-3 text-sm font-black text-[#1553b8]">أعياد وأعمار</h4>
            <p className="text-[11px] font-bold text-[#7b8496] leading-relaxed">سجّلي ميلاد قريب أو صديق</p>
          </button>

          <button
            onClick={() => onNavigateTab('الصحة')}
            className="rounded-2xl border-2 border-white bg-[#fffaf0] p-4 text-right shadow-[0_0_0_1px_#e9dec4,0_8px_16px_rgba(120,95,40,0.08)] transition hover:-translate-y-1"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-b from-[#a07cf0] to-[#7a4fd6] text-xl text-white border-b-4 border-[#5a35b0] shadow-sm">
              🩺
            </div>
            <h4 className="mt-3 text-sm font-black text-[#1553b8]">نمو الطفل واللقاحات</h4>
            <p className="text-[11px] font-bold text-[#7b8496] leading-relaxed">مخطط الوزن والطول وجدول اللقاحات</p>
          </button>

          <button
            onClick={() => onNavigateTab('المصروف')}
            className="rounded-2xl border-2 border-white bg-[#fffaf0] p-4 text-right shadow-[0_0_0_1px_#e9dec4,0_8px_16px_rgba(120,95,40,0.08)] transition hover:-translate-y-1"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-b from-[#4a9aff] to-[#1f6fe0] text-xl text-white border-b-4 border-[#1553b8] shadow-sm">
              🪙
            </div>
            <h4 className="mt-3 text-sm font-black text-[#1553b8]">تحليل مصروف البيت</h4>
            <p className="text-[11px] font-bold text-[#7b8496] leading-relaxed">رسوم بيانية وسقف الميزانية الشهري</p>
          </button>

          <button
            onClick={() => onNavigateTab('الطبخات')}
            className="rounded-2xl border-2 border-white bg-[#fffaf0] p-4 text-right shadow-[0_0_0_1px_#e9dec4,0_8px_16px_rgba(120,95,40,0.08)] transition hover:-translate-y-1"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-b from-[#ffd25a] to-[#f7b928] text-xl text-amber-950 border-b-4 border-[#c76a14] shadow-sm">
              🍲
            </div>
            <h4 className="mt-3 text-sm font-black text-[#1553b8]">الطبخات والتسوق الذكي</h4>
            <p className="text-[11px] font-bold text-[#7b8496] leading-relaxed">تحويل مقادير الطبخة لقائمة التسوق</p>
          </button>

          <button
            onClick={() => onNavigateTab('المطبخ')}
            className="rounded-2xl border-2 border-white bg-[#fffaf0] p-4 text-right shadow-[0_0_0_1px_#e9dec4,0_8px_16px_rgba(120,95,40,0.08)] transition hover:-translate-y-1"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-b from-[#5fdc7f] to-[#2fa84f] text-xl text-white border-b-4 border-[#1f7c38] shadow-sm">
              🛒
            </div>
            <h4 className="mt-3 text-sm font-black text-[#1553b8]">قائمة التسوق</h4>
            <p className="text-[11px] font-bold text-[#7b8496] leading-relaxed">كل اللي ناقص البيت بمكان واحد</p>
          </button>

          <button
            onClick={() => onNavigateTab('محفوظات')}
            className="rounded-2xl border-2 border-white bg-[#fffaf0] p-4 text-right shadow-[0_0_0_1px_#e9dec4,0_8px_16px_rgba(120,95,40,0.08)] transition hover:-translate-y-1"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-b from-[#a07cf0] to-[#7a4fd6] text-xl text-white border-b-4 border-[#5a35b0] shadow-sm">
              🔒
            </div>
            <h4 className="mt-3 text-sm font-black text-[#1553b8]">المحفوظات المحمية</h4>
            <p className="text-[11px] font-bold text-[#7b8496] leading-relaxed">قفل بالبصمة وPIN للوثائق والأدوية</p>
          </button>

          <button
            onClick={() => onNavigateTab('هندسة_فلاتر')}
            className="rounded-2xl border-2 border-white bg-[#fffaf0] p-4 text-right shadow-[0_0_0_1px_#e9dec4,0_8px_16px_rgba(120,95,40,0.08)] transition hover:-translate-y-1"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-b from-[#3fc7c7] to-[#14a3a3] text-xl text-white border-b-4 border-[#0d7a7a] shadow-sm">
              📱
            </div>
            <h4 className="mt-3 text-sm font-black text-[#1553b8]">النسخ الاحتياطي وودجت</h4>
            <p className="text-[11px] font-bold text-[#7b8496] leading-relaxed">تصدير بيانات العيلة وودجت الأندرويد</p>
          </button>
        </div>
      </div>

      {/* Lower Grid: Timeline & Daily Todos */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-4">
        {/* Memories Timeline Panel */}
        <div className="lg:col-span-7 rounded-[24px] border-3 border-white bg-[#fffaf0] p-3.5 sm:p-4 shadow-[0_0_0_1px_#e9dec4,0_8px_18px_rgba(120,95,40,0.1)]">
          <div className="flex items-center justify-between mb-2.5">
            <h3 className="font-display text-base font-black text-[#1553b8]">
              خط زمني للذكريات
              <span className="mr-2 text-xs font-bold text-slate-400 tabular-nums">({filteredMemories.length})</span>
            </h3>
            <button
              onClick={onOpenAddMemory}
              className="text-xs font-black text-[#1f6fe0] bg-white border-2 border-blue-200 px-3 py-1 rounded-xl hover:bg-blue-50"
            >
              + ذكرى
            </button>
          </div>

          {/* Filters */}
          <div className="flex gap-2 mb-4">
            <select
              value={selectedChildFilter}
              onChange={(e) => setSelectedChildFilter(e.target.value)}
              className="flex-1 rounded-xl border-2 border-[#e9dec4] bg-white px-3 py-1.5 text-xs font-bold text-slate-700 outline-none focus:border-blue-500"
            >
              <option value="العيلة">كل العيلة</option>
              {members.map((m) => (
                <option key={m.id} value={m.name}>
                  {m.name}
                </option>
              ))}
            </select>

            <select
              value={selectedTypeFilter}
              onChange={(e) => setSelectedTypeFilter(e.target.value)}
              className="flex-1 rounded-xl border-2 border-[#e9dec4] bg-white px-3 py-1.5 text-xs font-bold text-slate-700 outline-none focus:border-blue-500"
            >
              <option value="all">كل الأنواع</option>
              {allMemoryTypes.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.icon} {t.label}
                </option>
              ))}
            </select>
          </div>

          {/* Memories List */}
          <div className="space-y-3">
            {filteredMemories.length === 0 ? (
              <div className="py-8 text-center text-xs font-bold text-slate-400">
                ما في ذكريات مطابقة للفلتر هذا بعد ✨
              </div>
            ) : (
              filteredMemories.slice(0, 5).map((mem) => (
                <div
                  key={mem.id}
                  onClick={() => onViewMemory(mem)}
                  className="flex items-center gap-3.5 rounded-2xl border border-amber-100 bg-white p-3 shadow-sm transition hover:shadow-md cursor-pointer hover:border-blue-200"
                >
                  <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-2xl bg-[#f7dfc8] text-2xl overflow-hidden shadow-inner">
                    {mem.photo ? (
                      <img src={mem.photo} alt={mem.title} className="h-full w-full object-cover" />
                    ) : (
                      mem.icon || '✨'
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <b className="block truncate text-sm font-black text-slate-800">
                      {mem.title} · {mem.child}
                    </b>
                    <span className="block truncate text-xs text-slate-500">{mem.details}</span>
                    <TagBadges tags={mem.taggedMembers} className="mt-1" />
                  </div>
                  {mem.audioData && (
                    <button
                      onClick={(e) => handlePlayAudio(e, mem)}
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white transition ${
                        playingMemoryId === mem.id ? 'bg-emerald-500' : 'bg-[#1f6fe0] hover:bg-[#1553b8]'
                      }`}
                      title="تشغيل التسجيل الصوتي"
                    >
                      <Volume2 className="h-4 w-4" />
                    </button>
                  )}
                  <span className="text-xs font-bold text-slate-400 flex-shrink-0 tabular-nums">
                    {mem.dateLabel || mem.date}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Daily Checklist Panel */}
        <div className="lg:col-span-5 rounded-[24px] border-3 border-white bg-[#fffaf0] p-3.5 sm:p-4 shadow-[0_0_0_1px_#e9dec4,0_8px_18px_rgba(120,95,40,0.1)]">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display text-base font-black text-[#1553b8]">اليوم بالعيلة</h3>
            <span className="text-xs font-bold text-emerald-700 tabular-nums">
              {dailyTodos.filter((t) => t.done).length} / {dailyTodos.length} مكتمل
            </span>
          </div>

          <div className="space-y-2.5">
            {dailyTodos.length === 0 ? (
              <div className="py-6 text-center text-xs font-bold text-slate-400">
                لا توجد التزامات يومية مضافة بعد — أضف أول التزام من الأسفل ✨
              </div>
            ) : (
              dailyTodos.map((todo) => (
                <div
                  key={todo.id}
                  onClick={() => {
                    const updated = dailyTodos.map((t) =>
                      t.id === todo.id ? { ...t, done: !t.done } : t
                    );
                    setDailyTodos(updated);
                    Storage.setDailyTodos(updated);
                  }}
                  className={`flex items-center gap-2.5 rounded-xl border p-2.5 text-xs font-bold transition cursor-pointer ${
                    todo.done
                      ? 'border-emerald-200 bg-emerald-50/70 text-slate-400 line-through'
                      : 'border-amber-200/80 bg-white text-slate-800 hover:border-blue-300'
                  }`}
                >
                  <div
                    className={`flex h-5 w-5 items-center justify-center rounded-lg border-2 transition ${
                      todo.done ? 'border-emerald-600 bg-emerald-500 text-white' : 'border-slate-300 bg-white'
                    }`}
                  >
                    {todo.done && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                  </div>
                  <span className="flex-1">{todo.text}</span>
                </div>
              ))
            )}
          </div>

          {/* Quick Add input */}
          <form onSubmit={handleAddTodo} className="mt-4 flex gap-2">
            <input
              type="text"
              value={newTodoInput}
              onChange={(e) => setNewTodoInput(e.target.value)}
              placeholder="أضيفي التزام سريع..."
              className="flex-1 rounded-xl border-2 border-[#e9dec4] bg-white px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
            />
            <button
              type="submit"
              className="toy-btn toy-btn-green py-2 px-3 text-xs rounded-xl"
            >
              ＋
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
