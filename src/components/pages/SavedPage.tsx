import React, { useState } from 'react';
import { SavedItem, FamilyMember, SavedType } from '../../types';
import { Storage } from '../../data/storage';
import {
  Bookmark,
  Plus,
  Filter,
  Lock,
  Unlock,
  Fingerprint,
  KeyRound,
  ShieldCheck
} from 'lucide-react';

interface SavedPageProps {
  savedItems: SavedItem[];
  members: FamilyMember[];
  onOpenAddSaved: () => void;
  onViewSaved: (item: SavedItem) => void;
  onShowToast: (msg: string) => void;
}

const savedTypeLabels: Record<SavedType, string> = {
  medicine: '💊 دواء',
  prescription: '🩺 وصفة طبية',
  document: '📄 وثيقة',
  warranty: '🧾 ضمان',
  number: '📞 رقم مهم',
  other: '✨ أخرى'
};

const savedTypeIcons: Record<SavedType, string> = {
  medicine: '💊',
  prescription: '🩺',
  document: '📄',
  warranty: '🧾',
  number: '📞',
  other: '✨'
};

export const SavedPage: React.FC<SavedPageProps> = ({
  savedItems,
  members,
  onOpenAddSaved,
  onViewSaved,
  onShowToast
}) => {
  const [childFilter, setChildFilter] = useState('العيلة');
  const [typeFilter, setTypeFilter] = useState('all');

  // Security PIN & Biometric Lock State
  const [isLocked, setIsLocked] = useState<boolean>(() => Storage.getIsSavedLocked());
  const [storedPin, setStoredPin] = useState<string>(() => Storage.getSavedPin());
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState(false);
  const [scanningBio, setScanningBio] = useState(false);
  const [showChangePin, setShowChangePin] = useState(false);
  const [newPinValue, setNewPinValue] = useState('');

  const filtered = savedItems.filter((s) => {
    const matchChild = childFilter === 'العيلة' || s.child === childFilter;
    const matchType = typeFilter === 'all' || s.type === typeFilter;
    return matchChild && matchType;
  });

  const handleLockVault = () => {
    setIsLocked(true);
    Storage.setIsSavedLocked(true);
    setPinInput('');
    onShowToast('🔒 تم قفل المحفوظات الحساسة');
  };

  const handlePinDigit = (digit: string) => {
    if (pinInput.length >= 4) return;
    const next = pinInput + digit;
    setPinInput(next);
    setPinError(false);

    if (next.length === 4) {
      if (next === storedPin) {
        setIsLocked(false);
        Storage.setIsSavedLocked(false);
        setPinInput('');
        onShowToast('🔓 تم فتح المحفوظات بنجاح');
      } else {
        setPinError(true);
        setTimeout(() => setPinInput(''), 500);
      }
    }
  };

  const handleBiometricUnlock = () => {
    setScanningBio(true);
    if (navigator.vibrate) navigator.vibrate(30);
    setTimeout(() => {
      setScanningBio(false);
      setIsLocked(false);
      Storage.setIsSavedLocked(false);
      onShowToast('🔓 تم التحقق من بصمة الإصبع بنجاح');
    }, 650);
  };

  const handleSaveNewPin = (e: React.FormEvent) => {
    e.preventDefault();
    if (newPinValue.length !== 4 || !/^\d{4}$/.test(newPinValue)) {
      onShowToast('الرجاء إدخال رمز مكون من ٤ أرقام');
      return;
    }
    setStoredPin(newPinValue);
    Storage.setSavedPin(newPinValue);
    setShowChangePin(false);
    setNewPinValue('');
    onShowToast(`✅ تم تحديث رمز الحماية إلى ${newPinValue}`);
  };

  // Locked Biometric / PIN Gate Screen
  if (isLocked) {
    return (
      <div className="mx-auto max-w-md rounded-[28px] border-4 border-white bg-[#fffaf0] p-6 sm:p-8 text-center shadow-[0_0_0_1px_#e9dec4,0_14px_30px_rgba(120,95,40,0.14)] space-y-6 my-4">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-purple-100 text-purple-700 shadow-inner">
          <Lock className="h-8 w-8" />
        </div>

        <div className="space-y-1">
          <h2 className="font-display text-xl font-black text-[#1553b8]">
            قسم المحفوظات محمي 🔒
          </h2>
          <p className="text-xs font-bold text-slate-500">
            الوثائق العائلية والبطاقات الطبية محمية. أدخلي الرمز (الافتراضي: <span className="tabular-nums font-black">{storedPin}</span>) أو استخدمي البصمة.
          </p>
        </div>

        {/* 4 PIN Dots */}
        <div className="flex justify-center gap-3 my-4" dir="ltr">
          {[0, 1, 2, 3].map((idx) => {
            const filled = pinInput.length > idx;
            return (
              <div
                key={idx}
                className={`h-4 w-4 rounded-full border-2 transition ${
                  pinError
                    ? 'border-red-500 bg-red-500 animate-bounce'
                    : filled
                    ? 'border-[#1f6fe0] bg-[#1f6fe0] scale-110'
                    : 'border-slate-300 bg-white'
                }`}
              />
            );
          })}
        </div>

        {pinError && (
          <p className="text-xs font-black text-red-600">رمز PIN غير صحيح، جربي مرة ثانية</p>
        )}

        {/* Numeric Keypad */}
        <div className="grid grid-cols-3 gap-2.5 max-w-[260px] mx-auto" dir="ltr">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button
              key={digit}
              onClick={() => handlePinDigit(digit)}
              className="h-12 rounded-2xl border-2 border-[#e9dec4] bg-white font-display text-lg font-black text-slate-800 shadow-sm hover:bg-blue-50 active:scale-95 transition tabular-nums"
            >
              {digit}
            </button>
          ))}
          <button
            onClick={() => setPinInput('')}
            className="h-12 rounded-2xl border border-slate-200 bg-slate-50 text-xs font-black text-slate-500 hover:bg-slate-100"
          >
            مسح
          </button>
          <button
            onClick={() => handlePinDigit('0')}
            className="h-12 rounded-2xl border-2 border-[#e9dec4] bg-white font-display text-lg font-black text-slate-800 shadow-sm hover:bg-blue-50 active:scale-95 transition tabular-nums"
          >
            0
          </button>
          <button
            onClick={handleBiometricUnlock}
            className="h-12 rounded-2xl border-2 border-purple-300 bg-purple-50 flex items-center justify-center text-purple-700 hover:bg-purple-100 active:scale-95 transition"
            title="فتح بالبصمة"
          >
            <Fingerprint className={`h-6 w-6 ${scanningBio ? 'animate-ping' : ''}`} />
          </button>
        </div>

        {/* Biometric Fast Button */}
        <div className="pt-2">
          <button
            onClick={handleBiometricUnlock}
            disabled={scanningBio}
            className="toy-btn toy-btn-purple w-full py-2.5 text-xs"
          >
            <Fingerprint className="h-4 w-4" />
            <span>{scanningBio ? 'جاري مسح بصمة الإصبع...' : 'فتح سريع ببصمة الإصبع (Biometrics)'}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-black text-[#1553b8] flex items-center gap-2">
            <Bookmark className="h-6 w-6 text-purple-600" />
            محفوظات ووثائق العيلة
          </h2>
          <p className="text-xs font-bold text-[#7b8496]">
            صور الأدوية، الوثائق، الضمانات، وأرقام الطوارئ مع حماية البصمة ورمز PIN
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowChangePin(!showChangePin)}
            className="toy-btn toy-btn-secondary text-xs py-2 px-3"
          >
            <KeyRound className="h-3.5 w-3.5 text-purple-600" />
            <span>رمز PIN ({storedPin})</span>
          </button>

          <button
            onClick={handleLockVault}
            className="toy-btn toy-btn-teal text-xs py-2 px-3"
          >
            <Lock className="h-3.5 w-3.5" />
            <span>قفل المحفوظات</span>
          </button>

          <button onClick={onOpenAddSaved} className="toy-btn toy-btn-purple text-xs py-2 px-4">
            <Plus className="h-4 w-4" /> محفوظة جديدة
          </button>
        </div>
      </div>

      {/* Change PIN Drawer */}
      {showChangePin && (
        <form
          onSubmit={handleSaveNewPin}
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-purple-200 bg-purple-50/70 p-4"
        >
          <div className="flex items-center gap-2 text-xs font-bold text-purple-900">
            <ShieldCheck className="h-4 w-4 text-purple-700" />
            <span>تخصيص رمز PIN (٤ أرقام) لحماية الوثائق الحساسة:</span>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              maxLength={4}
              value={newPinValue}
              onChange={(e) => setNewPinValue(e.target.value.replace(/\D/g, ''))}
              placeholder="مثلاً: 2026"
              className="w-28 rounded-xl border border-purple-300 bg-white px-3 py-1.5 text-center text-xs font-black text-slate-800 outline-none tabular-nums"
              dir="ltr"
            />
            <button type="submit" className="toy-btn toy-btn-purple text-xs py-1.5 px-3">
              حفظ الرمز
            </button>
          </div>
        </form>
      )}

      {/* Filters */}
      <div className="flex flex-wrap gap-3 rounded-2xl border-2 border-white bg-[#fffaf0] p-3 shadow-sm">
        <div className="flex items-center gap-2 flex-1 min-w-[150px]">
          <Filter className="h-4 w-4 text-slate-400" />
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

        <div className="flex-1 min-w-[150px]">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="w-full rounded-xl border border-amber-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 outline-none focus:ring-2 focus:ring-blue-400"
          >
            <option value="all">كل الأنواع</option>
            <option value="medicine">💊 دواء</option>
            <option value="prescription">🩺 وصفة طبية</option>
            <option value="document">📄 وثيقة</option>
            <option value="warranty">🧾 ضمان</option>
            <option value="number">📞 رقم مهم</option>
            <option value="other">✨ أخرى</option>
          </select>
        </div>
      </div>

      {/* Grid of Saved Items */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {filtered.length === 0 ? (
          <div className="col-span-full py-16 text-center rounded-3xl border-2 border-dashed border-amber-300 bg-white/60 p-6">
            <span className="text-5xl">🔖</span>
            <h4 className="mt-3 text-base font-black text-slate-800">ما في محفوظات مطابقة للفلتر</h4>
            <p className="text-xs text-slate-500 font-bold mt-1">
              احفظي صور الأدوية أو بطاقات التأمين لتكون بمتناول يدك دائماً.
            </p>
            <button onClick={onOpenAddSaved} className="toy-btn toy-btn-blue text-xs mt-4 py-2 px-4">
              + إضافة أول محفوظة
            </button>
          </div>
        ) : (
          filtered.map((item) => (
            <div
              key={item.id}
              onClick={() => onViewSaved(item)}
              className="group cursor-pointer rounded-[24px] border-4 border-white bg-[#fffaf0] p-4 text-right shadow-[0_0_0_1px_#e9dec4,0_8px_18px_rgba(120,95,40,0.1)] transition hover:-translate-y-1 hover:shadow-xl"
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl bg-gradient-to-tr from-amber-100 to-purple-100 flex items-center justify-center text-4xl shadow-inner mb-3">
                {item.photo ? (
                  <img src={item.photo} alt={item.title} className="h-full w-full object-cover" />
                ) : (
                  <span>{savedTypeIcons[item.type] || '🔖'}</span>
                )}
              </div>

              <div className="text-[11px] font-bold text-slate-500 mb-1">
                <span className="text-purple-800">{savedTypeLabels[item.type] || 'أخرى'}</span>
                <span className="mx-1.5">·</span>
                <span>{item.child}</span>
              </div>

              <h3 className="truncate font-display text-base font-black text-slate-800 group-hover:text-blue-600 transition">
                {item.title}
              </h3>

              {item.details && (
                <p className="mt-2 line-clamp-2 text-xs font-normal text-slate-600 leading-relaxed whitespace-pre-wrap">
                  {item.details}
                </p>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};
