import React, { useState, useRef } from 'react';
import {
  FamilyMember,
  Memory,
  RecipeItem,
  SavedItem,
  Role,
  MemoryType,
  EventType,
  SavedType,
  CustomMemoryType,
  UserProfile
} from '../../types';
import { DEFAULT_MEMORY_TYPES, MEMORY_ICON_SUGGESTIONS } from '../../data/mockData';
import { playMemoryAudio } from '../../utils/audioPlayer';
import { MemberTagPicker, TagBadges } from '../common/MemberTagPicker';
import { QuantityPickerModal } from '../common/QuantityPickerModal';
import { compressImageFile } from '../../utils/imageUtils';
import {
  getIngredientQuantity,
  getRecipeStockStats,
  isIngredientAvailable,
  normalizeIngredientKey,
  parseRecipeIngredients
} from '../../utils/recipeUtils';
import { convertDigits, useDisplayPrefs } from '../../utils/formatPrefs';
import { isAdultAccountRole } from '../../utils/familyAccounts';
import {
  X,
  Trash2,
  Mic,
  Square,
  Volume2,
  ShoppingCart,
  Plus,
  Pencil,
  Home,
  Check
} from 'lucide-react';

interface ModalsProps {
  // Members
  members: FamilyMember[];
  users?: UserProfile[];
  editingMemberId: string | null;
  showMemberModal: boolean;
  defaultMemberHasAccount?: boolean;
  onCloseMemberModal: () => void;
  onSaveMember: (memberData: {
    id?: string;
    name: string;
    birthDate: string;
    emoji: string;
    photo?: string;
    role: Role;
    hasAccount: boolean;
  }) => void;
  onDeleteMember: (id: string) => void;

  // Memory Add/Edit/View
  showMemoryModal: boolean;
  editingMemory?: Memory | null;
  onCloseMemoryModal: () => void;
  onSaveMemory: (data: {
    id?: string;
    title: string;
    child: string;
    type: MemoryType;
    date: string;
    details: string;
    photo?: string;
    audioData?: string;
    audioDuration?: string;
    taggedMembers?: string[];
  }) => void;
  customMemoryTypes: CustomMemoryType[];
  onAddCustomMemoryType: (data: { label: string; icon: string }) => CustomMemoryType;

  viewingMemory: Memory | null;
  onCloseViewMemory: () => void;
  onEditMemory?: (memory: Memory) => void;
  onDeleteMemory: (id: string) => void;

  // Events Add
  showEventModal: boolean;
  eventPresetType?: EventType;
  eventPresetDate?: string;
  onCloseEventModal: () => void;
  onSaveEvent: (data: {
    title: string;
    type: EventType;
    child: string;
    date: string;
    time?: string;
    notes?: string;
    photo?: string;
    taggedMembers?: string[];
  }) => void;

  // Recipe Add/Edit/View
  showRecipeModal: boolean;
  editingRecipe?: RecipeItem | null;
  onCloseRecipeModal: () => void;
  onSaveRecipe: (data: {
    id?: string;
    name: string;
    ingredients: string;
    availableIngredients?: string[];
    ingredientQuantities?: Record<string, string>;
    steps: string;
    prepTime?: string;
    servings?: number;
    photo?: string;
    taggedMembers?: string[];
  }) => void;
  onEditRecipe?: (recipe: RecipeItem) => void;
  onToggleRecipeIngredient?: (recipeId: string, ingredient: string) => void;
  onUpdateRecipeIngredientQuantity?: (recipeId: string, ingredient: string, quantity?: string) => void;
  onSetAllRecipeIngredients?: (recipeId: string, available: boolean) => void;
  onUpdateRecipePhoto?: (recipeId: string, photoDataUrl?: string) => void;

  viewingRecipe: RecipeItem | null;
  onCloseViewRecipe: () => void;
  onDeleteRecipe: (id: string) => void;
  onAddRecipeIngredientsToShopping: (recipe: RecipeItem) => void;

  // Quick Shopping Add
  showQuickShoppingModal?: boolean;
  onCloseQuickShoppingModal?: () => void;
  onQuickAddShopping?: (data: {
    name: string;
    quantity?: string;
    quantityValue?: number;
    quantityUnit?: string;
    category?: string;
    taggedMembers?: string[];
  }) => void;

  // Saved Add/View
  showSavedModal: boolean;
  onCloseSavedModal: () => void;
  onSaveSaved: (data: {
    title: string;
    child: string;
    type: SavedType;
    details: string;
    photo?: string;
    taggedMembers?: string[];
  }) => void;

  viewingSaved: SavedItem | null;
  onCloseViewSaved: () => void;
  onDeleteSaved: (id: string) => void;

  // Multi-user Profile Add
  showAddUserModal: boolean;
  onCloseAddUserModal: () => void;
  onSaveUser: (data: { name: string; role: Role; avatar: string }) => void;

  // Quick Add
  showQuickAddModal: boolean;
  onCloseQuickAddModal: () => void;
  onTriggerQuickOption: (option: string) => void;
}

