import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  CloudRain,
  Droplets,
  MapPin,
  RefreshCw,
  Sunrise,
  Sunset,
  Wind
} from 'lucide-react';
import { WeatherData } from '../../types';
import { cityCoords } from '../../data/mockData';
import { convertDigits, formatDisplayTime, useDisplayPrefs } from '../../utils/formatPrefs';

interface HomeWeatherCardProps {
  weather: WeatherData;
  currentCityKey: string;
  onCityChange: (cityKey: string) => void;
  onRefresh: () => void;
  onOpenDetails: () => void;
  familyAdvice?: string;
}

type WeatherCardTab = 'now' | 'hourly' | 'week';

type SkyMood = 'sunny' | 'partly' | 'cloudy' | 'rain' | 'storm' | 'snow' | 'fog';

function detectSkyMood(icon: string, desc: string): SkyMood {
  if (icon === '⛈️' || desc.includes('عاصفة')) return 'storm';
  if (icon === '❄️' || icon === '🌨️' || desc.includes('ثلج')) return 'snow';
  if (icon === '🌧️' || icon === '🌦️' || desc.includes('مطر') || desc.includes('ممطر') || desc.includes('رذاذ')) return 'rain';
  if (icon === '🌫️' || desc.includes('ضباب')) return 'fog';
  if (icon === '☁️' || desc.includes('غائم كلياً')) return 'cloudy';
  if (icon === '⛅' || icon === '🌤️' || desc.includes('جزئياً')) return 'partly';
  return 'sunny';
}

const SKY_THEMES: Record<
  SkyMood,
  {
    headerGradient: string;
    borderAccent: string;
    ringColor: string;
  }
> = {
  sunny: {
    headerGradient: 'from-[#1464d8] via-[#2684f0] to-[#4aa8fb]',
    borderAccent: '#b8d7fb',
    ringColor: 'rgba(255, 224, 122, 0.28)'
  },
  partly: {
    headerGradient: 'from-[#185cc4] via-[#2b7ae2] to-[#569ef2]',
    borderAccent: '#bdd7f8',
    ringColor: 'rgba(255, 232, 160, 0.22)'
  },
  cloudy: {
    headerGradient: 'from-[#284d85] via-[#3968a6] to-[#5a8ac4]',
    borderAccent: '#bfd2eb',
    ringColor: 'rgba(255, 255, 255, 0.16)'
  },
  rain: {
    headerGradient: 'from-[#1a3c74] via-[#275498] to-[#3c73ba]',
    borderAccent: '#b3cce8',
    ringColor: 'rgba(186, 224, 255, 0.18)'
  },
  storm: {
    headerGradient: 'from-[#182f5c] via-[#24437c] to-[#385c9e]',
    borderAccent: '#aebfe0',
    ringColor: 'rgba(255, 214, 102, 0.2)'
  },
  snow: {
    headerGradient: 'from-[#1e5296] via-[#3474c4] to-[#63a0e4]',
    borderAccent: '#c4def7',
    ringColor: 'rgba(255, 255, 255, 0.24)'
  },
  fog: {
    headerGradient: 'from-[#35557d] via-[#4c7099] to-[#6d90b5]',
    borderAccent: '#c4d3e3',
    ringColor: 'rgba(255, 255, 255, 0.18)'
  }
};

