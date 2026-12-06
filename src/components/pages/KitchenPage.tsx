import React, { useMemo, useRef, useState } from 'react';
import { FamilyMember, ShoppingItem, UserProfile } from '../../types';
import { MemberTagPicker, TagBadges } from '../common/MemberTagPicker';
import { CalculatorKeypadModal } from '../common/CalculatorKeypadModal';
import { QuantityPickerModal } from '../common/QuantityPickerModal';
import { isNotificationForUser } from '../modals/NotificationsModal';
import { formatAppNumber } from '../../utils/formatPrefs';
import {
  ShoppingCart,
  Plus,
  Minus,
  Check,
  Trash2,
  UserPlus,
  X,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  AtSign,
  BellRing,
  Calculator
} from 'lucide-react';

interface KitchenPageProps {
  shopping: ShoppingItem[];
  activeUser: UserProfile;
  members: FamilyMember[];
  users: UserProfile[];
  onToggleShopping: (id: string) => void;
  onAddShopping: (item: {
    name: string;
    category?: string;
    quantity?: string;
    quantityValue?: number;
    quantityUnit?: string;
    addedBy: string;
    addedByAvatar?: string;
    taggedMembers?: string[];
  }) => void;
  onUpdateShopping: (
    id: string,
    updates: Partial<ShoppingItem>,
    newlyTaggedMembers?: string[]
  ) => void;
  onDeleteShopping: (id: string) => void;
  onClearDoneShopping: () => void;
}

const CATEGORIES = [
  { id: 'عام', label: 'عام', emoji: '🛍️' },
  { id: 'خضار', label: 'خضار وفواكه', emoji: '🥦' },
  { id: 'ألبان', label: 'ألبان وأجبان', emoji: '🧀' },
  { id: 'لحوم', label: 'لحوم ودواجن', emoji: '🥩' },
  { id: 'خبز', label: 'خبز ومعجنات', emoji: '🥖' },
  { id: 'صغار', label: 'للصغار', emoji: '👶🏻' },
  { id: 'منظفات', label: 'تنظيف ومنزل', emoji: '🧼' },
  { id: 'طبخات', label: 'مقادير طبخة', emoji: '🍲' }
];

const QUANTITY_UNITS = ['قطعة', 'كغ', 'غرام', 'لتر', 'علبة', 'ربطة', 'كيس', 'درزينة'];

export function computeShoppingItemTotalNewSyp(item: ShoppingItem): number {
  if (!item.priceNewSyp || item.priceNewSyp <= 0) return 0;
  if (item.priceMode === 'unit' && item.quantityValue && item.quantityValue > 0) {
    return item.priceNewSyp * item.quantityValue;
  }
  return item.priceNewSyp;
}

export function formatNewSyp(value: number): string {
  if (!Number.isFinite(value)) return formatAppNumber(0);
  return Number.isInteger(value)
    ? formatAppNumber(value)
    : formatAppNumber(value, { maximumFractionDigits: 2 });
}

