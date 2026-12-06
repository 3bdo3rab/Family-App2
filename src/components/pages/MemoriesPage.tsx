import React, { useState } from 'react';
import { Memory, FamilyMember, CustomMemoryType } from '../../types';
import { DEFAULT_MEMORY_TYPES } from '../../data/mockData';
import { playMemoryAudio } from '../../utils/audioPlayer';
import { TagBadges } from '../common/MemberTagPicker';
import {
  Plus,
  Sparkles,
  Filter,
  Volume2,
  Printer,
  CalendarHeart,
  X,
  BookOpen,
  Mic,
  Pencil
} from 'lucide-react';

interface MemoriesPageProps {
  memories: Memory[];
  members: FamilyMember[];
  customMemoryTypes: CustomMemoryType[];
  onOpenAddMemory: () => void;
  onEditMemory: (memory: Memory) => void;
  onViewMemory: (memory: Memory) => void;
}

export const MemoriesPage: React.FC<MemoriesPageProps> = ({
  memories,
  members,
  customMemoryTypes,
  onOpenAddMemory,
  onEditMemory,
  onViewMemory
}) => {
  const allMemoryTypes = [...DEFAULT_MEMORY_TYPES, ...customMemoryTypes];
  const getMemoryTypeLabel = (typeId: string) =>
    allMemoryTypes.find((t) => t.id === typeId)?.label || 'ذكرى';
  const [childFilter, setChildFilter] = useState('العيلة');
  const [typeFilter, setTypeFilter] = useState('all');
  const [onlyAudioFilter, setOnlyAudioFilter] = useState(false);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [showPrintAlbum, setShowPrintAlbum] = useState(false);
  const [albumCustomTitle, setAlbumCustomTitle] = useState('دفتر ذكريات عائلتنا الغالية');

  const filtered = memories.filter((m) => {
    const matchChild = childFilter === 'العيلة' || m.child === childFilter;
    const matchType = typeFilter === 'all' || m.type === typeFilter;
    const matchAudio = !onlyAudioFilter || Boolean(m.audioData);
    return matchChild && matchType && matchAudio;
  });

  // Pick a nostalgic "On This Day / Featured Memory"
  const featuredMemory =
    memories.find((m) => m.type === 'birthday' || m.audioData) || memories[memories.length - 1];

  const handlePlayAudio = (e: React.MouseEvent, memory: Memory) => {
    e.stopPropagation();
    if (!memory.audioData) return;
    setPlayingId(memory.id);
    playMemoryAudio(memory.audioData, () => {
      setPlayingId((prev) => (prev === memory.id ? null : prev));
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-black text-[#1553b8] flex items-center gap-2">
            <Sparkles className="h-6 w-6 text-amber-500" />
            ذكرياتنا والألبوم الصوتي
          </h2>
          <p className="text-xs font-bold text-[#7b8496]">
            {filtered.length} {filtered.length === 1 ? 'ذكرى محفوظة' : 'ذكريات محفوظة'} · صور وتسجيلات صوتية لأحلى اللحظات
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowPrintAlbum(true)}
            className="toy-btn toy-btn-purple text-xs py-2 px-3.5"
          >
            <Printer className="h-4 w-4" /> تصدير ألبوم PDF للطباعة
          </button>
          <button onClick={onOpenAddMemory} className="toy-btn toy-btn-red text-xs py-2 px-4">
            <Plus className="h-4 w-4" /> ذكرى جديدة (صورة/صوت)
          </button>
        </div>
      </div>

      {/* "On This Day" Nostalgia Banner */}
      {featuredMemory && (
        <div
          onClick={() => onViewMemory(featuredMemory)}
          className="cursor-pointer rounded-[26px] border-4 border-white bg-gradient-to-l from-[#fff3cf] via-[#fffaf0] to-[#e1efff] p-5 shadow-[0_0_0_1px_#f0cf7a,0_10px_22px_rgba(120,95,40,0.12)] transition hover:shadow-lg"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-4">
              <div className="flex h-16 w-16 flex-shrink-0 items-center justify-center rounded-2xl bg-white text-3xl shadow-sm border-2 border-amber-200">
                {featuredMemory.icon || '🌟'}
              </div>
              <div className="space-y-1 text-right">
                <div className="flex items-center gap-2 text-xs font-black text-amber-800">
                  <CalendarHeart className="h-4 w-4 text-red-500" />
                  <span>في مثل هذه الأيام · ذكرى لا تُنسى</span>
                </div>
                <h3 className="font-display text-lg font-black text-[#1553b8]">
                  {featuredMemory.title} — {featuredMemory.child}
                </h3>
                <p className="text-xs font-bold text-slate-600 line-clamp-2">
                  {featuredMemory.details}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
              {featuredMemory.audioData && (
                <button
                  onClick={(e) => handlePlayAudio(e, featuredMemory)}
                  className={`toy-btn ${
                    playingId === featuredMemory.id ? 'toy-btn-green' : 'toy-btn-blue'
                  } text-xs py-2 px-3.5 whitespace-nowrap`}
                >
                  <Volume2 className={`h-4 w-4 ${playingId === featuredMemory.id ? 'animate-bounce' : ''}`} />
                  <span>
                    {playingId === featuredMemory.id
                      ? 'جاري الاستماع...'
                      : `استماع للصوت (${featuredMemory.audioDuration || '0:06'})`}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border-2 border-white bg-[#fffaf0] p-3 shadow-sm">
        <div className="flex items-center gap-2 flex-1 min-w-[140px]">
          <Filter className="h-4 w-4 text-slate-400 shrink-0" />
          <select
            value={childFilter}
            onChange={(e) => setChildFilter(e.target.value)}
            className="w-full rounded-xl border border-amber-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 outline-none focus:ring-2 focus:ring-blue-400"
          >
            <option value="العيلة">كل العيلة</option>
            {members.map((m) => (
              <option key={m.id} value={m.name}>
                {m.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex-1 min-w-[140px]">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="w-full rounded-xl border border-amber-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 outline-none focus:ring-2 focus:ring-blue-400"
          >
            <option value="all">كل التصنيفات</option>
            {allMemoryTypes.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label} {t.icon}
              </option>
            ))}
          </select>
        </div>

        <button
          onClick={() => setOnlyAudioFilter(!onlyAudioFilter)}
          className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-black transition whitespace-nowrap ${
            onlyAudioFilter
              ? 'bg-[#1f6fe0] text-white shadow-sm'
              : 'bg-white text-slate-700 border border-amber-200 hover:bg-amber-50'
          }`}
        >
          <Mic className="h-3.5 w-3.5" />
          <span>التسجيلات الصوتية فقط</span>
        </button>
      </div>

      {/* Memories Photo & Audio Tile Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.length === 0 ? (
          <div className="col-span-full py-16 text-center rounded-3xl border-2 border-dashed border-amber-300 bg-white/60 p-6">
            <span className="text-4xl">🎙️📸</span>
            <h4 className="mt-2 text-base font-black text-slate-700">ما في ذكريات مطابقة للفلتر</h4>
            <p className="text-xs text-slate-500 font-bold mt-1">
              سجّلي أول كلمة أو التقطي صورة حلوة لتوثيق لحظات العائلة.
            </p>
            <button onClick={onOpenAddMemory} className="toy-btn toy-btn-blue text-xs mt-4 py-2 px-4">
              + إضافة ذكرى جديدة
            </button>
          </div>
        ) : (
          filtered.map((memory) => {
            const isPlaying = playingId === memory.id;
            return (
              <div
                key={memory.id}
                onClick={() => onViewMemory(memory)}
                className="group cursor-pointer overflow-hidden rounded-[22px] border-4 border-white bg-[#fffaf0] shadow-[0_0_0_1px_#e9dec4,0_8px_18px_rgba(120,95,40,0.1)] transition hover:-translate-y-1 hover:shadow-xl flex flex-col"
              >
                {/* Photo Area (compact when no photo) */}
                {memory.photo ? (
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-gradient-to-br from-amber-100 to-orange-100 flex items-center justify-center">
                    <img
                      src={memory.photo}
                      alt={memory.title}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                    {memory.audioData && (
                      <button
                        onClick={(e) => handlePlayAudio(e, memory)}
                        className={`absolute bottom-3 left-3 flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-black text-white shadow-md transition active:scale-95 ${
                          isPlaying ? 'bg-emerald-600' : 'bg-[#1f6fe0]/95 hover:bg-[#1553b8]'
                        }`}
                      >
                        <Volume2 className={`h-3.5 w-3.5 ${isPlaying ? 'animate-ping' : ''}`} />
                        <span>{isPlaying ? 'يُشغّل الآن...' : `صوت ${memory.audioDuration || '0:06'}`}</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-2 bg-gradient-to-l from-amber-100/80 to-orange-100/60 px-4 py-2.5">
                    <span className="text-2xl">{memory.icon || '✨'}</span>
                    {memory.audioData && (
                      <button
                        onClick={(e) => handlePlayAudio(e, memory)}
                        className={`flex items-center gap-1.5 rounded-xl px-3 py-1 text-xs font-black text-white shadow-sm transition active:scale-95 ${
                          isPlaying ? 'bg-emerald-600' : 'bg-[#1f6fe0]/95 hover:bg-[#1553b8]'
                        }`}
                      >
                        <Volume2 className={`h-3.5 w-3.5 ${isPlaying ? 'animate-ping' : ''}`} />
                        <span>{isPlaying ? 'يُشغّل الآن...' : `صوت ${memory.audioDuration || '0:06'}`}</span>
                      </button>
                    )}
                  </div>
                )}

                {/* Body */}
                <div className="p-3.5 text-right flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <div className="text-[11px] font-bold text-slate-500 truncate">
                        <span>{getMemoryTypeLabel(memory.type)}</span>
                        <span className="mx-1.5">·</span>
                        <span className="text-[#1f6fe0]">{memory.child}</span>
                        <span className="mx-1.5">·</span>
                        <span className="tabular-nums">{memory.dateLabel || memory.date}</span>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onEditMemory(memory);
                        }}
                        className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-blue-200 bg-blue-50/80 px-2.5 py-1 text-[11px] font-black text-[#1553b8] hover:bg-blue-100 transition"
                      >
                        <Pencil className="h-3 w-3" />
                        <span>تعديل</span>
                      </button>
                    </div>

                    <h3 className="truncate font-display text-base font-bold text-slate-900">
                      {memory.title}
                    </h3>

                    {memory.details && (
                      <p className="mt-1 line-clamp-2 text-xs font-normal text-slate-600 leading-relaxed">
                        {memory.details}
                      </p>
                    )}

                    <TagBadges tags={memory.taggedMembers} className="mt-2" />
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Printable Album Booklet Preview Modal */}
      {showPrintAlbum && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm overflow-y-auto"
          onClick={() => setShowPrintAlbum(false)}
        >
          <div
            className="relative w-full max-w-3xl rounded-[28px] border-4 border-white bg-[#fffaf0] p-6 shadow-2xl text-right max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Controls (Hidden on Print) */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-6 border-b border-amber-200 print:hidden">
              <div className="flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-purple-600" />
                <h3 className="font-display text-lg font-black text-[#1553b8]">
                  معاينة وتصدير ألبوم العيلة المطبوع (PDF)
                </h3>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="toy-btn toy-btn-blue text-xs py-2 px-4"
                >
                  <Printer className="h-4 w-4" /> طباعة / حفظ كـ PDF الآن
                </button>
                <button
                  onClick={() => setShowPrintAlbum(false)}
                  className="p-2 text-slate-400 hover:text-slate-700"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Album Title Customizer */}
            <div className="mb-5 flex flex-wrap items-center gap-3 bg-white p-3 rounded-2xl border border-amber-200 print:hidden">
              <label className="text-xs font-black text-slate-700">عنوان غلاف الألبوم:</label>
              <input
                type="text"
                value={albumCustomTitle}
                onChange={(e) => setAlbumCustomTitle(e.target.value)}
                className="flex-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
              />
            </div>

            {/* Printable Booklet Sheet */}
            <div className="rounded-2xl border-2 border-[#e9dec4] bg-white p-6 sm:p-8 space-y-6">
              {/* Cover Header */}
              <div className="text-center border-b-2 border-dashed border-amber-200 pb-6">
                <div className="text-4xl mb-2">📖✨</div>
                <h1 className="font-display text-2xl sm:text-3xl font-black text-[#1553b8]">
                  {albumCustomTitle}
                </h1>
                <p className="text-xs font-bold text-slate-500 mt-1">
                  {childFilter === 'العيلة' ? 'جميع أفراد العيلة' : `ذكريات ${childFilter}`} · إجمالي اللحظات الموثقة: {filtered.length}
                </p>
              </div>

              {/* Memories Booklet Entries */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {filtered.map((mem, idx) => (
                  <div
                    key={mem.id}
                    className="flex gap-3.5 rounded-2xl border border-amber-200/80 bg-[#fffaf0] p-4"
                  >
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-3xl overflow-hidden">
                      {mem.photo ? (
                        <img src={mem.photo} alt={mem.title} className="h-full w-full object-cover" />
                      ) : (
                        mem.icon || '✨'
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="text-[11px] font-bold text-slate-500">
                        <span>#{idx + 1}</span>
                        <span className="mx-1">·</span>
                        <span>{mem.child}</span>
                        <span className="mx-1">·</span>
                        <span className="tabular-nums">{mem.date}</span>
                      </div>
                      <h4 className="font-display text-sm font-black text-slate-900">{mem.title}</h4>
                      <p className="text-xs text-slate-600 leading-relaxed">{mem.details}</p>
                      {mem.audioData && (
                        <div className="text-[10px] font-bold text-blue-700 pt-1">
                          🎙️ مرفق تسجيل صوتي ({mem.audioDuration || '0:06'})
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-4 border-t border-slate-100 text-center text-[11px] font-bold text-slate-400">
                تم التصدير من تطبيق «دفتر العيلة» — كل لحظة إلها حكاية ♡
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