const WeatherVectorArt: React.FC<{ mood: SkyMood }> = ({ mood }) => {
  return (
    <svg
      viewBox="0 0 88 88"
      className="h-[74px] w-[74px] sm:h-[84px] sm:w-[84px] shrink-0 drop-shadow-[0_6px_14px_rgba(10,30,70,0.22)]"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="wSunGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fff2a6" />
          <stop offset="55%" stopColor="#ffc83b" />
          <stop offset="100%" stopColor="#f59e0b" />
        </linearGradient>
        <linearGradient id="wCloudGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#dceaff" />
        </linearGradient>
        <linearGradient id="wCloudBack" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#e5f0ff" />
          <stop offset="100%" stopColor="#bdd5f5" />
        </linearGradient>
      </defs>

      {/* Sun for sunny or partly cloudy */}
      {(mood === 'sunny' || mood === 'partly') && (
        <g transform={mood === 'partly' ? 'translate(12, -8) scale(0.76)' : 'translate(0, 0)'}>
          <circle cx="44" cy="44" r="24" fill="rgba(255, 224, 120, 0.28)" />
          <circle cx="44" cy="44" r="17" fill="url(#wSunGrad)" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <line
              key={deg}
              x1="44"
              y1="14"
              x2="44"
              y2="21"
              stroke="#ffe27a"
              strokeWidth="3.2"
              strokeLinecap="round"
              transform={`rotate(${deg} 44 44)`}
            />
          ))}
        </g>
      )}

      {/* Cloud body for non-pure-sunny */}
      {mood !== 'sunny' && (
        <g transform={mood === 'partly' ? 'translate(-4, 10)' : 'translate(0, 4)'}>
          {(mood === 'cloudy' || mood === 'storm' || mood === 'rain') && (
            <path
              d="M27 42h36a11 11 0 0 0 1-22 15 15 0 0 0-29-4A12 12 0 0 0 27 42Z"
              fill="url(#wCloudBack)"
              opacity="0.72"
              transform="translate(6, -8) scale(0.88)"
            />
          )}
          <path
            d="M22 56h42a13 13 0 0 0 2-25.8A18 18 0 0 0 31.2 25 14 14 0 0 0 22 56Z"
            fill="url(#wCloudGrad)"
          />
        </g>
      )}

      {/* Raindrops */}
      {(mood === 'rain' || mood === 'storm') && (
        <g stroke="#7dd3fc" strokeWidth="3.8" strokeLinecap="round">
          <line x1="25" y1="62" x2="21" y2="73" />
          <line x1="37" y1="63" x2="33" y2="76" />
          <line x1="49" y1="63" x2="45" y2="75" />
          <line x1="61" y1="62" x2="57" y2="73" />
        </g>
      )}

      {/* Lightning bolt */}
      {mood === 'storm' && (
        <path
          d="M46 53l-7 13h7l-4 12 13-16h-7l4-9Z"
          fill="#ffd54f"
          stroke="#fff7cc"
          strokeWidth="1"
          strokeLinejoin="round"
        />
      )}

      {/* Snowflakes */}
      {mood === 'snow' && (
        <g fill="#ffffff">
          <circle cx="30" cy="68" r="3" />
          <circle cx="44" cy="73" r="3.4" />
          <circle cx="58" cy="68" r="3" />
        </g>
      )}

      {/* Fog bars */}
      {mood === 'fog' && (
        <g stroke="#e3f0ff" strokeWidth="3.2" strokeLinecap="round" opacity="0.9">
          <line x1="20" y1="67" x2="64" y2="67" />
          <line x1="28" y1="75" x2="58" y2="75" />
        </g>
      )}
    </svg>
  );
};