export const Modals: React.FC<ModalsProps> = ({
  members,
  users = [],
  editingMemberId,
  showMemberModal,
  defaultMemberHasAccount = false,
  onCloseMemberModal,
  onSaveMember,
  onDeleteMember,

  showMemoryModal,
  editingMemory = null,
  onCloseMemoryModal,
  onSaveMemory,
  customMemoryTypes,
  onAddCustomMemoryType,
  viewingMemory,
  onCloseViewMemory,
  onEditMemory,
  onDeleteMemory,

  showEventModal,
  eventPresetType,
  eventPresetDate,
  onCloseEventModal,
  onSaveEvent,

  showRecipeModal,
  editingRecipe = null,
  onCloseRecipeModal,
  onSaveRecipe,
  onEditRecipe,
  onToggleRecipeIngredient,
  onUpdateRecipeIngredientQuantity,
  onSetAllRecipeIngredients,
  onUpdateRecipePhoto,
  viewingRecipe,
  onCloseViewRecipe,
  onDeleteRecipe,
  onAddRecipeIngredientsToShopping,

  showQuickShoppingModal = false,
  onCloseQuickShoppingModal,
  onQuickAddShopping,

  showSavedModal,
  onCloseSavedModal,
  onSaveSaved,
  viewingSaved,
  onCloseViewSaved,
  onDeleteSaved,

  showAddUserModal,
  onCloseAddUserModal,
  onSaveUser,

  showQuickAddModal,
  onCloseQuickAddModal,
  onTriggerQuickOption
}) => {
  // Member Form State
  const editingMember = members.find((m) => m.id === editingMemberId);
  const fatherTaken = members.some((m) => m.role === 'أب' && m.id !== editingMember?.id);
  const motherTaken = members.some((m) => m.role === 'أم' && m.id !== editingMember?.id);
  const [memberName, setMemberName] = useState('');
  const [memberBirthDate, setMemberBirthDate] = useState('');
  const [memberEmoji, setMemberEmoji] = useState('👧🏻');
  const [memberPhoto, setMemberPhoto] = useState<string | undefined>(undefined);
  const [memberRole, setMemberRole] = useState<Role>('ابنة');
  const [memberHasAccount, setMemberHasAccount] = useState<boolean>(false);

  React.useEffect(() => {
    if (editingMember) {
      const r = editingMember.role || 'ابنة';
      setMemberName(editingMember.name);
      setMemberBirthDate(editingMember.birthDate);
      setMemberEmoji(editingMember.emoji);
      setMemberPhoto(editingMember.photo);
      setMemberRole(r);
      setMemberHasAccount(
        typeof editingMember.hasAccount === 'boolean'
          ? editingMember.hasAccount
          : isAdultAccountRole(r)
      );
    } else if (defaultMemberHasAccount) {
      const defaultRole: Role = !motherTaken ? 'أم' : !fatherTaken ? 'أب' : 'قريب';
      setMemberName('');
      setMemberBirthDate('');
      setMemberEmoji(defaultRole === 'أم' ? '👩🏻' : defaultRole === 'أب' ? '👨🏻' : '🧑🏻');
      setMemberPhoto(undefined);
      setMemberRole(defaultRole);
      setMemberHasAccount(true);
    } else {
      setMemberName('');
      setMemberBirthDate('');
      setMemberEmoji('👧🏻');
      setMemberPhoto(undefined);
      setMemberRole('ابنة');
      setMemberHasAccount(false);
    }
  }, [editingMember, showMemberModal, defaultMemberHasAccount, fatherTaken, motherTaken]);

  // Custom Memory Type Creator State
  const [showNewTypeBox, setShowNewTypeBox] = useState(false);
  const [newTypeLabel, setNewTypeLabel] = useState('');
  const [newTypeIcon, setNewTypeIcon] = useState(MEMORY_ICON_SUGGESTIONS[0] || '✨');
  const allMemoryTypes = [...DEFAULT_MEMORY_TYPES, ...customMemoryTypes];

  // Memory Form State + Voice Recorder State
  const [memTitle, setMemTitle] = useState('');
  const [memChild, setMemChild] = useState(members[0]?.name || 'العيلة');
  const [memType, setMemType] = useState<MemoryType>('photo');
  const [memDate, setMemDate] = useState(new Date().toISOString().slice(0, 10));
  const [memDetails, setMemDetails] = useState('');
  const [memPhoto, setMemPhoto] = useState<string | undefined>();
  const [memAudioData, setMemAudioData] = useState<string | undefined>();
  const [memAudioDuration, setMemAudioDuration] = useState<string | undefined>();
  const [memTags, setMemTags] = useState<string[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [isPlayingPreview, setIsPlayingPreview] = useState(false);

  const handleCreateCustomType = () => {
    const label = newTypeLabel.trim();
    if (!label) return;
    const created = onAddCustomMemoryType({ label, icon: newTypeIcon });
    setMemType(created.id);
    setNewTypeLabel('');
    setNewTypeIcon(MEMORY_ICON_SUGGESTIONS[0] || '✨');
    setShowNewTypeBox(false);
  };

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordTimerRef = useRef<number | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  React.useEffect(() => {
    if (!showMemoryModal) {
      setMemTitle('');
      setMemDetails('');
      setMemPhoto(undefined);
      setMemAudioData(undefined);
      setMemAudioDuration(undefined);
      setMemTags([]);
      setIsRecording(false);
      setRecordSeconds(0);
      setShowNewTypeBox(false);
      setNewTypeLabel('');
    } else if (editingMemory) {
      setMemTitle(editingMemory.title || '');
      setMemChild(editingMemory.child || members[0]?.name || 'العيلة');
      setMemType(editingMemory.type || 'photo');
      setMemDate(editingMemory.date || new Date().toISOString().slice(0, 10));
      setMemDetails(editingMemory.details || '');
      setMemPhoto(editingMemory.photo);
      setMemAudioData(editingMemory.audioData);
      setMemAudioDuration(editingMemory.audioDuration);
      setMemTags(editingMemory.taggedMembers || []);
    } else {
      setMemTitle('');
      setMemChild(members[0]?.name || 'العيلة');
      setMemType('photo');
      setMemDate(new Date().toISOString().slice(0, 10));
      setMemDetails('');
      setMemPhoto(undefined);
      setMemAudioData(undefined);
      setMemAudioDuration(undefined);
      setMemTags([]);
    }
  }, [showMemoryModal, editingMemory, members]);

  const formatDuration = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const startVoiceRecording = async () => {
    setRecordSeconds(0);
    setIsRecording(true);

    recordTimerRef.current = window.setInterval(() => {
      setRecordSeconds((prev) => prev + 1);
    }, 1000);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = () => {
          setMemAudioData(reader.result as string);
        };
        reader.readAsDataURL(blob);
      };

      recorder.start();
    } catch {
      // Fallback when browser mic is unavailable in preview iframe
      mediaRecorderRef.current = null;
    }
  };

  const stopVoiceRecording = () => {
    if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    const finalSec = Math.max(3, recordSeconds);
    setMemAudioDuration(formatDuration(finalSec));
    setIsRecording(false);

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    } else {
      // Use melodic preset fallback if mic stream wasn't available
      setMemAudioData('synth-baby-laugh');
    }
  };

  // Event Form State
  const [eventTitle, setEventTitle] = useState('');
  const [eventType, setEventType] = useState<EventType>(eventPresetType || 'health');
  const [eventChild, setEventChild] = useState('كل العيلة');
  const [eventDate, setEventDate] = useState(eventPresetDate || new Date().toISOString().slice(0, 10));
  const [eventTime, setEventTime] = useState('');
  const [eventNotes, setEventNotes] = useState('');
  const [eventPhoto, setEventPhoto] = useState<string | undefined>();
  const [eventTags, setEventTags] = useState<string[]>([]);

  React.useEffect(() => {
    if (eventPresetType) setEventType(eventPresetType);
    if (eventPresetDate) setEventDate(eventPresetDate);
    if (!showEventModal) {
      setEventTitle('');
      setEventNotes('');
      setEventPhoto(undefined);
      setEventTags([]);
    }
  }, [eventPresetType, eventPresetDate, showEventModal]);

  // Recipe Form State (Supports Add & Edit + Row-by-Row Pantry Toggle & Quantity)
  const { numeralStyle } = useDisplayPrefs();
  const [recName, setRecName] = useState('');
  const [recIngredientRows, setRecIngredientRows] = useState<
    Array<{ id: string; text: string; available: boolean; quantity?: string }>
  >([]);
  const [newRecIngredient, setNewRecIngredient] = useState('');
  const [newRecIngredientQty, setNewRecIngredientQty] = useState<string | undefined>();
  const [recSteps, setRecSteps] = useState('');
  const [recPrepTime, setRecPrepTime] = useState('٤٠ دقيقة');
  const [recServings, setRecServings] = useState<string>('');
  const [recPhoto, setRecPhoto] = useState<string | undefined>();
  const [recTags, setRecTags] = useState<string[]>([]);

  // Shared Quantity Picker Target (used in Add/Edit Recipe, View Recipe, and Quick Shopping)
  const [qtyPickerTarget, setQtyPickerTarget] = useState<
    | { mode: 'new-ingredient'; label: string; currentQty?: string }
    | { mode: 'edit-row'; rowId: string; label: string; currentQty?: string }
    | { mode: 'view-recipe'; recipeId: string; ingredient: string; currentQty?: string }
    | { mode: 'quick-shop'; label: string; currentQty?: string }
    | null
  >(null);

  // Quick Shopping Modal State
  const [quickShopName, setQuickShopName] = useState('');
  const [quickShopQty, setQuickShopQty] = useState<string | undefined>();
  const [quickShopQtyVal, setQuickShopQtyVal] = useState<number | undefined>();
  const [quickShopQtyUnit, setQuickShopQtyUnit] = useState<string | undefined>();
  const [quickShopCat, setQuickShopCat] = useState('عام');
  const [quickShopTags, setQuickShopTags] = useState<string[]>([]);

  React.useEffect(() => {
    if (!showQuickShoppingModal) {
      setQuickShopName('');
      setQuickShopQty(undefined);
      setQuickShopQtyVal(undefined);
      setQuickShopQtyUnit(undefined);
      setQuickShopCat('عام');
      setQuickShopTags([]);
    }
  }, [showQuickShoppingModal]);

  React.useEffect(() => {
    if (showRecipeModal) {
      if (editingRecipe) {
        setRecName(editingRecipe.name || '');
        const parsed = parseRecipeIngredients(editingRecipe.ingredients);
        setRecIngredientRows(
          parsed.map((ing, idx) => ({
            id: `ing-${idx}-${Date.now()}`,
            text: ing,
            available: isIngredientAvailable(ing, editingRecipe.availableIngredients),
            quantity: getIngredientQuantity(ing, editingRecipe.ingredientQuantities)
          }))
        );
        setNewRecIngredient('');
        setNewRecIngredientQty(undefined);
        setRecSteps(editingRecipe.steps || '');
        setRecPrepTime(editingRecipe.prepTime || '');
        setRecServings(editingRecipe.servings ? String(editingRecipe.servings) : '');
        setRecPhoto(editingRecipe.photo);
        setRecTags(editingRecipe.taggedMembers || []);
      } else {
        setRecName('');
        setRecIngredientRows([]);
        setNewRecIngredient('');
        setNewRecIngredientQty(undefined);
        setRecSteps('');
        setRecPrepTime('٤٠ دقيقة');
        setRecServings('');
        setRecPhoto(undefined);
        setRecTags([]);
      }
    }
  }, [showRecipeModal, editingRecipe]);

  const addRecipeIngredientLines = (rawText: string, qtyOverride?: string) => {
    const items = parseRecipeIngredients(rawText);
    if (items.length === 0) return;
    const assignedQty = (qtyOverride ?? newRecIngredientQty)?.trim() || undefined;
    setRecIngredientRows((prev) => {
      const existingLower = new Set(prev.map((r) => normalizeIngredientKey(r.text).toLowerCase()));
      const additions = items
        .filter((it) => !existingLower.has(it.toLowerCase()))
        .map((it, idx) => ({
          id: `ing-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          text: it,
          available: false,
          quantity: items.length === 1 ? assignedQty : undefined
        }));
      return [...prev, ...additions];
    });
    setNewRecIngredient('');
    setNewRecIngredientQty(undefined);
  };

  // Saved Form State
  const [savedTitle, setSavedTitle] = useState('');
  const [savedChild, setSavedChild] = useState('كل العيلة');
  const [savedType, setSavedType] = useState<SavedType>('medicine');
  const [savedDetails, setSavedDetails] = useState('');
  const [savedPhoto, setSavedPhoto] = useState<string | undefined>();
  const [savedTags, setSavedTags] = useState<string[]>([]);

  React.useEffect(() => {
    if (!showSavedModal) {
      setSavedTitle('');
      setSavedDetails('');
      setSavedPhoto(undefined);
      setSavedTags([]);
    }
  }, [showSavedModal]);

  // User Form State
  const [newUserName, setNewUserName] = useState('');
  const [newUserRole, setNewUserRole] = useState<Role>('أم');
  const [newUserAvatar, setNewUserAvatar] = useState('👩🏻');

  // Handle Photo input file to compressed Data URL (safe for localStorage & Firestore sync)
  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>, setter: (url?: string) => void) => {
    const file = e.target.files?.[0];
    if (!file) return;
    void compressImageFile(file, { maxDim: 640, maxBytes: 70000 }).then((compressed) => {
      setter(compressed);
    });
  };

  const backdropClass =
    'fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm overflow-y-auto';
  const modalBoxClass =
    'relative w-full max-w-md rounded-[26px] border-4 border-white bg-[#fffaf0] p-6 shadow-2xl text-right max-h-[90vh] overflow-y-auto space-y-4';

  return (
    <>
      {/* 1. Member Modal (Add / Edit) */}
      {showMemberModal && (
        <div className={backdropClass} onClick={onCloseMemberModal}>
          <div className={modalBoxClass} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between pb-2 border-b border-amber-200">
              <h3 className="font-display text-xl font-black text-[#1553b8]">
                {editingMember ? `تعديل بيانات ${editingMember.name}` : 'إضافة فرد للعيلة'}
              </h3>
              <button onClick={onCloseMemberModal} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex items-center gap-3 rounded-2xl border-2 border-[#e9dec4] bg-white p-3">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-amber-200 bg-amber-50 text-3xl">
                {memberPhoto ? (
                  <img src={memberPhoto} alt={memberName || 'صورة الفرد'} className="h-full w-full object-cover" />
                ) : (
                  memberEmoji
                )}
              </div>
              <div className="flex flex-1 flex-wrap items-center gap-2">
                <label className="cursor-pointer rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-black text-[#1553b8] hover:bg-blue-100 transition">
                  <span>{memberPhoto ? 'تغيير الصورة 📷' : 'إضافة صورة 📷'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handlePhotoUpload(e, setMemberPhoto)}
                  />
                </label>
                {memberPhoto && (
                  <button
                    type="button"
                    onClick={() => setMemberPhoto(undefined)}
                    className="rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-black text-rose-600 hover:bg-rose-100"
                  >
                    حذف الصورة
                  </button>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-black text-slate-700 mb-1">الاسم</label>
              <input
                type="text"
                value={memberName}
                onChange={(e) => setMemberName(e.target.value)}
                placeholder="مثلاً: نور، زين، تيم..."
                className="w-full rounded-xl border-2 border-[#e9dec4] bg-white p-2.5 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-black text-slate-700 mb-1">
                تاريخ الميلاد (اختياري)
              </label>
              <input
                type="date"
                value={memberBirthDate}
                onChange={(e) => setMemberBirthDate(e.target.value)}
                className="w-full rounded-xl border-2 border-[#e9dec4] bg-white p-2.5 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-black text-slate-700 mb-1">الصورة الرمزية</label>
                <select
                  value={memberEmoji}
                  onChange={(e) => setMemberEmoji(e.target.value)}
                  className="w-full rounded-xl border-2 border-[#e9dec4] bg-white p-2.5 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
                >
                  <option value="👧🏻">👧🏻 طفلة</option>
                  <option value="👦🏻">👦🏻 طفل</option>
                  <option value="👶🏻">👶🏻 رضيع</option>
                  <option value="👩🏻">👩🏻 أم</option>
                  <option value="👨🏻">👨🏻 أب</option>
                  <option value="👵🏻">👵🏻 جدة</option>
                  <option value="👴🏻">👴🏻 جد</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-black text-slate-700 mb-1">الدور في العيلة</label>
                <select
                  value={memberRole}
                  onChange={(e) => {
                    const nextRole = e.target.value as Role;
                    setMemberRole(nextRole);
                    if (!editingMember) {
                      setMemberHasAccount(isAdultAccountRole(nextRole));
                      if (nextRole === 'أم') setMemberEmoji('👩🏻');
                      else if (nextRole === 'أب') setMemberEmoji('👨🏻');
                      else if (nextRole === 'جدة') setMemberEmoji('👵🏻');
                      else if (nextRole === 'جد') setMemberEmoji('👴🏻');
                      else if (nextRole === 'ابن') setMemberEmoji('👦🏻');
                      else if (nextRole === 'ابنة') setMemberEmoji('👧🏻');
                    }
                  }}
                  className="w-full rounded-xl border-2 border-[#e9dec4] bg-white p-2.5 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
                >
                  <option value="أب" disabled={fatherTaken}>
                    {fatherTaken ? 'أب (تم تسجيله مسبقاً)' : 'أب'}
                  </option>
                  <option value="أم" disabled={motherTaken}>
                    {motherTaken ? 'أم (تم تسجيلها مسبقاً)' : 'أم'}
                  </option>
                  <option value="ابن">ابن</option>
                  <option value="ابنة">ابنة</option>
                  <option value="جد">جد</option>
                  <option value="جدة">جدة</option>
                  <option value="قريب">قريب</option>
                  <option value="صديق">صديق</option>
                </select>
              </div>
            </div>

            {/* Account User Toggle (Parents = User with Invite Link, Kids = Family Member only by default) */}
            <label
              className={`flex items-start justify-between gap-3 rounded-2xl border-2 p-3 cursor-pointer transition ${
                memberHasAccount
                  ? 'border-[#1f6fe0] bg-blue-50/70'
                  : 'border-[#e9dec4] bg-white'
              }`}
            >
              <div className="text-right">
                <div className="text-xs font-black text-[#1553b8]">
                  حساب مستخدم في التطبيق (له جوال وكود دعوة)
                </div>
                <p className="text-[11px] font-bold text-slate-500 mt-0.5 leading-snug">
                  {memberHasAccount
                    ? 'يظهر ضمن مستخدمي التطبيق ويحصل على كود دعوة خاص للدخول بحسابه من جواله.'
                    : 'فرد في العيلة والذكريات والصحة فقط بدون حساب دخول حالياً (مناسب للأطفال).'}
                </p>
              </div>
              <input
                type="checkbox"
                checked={memberHasAccount}
                onChange={(e) => setMemberHasAccount(e.target.checked)}
                className="mt-1 h-5 w-5 shrink-0 accent-[#1f6fe0] cursor-pointer"
              />
            </label>

            <div className="flex items-center justify-between gap-3 pt-3 border-t border-amber-200/80">
              {/* Primary Actions on Right in RTL */}
              <div className="flex items-center gap-2 flex-1">
                <button
                  type="button"
                  onClick={() => {
                    if (!memberName.trim()) return;
                    onSaveMember({
                      id: editingMember?.id,
                      name: memberName.trim(),
                      birthDate: memberBirthDate,
                      emoji: memberEmoji,
                      photo: memberPhoto,
                      role: memberRole,
                      hasAccount: memberHasAccount
                    });
                  }}
                  className="toy-btn toy-btn-blue flex-1 py-2 text-xs font-black"
                >
                  حفظ الفرد ♡
                </button>
                <button
                  type="button"
                  onClick={onCloseMemberModal}
                  className="toy-btn toy-btn-secondary py-2 px-3 text-xs"
                >
                  إلغاء
                </button>
              </div>

              {/* Far Left in RTL: Icon-only Delete Button */}
              {editingMember && (
                <button
                  type="button"
                  onClick={() => onDeleteMember(editingMember.id)}
                  title="حذف الفرد"
                  aria-label="حذف الفرد"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-red-200 bg-red-50 text-red-500 hover:bg-red-600 hover:text-white transition active:scale-95 shadow-xs"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 2. Memory Modal (Add with Voice Recorder) */}
      {showMemoryModal && (
        <div className={backdropClass} onClick={onCloseMemoryModal}>
          <div className={modalBoxClass} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between pb-2 border-b border-amber-200">
              <h3 className="font-display text-xl font-black text-[#1553b8]">
                {editingMemory ? 'تعديل الذكرى ✏️' : 'إضافة ذكرى جديدة 📸🎙️'}
              </h3>
              <button onClick={onCloseMemoryModal} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-black text-slate-700 mb-1">عنوان الذكرى</label>
              <input
                type="text"
                value={memTitle}
                onChange={(e) => setMemTitle(e.target.value)}
                placeholder="مثلاً: أول مرة مشي فيها، أول كلمة..."
                className="w-full rounded-xl border-2 border-[#e9dec4] bg-white p-2.5 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-black text-slate-700 mb-1">لمن الذكرى؟</label>
                <select
                  value={memChild}
                  onChange={(e) => setMemChild(e.target.value)}
                  className="w-full rounded-xl border-2 border-[#e9dec4] bg-white p-2.5 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
                >
                  {members.map((m) => (
                    <option key={m.id} value={m.name}>
                      {m.name}
                    </option>
                  ))}
                  <option value="كل العيلة">كل العيلة</option>
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-black text-slate-700">نوع الذكرى</label>
                  <button
                    type="button"
                    onClick={() => setShowNewTypeBox(!showNewTypeBox)}
                    className="flex items-center gap-0.5 text-[10px] font-black text-[#1f6fe0] hover:underline"
                  >
                    <Plus className="h-3 w-3" />
                    <span>{showNewTypeBox ? 'إغلاق' : 'نوع جديد'}</span>
                  </button>
                </div>
                <select
                  value={memType}
                  onChange={(e) => setMemType(e.target.value as MemoryType)}
                  className="w-full rounded-xl border-2 border-[#e9dec4] bg-white p-2.5 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
                >
                  {allMemoryTypes.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.icon} {t.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Inline Custom Memory Type Creator */}
            {showNewTypeBox && (
              <div className="rounded-2xl border-2 border-amber-300 bg-amber-50/70 p-3 space-y-2.5">
                <div className="text-[11px] font-black text-amber-950">
                  ✨ إضافة نوع ذكرى جديد مع أيقونة مناسبة
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newTypeLabel}
                    onChange={(e) => setNewTypeLabel(e.target.value)}
                    placeholder="مثلاً: سفر، تخرج، زيارة عائلية، نجاح..."
                    className="flex-1 rounded-xl border-2 border-amber-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
                  />
                  <button
                    type="button"
                    onClick={handleCreateCustomType}
                    className="rounded-xl bg-[#1f6fe0] px-3 py-1.5 text-xs font-black text-white shadow-xs hover:bg-[#1553b8]"
                  >
                    إضافة
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {MEMORY_ICON_SUGGESTIONS.map((icon) => (
                    <button
                      key={icon}
                      type="button"
                      onClick={() => setNewTypeIcon(icon)}
                      className={`flex h-8 w-8 items-center justify-center rounded-lg border text-base transition ${
                        newTypeIcon === icon
                          ? 'border-[#1f6fe0] bg-blue-100 scale-110 shadow-xs'
                          : 'border-amber-200 bg-white hover:bg-amber-100'
                      }`}
                    >
                      {icon}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-black text-slate-700 mb-1">التاريخ</label>
              <input
                type="date"
                value={memDate}
                onChange={(e) => setMemDate(e.target.value)}
                className="w-full rounded-xl border-2 border-[#e9dec4] bg-white p-2.5 text-xs font-bold text-slate-800 outline-none focus:border-blue-500 tabular-nums"
              />
            </div>

            {/* Voice Recorder Widget */}
            <div className="rounded-2xl border-2 border-blue-200 bg-blue-50/60 p-3.5 space-y-2">
              <label className="block text-xs font-black text-[#1553b8]">
                🎙️ تسجيل صوتي للذكرى (أول كلمة، ضحكة، أو أغنية)
              </label>

              {!memAudioData ? (
                <div className="flex items-center justify-between gap-2">
                  {!isRecording ? (
                    <button
                      type="button"
                      onClick={startVoiceRecording}
                      className="toy-btn toy-btn-blue text-xs py-2 px-4 w-full"
                    >
                      <Mic className="h-4 w-4" /> ابدئي تسجيل الصوت الآن
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={stopVoiceRecording}
                      className="toy-btn toy-btn-red text-xs py-2 px-4 w-full"
                    >
                      <Square className="h-4 w-4" /> إيقاف وحفظ التسجيل ({formatDuration(recordSeconds)})
                    </button>
                  )}
                </div>
              ) : (
                <div className="flex items-center justify-between gap-2 bg-white rounded-xl p-2.5 border border-blue-200">
                  <button
                    type="button"
                    onClick={() => {
                      setIsPlayingPreview(true);
                      playMemoryAudio(memAudioData, () => setIsPlayingPreview(false));
                    }}
                    className="flex items-center gap-2 text-xs font-black text-[#1f6fe0]"
                  >
                    <Volume2 className={`h-4 w-4 ${isPlayingPreview ? 'animate-bounce' : ''}`} />
                    <span>
                      {isPlayingPreview ? 'يُشغّل التسجيل...' : `معاينة التسجيل (${memAudioDuration || '0:05'})`}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMemAudioData(undefined);
                      setMemAudioDuration(undefined);
                    }}
                    className="text-xs font-bold text-red-500 hover:underline"
                  >
                    حذف الصوت
                  </button>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-black text-slate-700 mb-1">صورة الذكرى (اختياري)</label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => handlePhotoUpload(e, setMemPhoto)}
                className="w-full text-xs text-slate-500 file:mr-2 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:bg-blue-100 file:text-blue-800 file:font-black"
              />
              {memPhoto && (
                <div className="mt-2 h-20 w-32 overflow-hidden rounded-xl border border-amber-300">
                  <img src={memPhoto} alt="معاينة" className="h-full w-full object-cover" />
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-black text-slate-700 mb-1">التفاصيل الجميلة</label>
              <textarea
                rows={2}
                value={memDetails}
                onChange={(e) => setMemDetails(e.target.value)}
                placeholder="اكتبي أي تفصيل بتحبي تتذكريه دائماً..."
                className="w-full rounded-xl border-2 border-[#e9dec4] bg-white p-2.5 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
              />
            </div>

            <MemberTagPicker
              members={members}
              users={users}
              selectedTags={memTags}
              onChange={setMemTags}
            />

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={onCloseMemoryModal}
                className="toy-btn toy-btn-secondary flex-1 py-2 text-xs"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!memTitle.trim()) return;
                  onSaveMemory({
                    id: editingMemory?.id,
                    title: memTitle.trim(),
                    child: memChild,
                    type: memType,
                    date: memDate,
                    details: memDetails,
                    photo: memPhoto,
                    audioData: memAudioData,
                    audioDuration: memAudioDuration,
                    taggedMembers: memTags.length > 0 ? memTags : undefined
                  });
                }}
                className="toy-btn toy-btn-red flex-1 py-2 text-xs"
              >
                حفظ اللحظة ♡
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. View Memory Modal */}
      {viewingMemory && (
        <div className={backdropClass} onClick={onCloseViewMemory}>
          <div className={modalBoxClass} onClick={(e) => e.stopPropagation()}>
            <div className="overflow-hidden rounded-2xl bg-amber-100 aspect-[16/10] flex items-center justify-center text-6xl shadow-inner">
              {viewingMemory.photo ? (
                <img src={viewingMemory.photo} alt={viewingMemory.title} className="h-full w-full object-cover" />
              ) : (
                viewingMemory.icon || '✨'
              )}
            </div>

            <div>
              <h3 className="font-display text-xl font-black text-[#1553b8]">{viewingMemory.title}</h3>
              <div className="text-xs font-bold text-slate-500 mt-1 tabular-nums">
                👤 {viewingMemory.child} · 📅 {viewingMemory.dateLabel || viewingMemory.date}
              </div>
              <TagBadges tags={viewingMemory.taggedMembers} className="mt-2" />
            </div>

            {viewingMemory.audioData && (
              <button
                type="button"
                onClick={() => {
                  setIsPlayingPreview(true);
                  playMemoryAudio(viewingMemory.audioData, () => setIsPlayingPreview(false));
                }}
                className="toy-btn toy-btn-blue w-full py-2.5 text-xs"
              >
                <Volume2 className={`h-4 w-4 ${isPlayingPreview ? 'animate-bounce' : ''}`} />
                <span>
                  {isPlayingPreview
                    ? 'جاري الاستماع للتسجيل الصوتي...'
                    : `تشغيل التسجيل الصوتي المرفق (${viewingMemory.audioDuration || '0:07'})`}
                </span>
              </button>
            )}

            {viewingMemory.details && (
              <p className="text-xs text-slate-700 leading-relaxed font-normal whitespace-pre-wrap">
                {viewingMemory.details}
              </p>
            )}

            <div className="flex gap-2 pt-2">
              {onEditMemory && (
                <button
                  type="button"
                  onClick={() => {
                    const target = viewingMemory;
                    onCloseViewMemory();
                    onEditMemory(target);
                  }}
                  className="rounded-xl border border-blue-300 bg-blue-50 px-4 py-2 text-xs font-black text-[#1553b8] hover:bg-blue-100 flex items-center gap-1"
                >
                  تعديل ✏️
                </button>
              )}
              <button
                type="button"
                onClick={() => onDeleteMemory(viewingMemory.id)}
                className="rounded-xl border border-red-300 bg-red-50 px-4 py-2 text-xs font-black text-red-600 hover:bg-red-100 flex items-center gap-1"
              >
                <Trash2 className="h-3.5 w-3.5" /> حذف
              </button>
              <button
                type="button"
                onClick={onCloseViewMemory}
                className="toy-btn toy-btn-blue flex-1 py-2 text-xs"
              >
                تمام ♡
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. Event Modal (Add Health/Medicine/Event) */}
      {showEventModal && (
        <div className={backdropClass} onClick={onCloseEventModal}>
          <div className={modalBoxClass} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between pb-2 border-b border-amber-200">
              <h3 className="font-display text-xl font-black text-[#1553b8]">
                {eventType === 'health' ? '🩺 موعد طبيب' : eventType === 'medicine' ? '💊 موعد دواء' : '✨ إضافة موعد'}
              </h3>
              <button onClick={onCloseEventModal} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-black text-slate-700 mb-1">العنوان</label>
              <input
                type="text"
                value={eventTitle}
                onChange={(e) => setEventTitle(e.target.value)}
                placeholder="مثلاً: موعد فحص دوري، دواء يومي..."
                className="w-full rounded-xl border-2 border-[#e9dec4] bg-white p-2.5 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-black text-slate-700 mb-1">النوع</label>
                <select
                  value={eventType}
                  onChange={(e) => setEventType(e.target.value as EventType)}
                  className="w-full rounded-xl border-2 border-[#e9dec4] bg-white p-2.5 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
                >
                  <option value="health">🩺 موعد طبيب</option>
                  <option value="medicine">💊 موعد دواء</option>
                  <option value="event">✨ مناسبة</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-black text-slate-700 mb-1">لمن؟</label>
                <select
                  value={eventChild}
                  onChange={(e) => setEventChild(e.target.value)}
                  className="w-full rounded-xl border-2 border-[#e9dec4] bg-white p-2.5 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
                >
                  <option value="كل العيلة">كل العيلة</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.name}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-black text-slate-700 mb-1">التاريخ</label>
                <input
                  type="date"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="w-full rounded-xl border-2 border-[#e9dec4] bg-white p-2.5 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-black text-slate-700 mb-1">الوقت (اختياري)</label>
                <input
                  type="time"
                  value={eventTime}
                  onChange={(e) => setEventTime(e.target.value)}
                  className="w-full rounded-xl border-2 border-[#e9dec4] bg-white p-2.5 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-black text-slate-700 mb-1">ملاحظات العيادة أو الجرعة</label>
              <textarea
                rows={2}
                value={eventNotes}
                onChange={(e) => setEventNotes(e.target.value)}
                placeholder="اسم الطبيب، مكان العيادة، أو الجرعة المطلوبة..."
                className="w-full rounded-xl border-2 border-[#e9dec4] bg-white p-2.5 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-black text-slate-700 mb-1">
                {eventType === 'medicine'
                  ? '📷 صورة علبة الدواء أو الوصفة (اختياري)'
                  : eventType === 'health'
                  ? '📷 إرفاق صورة وصفة أو تحليل (اختياري)'
                  : '📷 إرفاق صورة للموعد (اختياري)'}
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => handlePhotoUpload(e, setEventPhoto)}
                className="w-full text-xs text-slate-500 file:mr-2 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:bg-rose-100 file:text-rose-900 file:font-black cursor-pointer"
              />
              {eventPhoto && (
                <div className="mt-2 relative h-28 w-44 overflow-hidden rounded-xl border-2 border-rose-200 shadow-xs bg-white">
                  <img src={eventPhoto} alt="صورة مرفقة" className="h-full w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setEventPhoto(undefined)}
                    className="absolute top-1.5 left-1.5 rounded-lg bg-red-600/90 px-2 py-0.5 text-[10px] font-black text-white shadow-xs"
                  >
                    حذف الصورة
                  </button>
                </div>
              )}
            </div>

            <MemberTagPicker
              members={members}
              users={users}
              selectedTags={eventTags}
              onChange={setEventTags}
              compact
            />

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={onCloseEventModal}
                className="toy-btn toy-btn-secondary flex-1 py-2 text-xs"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!eventTitle.trim()) return;
                  onSaveEvent({
                    title: eventTitle.trim(),
                    type: eventType,
                    child: eventChild,
                    date: eventDate,
                    time: eventTime,
                    notes: eventNotes,
                    photo: eventPhoto,
                    taggedMembers: eventTags.length > 0 ? eventTags : undefined
                  });
                }}
                className="toy-btn toy-btn-blue flex-1 py-2 text-xs"
              >
                حفظ الموعد ♡
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. Recipe Modal (Add & Edit) */}
      {showRecipeModal && (
        <div className={backdropClass} onClick={onCloseRecipeModal}>
          <div className={modalBoxClass} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between pb-2 border-b border-amber-200">
              <h3 className="font-display text-xl font-black text-[#1553b8]">
                {editingRecipe ? 'تعديل الطبخة ✏️' : 'إضافة طبخة جديدة 🍲'}
              </h3>
              <button onClick={onCloseRecipeModal} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-black text-slate-700 mb-1">اسم الطبخة</label>
              <input
                type="text"
                value={recName}
                onChange={(e) => setRecName(e.target.value)}
                placeholder="مثلاً: كبسة دجاج، ملوخية، محشي..."
                className="w-full rounded-xl border-2 border-[#e9dec4] bg-white p-2.5 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-black text-slate-700 mb-1">وقت التحضير</label>
                <input
                  type="text"
                  value={recPrepTime}
                  onChange={(e) => setRecPrepTime(e.target.value)}
                  placeholder="مثلاً: ٤٥ دقيقة"
                  className="w-full rounded-xl border-2 border-[#e9dec4] bg-white p-2.5 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-black text-slate-700 mb-1">عدد الأشخاص</label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={recServings}
                  onChange={(e) => setRecServings(e.target.value)}
                  placeholder="مثلاً: ٤"
                  className="w-full rounded-xl border-2 border-[#e9dec4] bg-white p-2.5 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
                />
              </div>
            </div>

            {/* Interactive Row-by-Row Ingredients Builder with Home Availability Toggle */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-black text-slate-700">
                  المكونات ({convertDigits(recIngredientRows.length, numeralStyle)})
                </label>
                <span className="text-[10px] font-bold text-emerald-700">
                  🏠 = متوفر بالبيت (لا يُشترى)
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={newRecIngredient}
                  onChange={(e) => setNewRecIngredient(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addRecipeIngredientLines(newRecIngredient);
                    }
                  }}
                  onPaste={(e) => {
                    const pasted = e.clipboardData.getData('text');
                    if (pasted && (pasted.includes('\n') || pasted.includes('،') || pasted.includes(','))) {
                      e.preventDefault();
                      addRecipeIngredientLines(pasted);
                    }
                  }}
                  placeholder="اسم المكون (مثلاً: رز، لحمة...)"
                  className="flex-1 min-w-0 rounded-xl border-2 border-[#e9dec4] bg-white px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
                />
                <button
                  type="button"
                  onClick={() =>
                    setQtyPickerTarget({
                      mode: 'new-ingredient',
                      label: newRecIngredient.trim() || 'المكون الجديد',
                      currentQty: newRecIngredientQty
                    })
                  }
                  title="تحديد كمية المكون"
                  className={`h-9 shrink-0 rounded-xl border-2 px-2.5 text-[11px] font-black transition active:scale-95 tabular-nums whitespace-nowrap ${
                    newRecIngredientQty
                      ? 'border-blue-300 bg-blue-50 text-[#1553b8]'
                      : 'border-dashed border-amber-300 bg-amber-50/70 text-amber-800 hover:border-blue-400 hover:bg-blue-50 hover:text-[#1553b8]'
                  }`}
                >
                  {newRecIngredientQty ? convertDigits(newRecIngredientQty, numeralStyle) : 'الكمية'}
                </button>
                <button
                  type="button"
                  onClick={() => addRecipeIngredientLines(newRecIngredient)}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#1f6fe0] text-white shadow-xs hover:bg-blue-700 active:scale-95 transition"
                  title="إضافة مكون"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>

              {recIngredientRows.length > 0 ? (
                <div className="max-h-48 overflow-y-auto space-y-1.5 rounded-2xl border border-amber-200/80 bg-white/70 p-2">
                  {recIngredientRows.map((row) => (
                    <div
                      key={row.id}
                      className={`flex items-center gap-1.5 rounded-xl border px-2 py-1.5 transition ${
                        row.available
                          ? 'border-emerald-200 bg-emerald-50/80'
                          : 'border-amber-200/70 bg-white'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setRecIngredientRows((prev) =>
                            prev.map((r) =>
                              r.id === row.id ? { ...r, available: !r.available } : r
                            )
                          )
                        }
                        title={row.available ? 'متوفر بالبيت (اضغطي للإلغاء)' : 'تحديد أنه متوفر بالبيت'}
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition active:scale-95 ${
                          row.available
                            ? 'border-emerald-500 bg-emerald-500 text-white shadow-2xs'
                            : 'border-slate-300 bg-slate-50 text-slate-400 hover:border-emerald-400 hover:text-emerald-600'
                        }`}
                      >
                        <Home className="h-3.5 w-3.5" />
                      </button>

                      <input
                        type="text"
                        value={row.text}
                        onChange={(e) =>
                          setRecIngredientRows((prev) =>
                            prev.map((r) =>
                              r.id === row.id ? { ...r, text: e.target.value } : r
                            )
                          )
                        }
                        className={`flex-1 bg-transparent text-xs font-bold outline-none ${
                          row.available
                            ? 'text-emerald-800/85 line-through decoration-emerald-500/60'
                            : 'text-slate-800'
                        }`}
                      />

                      <button
                        type="button"
                        onClick={() =>
                          setQtyPickerTarget({
                            mode: 'edit-row',
                            rowId: row.id,
                            label: row.text || 'المكون',
                            currentQty: row.quantity
                          })
                        }
                        title="تحديد الكمية"
                        className={`shrink-0 rounded-lg border px-2 py-0.5 text-[10px] font-black transition active:scale-95 tabular-nums ${
                          row.quantity
                            ? 'border-blue-200 bg-blue-50 text-[#1553b8]'
                            : 'border-dashed border-amber-300 bg-amber-50/70 text-amber-800 hover:border-blue-400 hover:bg-blue-50'
                        }`}
                      >
                        {row.quantity ? convertDigits(row.quantity, numeralStyle) : 'كمية'}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setRecIngredientRows((prev) => prev.filter((r) => r.id !== row.id))
                        }
                        className="p-1 text-slate-300 hover:text-red-500 transition"
                        title="حذف المكون"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50/50 py-3 text-center text-[11px] font-bold text-slate-500">
                  أضيفي مكونات الطبخة سطراً بسطر، ثم فعّلي 🏠 بجانب الموجود بالبيت
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-black text-slate-700 mb-1">طريقة التحضير (اختياري)</label>
              <textarea
                rows={3}
                value={recSteps}
                onChange={(e) => setRecSteps(e.target.value)}
                placeholder="١. ننقع الأرز... ٢. نحمس الدجاج..."
                className="w-full rounded-xl border-2 border-[#e9dec4] bg-white p-2.5 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
              />
            </div>

            {/* Recipe Photo Upload */}
            <div>
              <label className="block text-xs font-black text-slate-700 mb-1">
                📷 صورة الطبخة الشهية (اختياري)
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => handlePhotoUpload(e, setRecPhoto)}
                className="w-full text-xs text-slate-500 file:mr-2 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:bg-amber-100 file:text-amber-900 file:font-black cursor-pointer"
              />
              {recPhoto && (
                <div className="mt-2 relative h-28 w-44 overflow-hidden rounded-xl border-2 border-amber-300 shadow-xs">
                  <img src={recPhoto} alt="معاينة الطبخة" className="h-full w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setRecPhoto(undefined)}
                    className="absolute top-1.5 left-1.5 rounded-lg bg-red-600/90 px-2 py-0.5 text-[10px] font-black text-white shadow-xs"
                  >
                    حذف الصورة
                  </button>
                </div>
              )}
            </div>

            <MemberTagPicker
              members={members}
              users={users}
              selectedTags={recTags}
              onChange={setRecTags}
              label="تاغ لأفراد العائلة (مثلاً طبخة مين المفضلة 🔔)"
              compact
            />

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={onCloseRecipeModal}
                className="toy-btn toy-btn-secondary flex-1 py-2 text-xs"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!recName.trim()) return;
                  const parsedPending = parseRecipeIngredients(newRecIngredient);
                  const pendingExtras = parsedPending.map((text) => ({
                    text,
                    available: false,
                    quantity:
                      parsedPending.length === 1 && newRecIngredientQty
                        ? newRecIngredientQty.trim()
                        : (undefined as string | undefined)
                  }));
                  const combined = [
                    ...recIngredientRows
                      .map((r) => ({
                        text: normalizeIngredientKey(r.text),
                        available: r.available,
                        quantity: r.quantity
                      }))
                      .filter((r) => r.text.length > 0),
                    ...pendingExtras
                  ];
                  const deduped: Array<{ text: string; available: boolean; quantity?: string }> = [];
                  const seen = new Set<string>();
                  combined.forEach((row) => {
                    const key = row.text.toLowerCase();
                    if (!seen.has(key)) {
                      seen.add(key);
                      deduped.push(row);
                    }
                  });
                  const ingredientQuantities: Record<string, string> = {};
                  deduped.forEach((row) => {
                    if (row.quantity && row.quantity.trim()) {
                      ingredientQuantities[row.text.toLowerCase()] = row.quantity.trim();
                    }
                  });
                  const parsedServings = parseInt(recServings, 10);

                  onSaveRecipe({
                    id: editingRecipe?.id,
                    name: recName.trim(),
                    ingredients: deduped.map((r) => r.text).join('\n'),
                    availableIngredients: deduped.filter((r) => r.available).map((r) => r.text),
                    ingredientQuantities:
                      Object.keys(ingredientQuantities).length > 0 ? ingredientQuantities : undefined,
                    steps: recSteps,
                    prepTime: recPrepTime.trim() || undefined,
                    servings: Number.isFinite(parsedServings) && parsedServings > 0 ? parsedServings : undefined,
                    photo: recPhoto,
                    taggedMembers: recTags.length > 0 ? recTags : undefined
                  });
                }}
                className="toy-btn toy-btn-orange flex-1 py-2 text-xs"
              >
                {editingRecipe ? 'حفظ التعديلات ✓' : 'حفظ الطبخة ♡'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. View Recipe Modal */}
      {viewingRecipe && (() => {
        const viewStats = getRecipeStockStats(viewingRecipe);
        const viewAllReady = viewStats.total > 0 && viewStats.missingCount === 0;

        return (
          <div className={backdropClass} onClick={onCloseViewRecipe}>
            <div className={modalBoxClass} onClick={(e) => e.stopPropagation()}>
              <div className="flex items-start justify-between gap-2 pb-2 border-b border-amber-200">
                <div className="min-w-0">
                  <h3 className="font-display text-xl font-black text-[#1553b8] truncate">
                    {viewingRecipe.name}
                  </h3>
                  {(viewingRecipe.prepTime || viewingRecipe.servings) && (
                    <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] font-bold text-slate-500">
                      {viewingRecipe.prepTime && <span>⏱️ {viewingRecipe.prepTime}</span>}
                      {viewingRecipe.servings && (
                        <span>
                          👥 تكفي {convertDigits(viewingRecipe.servings, numeralStyle)} أشخاص
                        </span>
                      )}
                    </div>
                  )}
                  <TagBadges tags={viewingRecipe.taggedMembers} className="mt-1" />
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {onEditRecipe && (
                    <button
                      type="button"
                      onClick={() => onEditRecipe(viewingRecipe)}
                      className="flex items-center gap-1 rounded-xl border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-black text-[#1553b8] hover:bg-blue-100 active:scale-95 transition"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>تعديل</span>
                    </button>
                  )}
                  <button onClick={onCloseViewRecipe} className="p-1 text-slate-400 hover:text-slate-600">
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>

              {/* Recipe Photo in View Modal + Upload/Change Option */}
              <div className="space-y-2">
                {viewingRecipe.photo ? (
                  <div className="relative h-48 w-full overflow-hidden rounded-2xl border-2 border-amber-200 bg-amber-50 shadow-inner">
                    <img
                      src={viewingRecipe.photo}
                      alt={viewingRecipe.name}
                      className="h-full w-full object-cover"
                    />
                  </div>
                ) : null}

                {onUpdateRecipePhoto && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-200/80 bg-amber-50/60 px-3 py-2">
                    <span className="text-xs font-black text-amber-900">
                      {viewingRecipe.photo ? '📷 تغيير صورة الطبخة:' : '📷 أضيفي صورة لهذه الطبخة:'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = () => {
                          onUpdateRecipePhoto(viewingRecipe.id, reader.result as string);
                        };
                        reader.readAsDataURL(file);
                      }}
                      className="text-[11px] text-slate-600 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:bg-amber-500 file:text-amber-950 file:font-black cursor-pointer"
                    />
                  </div>
                )}
              </div>

              {/* Interactive Ingredients Checklist */}
              <div className="space-y-3">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <b className="text-xs font-black text-slate-700">
                        المكونات ({convertDigits(viewStats.total, numeralStyle)}):
                      </b>
                      {viewStats.total > 0 && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                            viewAllReady
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          {viewAllReady
                            ? 'كلها متوفرة بالبيت ✨'
                            : `متوفر ${convertDigits(viewStats.availableCount, numeralStyle)} · ناقص ${convertDigits(viewStats.missingCount, numeralStyle)}`}
                        </span>
                      )}
                    </div>

                    {onSetAllRecipeIngredients && viewStats.total > 0 && (
                      <div className="flex items-center gap-1.5 text-[10px] font-black">
                        {!viewAllReady && (
                          <button
                            type="button"
                            onClick={() => onSetAllRecipeIngredients(viewingRecipe.id, true)}
                            className="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-emerald-700 hover:bg-emerald-100 transition"
                          >
                            الكل بالبيت
                          </button>
                        )}
                        {viewStats.availableCount > 0 && (
                          <button
                            type="button"
                            onClick={() => onSetAllRecipeIngredients(viewingRecipe.id, false)}
                            className="rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-slate-500 hover:bg-slate-50 transition"
                          >
                            تصفير الكل
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {viewStats.total > 0 && (
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-amber-100">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                        style={{ width: `${viewStats.readinessPercent}%` }}
                      />
                    </div>
                  )}

                  {viewStats.all.length === 0 ? (
                    <div className="rounded-xl bg-amber-50 p-3 text-xs font-bold text-slate-400 border border-amber-200/80">
                      لا توجد مكونات مسجلة — اضغطي تعديل لإضافتها
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {viewStats.all.map((ing) => {
                        const atHome = isIngredientAvailable(ing, viewingRecipe.availableIngredients);
                        const ingQty = getIngredientQuantity(ing, viewingRecipe.ingredientQuantities);
                        return (
                          <div
                            key={ing}
                            className={`flex w-full items-center justify-between gap-2 rounded-xl border px-2.5 py-2 transition ${
                              atHome
                                ? 'border-emerald-200 bg-emerald-50/85 text-emerald-900'
                                : 'border-amber-200/80 bg-white text-slate-800'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => onToggleRecipeIngredient?.(viewingRecipe.id, ing)}
                              className="flex items-center gap-2.5 min-w-0 flex-1 text-right active:scale-[0.99] transition"
                            >
                              <span
                                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition ${
                                  atHome
                                    ? 'border-emerald-500 bg-emerald-500 text-white shadow-2xs'
                                    : 'border-slate-300 bg-slate-50 text-slate-400 hover:border-emerald-400'
                                }`}
                              >
                                <Home className="h-4 w-4" />
                              </span>
                              <span
                                className={`text-xs font-bold truncate ${
                                  atHome ? 'line-through decoration-emerald-500/60 text-emerald-800/80' : ''
                                }`}
                              >
                                {ing}
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                setQtyPickerTarget({
                                  mode: 'view-recipe',
                                  recipeId: viewingRecipe.id,
                                  ingredient: ing,
                                  currentQty: ingQty
                                })
                              }
                              title="تحديد الكمية"
                              className={`shrink-0 rounded-lg border px-2 py-1 text-[10px] font-black transition active:scale-95 tabular-nums ${
                                ingQty
                                  ? 'border-blue-200 bg-blue-50 text-[#1553b8] hover:bg-blue-100'
                                  : 'border-dashed border-amber-300 bg-amber-50/70 text-amber-800 hover:border-blue-400 hover:bg-blue-50 hover:text-[#1553b8]'
                              }`}
                            >
                              {ingQty ? convertDigits(ingQty, numeralStyle) : 'كمية'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {viewStats.total > 0 && (
                    <button
                      type="button"
                      onClick={() => onAddRecipeIngredientsToShopping(viewingRecipe)}
                      className={`w-full justify-center py-2 text-xs ${
                        viewAllReady
                          ? 'flex items-center gap-1.5 rounded-xl border-2 border-emerald-300 bg-emerald-50 font-black text-emerald-800'
                          : 'toy-btn toy-btn-green'
                      }`}
                    >
                      {viewAllReady ? (
                        <>
                          <Check className="h-4 w-4 text-emerald-600" />
                          كل المكونات متوفرة بالبيت — لا حاجة للشراء!
                        </>
                      ) : (
                        <>
                          <ShoppingCart className="h-4 w-4" />
                          أضف النواقص ({convertDigits(viewStats.missingCount, numeralStyle)}) لقائمة التسوق
                        </>
                      )}
                    </button>
                  )}
                </div>

                {viewingRecipe.steps && (
                  <div>
                    <b className="block text-xs font-black text-slate-700 mb-1">طريقة التحضير:</b>
                    <div className="rounded-xl bg-blue-50 p-3 text-xs font-normal text-slate-700 leading-relaxed whitespace-pre-wrap border border-blue-200/80">
                      {viewingRecipe.steps}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => onDeleteRecipe(viewingRecipe.id)}
                  className="rounded-xl border border-red-300 bg-red-50 px-3.5 py-2 text-xs font-black text-red-600 hover:bg-red-100 flex items-center gap-1"
                >
                  <Trash2 className="h-3.5 w-3.5" /> حذف
                </button>
                <button
                  type="button"
                  onClick={onCloseViewRecipe}
                  className="toy-btn toy-btn-blue flex-1 py-2 text-xs"
                >
                  تمام ♡
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* 8. Saved Modal (Add) */}
      {showSavedModal && (
        <div className={backdropClass} onClick={onCloseSavedModal}>
          <div className={modalBoxClass} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between pb-2 border-b border-amber-200">
              <h3 className="font-display text-xl font-black text-[#1553b8]">إضافة محفوظة جديدة 🔖</h3>
              <button onClick={onCloseSavedModal} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-black text-slate-700 mb-1">التسمية</label>
              <input
                type="text"
                value={savedTitle}
                onChange={(e) => setSavedTitle(e.target.value)}
                placeholder="مثلاً: دواء الحساسية، بطاقة التأمين، طوارئ..."
                className="w-full rounded-xl border-2 border-[#e9dec4] bg-white p-2.5 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-black text-slate-700 mb-1">لمن؟</label>
                <select
                  value={savedChild}
                  onChange={(e) => setSavedChild(e.target.value)}
                  className="w-full rounded-xl border-2 border-[#e9dec4] bg-white p-2.5 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
                >
                  <option value="كل العيلة">كل العيلة</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.name}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-black text-slate-700 mb-1">النوع</label>
                <select
                  value={savedType}
                  onChange={(e) => setSavedType(e.target.value as SavedType)}
                  className="w-full rounded-xl border-2 border-[#e9dec4] bg-white p-2.5 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
                >
                  <option value="medicine">💊 دواء</option>
                  <option value="prescription">🩺 وصفة طبية</option>
                  <option value="document">📄 وثيقة</option>
                  <option value="warranty">🧾 ضمان</option>
                  <option value="number">📞 رقم مهم</option>
                  <option value="other">✨ أخرى</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-black text-slate-700 mb-1">صورة المحفوظة (اختياري)</label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => handlePhotoUpload(e, setSavedPhoto)}
                className="w-full text-xs text-slate-500 file:mr-2 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:bg-blue-100 file:text-blue-800 file:font-black"
              />
              {savedPhoto && (
                <div className="mt-2 h-20 w-32 overflow-hidden rounded-xl border border-amber-300">
                  <img src={savedPhoto} alt="معاينة" className="h-full w-full object-cover" />
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-black text-slate-700 mb-1">التفاصيل أو الأرقام</label>
              <textarea
                rows={2}
                value={savedDetails}
                onChange={(e) => setSavedDetails(e.target.value)}
                placeholder="رقم التأمين، الجرعة، أو اسم الطبيب..."
                className="w-full rounded-xl border-2 border-[#e9dec4] bg-white p-2.5 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
              />
            </div>

            <MemberTagPicker
              members={members}
              users={users}
              selectedTags={savedTags}
              onChange={setSavedTags}
              compact
            />

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={onCloseSavedModal}
                className="toy-btn toy-btn-secondary flex-1 py-2 text-xs"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!savedTitle.trim()) return;
                  onSaveSaved({
                    title: savedTitle.trim(),
                    child: savedChild,
                    type: savedType,
                    details: savedDetails,
                    photo: savedPhoto,
                    taggedMembers: savedTags.length > 0 ? savedTags : undefined
                  });
                }}
                className="toy-btn toy-btn-purple flex-1 py-2 text-xs"
              >
                حفظ المحفوظة ♡
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 9. View Saved Modal */}
      {viewingSaved && (
        <div className={backdropClass} onClick={onCloseViewSaved}>
          <div className={modalBoxClass} onClick={(e) => e.stopPropagation()}>
            <div className="overflow-hidden rounded-2xl bg-amber-100 aspect-[16/10] flex items-center justify-center text-6xl shadow-inner">
              {viewingSaved.photo ? (
                <img src={viewingSaved.photo} alt={viewingSaved.title} className="h-full w-full object-cover" />
              ) : (
                '🔖'
              )}
            </div>

            <div>
              <h3 className="font-display text-xl font-black text-[#1553b8]">{viewingSaved.title}</h3>
              <div className="text-xs font-bold text-slate-500 mt-1">
                👤 {viewingSaved.child}
              </div>
              <TagBadges tags={viewingSaved.taggedMembers} className="mt-2" />
            </div>

            {viewingSaved.details && (
              <div className="rounded-xl bg-amber-50 p-3 text-xs text-slate-700 leading-relaxed font-normal whitespace-pre-wrap border border-amber-200">
                {viewingSaved.details}
              </div>
            )}

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => onDeleteSaved(viewingSaved.id)}
                className="rounded-xl border border-red-300 bg-red-50 px-4 py-2 text-xs font-black text-red-600 hover:bg-red-100 flex items-center gap-1"
              >
                <Trash2 className="h-3.5 w-3.5" /> حذف
              </button>
              <button
                type="button"
                onClick={onCloseViewSaved}
                className="toy-btn toy-btn-blue flex-1 py-2 text-xs"
              >
                تمام ♡
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 10. Multi-user Profile Modal */}
      {showAddUserModal && (
        <div className={backdropClass} onClick={onCloseAddUserModal}>
          <div className={modalBoxClass} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between pb-2 border-b border-amber-200">
              <h3 className="font-display text-xl font-black text-[#1553b8]">إضافة مستخدم عائلي جديد</h3>
              <button onClick={onCloseAddUserModal} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-black text-slate-700 mb-1">الاسم أو اللقب</label>
              <input
                type="text"
                value={newUserName}
                onChange={(e) => setNewUserName(e.target.value)}
                placeholder="مثلاً: أبو سامر (الجد)، عماد..."
                className="w-full rounded-xl border-2 border-[#e9dec4] bg-white p-2.5 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-black text-slate-700 mb-1">الصفة / الدور</label>
                <select
                  value={newUserRole}
                  onChange={(e) => setNewUserRole(e.target.value as Role)}
                  className="w-full rounded-xl border-2 border-[#e9dec4] bg-white p-2.5 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
                >
                  <option value="أم">أم</option>
                  <option value="أب">أب</option>
                  <option value="جد">جد</option>
                  <option value="جدة">جدة</option>
                  <option value="ابن">ابن</option>
                  <option value="ابنة">ابنة</option>
                  <option value="قريب">قريب</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-black text-slate-700 mb-1">الصورة الرمزية</label>
                <select
                  value={newUserAvatar}
                  onChange={(e) => setNewUserAvatar(e.target.value)}
                  className="w-full rounded-xl border-2 border-[#e9dec4] bg-white p-2.5 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
                >
                  <option value="👩🏻">👩🏻 أم</option>
                  <option value="👨🏻">👨🏻 أب</option>
                  <option value="👵🏻">👵🏻 جدة</option>
                  <option value="👴🏻">👴🏻 جد</option>
                  <option value="👧🏻">👧🏻 ابنة</option>
                  <option value="👦🏻">👦🏻 ابن</option>
                </select>
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={onCloseAddUserModal}
                className="toy-btn toy-btn-secondary flex-1 py-2 text-xs"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!newUserName.trim()) return;
                  onSaveUser({
                    name: newUserName.trim(),
                    role: newUserRole,
                    avatar: newUserAvatar
                  });
                }}
                className="toy-btn toy-btn-blue flex-1 py-2 text-xs"
              >
                إضافة المستخدم ♡
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 11. Quick Add Modal (Simplified 4-option Menu) */}
      {showQuickAddModal && (
        <div className={backdropClass} onClick={onCloseQuickAddModal}>
          <div
            className="relative w-full max-w-xs rounded-[26px] border-4 border-white bg-[#fffaf0] p-4 shadow-2xl text-right space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-amber-200/80">
              <h3 className="font-display text-base font-black text-[#1553b8]">إضافة سريعة ＋</h3>
              <button
                type="button"
                onClick={onCloseQuickAddModal}
                className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-100 text-slate-500 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {[
                { label: 'بند تسوق', icon: '🛒', color: 'bg-emerald-100 text-emerald-800', key: 'shopping' },
                { label: 'مصروف / دخل', icon: '🪙', color: 'bg-amber-100 text-amber-800', key: 'expense' },
                { label: 'ذكرى جديدة', icon: '🎙️', color: 'bg-rose-100 text-rose-800', key: 'memory' },
                { label: 'موعد / دواء', icon: '🩺', color: 'bg-blue-100 text-blue-800', key: 'event' }
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => onTriggerQuickOption(opt.key)}
                  className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-[#e9dec4] bg-white py-3 px-2 text-center shadow-xs hover:border-blue-400 active:scale-95 transition"
                >
                  <span
                    className={`flex h-10 w-10 items-center justify-center rounded-xl text-xl ${opt.color}`}
                  >
                    {opt.icon}
                  </span>
                  <span className="text-xs font-black text-slate-800">{opt.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 12. Quick Add Shopping Item Modal */}
      {showQuickShoppingModal && onCloseQuickShoppingModal && onQuickAddShopping && (
        <div className={backdropClass} onClick={onCloseQuickShoppingModal}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!quickShopName.trim()) return;
              onQuickAddShopping({
                name: quickShopName.trim(),
                quantity: quickShopQty,
                quantityValue: quickShopQtyVal,
                quantityUnit: quickShopQtyUnit,
                category: quickShopCat,
                taggedMembers: quickShopTags.length > 0 ? quickShopTags : undefined
              });
              onCloseQuickShoppingModal();
            }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-sm rounded-[24px] border-4 border-white bg-[#fffaf0] p-4 shadow-2xl text-right space-y-3"
          >
            <div className="flex items-center justify-between pb-2 border-b border-amber-200/70">
              <h3 className="font-display text-base font-black text-[#1553b8] flex items-center gap-1.5">
                <ShoppingCart className="h-4 w-4 text-emerald-600" />
                إضافة بند تسوق سريع
              </h3>
              <button
                type="button"
                onClick={onCloseQuickShoppingModal}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <input
                type="text"
                autoFocus
                value={quickShopName}
                onChange={(e) => setQuickShopName(e.target.value)}
                placeholder="اسم الغرض (مثلاً: خبز، حليب، بندورة...)"
                className="w-full rounded-xl border-2 border-[#e9dec4] bg-white px-3 py-2.5 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setQtyPickerTarget({
                    mode: 'quick-shop',
                    label: quickShopName.trim() || 'الغرض',
                    currentQty: quickShopQty
                  })
                }
                className={`flex-1 h-10 rounded-xl border-2 px-3 text-xs font-black transition tabular-nums ${
                  quickShopQty
                    ? 'border-blue-300 bg-blue-50 text-[#1553b8]'
                    : 'border-dashed border-amber-300 bg-white text-amber-800 hover:border-blue-400'
                }`}
              >
                {quickShopQty ? `الكمية: ${convertDigits(quickShopQty, numeralStyle)}` : '+ تحديد الكمية'}
              </button>

              <select
                value={quickShopCat}
                onChange={(e) => setQuickShopCat(e.target.value)}
                className="h-10 rounded-xl border-2 border-[#e9dec4] bg-white px-2.5 text-xs font-bold text-slate-700 outline-none focus:border-blue-500"
              >
                <option value="عام">🛍️ عام</option>
                <option value="خضار">🥦 خضار</option>
                <option value="ألبان">🧀 ألبان</option>
                <option value="لحوم">🥩 لحوم</option>
                <option value="خبز">🥖 خبز</option>
                <option value="صغار">👶🏻 صغار</option>
                <option value="منظفات">🧼 منظفات</option>
                <option value="طبخات">🍲 طبخات</option>
              </select>
            </div>

            <MemberTagPicker
              members={members}
              users={users}
              selectedTags={quickShopTags}
              onChange={setQuickShopTags}
              label="تاغ لفرد (اختياري)"
              compact
            />

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={onCloseQuickShoppingModal}
                className="toy-btn toy-btn-secondary flex-1 py-2 text-xs justify-center"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="toy-btn toy-btn-green flex-[1.5] py-2 text-xs justify-center"
              >
                <Check className="h-4 w-4" /> إضافة للتسوق
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Shared Compact Quantity Picker Modal */}
      <QuantityPickerModal
        isOpen={Boolean(qtyPickerTarget)}
        itemLabel={
          qtyPickerTarget?.mode === 'view-recipe'
            ? qtyPickerTarget.ingredient
            : qtyPickerTarget?.label || ''
        }
        initialQuantity={qtyPickerTarget?.currentQty}
        onSave={({ quantity, value, unit }) => {
          if (!qtyPickerTarget) return;
          if (qtyPickerTarget.mode === 'new-ingredient') {
            setNewRecIngredientQty(quantity);
          } else if (qtyPickerTarget.mode === 'edit-row') {
            setRecIngredientRows((prev) =>
              prev.map((r) => (r.id === qtyPickerTarget.rowId ? { ...r, quantity } : r))
            );
          } else if (qtyPickerTarget.mode === 'view-recipe') {
            onUpdateRecipeIngredientQuantity?.(
              qtyPickerTarget.recipeId,
              qtyPickerTarget.ingredient,
              quantity
            );
          } else if (qtyPickerTarget.mode === 'quick-shop') {
            setQuickShopQty(quantity);
            setQuickShopQtyVal(value);
            setQuickShopQtyUnit(unit);
          }
        }}
        onClose={() => setQtyPickerTarget(null)}
      />
    </>
  );
};