export const KitchenPage: React.FC<KitchenPageProps> = ({
  shopping,
  activeUser,
  members,
  users,
  onToggleShopping,
  onAddShopping,
  onUpdateShopping,
  onDeleteShopping,
  onClearDoneShopping
}) => {
  const [inputVal, setInputVal] = useState('');
  const [selectedCat, setSelectedCat] = useState('عام');
  const [addItemTags, setAddItemTags] = useState<string[]>([]);
  const [showMentionDropdown, setShowMentionDropdown] = useState(false);
  const [mentionQuery, setMentionQuery] = useState('');
  const [onlyTaggedForMe, setOnlyTaggedForMe] = useState(false);
  const [showAddOptions, setShowAddOptions] = useState(false);
  const [addQty, setAddQty] = useState<{ quantity?: string; value?: number; unit?: string }>({});
  const [showAddQtyModal, setShowAddQtyModal] = useState(false);
  const itemInputRef = useRef<HTMLInputElement>(null);

  // Deduplicated contributors list
  const knownPeople = useMemo(() => {
    const map = new Map<string, { name: string; avatar: string; role?: string }>();
    const addPerson = (name: string, avatar: string, role?: string) => {
      const clean = name.trim();
      if (!clean) return;
      if (!map.has(clean)) {
        map.set(clean, { name: clean, avatar, role });
      }
    };

    if (activeUser?.name) {
      addPerson(activeUser.name, activeUser.avatar || '👤', activeUser.role);
    }
    users.forEach((u) => addPerson(u.name, u.avatar || '👤', u.role));
    members.forEach((m) => addPerson(m.name, m.emoji || '👤', m.role));

    return Array.from(map.values());
  }, [activeUser, users, members]);

  const mentionTargets = useMemo(() => {
    const list: Array<{ name: string; avatar: string; role?: string }> = [
      { name: 'كل العيلة', avatar: '🏡', role: 'الجميع' },
      ...knownPeople
    ];
    const q = mentionQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (p) => p.name.toLowerCase().includes(q) || (p.role && p.role.toLowerCase().includes(q))
    );
  }, [knownPeople, mentionQuery]);

  const handleItemInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setInputVal(val);

    const cursorPos = e.target.selectionStart ?? val.length;
    const textBeforeCursor = val.slice(0, cursorPos);
    const mentionMatch = textBeforeCursor.match(/(?:^|\s)@([^\s@]*)$/);

    if (mentionMatch) {
      setMentionQuery(mentionMatch[1] || '');
      setShowMentionDropdown(true);
    } else {
      setShowMentionDropdown(false);
      setMentionQuery('');
    }
  };

  const handleSelectMentionPerson = (personName: string) => {
    const inputEl = itemInputRef.current;
    const cursorPos = inputEl?.selectionStart ?? inputVal.length;
    const before = inputVal.slice(0, cursorPos);
    const after = inputVal.slice(cursorPos);

    let nextValue = inputVal;
    const match = before.match(/(?:^|\s)@([^\s@]*)$/);
    if (match) {
      const prefixSpace = match[0].startsWith(' ') ? ' ' : '';
      const startIndex = before.length - match[0].length;
      nextValue = `${before.slice(0, startIndex)}${prefixSpace}@${personName} ${after.trimStart()}`;
    } else {
      const sep = inputVal.trim().length > 0 && !inputVal.endsWith(' ') ? ' ' : '';
      nextValue = `${inputVal}${sep}@${personName} `;
    }

    setInputVal(nextValue);
    setAddItemTags((prev) => (prev.includes(personName) ? prev : [...prev, personName]));
    setShowMentionDropdown(false);
    setMentionQuery('');
    setTimeout(() => itemInputRef.current?.focus(), 0);
  };

  const handleTriggerAtButton = () => {
    const trimmed = inputVal;
    const needsSpace = trimmed.length > 0 && !trimmed.endsWith(' ') && !trimmed.endsWith('@');
    if (!trimmed.endsWith('@')) {
      setInputVal(`${trimmed}${needsSpace ? ' ' : ''}@`);
    }
    setMentionQuery('');
    setShowMentionDropdown(true);
    setTimeout(() => itemInputRef.current?.focus(), 0);
  };

  const [selectedPerson, setSelectedPerson] = useState<string>(
    activeUser?.name || knownPeople[0]?.name || ''
  );
  const [useCustomPerson, setUseCustomPerson] = useState<boolean>(false);
  const [customPersonName, setCustomPersonName] = useState<string>('');
  const [filterCat, setFilterCat] = useState<string>('الكل');

  // Quick Quantity Picker for a single shopping item button
  const [qtyEditingItem, setQtyEditingItem] = useState<ShoppingItem | null>(null);

  // Compact Item Details Modal State (Quantity + Price + Collapsible Extras)
  const [editingItem, setEditingItem] = useState<ShoppingItem | null>(null);
  const [editName, setEditName] = useState('');
  const [editQtyNum, setEditQtyNum] = useState<string>('1');
  const [editQtyUnit, setEditQtyUnit] = useState<string>('قطعة');
  const [editPrice, setEditPrice] = useState<string>('');
  const [editPriceMode, setEditPriceMode] = useState<'unit' | 'total'>('total');
  const [editNote, setEditNote] = useState('');
  const [editTags, setEditTags] = useState<string[]>([]);
  const [showPriceKeypad, setShowPriceKeypad] = useState(false);
  const [showQtyKeypad, setShowQtyKeypad] = useState(false);
  const [showMoreEditOptions, setShowMoreEditOptions] = useState(false);

  const openEditModal = (item: ShoppingItem) => {
    setEditingItem(item);
    setEditName(item.name);
    setShowMoreEditOptions(false);

    if (item.quantityValue !== undefined) {
      setEditQtyNum(String(item.quantityValue));
      setEditQtyUnit(item.quantityUnit || 'قطعة');
    } else if (item.quantity) {
      const match = item.quantity.match(/^([\d.]+)\s*(.*)$/);
      if (match) {
        setEditQtyNum(match[1]);
        setEditQtyUnit(match[2].trim() || 'قطعة');
      } else {
        setEditQtyNum('1');
        setEditQtyUnit('قطعة');
      }
    } else {
      setEditQtyNum('1');
      setEditQtyUnit('قطعة');
    }

    setEditPrice(item.priceNewSyp !== undefined && item.priceNewSyp > 0 ? String(item.priceNewSyp) : '');
    setEditPriceMode(item.priceMode || 'total');
    setEditNote(item.note || '');
    setEditTags(item.taggedMembers || []);
  };

  const closeEditModal = () => {
    setEditingItem(null);
  };

  const stepQuantity = (delta: number) => {
    const current = parseFloat(editQtyNum) || 0;
    const next = Math.max(0.5, Math.round((current + delta) * 10) / 10);
    setEditQtyNum(String(next));
  };

  const handleSaveItemDetails = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;

    const cleanName = editName.trim() || editingItem.name;
    const qtyNum = parseFloat(editQtyNum);
    const hasValidQty = !isNaN(qtyNum) && qtyNum > 0;
    const formattedQty = hasValidQty ? `${qtyNum} ${editQtyUnit}` : undefined;

    const parsedPrice = parseFloat(editPrice);
    const hasValidPrice = !isNaN(parsedPrice) && parsedPrice > 0;

    const prevTags = editingItem.taggedMembers || [];
    const newlyAddedTags = editTags.filter((t) => !prevTags.includes(t));

    onUpdateShopping(
      editingItem.id,
      {
        name: cleanName,
        quantityValue: hasValidQty ? qtyNum : undefined,
        quantityUnit: hasValidQty ? editQtyUnit : undefined,
        quantity: formattedQty,
        priceNewSyp: hasValidPrice ? parsedPrice : undefined,
        priceMode: editPriceMode,
        note: editNote.trim() || undefined,
        taggedMembers: editTags.length > 0 ? editTags : undefined
      },
      newlyAddedTags
    );

    closeEditModal();
  };

  const modalPreviewTotal = useMemo(() => {
    const p = parseFloat(editPrice);
    const q = parseFloat(editQtyNum);
    if (isNaN(p) || p <= 0) return 0;
    if (editPriceMode === 'unit' && !isNaN(q) && q > 0) {
      return p * q;
    }
    return p;
  }, [editPrice, editQtyNum, editPriceMode]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const rawText = inputVal.trim();
    if (!rawText) return;

    let contributorName = activeUser?.name || 'أحد أفراد العيلة';
    let contributorAvatar = activeUser?.avatar || '👤';

    if (useCustomPerson && customPersonName.trim()) {
      contributorName = customPersonName.trim();
      contributorAvatar = '✍️';
    } else if (selectedPerson) {
      const found = knownPeople.find((p) => p.name === selectedPerson);
      contributorName = found?.name || selectedPerson;
      contributorAvatar = found?.avatar || '👤';
    }

    const detectedTags = new Set<string>(addItemTags);
    const allKnownNames = ['كل العيلة', ...knownPeople.map((p) => p.name)].sort(
      (a, b) => b.length - a.length
    );

    let cleanedName = rawText;
    allKnownNames.forEach((personName) => {
      const token = `@${personName}`;
      if (cleanedName.includes(token)) {
        detectedTags.add(personName);
        cleanedName = cleanedName.split(token).join(' ').replace(/\s+/g, ' ').trim();
      }
    });

    const genericAtMatches = cleanedName.match(/@([\w\u0621-\u064A]+)/g);
    if (genericAtMatches) {
      genericAtMatches.forEach((tok) => {
        const cleanTag = tok.slice(1).trim();
        if (cleanTag) detectedTags.add(cleanTag);
      });
      cleanedName = cleanedName.replace(/@([\w\u0621-\u064A]+)/g, ' ').replace(/\s+/g, ' ').trim();
    }

    const finalTags = Array.from(detectedTags);
    const finalName = cleanedName || rawText;

    onAddShopping({
      name: finalName,
      category: selectedCat,
      quantity: addQty.quantity,
      quantityValue: addQty.value,
      quantityUnit: addQty.unit,
      addedBy: contributorName,
      addedByAvatar: contributorAvatar,
      taggedMembers: finalTags.length > 0 ? finalTags : undefined
    });

    setInputVal('');
    setAddQty({});
    setAddItemTags([]);
    setShowMentionDropdown(false);
    setMentionQuery('');
  };

  const isItemTaggedForActiveUser = (item: ShoppingItem): boolean => {
    if (!item.taggedMembers || item.taggedMembers.length === 0) return false;
    return item.taggedMembers.some((tag) =>
      isNotificationForUser(
        {
          id: '',
          targetMember: tag,
          fromUser: '',
          sourceType: 'shopping',
          sourceId: item.id,
          sourceTitle: item.name,
          targetTab: 'المطبخ',
          createdAt: '',
          read: false
        },
        activeUser.name
      )
    );
  };

  const myPendingTaggedItems = useMemo(
    () => shopping.filter((item) => !item.done && isItemTaggedForActiveUser(item)),
    [shopping, activeUser.name]
  );

  const presentCategories = useMemo(
    () => CATEGORIES.filter((c) => shopping.some((i) => (i.category || 'عام') === c.id)),
    [shopping]
  );

  const filteredShopping = useMemo(() => {
    const matched = shopping.filter((item) => {
      const matchCat = filterCat === 'الكل' || (item.category || 'عام') === filterCat;
      const matchMyTag = !onlyTaggedForMe || isItemTaggedForActiveUser(item);
      return matchCat && matchMyTag;
    });
    return [...matched].sort((a, b) => Number(Boolean(a.done)) - Number(Boolean(b.done)));
  }, [shopping, filterCat, onlyTaggedForMe, activeUser.name]);

  const pendingCount = shopping.filter((i) => !i.done).length;
  const remainingEstimatedNewSyp = useMemo(
    () =>
      shopping
        .filter((i) => !i.done)
        .reduce((sum, item) => sum + computeShoppingItemTotalNewSyp(item), 0),
    [shopping]
  );

  return (
    <div className="space-y-3">
      {/* Compact Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="font-display text-xl sm:text-2xl font-black text-[#1553b8] flex items-center gap-2">
            <ShoppingCart className="h-5 w-5 sm:h-6 sm:w-6 text-[#14a3a3]" />
            قائمة التسوق
          </h2>
          <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs font-black text-[#1553b8] tabular-nums">
            {pendingCount}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {myPendingTaggedItems.length > 0 && (
            <button
              type="button"
              onClick={() => setOnlyTaggedForMe((prev) => !prev)}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-black transition ${
                onlyTaggedForMe
                  ? 'bg-[#1f6fe0] text-white shadow-xs'
                  : 'bg-blue-50 border border-blue-200 text-[#1553b8] hover:bg-blue-100'
              }`}
            >
              <BellRing className="h-3 w-3" />
              <span>يخصني ({myPendingTaggedItems.length})</span>
            </button>
          )}

          {remainingEstimatedNewSyp > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-black text-emerald-800 tabular-nums">
              {formatNewSyp(remainingEstimatedNewSyp)} ل.س
            </span>
          )}

          {shopping.some((i) => i.done) && (
            <button
              type="button"
              onClick={onClearDoneShopping}
              className="rounded-full border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-black text-slate-600 hover:bg-amber-50 transition"
            >
              مسح المنجز
            </button>
          )}
        </div>
      </div>

      {/* Main Card: Single-Row Add Bar + Immediate Shopping List */}
      <div className="rounded-[24px] border-4 border-white bg-[#fffaf0] p-3.5 sm:p-4 shadow-[0_0_0_1px_#e9dec4,0_8px_18px_rgba(120,95,40,0.09)] space-y-3">
        {/* Ultra-Compact Single-Row Add Bar */}
        <form onSubmit={handleSubmit} className="space-y-2">
          <div className="flex items-center gap-1.5">
            <div className="relative flex-1">
              <input
                ref={itemInputRef}
                type="text"
                value={inputVal}
                onChange={handleItemInputChange}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setShowMentionDropdown(false);
                }}
                placeholder="أضف غرضاً... (اكتب @ للتاغ)"
                className="w-full h-10 rounded-xl border-2 border-[#e9dec4] bg-white pr-3 pl-9 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
              />
              <button
                type="button"
                onClick={handleTriggerAtButton}
                title="عمل تاغ @ لأحد أفراد العيلة"
                className={`absolute left-1.5 top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-lg border transition ${
                  showMentionDropdown
                    ? 'border-[#1f6fe0] bg-[#1f6fe0] text-white'
                    : 'border-blue-200 bg-blue-50 text-[#1f6fe0] hover:bg-blue-100'
                }`}
              >
                <AtSign className="h-3.5 w-3.5 stroke-[2.5]" />
              </button>

              {/* Live "@" Mention Autocomplete Dropdown */}
              {showMentionDropdown && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setShowMentionDropdown(false)}
                  />
                  <div className="absolute right-0 left-0 top-full mt-1.5 z-40 rounded-2xl border-2 border-blue-300 bg-[#fffdf8] p-2 shadow-[0_12px_28px_rgba(31,111,224,0.22)] animate-fade-in">
                    <div className="flex items-center justify-between px-2 pb-1 mb-1 border-b border-amber-200/80">
                      <span className="text-[11px] font-black text-[#1553b8]">
                        اختر فرداً للتاغ:
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowMentionDropdown(false)}
                        className="text-slate-400 hover:text-slate-600"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {mentionTargets.length === 0 ? (
                      <div className="py-2 text-center text-[11px] font-bold text-slate-400">
                        أكمل الكتابة للإشارة باسم مخصّص
                      </div>
                    ) : (
                      <div className="max-h-40 overflow-y-auto space-y-0.5">
                        {mentionTargets.map((person) => (
                          <button
                            key={person.name}
                            type="button"
                            onClick={() => handleSelectMentionPerson(person.name)}
                            className="w-full flex items-center justify-between gap-2 rounded-xl px-2 py-1.5 text-right text-xs font-black text-slate-800 hover:bg-blue-50 hover:text-[#1553b8] transition"
                          >
                            <div className="flex items-center gap-2">
                              <span className="text-sm">{person.avatar}</span>
                              <span>@{person.name}</span>
                            </div>
                            {person.role && (
                              <span className="text-[10px] font-bold text-slate-400">
                                {person.role}
                              </span>
                            )}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowAddQtyModal(true)}
              title="تحديد الكمية والوحدة"
              className={`flex h-10 shrink-0 items-center gap-1 rounded-xl border-2 px-2.5 text-[11px] font-black transition ${
                addQty.quantity
                  ? 'border-emerald-400 bg-emerald-50 text-emerald-800'
                  : 'border-[#e9dec4] bg-white text-slate-600 hover:border-emerald-300'
              }`}
            >
              <span>{addQty.quantity || 'الكمية'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowAddOptions((prev) => !prev)}
              title="التصنيف واسم المضيف"
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 transition ${
                showAddOptions || selectedCat !== 'عام'
                  ? 'border-blue-400 bg-blue-50 text-[#1553b8]'
                  : 'border-[#e9dec4] bg-white text-slate-500 hover:border-blue-300'
              }`}
            >
              <SlidersHorizontal className="h-4 w-4" />
            </button>

            <button
              type="submit"
              className="toy-btn toy-btn-blue h-10 px-3.5 text-xs rounded-xl shrink-0"
              aria-label="إضافة"
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">إضافة</span>
            </button>
          </div>

          {/* Collapsible Category & Contributor Options (Hidden by default for clean above-the-fold view) */}
          {showAddOptions && (
            <div className="rounded-xl border border-amber-200/80 bg-white/85 p-2.5 space-y-2 animate-fade-in">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-black text-slate-500 ml-1">التصنيف:</span>
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCat(cat.id)}
                    className={`rounded-lg px-2 py-1 text-[11px] font-black transition ${
                      selectedCat === cat.id
                        ? 'bg-[#1f6fe0] text-white'
                        : 'bg-amber-50 text-slate-600 hover:bg-amber-100'
                    }`}
                  >
                    {cat.emoji} {cat.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-amber-100">
                <span className="text-[10px] font-black text-slate-500 ml-1">المضيف:</span>
                {knownPeople.map((person) => {
                  const isSelected = !useCustomPerson && selectedPerson === person.name;
                  return (
                    <button
                      key={person.name}
                      type="button"
                      onClick={() => {
                        setSelectedPerson(person.name);
                        setUseCustomPerson(false);
                      }}
                      className={`flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-black transition ${
                        isSelected
                          ? 'border-[#1f6fe0] bg-blue-50 text-[#1553b8]'
                          : 'border-[#e9dec4] bg-white text-slate-600'
                      }`}
                    >
                      <span>{person.avatar}</span>
                      <span>{person.name}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setUseCustomPerson(true)}
                  className={`flex items-center gap-1 rounded-lg border border-dashed px-2 py-0.5 text-[11px] font-black ${
                    useCustomPerson
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                      : 'border-slate-300 text-slate-500'
                  }`}
                >
                  <UserPlus className="h-3 w-3" />
                  <span>آخر</span>
                </button>
              </div>

              {useCustomPerson && (
                <input
                  type="text"
                  value={customPersonName}
                  onChange={(e) => setCustomPersonName(e.target.value)}
                  placeholder="اكتب اسم المضيف..."
                  className="w-full rounded-lg border border-emerald-300 bg-emerald-50/30 px-2.5 py-1.5 text-xs font-bold text-slate-800 outline-none"
                />
              )}
            </div>
          )}

          {/* Selected @Tags Preview Bar */}
          {addItemTags.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 px-1 text-[11px] font-bold text-[#1553b8]">
              <span>تاغ:</span>
              {addItemTags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 rounded-lg bg-blue-50 border border-blue-200 px-2 py-0.5 text-[11px] font-black text-[#1553b8]"
                >
                  <span>@{tag}</span>
                  <button
                    type="button"
                    onClick={() => setAddItemTags((prev) => prev.filter((t) => t !== tag))}
                    className="text-slate-400 hover:text-red-500"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </form>

        {/* Compact Category Filter Strip (Only shown when 2+ categories exist) */}
        {presentCategories.length > 1 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
            <button
              type="button"
              onClick={() => setFilterCat('الكل')}
              className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-black transition ${
                filterCat === 'الكل'
                  ? 'bg-[#1f6fe0] text-white'
                  : 'bg-white text-slate-600 border border-[#e9dec4]'
              }`}
            >
              الكل ({shopping.length})
            </button>
            {presentCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setFilterCat(cat.id)}
                className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-black transition ${
                  filterCat === cat.id
                    ? 'bg-[#1f6fe0] text-white'
                    : 'bg-white text-slate-600 border border-[#e9dec4]'
                }`}
              >
                {cat.emoji} {cat.label}
              </button>
            ))}
          </div>
        )}

        {/* Clean, Scannable Shopping Items List (Immediately Visible Above the Fold!) */}
        <div className="space-y-2">
          {filteredShopping.length === 0 ? (
            <div className="py-8 text-center space-y-1.5">
              <div className="text-3xl">🛒</div>
              <p className="text-xs font-bold text-slate-400">
                {shopping.length === 0
                  ? 'قائمة التسوق فارغة — أضف أول غرض من الأعلى'
                  : 'لا توجد عناصر مطابقة للتصفية.'}
              </p>
            </div>
          ) : (
            filteredShopping.map((item) => {
              const itemTotal = computeShoppingItemTotalNewSyp(item);
              const isForMe = !item.done && isItemTaggedForActiveUser(item);
              return (
                <div
                  key={item.id}
                  onClick={() => openEditModal(item)}
                  className={`group flex items-center justify-between gap-2 rounded-2xl border-2 px-3 py-2.5 transition cursor-pointer ${
                    item.done
                      ? 'border-emerald-200/80 bg-emerald-50/50 text-slate-400'
                      : isForMe
                      ? 'border-blue-300 bg-blue-50/40 text-slate-800 hover:border-blue-400'
                      : 'border-amber-200/75 bg-white text-slate-800 hover:border-blue-300'
                  }`}
                >
                  {/* Right Side: Checkbox + Item Name + Subtle Inline Info */}
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleShopping(item.id);
                      }}
                      aria-label={item.done ? 'إلغاء الشراء' : 'تم الشراء'}
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2 transition active:scale-90 ${
                        item.done
                          ? 'border-emerald-600 bg-emerald-500 text-white'
                          : 'border-slate-300 bg-white hover:border-emerald-500'
                      }`}
                    >
                      {item.done && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`text-sm truncate ${
                            item.done
                              ? 'line-through decoration-2 decoration-emerald-600/70 font-bold text-slate-400'
                              : 'font-black text-slate-800'
                          }`}
                        >
                          {item.name}
                        </span>

                        {item.done && (
                          <span className="rounded-full bg-emerald-100 border border-emerald-300 px-1.5 py-0.5 text-[9px] font-black text-emerald-800">
                            تم الشراء ✓
                          </span>
                        )}

                        {isForMe && (
                          <span className="rounded-full bg-[#1f6fe0] px-1.5 py-0.5 text-[9px] font-black text-white">
                            🔔
                          </span>
                        )}

                        {itemTotal > 0 && (
                          <span className="rounded-md bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[10px] font-black text-emerald-700 tabular-nums">
                            {formatNewSyp(itemTotal)} ل.س
                          </span>
                        )}
                      </div>

                      {(item.note || (item.taggedMembers && item.taggedMembers.length > 0)) && (
                        <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                          {item.note && (
                            <span className="text-[10px] font-bold text-slate-400 truncate max-w-[160px]">
                              {item.note}
                            </span>
                          )}
                          <TagBadges tags={item.taggedMembers} />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Left Side: Compact Quantity Button + Delete */}
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setQtyEditingItem(item);
                      }}
                      title="تحديد الكمية"
                      className={`rounded-xl border px-2 py-1 text-[11px] font-black transition active:scale-95 tabular-nums ${
                        item.quantity
                          ? 'border-blue-200 bg-blue-50 text-[#1553b8] hover:bg-blue-100'
                          : 'border-dashed border-amber-300 bg-amber-50/70 text-amber-800 hover:border-blue-400 hover:bg-blue-50 hover:text-[#1553b8]'
                      }`}
                    >
                      {item.quantity ? item.quantity : 'كمية'}
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteShopping(item.id);
                      }}
                      className="p-1 text-slate-300 hover:text-red-500 transition"
                      title="حذف"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Quantity Picker for New Item Row */}
      <QuantityPickerModal
        isOpen={showAddQtyModal}
        itemLabel={inputVal.trim() || 'غرض جديد'}
        initialQuantity={addQty.quantity}
        initialValue={addQty.value}
        initialUnit={addQty.unit}
        onSave={(res) => setAddQty(res)}
        onClose={() => setShowAddQtyModal(false)}
      />

      {/* Quick Quantity Picker Modal for Shopping Item Button */}
      <QuantityPickerModal
        isOpen={Boolean(qtyEditingItem)}
        itemLabel={qtyEditingItem?.name || ''}
        initialQuantity={qtyEditingItem?.quantity}
        initialValue={qtyEditingItem?.quantityValue}
        initialUnit={qtyEditingItem?.quantityUnit}
        units={QUANTITY_UNITS}
        onSave={({ quantity, value, unit }) => {
          if (!qtyEditingItem) return;
          onUpdateShopping(qtyEditingItem.id, {
            quantity,
            quantityValue: value,
            quantityUnit: unit
          });
        }}
        onClose={() => setQtyEditingItem(null)}
      />

      {/* Simple, Compact Popup Modal: Quantity & Price in New Syrian Pound */}
      {editingItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm animate-fade-in"
          onClick={closeEditModal}
        >
          <form
            onSubmit={handleSaveItemDetails}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-sm max-h-[88vh] overflow-y-auto rounded-[24px] border-4 border-white bg-[#fffaf0] p-4 shadow-2xl text-right space-y-3.5"
          >
            {/* Compact Header */}
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-amber-200/70">
              <div className="flex items-center gap-2 min-w-0">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-lg">
                  {CATEGORIES.find((c) => c.id === editingItem.category)?.emoji || '🛍️'}
                </span>
                <h3 className="font-display text-base font-black text-slate-800 truncate">
                  {editName.trim() || editingItem.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={closeEditModal}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-amber-200 bg-white text-slate-400 hover:text-slate-700"
                aria-label="إغلاق"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Compact Quantity Row */}
            <div className="space-y-1.5">
              <label className="block text-xs font-black text-slate-600">الكمية</label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => stepQuantity(-1)}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#e9dec4] bg-white text-slate-700 hover:bg-amber-50 active:scale-95 transition"
                  aria-label="إنقاص الكمية"
                >
                  <Minus className="h-4 w-4 stroke-[2.5]" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowQtyKeypad(true)}
                  className="flex-1 flex items-center justify-center gap-1.5 h-10 rounded-xl border-2 border-[#e9dec4] bg-white px-2 text-base font-black text-slate-800 hover:border-blue-400 transition tabular-nums"
                >
                  <span>{editQtyNum || '1'}</span>
                  <Calculator className="h-3.5 w-3.5 text-blue-500" />
                </button>
                <button
                  type="button"
                  onClick={() => stepQuantity(1)}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#e9dec4] bg-white text-slate-700 hover:bg-amber-50 active:scale-95 transition"
                  aria-label="زيادة الكمية"
                >
                  <Plus className="h-4 w-4 stroke-[2.5]" />
                </button>
                <select
                  value={editQtyUnit}
                  onChange={(e) => setEditQtyUnit(e.target.value)}
                  className="h-10 rounded-xl border-2 border-[#e9dec4] bg-white px-2 text-xs font-black text-slate-700 outline-none focus:border-blue-400"
                  aria-label="وحدة القياس"
                >
                  {QUANTITY_UNITS.map((unit) => (
                    <option key={unit} value={unit}>
                      {unit}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Compact Price Row (New Syrian Pound) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-black text-slate-600">
                  السعر <span className="text-emerald-700">(ل.س جديدة)</span>
                </label>
                <div className="inline-flex rounded-lg bg-amber-100/80 p-0.5 text-[10px] font-black">
                  <button
                    type="button"
                    onClick={() => setEditPriceMode('total')}
                    className={`rounded-md px-2 py-0.5 transition ${
                      editPriceMode === 'total'
                        ? 'bg-white text-emerald-700 shadow-2xs'
                        : 'text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    إجمالي
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditPriceMode('unit')}
                    className={`rounded-md px-2 py-0.5 transition ${
                      editPriceMode === 'unit'
                        ? 'bg-white text-emerald-700 shadow-2xs'
                        : 'text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    للـ{editQtyUnit}
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowPriceKeypad(true)}
                className="w-full flex items-center justify-between gap-2 rounded-xl border-2 border-emerald-300 bg-white py-2.5 px-3 hover:border-emerald-500 active:scale-[0.99] transition text-right"
              >
                <span
                  className={`font-display text-lg font-black tabular-nums truncate ${
                    parseFloat(editPrice) > 0 ? 'text-slate-900' : 'text-slate-400'
                  }`}
                >
                  {parseFloat(editPrice) > 0
                    ? `${formatNewSyp(parseFloat(editPrice))} ل.س`
                    : 'أدخل السعر'}
                </span>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500 text-white">
                  <Calculator className="h-4 w-4" />
                </span>
              </button>

              {editPriceMode === 'unit' &&
                modalPreviewTotal > 0 &&
                (parseFloat(editQtyNum) || 0) !== 1 && (
                  <p className="text-[11px] font-black text-emerald-700 text-left tabular-nums">
                    الإجمالي: {formatNewSyp(modalPreviewTotal)} ل.س جديدة
                  </p>
                )}
            </div>

            {/* Collapsible Extra Options (Name, Note, Family Tag) */}
            <div className="pt-0.5">
              <button
                type="button"
                onClick={() => setShowMoreEditOptions((prev) => !prev)}
                className="flex w-full items-center justify-between rounded-xl border border-amber-200/80 bg-white/70 px-3 py-2 text-[11px] font-black text-slate-600 hover:bg-white transition"
              >
                <span className="flex items-center gap-1.5">
                  <span>خيارات إضافية (الاسم، ملاحظة، تاغ)</span>
                  {(editNote.trim() || editTags.length > 0) && (
                    <span className="h-1.5 w-1.5 rounded-full bg-blue-500 inline-block" />
                  )}
                </span>
                {showMoreEditOptions ? (
                  <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                )}
              </button>

              {showMoreEditOptions && (
                <div className="mt-2.5 space-y-2.5 rounded-2xl border border-amber-200/70 bg-white/80 p-3">
                  <div>
                    <label className="block text-[11px] font-black text-slate-600 mb-1">اسم البند</label>
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="w-full rounded-xl border border-[#e9dec4] bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-black text-slate-600 mb-1">ملاحظة</label>
                    <input
                      type="text"
                      value={editNote}
                      onChange={(e) => setEditNote(e.target.value)}
                      placeholder="مثلاً: طازج أو من محل معين..."
                      className="w-full rounded-xl border border-[#e9dec4] bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 outline-none focus:border-blue-500"
                    />
                  </div>
                  <MemberTagPicker
                    members={members}
                    users={users}
                    selectedTags={editTags}
                    onChange={setEditTags}
                    label="تاغ لفرد من العائلة"
                    compact
                  />
                </div>
              )}
            </div>

            {/* Clean Actions */}
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={closeEditModal}
                className="toy-btn toy-btn-secondary flex-1 py-2 text-xs justify-center"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="toy-btn toy-btn-green flex-[1.5] py-2 text-xs justify-center"
              >
                <Check className="h-4 w-4" /> حفظ
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Calculator Keypad for Shopping Price (New Syrian Pound) */}
      <CalculatorKeypadModal
        isOpen={showPriceKeypad}
        initialValue={parseFloat(editPrice) || 0}
        title="تحديد السعر بالليرة السورية الجديدة"
        currencyLabel="ل.س جديدة"
        quickAdds={[50, 250, 500, 1000]}
        onConfirm={(val) => setEditPrice(val > 0 ? String(val) : '')}
        onClose={() => setShowPriceKeypad(false)}
      />

      {/* Calculator Keypad for Shopping Quantity */}
      <CalculatorKeypadModal
        isOpen={showQtyKeypad}
        initialValue={parseFloat(editQtyNum) || 1}
        title="تحديد الكمية"
        currencyLabel={editQtyUnit}
        quickAdds={[1, 2, 5, 10]}
        onConfirm={(val) => setEditQtyNum(val > 0 ? String(val) : '1')}
        onClose={() => setShowQtyKeypad(false)}
      />
    </div>
  );
};