export const HomeWeatherCard: React.FC<HomeWeatherCardProps> = ({
  weather,
  currentCityKey,
  onCityChange,
  onRefresh,
  onOpenDetails
}) => {
  const { numeralStyle, timeFormat } = useDisplayPrefs();
  const [activeTab, setActiveTab] = useState<WeatherCardTab>('now');
  const [selectedHourIdx, setSelectedHourIdx] = useState<number>(0);

  const mood = useMemo(() => detectSkyMood(weather.icon, weather.desc), [weather.icon, weather.desc]);
  const theme = SKY_THEMES[mood];

  const tempMin = weather.tempMin ?? weather.temp - 4;
  const tempMax = weather.tempMax ?? weather.temp + 4;
  const thermalProgress = useMemo(() => {
    const span = Math.max(1, tempMax - tempMin);
    const pct = ((weather.temp - tempMin) / span) * 100;
    return Math.max(8, Math.min(92, pct));
  }, [weather.temp, tempMin, tempMax]);

  const hourlySlots = weather.hourly?.slice(0, 6) || [];
  const activeHour = hourlySlots[selectedHourIdx] || hourlySlots[0];
  const dailySlots = weather.daily?.slice(0, 5) || [];

  const formatTimeClean = (t?: string) => {
    if (!t) return '';
    return formatDisplayTime(t, { timeFormat, numeralStyle });
  };

  return (
    <section
      className="overflow-hidden rounded-[24px] border-4 border-white bg-[#fffdf8] shadow-[0_0_0_1px_#d8e2ef,0_8px_20px_rgba(21,83,184,0.12)]"
    >
      {/* ==================== TOP ATMOSPHERIC HERO ==================== */}
      <div
        onClick={onOpenDetails}
        className={`relative cursor-pointer bg-gradient-to-br ${theme.headerGradient} px-3 pt-2.5 pb-2.5 sm:px-4 sm:pt-3 sm:pb-3 text-white overflow-hidden`}
      >
        {/* Subtle atmospheric light aura */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-12 -top-12 h-40 w-40 rounded-full blur-2xl"
          style={{ background: theme.ringColor }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 -right-10 h-36 w-36 rounded-full bg-white/10 blur-2xl"
        />

        {/* Row 1: City Picker + Refresh + Full Forecast trigger */}
        <div
          className="relative z-10 flex items-center justify-between gap-2"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="relative flex items-center">
            <MapPin className="pointer-events-none absolute right-2.5 h-4 w-4 text-amber-200" />
            <select
              value={currentCityKey}
              onChange={(e) => onCityChange(e.target.value)}
              aria-label="اختيار المدينة"
              className="appearance-none min-h-[34px] rounded-xl border border-white/35 bg-white/15 pl-7 pr-8 text-sm sm:text-base font-black text-white backdrop-blur-xs outline-none transition hover:bg-white/25 focus:ring-2 focus:ring-white/60 cursor-pointer"
            >
              {Object.entries(cityCoords).map(([key, item]) => (
                <option key={key} value={key} className="text-slate-900 bg-white font-bold">
                  {item.name}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute left-2 h-4 w-4 text-white/90" />
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onRefresh}
              disabled={weather.loading}
              aria-label="تحديث حالة الطقس"
              title="تحديث حالة الطقس"
              className="flex h-8.5 w-8.5 items-center justify-center rounded-xl border border-white/35 bg-white/15 text-white hover:bg-white/25 active:scale-95 transition"
            >
              <RefreshCw className={`h-4 w-4 ${weather.loading ? 'animate-spin' : ''}`} />
            </button>

            <button
              type="button"
              onClick={onOpenDetails}
              className="flex h-8.5 items-center gap-1 rounded-xl border border-white/35 bg-white/20 px-2.5 text-xs sm:text-sm font-black text-white hover:bg-white/30 active:scale-95 transition whitespace-nowrap"
            >
              <span>النشرة الكاملة</span>
              <ChevronLeft className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Row 2: Massive Crystal-Clear Temp + Weather Illustration + Thermal Range */}
        <div className="relative z-10 mt-1.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
            <div className="flex items-start" dir="ltr">
              <span className="font-display text-[68px] sm:text-[78px] font-black leading-[0.86] tracking-tight text-white tabular-nums drop-shadow-[0_3px_10px_rgba(10,35,85,0.28)]">
                {weather.loading ? '--' : convertDigits(String(weather.temp), numeralStyle)}
              </span>
              <span className="text-4xl sm:text-5xl font-black text-amber-200 leading-none mt-0.5">
                °
              </span>
            </div>

            <div className="min-w-0 space-y-0.5">
              <div className="font-display text-lg sm:text-xl font-black text-white leading-tight truncate">
                {weather.desc}
              </div>
              <div className="text-sm font-extrabold text-sky-100 tabular-nums leading-snug">
                الشعور الفعلي {convertDigits(String(weather.feelsLike ?? weather.temp), numeralStyle)}°
              </div>

              {/* Thermal Min–Max Visual Bar */}
              <div className="flex items-center gap-1.5 pt-0.5 text-sm font-black tabular-nums">
                <span className="text-sky-100">
                  ↓{convertDigits(String(tempMin), numeralStyle)}°
                </span>
                <div className="relative h-2 w-20 sm:w-28 rounded-full bg-white/25 overflow-visible">
                  <div className="h-full w-full rounded-full bg-gradient-to-l from-amber-300 via-sky-200 to-sky-300 opacity-90" />
                  <span
                    className="absolute top-1/2 -translate-y-1/2 h-3.5 w-3.5 rounded-full border-2 border-[#1553b8] bg-white shadow-xs transition-all"
                    style={{ right: `calc(${thermalProgress}% - 7px)` }}
                  />
                </div>
                <span className="text-amber-200">
                  ↑{convertDigits(String(tempMax), numeralStyle)}°
                </span>
              </div>
            </div>
          </div>

          <WeatherVectorArt mood={mood} />
        </div>
      </div>

      {/* ==================== INTERACTIVE LOWER DECK ==================== */}
      <div className="bg-[#fffdf8] px-2.5 pt-2 pb-2.5 sm:px-3.5 space-y-2">
        {/* Segmented Mode Switcher: Now | Hourly | Weekly */}
        <div className="grid grid-cols-3 gap-1 rounded-2xl border border-[#eadec4] bg-[#f8f1e2] p-0.5">
          {(
            [
              { id: 'now', label: 'الآن' },
              { id: 'hourly', label: 'ساعة بساعة' },
              { id: 'week', label: 'الأسبوع' }
            ] as Array<{ id: WeatherCardTab; label: string }>
          ).map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[34px] rounded-xl text-sm font-black transition active:scale-[0.98] whitespace-nowrap ${
                  isActive
                    ? 'bg-white text-[#1553b8] shadow-xs border border-[#e3d4b4]/70'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: LIVE CLEAR METRICS + SUN TIMES + ADVICE */}
        {activeTab === 'now' && (
          <div className="space-y-2 animate-fade-in">
            <div className="grid grid-cols-3 divide-x divide-x-reverse divide-[#efe5cf] text-center">
              {/* Humidity */}
              <div className="px-1.5 py-0.5 space-y-0.5">
                <div className="flex items-center justify-center gap-1 text-xs sm:text-sm font-black text-slate-600">
                  <Droplets className="h-3.5 w-3.5 text-sky-500 shrink-0" />
                  <span>الرطوبة</span>
                </div>
                <div className="text-2xl sm:text-[28px] font-black text-[#243044] leading-tight tabular-nums">
                  {convertDigits(String(weather.humidity), numeralStyle)}
                  <span className="text-sm font-black text-slate-500 mr-0.5">%</span>
                </div>
                <div className="mx-auto h-1.5 w-16 rounded-full bg-slate-200/80 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-sky-500 transition-all"
                    style={{ width: `${Math.min(100, Math.max(8, weather.humidity))}%` }}
                  />
                </div>
              </div>

              {/* Wind */}
              <div className="px-1.5 py-0.5 space-y-0.5">
                <div className="flex items-center justify-center gap-1 text-xs sm:text-sm font-black text-slate-600">
                  <Wind className="h-3.5 w-3.5 text-teal-600 shrink-0" />
                  <span>الرياح</span>
                </div>
                <div className="text-2xl sm:text-[28px] font-black text-[#243044] leading-tight tabular-nums">
                  {convertDigits(String(weather.windSpeed), numeralStyle)}
                  <span className="text-xs sm:text-sm font-black text-slate-500 mr-1">كم/س</span>
                </div>
                <div className="text-xs font-extrabold text-slate-500 truncate">
                  {weather.windDirection || 'غربية'}
                </div>
              </div>

              {/* Rain Probability */}
              <div className="px-1.5 py-0.5 space-y-0.5">
                <div className="flex items-center justify-center gap-1 text-xs sm:text-sm font-black text-slate-600">
                  <CloudRain className="h-3.5 w-3.5 text-[#1f6fe0] shrink-0" />
                  <span>المطر</span>
                </div>
                <div className="text-2xl sm:text-[28px] font-black text-[#1553b8] leading-tight tabular-nums">
                  {convertDigits(String(weather.precipProb ?? 0), numeralStyle)}
                  <span className="text-sm font-black text-blue-500 mr-0.5">%</span>
                </div>
                <div className="mx-auto h-1.5 w-16 rounded-full bg-slate-200/80 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#1f6fe0] transition-all"
                    style={{ width: `${Math.min(100, Math.max(5, weather.precipProb ?? 0))}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Clean Sunrise / Sunset Footer */}
            <div className="border-t border-[#efe5cf] pt-2 flex items-center justify-between text-xs sm:text-sm font-black text-slate-700 tabular-nums">
              <span className="inline-flex items-center gap-1">
                <Sunrise className="h-4 w-4 text-amber-500" />
                <span>الشروق {formatTimeClean(weather.sunrise || '06:12')}</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <Sunset className="h-4 w-4 text-orange-500" />
                <span>الغروب {formatTimeClean(weather.sunset || '18:35')}</span>
              </span>
            </div>
          </div>
        )}

        {/* TAB 2: INTERACTIVE HOURLY FORECAST */}
        {activeTab === 'hourly' && (
          <div className="space-y-2 animate-fade-in">
            {hourlySlots.length === 0 ? (
              <p className="py-3 text-center text-sm font-bold text-slate-400">
                جاري تحميل توقعات الساعات...
              </p>
            ) : (
              <>
                <div className="grid grid-cols-6 gap-1">
                  {hourlySlots.map((slot, idx) => {
                    const selected = idx === selectedHourIdx;
                    return (
                      <button
                        key={`${slot.time}-${idx}`}
                        type="button"
                        onClick={() => setSelectedHourIdx(idx)}
                        className={`flex flex-col items-center justify-between rounded-xl border py-1.5 px-0.5 transition active:scale-95 ${
                          selected
                            ? 'border-[#1f6fe0] bg-[#e8f2ff] text-[#1553b8] shadow-xs'
                            : 'border-[#efe5cf] bg-white text-slate-700 hover:border-blue-300'
                        }`}
                      >
                        <span className="text-xs font-black tabular-nums truncate w-full text-center">
                          {formatTimeClean(slot.time).replace(':00', '')}
                        </span>
                        <span className="my-0.5 text-2xl leading-none">{slot.icon}</span>
                        <span className="text-base sm:text-lg font-black tabular-nums leading-tight">
                          {convertDigits(String(slot.temp), numeralStyle)}°
                        </span>
                      </button>
                    );
                  })}
                </div>

                {activeHour && (
                  <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-[#efe5cf] pt-1.5 text-sm font-black text-slate-700 tabular-nums">
                    <span className="text-[#1553b8]">
                      {formatTimeClean(activeHour.time)} · {activeHour.desc}
                    </span>
                    <div className="flex items-center gap-2.5 text-xs sm:text-sm font-black">
                      <span>☔ {convertDigits(String(activeHour.precipProb), numeralStyle)}%</span>
                      <span>💨 {convertDigits(String(activeHour.windSpeed), numeralStyle)} كم/س</span>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* TAB 3: INTERACTIVE 5-DAY WEEK PREVIEW */}
        {activeTab === 'week' && (
          <div className="space-y-1 animate-fade-in">
            {dailySlots.length === 0 ? (
              <p className="py-3 text-center text-sm font-bold text-slate-400">
                جاري تحميل توقعات الأسبوع...
              </p>
            ) : (
              <>
                <div className="divide-y divide-[#efe5cf]">
                  {dailySlots.map((day, idx) => (
                    <button
                      key={day.date}
                      type="button"
                      onClick={onOpenDetails}
                      className="flex w-full items-center justify-between gap-1.5 py-1 px-1 text-right hover:bg-[#fff7e2] rounded-xl transition"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-2xl shrink-0 leading-none">{day.icon}</span>
                        <span
                          className={`text-sm sm:text-base font-black truncate ${
                            idx === 0 ? 'text-[#1553b8]' : 'text-slate-800'
                          }`}
                        >
                          {day.dayName}
                        </span>
                        <span className="hidden sm:inline text-xs font-bold text-slate-500 truncate">
                          · {day.desc}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 tabular-nums">
                        <span className="text-xs font-black text-sky-700 w-11 text-left">
                          {day.precipProb > 0
                            ? `☔${convertDigits(String(day.precipProb), numeralStyle)}%`
                            : ''}
                        </span>
                        <span className="text-sm font-extrabold text-slate-500 w-8 text-center">
                          {convertDigits(String(day.tempMin), numeralStyle)}°
                        </span>
                        <div className="h-1.5 w-11 rounded-full bg-slate-200 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-l from-amber-500 via-amber-400 to-sky-400"
                            style={{
                              width: `${Math.min(100, Math.max(32, ((day.tempMax - day.tempMin) / 16) * 100))}%`
                            }}
                          />
                        </div>
                        <span className="text-base sm:text-lg font-black text-[#1553b8] w-8 text-center">
                          {convertDigits(String(day.tempMax), numeralStyle)}°
                        </span>
                      </div>
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={onOpenDetails}
                  className="w-full pt-0.5 text-center text-sm font-black text-[#1f6fe0] hover:underline"
                >
                  عرض تفاصيل الـ {convertDigits('7', numeralStyle)} أيام والمؤشرات الكاملة ←
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
