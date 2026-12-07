import React, { useState } from 'react';
import { getLocalISODate } from '../../utils/formatPrefs';
import { RelativeMember, RelativeSide } from '../../types';
import {
  HeartHandshake,
  Plus,
  Phone,
  MessageCircle,
  Calendar,
  MapPin,
  Clock,
  Sparkles,
  Search,
  Filter,
  Check,
  Edit2,
  Trash2,
  UserCheck
} from 'lucide-react';

interface RelativesPageProps {
  relatives: RelativeMember[];
  onAddRelative: (relative: Omit<RelativeMember, 'id'>) => void;
  onUpdateRelative: (relative: RelativeMember) => void;
  onDeleteRelative: (id: string) => void;
  onLogContact: (id: string, type: 'call' | 'visit' | 'message') => void;
  onScheduleBirthdayInCalendar?: (name: string, birthday: string) => void;
  onShowToast: (msg: string) => void;
}

export const RelativesPage: React.FC<RelativesPageProps> = ({
  relatives,
  onAddRelative,
  onUpdateRelative,
  onDeleteRelative,
  onLogContact,
  onScheduleBirthdayInCalendar,
  onShowToast
}) => {
  const [activeFilter, setActiveFilter] = useState<'all' | RelativeSide>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form State
  const [name, setName] = useState('');
  const [side, setSide] = useState<RelativeSide>('mother');
  const [relation, setRelation] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [birthday, setBirthday] = useState('');
  const [emoji, setEmoji] = useState('🌸');
  const [notes, setNotes] = useState('');

  const relationPresets = {
    mother: ['خال (أخو الأم)', 'خالة (أخت الأم)', 'جد (أبو الأم)', 'جدة (أم الأم)', 'ابن خال', 'بنت خالة'],
    father: ['عم (أخو الأب)', 'عمة (أخت الأب)', 'جد (أبو الأب)', 'جدة (أم الأب)', 'ابن عم', 'بنت عمة'],
    both: ['قريب العيلة', 'نسب ومصاهرة']
  };

  const emojiPresets = ['🧔🏻‍♂️', '👨🏻‍💼', '🧕🏻', '👩🏻‍🏫', '👵🏻', '👴🏻', '🌸', '🌿', '❤️', '☕'];

  const openAddModal = () => {
    setEditingId(null);
    setName('');
    setSide('mother');
    setRelation('خال (أخو الأم)');
    setPhone('');
    setCity('');
    setBirthday('');
    setEmoji('🌸');
    setNotes('');
    setShowModal(true);
  };

  const openEditModal = (rel: RelativeMember) => {
    setEditingId(rel.id);
    setName(rel.name);
    setSide(rel.side);
    setRelation(rel.relation);
    setPhone(rel.phone || '');
    setCity(rel.city || '');
    setBirthday(rel.birthday || '');
    setEmoji(rel.emoji || '🌸');
    setNotes(rel.notes || '');
    setShowModal(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      onShowToast('الرجاء كتابة اسم القريب');
      return;
    }

    if (editingId) {
      const existing = relatives.find((r) => r.id === editingId);
      if (existing) {
        onUpdateRelative({
          ...existing,
          name: name.trim(),
          side,
          relation: relation.trim() || (side === 'mother' ? 'خال' : 'عم'),
          phone: phone.trim() || undefined,
          city: city.trim() || undefined,
          birthday: birthday || undefined,
          emoji,
          notes: notes.trim() || undefined
        });
        onShowToast('تم تحديث بيانات القريب بنجاح ♡');
      }
    } else {
      onAddRelative({
        name: name.trim(),
        side,
        relation: relation.trim() || (side === 'mother' ? 'خال' : 'عم'),
        phone: phone.trim() || undefined,
        city: city.trim() || undefined,
        birthday: birthday || undefined,
        emoji,
        notes: notes.trim() || undefined,
        lastContactDate: getLocalISODate(),
        lastContactType: 'call'
      });
      onShowToast(`تمت إضافة ${name} إلى قائمة الأقارب ♡`);
    }

    setShowModal(false);
  };

  // Filtered list
  const filteredRelatives = relatives.filter((rel) => {
    const matchesFilter = activeFilter === 'all' || rel.side === activeFilter;
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      rel.name.toLowerCase().includes(q) ||
      rel.relation.toLowerCase().includes(q) ||
      (rel.city && rel.city.toLowerCase().includes(q)) ||
      (rel.notes && rel.notes.toLowerCase().includes(q));
    return matchesFilter && matchesSearch;
  });

  // Stats
  const motherCount = relatives.filter((r) => r.side === 'mother').length;
  const fatherCount = relatives.filter((r) => r.side === 'father').length;

  return (
    <div className="space-y-6 text-right animate-fade-in">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-[26px] border-4 border-white bg-gradient-to-r from-rose-200 via-pink-100 to-amber-100 p-5 sm:p-6 shadow-[0_0_0_1px_#e9dec4,0_8px_20px_rgba(120,95,40,0.1)]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1 text-xs font-black text-rose-800 shadow-xs mb-2">
              <HeartHandshake className="h-4 w-4 text-rose-600" />
              صلة الرحم وحبايب العيلة
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-black text-[#1553b8]">
              شجرة الأقارب وصلة الرحم
            </h2>
            <p className="mt-1 text-xs sm:text-sm font-bold text-slate-700">
              توثيق الأهل والأقارب من طرف الأم وطرف الأب مع سجل الزيارات والاتصالات
            </p>
          </div>

          <button
            onClick={openAddModal}
            className="toy-btn toy-btn-green flex items-center gap-2 py-3 px-5 text-xs sm:text-sm shadow-md"
          >
            <Plus className="h-5 w-5 stroke-[3]" />
            إضافة قريب جديد
          </button>
        </div>

        {/* Quick Stats Pills */}
        <div className="mt-4 pt-3 border-t border-rose-300/40 flex flex-wrap items-center gap-3">
          <div className="rounded-xl bg-white/95 px-3.5 py-1.5 text-xs font-black text-slate-800 shadow-xs flex items-center gap-2">
            <span>🌸 من طرف الأم:</span>
            <span className="text-pink-600 font-extrabold">{motherCount} أفراد</span>
          </div>
          <div className="rounded-xl bg-white/95 px-3.5 py-1.5 text-xs font-black text-slate-800 shadow-xs flex items-center gap-2">
            <span>🌿 من طرف الأب:</span>
            <span className="text-emerald-700 font-extrabold">{fatherCount} أفراد</span>
          </div>
          <div className="rounded-xl bg-white/95 px-3.5 py-1.5 text-xs font-black text-slate-800 shadow-xs flex items-center gap-2">
            <span>👥 المجموع الكلي:</span>
            <span className="text-blue-700 font-extrabold">{relatives.length} قريب</span>
          </div>
        </div>
      </div>

      {/* Filter Tabs & Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
        {/* Tabs */}
        <div className="flex w-full sm:w-auto items-center gap-2 rounded-2xl bg-white p-1.5 border-2 border-[#e9dec4] shadow-xs">
          <button
            onClick={() => setActiveFilter('all')}
            className={`flex-1 sm:flex-initial rounded-xl px-4 py-2 text-xs font-black transition ${
              activeFilter === 'all'
                ? 'bg-[#1f6fe0] text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            الكل ({relatives.length})
          </button>
          <button
            onClick={() => setActiveFilter('mother')}
            className={`flex-1 sm:flex-initial rounded-xl px-4 py-2 text-xs font-black transition ${
              activeFilter === 'mother'
                ? 'bg-rose-500 text-white shadow-xs'
                : 'text-slate-600 hover:bg-rose-50'
            }`}
          >
            🌸 من طرف الأم ({motherCount})
          </button>
          <button
            onClick={() => setActiveFilter('father')}
            className={`flex-1 sm:flex-initial rounded-xl px-4 py-2 text-xs font-black transition ${
              activeFilter === 'father'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-emerald-50'
            }`}
          >
            🌿 من طرف الأب ({fatherCount})
          </button>
        </div>

        {/* Search */}
        <div className="relative w-full sm:w-72">
          <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث بالاسم، القرابة، المدينة..."
            className="w-full rounded-2xl border-2 border-[#e9dec4] bg-white pr-10 pl-4 py-2 text-xs font-bold text-slate-800 outline-none focus:border-blue-500 shadow-xs"
          />
        </div>
      </div>

      {/* Relatives Cards Grid */}
      {filteredRelatives.length === 0 ? (
        <div className="rounded-[26px] border-4 border-dashed border-amber-300 bg-[#fffaf0] p-10 text-center">
          <p className="text-sm font-black text-slate-600">
            {searchQuery ? 'لا توجد نتائج مطابقة لبحثك' : 'لا يوجد أقارب مضافون في هذا القسم حالياً'}
          </p>
          <button
            onClick={openAddModal}
            className="toy-btn toy-btn-primary mt-4 text-xs py-2 px-4 rounded-xl"
          >
            + أضف قريباً الآن
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredRelatives.map((rel) => {
            const isMotherSide = rel.side === 'mother';
            const isFatherSide = rel.side === 'father';

            return (
              <div
                key={rel.id}
                className="group relative flex flex-col justify-between rounded-[24px] border-4 border-white bg-[#fffaf0] p-4 sm:p-5 shadow-[0_0_0_1px_#e9dec4,0_8px_18px_rgba(120,95,40,0.1)] transition hover:-translate-y-1 hover:shadow-xl"
              >
                {/* Top Row: Avatar & Badges */}
                <div>
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="flex items-center gap-3">
                      <div
                        className={`flex h-14 w-14 items-center justify-center rounded-2xl text-3xl shadow-sm border-b-4 ${
                          isMotherSide
                            ? 'bg-gradient-to-b from-pink-300 to-rose-400 border-rose-500 text-white'
                            : isFatherSide
                            ? 'bg-gradient-to-b from-emerald-300 to-teal-500 border-teal-600 text-white'
                            : 'bg-gradient-to-b from-amber-300 to-orange-400 border-orange-500 text-white'
                        }`}
                      >
                        {rel.emoji || '👤'}
                      </div>
                      <div>
                        <h3 className="font-display text-base sm:text-lg font-black text-[#1553b8] leading-tight">
                          {rel.name}
                        </h3>
                        <span className="text-xs font-bold text-slate-600 mt-0.5 block">
                          {rel.relation}
                        </span>
                      </div>
                    </div>

                    {/* Side Badge */}
                    <span
                      className={`rounded-xl border px-2.5 py-1 text-[11px] font-black shrink-0 ${
                        isMotherSide
                          ? 'bg-pink-100 text-pink-900 border-pink-300'
                          : isFatherSide
                          ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                          : 'bg-amber-100 text-amber-900 border-amber-300'
                      }`}
                    >
                      {isMotherSide ? '🌸 طرف الأم' : isFatherSide ? '🌿 طرف الأب' : '💫 طرف مشترك'}
                    </span>
                  </div>

                  {/* Info Rows */}
                  <div className="space-y-1.5 my-3 text-xs font-bold text-slate-700 bg-white/70 p-3 rounded-2xl border border-amber-200/60">
                    {rel.city && (
                      <div className="flex items-center gap-2">
                        <MapPin className="h-3.5 w-3.5 text-blue-500 shrink-0" />
                        <span>{rel.city}</span>
                      </div>
                    )}
                    {rel.birthday && (
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Calendar className="h-3.5 w-3.5 text-rose-500 shrink-0" />
                          <span>الميلاد: {rel.birthday}</span>
                        </div>
                        {onScheduleBirthdayInCalendar && (
                          <button
                            onClick={() => onScheduleBirthdayInCalendar(rel.name, rel.birthday!)}
                            className="text-[10px] font-black text-blue-600 hover:underline"
                          >
                            + للروزنامة
                          </button>
                        )}
                      </div>
                    )}
                    {rel.lastContactDate && (
                      <div className="flex items-center gap-2 text-slate-500">
                        <Clock className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                        <span>
                          آخر تواصل:{' '}
                          <b className="text-slate-800">{rel.lastContactDate}</b>
                          {rel.lastContactType === 'call' && ' (اتصال 📞)'}
                          {rel.lastContactType === 'visit' && ' (زيارة ☕)'}
                          {rel.lastContactType === 'message' && ' (رسالة 💬)'}
                        </span>
                      </div>
                    )}
                    {rel.notes && (
                      <p className="mt-1 text-[11px] text-slate-600 italic bg-amber-50/50 p-2 rounded-xl border border-amber-200/40">
                        {rel.notes}
                      </p>
                    )}
                  </div>
                </div>

                {/* Bottom Action Bar */}
                <div className="mt-2 pt-2.5 border-t border-amber-200/50 flex flex-col gap-2">
                  {/* Contact Buttons */}
                  <div className="flex items-center gap-2">
                    {rel.phone ? (
                      <>
                        <a
                          href={`tel:${rel.phone}`}
                          className="flex-1 toy-btn toy-btn-green py-1.5 px-2 text-xs flex items-center justify-center gap-1.5 rounded-xl"
                        >
                          <Phone className="h-3.5 w-3.5" />
                          اتصال
                        </a>
                        <a
                          href={`https://wa.me/${rel.phone.replace(/[^0-9]/g, '')}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-1 toy-btn toy-btn-teal py-1.5 px-2 text-xs flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 text-white"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          واتساب
                        </a>
                      </>
                    ) : (
                      <span className="flex-1 text-center text-[11px] font-bold text-slate-400 py-1">
                        لا يوجد رقم هاتف
                      </span>
                    )}

                    {/* Quick Log Contact Buttons */}
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => onLogContact(rel.id, 'call')}
                        title="سجل اتصال هاتفي اليوم"
                        className="p-1.5 rounded-xl bg-blue-100 text-blue-700 hover:bg-blue-200 transition text-xs font-black"
                      >
                        📞 اليوم
                      </button>
                      <button
                        onClick={() => onLogContact(rel.id, 'visit')}
                        title="سجل زيارة عائلية اليوم"
                        className="p-1.5 rounded-xl bg-amber-100 text-amber-800 hover:bg-amber-200 transition text-xs font-black"
                      >
                        ☕ زرناه
                      </button>
                    </div>
                  </div>

                  {/* Edit / Delete Row */}
                  <div className="flex items-center justify-between text-xs font-black pt-1">
                    <button
                      onClick={() => openEditModal(rel)}
                      className="text-blue-600 hover:underline flex items-center gap-1"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                      تعديل
                    </button>
                    <button
                      onClick={() => {
                        if (confirm(`هل أنت متأكد من حذف ${rel.name} من قائمة الأقارب؟`)) {
                          onDeleteRelative(rel.id);
                        }
                      }}
                      className="text-rose-500 hover:text-rose-700 flex items-center gap-1"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      حذف
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Relative Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fade-in">
          <div className="w-full max-w-lg rounded-[28px] border-4 border-white bg-[#fffdf8] p-5 sm:p-6 shadow-2xl text-right max-h-[90vh] overflow-y-auto">
            <h3 className="font-display text-xl font-black text-[#1553b8] mb-1 flex items-center gap-2">
              <HeartHandshake className="h-6 w-6 text-rose-500" />
              {editingId ? 'تعديل بيانات القريب' : 'إضافة قريب جديد للشجرة'}
            </h3>
            <p className="text-xs font-bold text-slate-500 mb-4">
              اربط الشخص بطرف الأم أو طرف الأب لتوثيق صلة الرحم والتواصل
            </p>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Name */}
              <div>
                <label className="block text-xs font-black text-slate-700 mb-1">
                  الاسم الكامل أو اللقب *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="مثال: الخال سامر (أبو يامن) أو العمة فاطمة"
                  className="w-full rounded-xl border-2 border-[#e9dec4] bg-white px-3.5 py-2.5 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
                />
              </div>

              {/* Side Selector (CRITICAL USER REQUEST) */}
              <div>
                <label className="block text-xs font-black text-slate-700 mb-1">
                  من أي طرف في العائلة؟ *
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSide('mother');
                      setRelation('خال (أخو الأم)');
                    }}
                    className={`p-3 rounded-2xl border-2 text-center transition flex flex-col items-center justify-center gap-1 ${
                      side === 'mother'
                        ? 'border-pink-500 bg-pink-100 text-pink-900 font-black shadow-xs'
                        : 'border-[#e9dec4] bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className="text-2xl">🌸</span>
                    <span className="text-xs font-black">من طرف الأم</span>
                    <span className="text-[10px] text-pink-700 font-bold">خال، خالة، جد، جدة...</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSide('father');
                      setRelation('عم (أخو الأب)');
                    }}
                    className={`p-3 rounded-2xl border-2 text-center transition flex flex-col items-center justify-center gap-1 ${
                      side === 'father'
                        ? 'border-emerald-500 bg-emerald-100 text-emerald-900 font-black shadow-xs'
                        : 'border-[#e9dec4] bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className="text-2xl">🌿</span>
                    <span className="text-xs font-black">من طرف الأب</span>
                    <span className="text-[10px] text-emerald-700 font-bold">عم، عمة، جد، جدة...</span>
                  </button>
                </div>
              </div>

              {/* Relation with Quick Presets */}
              <div>
                <label className="block text-xs font-black text-slate-700 mb-1">
                  صلة القرابة المحددة *
                </label>
                <input
                  type="text"
                  required
                  value={relation}
                  onChange={(e) => setRelation(e.target.value)}
                  placeholder="مثال: خال، عمة، ابن عم، جد..."
                  className="w-full rounded-xl border-2 border-[#e9dec4] bg-white px-3.5 py-2.5 text-xs font-bold text-slate-800 outline-none focus:border-blue-500 mb-2"
                />
                {/* Presets */}
                <div className="flex flex-wrap gap-1.5">
                  {relationPresets[side].map((preset) => (
                    <button
                      type="button"
                      key={preset}
                      onClick={() => setRelation(preset)}
                      className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border transition ${
                        relation === preset
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              {/* Phone & City */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-black text-slate-700 mb-1">
                    رقم الهاتف / واتساب
                  </label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0944123456"
                    className="w-full rounded-xl border-2 border-[#e9dec4] bg-white px-3.5 py-2 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-black text-slate-700 mb-1">
                    المدينة أو البلد
                  </label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="دمشق، حلب، المغترب..."
                    className="w-full rounded-xl border-2 border-[#e9dec4] bg-white px-3.5 py-2 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              {/* Birthday */}
              <div>
                <label className="block text-xs font-black text-slate-700 mb-1">
                  تاريخ الميلاد (لتذكير العيد والمناسبات)
                </label>
                <input
                  type="date"
                  value={birthday}
                  onChange={(e) => setBirthday(e.target.value)}
                  className="w-full rounded-xl border-2 border-[#e9dec4] bg-white px-3.5 py-2 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
                />
              </div>

              {/* Emoji Picker */}
              <div>
                <label className="block text-xs font-black text-slate-700 mb-1">
                  الأيقونة التعبيرية
                </label>
                <div className="flex flex-wrap gap-2">
                  {emojiPresets.map((em) => (
                    <button
                      type="button"
                      key={em}
                      onClick={() => setEmoji(em)}
                      className={`h-9 w-9 text-lg rounded-xl border-2 flex items-center justify-center transition ${
                        emoji === em
                          ? 'border-blue-500 bg-blue-100 scale-110 shadow-xs'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      {em}
                    </button>
                  ))}
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="block text-xs font-black text-slate-700 mb-1">
                  ملاحظات وتفاصيل خاصة
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="مثلاً: متى موعد زيارته المعتاد، تفضيلات، عدد الأولاد..."
                  className="w-full rounded-xl border-2 border-[#e9dec4] bg-white p-3 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
                />
              </div>

              {/* Submit / Cancel */}
              <div className="flex items-center gap-3 pt-3 border-t border-slate-200">
                <button
                  type="submit"
                  className="toy-btn toy-btn-green flex-1 py-2.5 text-xs sm:text-sm font-black"
                >
                  {editingId ? 'حفظ التعديلات' : 'إضافة القريب الآن ♡'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="toy-btn toy-btn-secondary py-2.5 px-4 text-xs font-black"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
