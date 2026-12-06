import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ExpenseCategoryDef,
  ExpenseItem,
  ExpenseKind,
  FamilyMember,
  RecurrenceMode,
  RecurrenceRule,
  RelativeMember,
  TransactionPriority,
  WalletAccount
} from '../../types';
import { CalculatorKeypadModal } from '../common/CalculatorKeypadModal';
import {
  ArrowRight,
  Calculator,
  Calendar,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  FileText,
  Image as ImageIcon,
  Layers,
  Pencil,
  Plus,
  Repeat,
  Search,
  Smile,
  Meh,
  Frown,
  Trash2,
  UserCheck,
  Wallet,
  X
} from 'lucide-react';

export const DEFAULT_EXPENSE_CATEGORIES: ExpenseCategoryDef[] = [
  // مصروف (Expense)
  { id: 'cat-food', name: 'طعام وبقالة', kind: 'expense', emoji: '🛒', color: '#1f6fe0' },
  { id: 'cat-fuel', name: 'البنزين والمواصلات', kind: 'expense', emoji: '⛽', color: '#14a3a3' },
  { id: 'cat-bills', name: 'فواتير وكهرباء', kind: 'expense', emoji: '💡', color: '#f2892a' },
  { id: 'cat-health', name: 'صحة وأدوية', kind: 'expense', emoji: '💊', color: '#e5473b' },
  { id: 'cat-edu', name: 'تعليم ومدرسة', kind: 'expense', emoji: '📚', color: '#7a4fd6' },
  { id: 'cat-clothes', name: 'ملابس', kind: 'expense', emoji: '👕', color: '#ec5b8f' },
  { id: 'cat-home', name: 'مصاريف المنزل', kind: 'expense', emoji: '🏠', color: '#0d9488' },
  { id: 'cat-fun', name: 'ترفيه ورحلات', kind: 'expense', emoji: '🎉', color: '#f7b928' },
  { id: 'cat-exp-other', name: 'أخرى', kind: 'expense', emoji: '📦', color: '#7b8496' },

  // دخل (Income — matching Screenshot 2)
  {
    id: 'cat-salary',
    name: 'الراتب',
    kind: 'income',
    emoji: '💵',
    color: '#16a34a',
    subcategories: ['راتب شهري', 'عمل إضافي']
  },
  { id: 'cat-bonus', name: 'المكافآت', kind: 'income', emoji: '🏆', color: '#eab308' },
  { id: 'cat-gifts', name: 'الهدايا', kind: 'income', emoji: '🎁', color: '#10b981' },
  { id: 'cat-sales', name: 'المبيعات', kind: 'income', emoji: '🏷️', color: '#ec4899' },
  { id: 'cat-extra', name: 'الإضافي', kind: 'income', emoji: '💼', color: '#2563eb' },
  { id: 'cat-inc-other', name: 'أخرى', kind: 'income', emoji: '💝', color: '#f97316' },
  { id: 'cat-balance', name: 'إضافة رصيد', kind: 'income', emoji: '💳', color: '#059669' },

  // ديون (Debts — matching Screenshot 3)
  {
    id: 'cat-debt-pay',
    name: 'دفع ديون و أقساط',
    kind: 'debt_pay',
    emoji: '📤',
    color: '#e11d48',
    description: 'لإقراض جهة ما دين جديد أو تسديد دين أو أقساط عليك'
  },
  {
    id: 'cat-debt-receive',
    name: 'استلام ديون و أقساط',
    kind: 'debt_receive',
    emoji: '📥',
    color: '#059669',
    description: 'لاستلام دين جديد أو تحصيل دين أو أقساط ما من جهة ما'
  }
];

export const WEEKDAY_NAMES_AR = [
  'الأحد',
  'الإثنين',
  'الثلاثاء',
  'الأربعاء',
  'الخميس',
  'الجمعة',
  'السبت'
];

export function formatRecurrenceLabel(rule?: RecurrenceRule): string {
  if (!rule) return 'متكررة';
  switch (rule.mode) {
    case 'daily':
      return 'يومية';
    case 'weekly':
      return 'أسبوعية';
    case 'biweekly':
      return 'نصف شهرية';
    case 'monthly':
      return 'شهرية';
    case 'yearly':
      return 'سنوية';
    case 'day_of_month':
      return `كل ${rule.dayOfMonth || 1} الشهر`;
    case 'weekday':
      return `كل يوم ${WEEKDAY_NAMES_AR[rule.weekday ?? 1] || 'الإثنين'}`;
    default:
      return 'متكررة';
  }
}

export function computeWalletBalance(wallet: WalletAccount, expenses: ExpenseItem[]): number {
  let balance = Number(wallet.initialBalance) || 0;
  expenses.forEach((exp) => {
    const expWalletId = exp.walletId || 'wallet-monthly';
    if (expWalletId !== wallet.id) return;
    const amt = Number(exp.amount) || 0;
    if (exp.kind === 'income' || exp.kind === 'debt_receive') {
      balance += amt;
    } else {
      balance -= amt;
    }
  });
  return balance;
}

interface AddTransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingTransaction?: ExpenseItem | null;
  presetOptions?: { kind?: ExpenseKind; walletId?: string; category?: string } | null;
  wallets: WalletAccount[];
  expenses: ExpenseItem[];
  customCategories: ExpenseCategoryDef[];
  members: FamilyMember[];
  relatives: RelativeMember[];
  onAddWallet: (wallet: Omit<WalletAccount, 'id'>) => WalletAccount;
  onAddCustomCategory: (cat: Omit<ExpenseCategoryDef, 'id'>) => ExpenseCategoryDef;
  onUpdateCategory?: (cat: ExpenseCategoryDef, previousName?: string) => void;
  onSaveTransaction: (data: {
    id?: string;
    kind: ExpenseKind;
    amount: number;
    category: string;
    subcategory?: string;
    note?: string;
    date: string;
    time?: string;
    walletId: string;
    photo?: string;
    isRecurring?: boolean;
    recurrenceRule?: RecurrenceRule;
    groupName?: string;
    contactName?: string;
    priority?: TransactionPriority;
  }) => void;
}

const CATEGORY_EMOJI_OPTIONS = ['🍽️', '⛽', '💡', '💊', '📚', '🏠', '🚗', '📱', '🎁', '💵', '🛍️', '☕', '👶🏻', '🧾'];
const WALLET_EMOJI_OPTIONS = ['💵', '🏦', '💳', '🪙', '👛', '🧳'];
const GROUP_SUGGESTIONS = ['البيت', 'العيلة', 'الأولاد', 'السيارة', 'الصحة', 'السفر'];

export const AddTransactionModal: React.FC<AddTransactionModalProps> = ({
  isOpen,
  onClose,
  editingTransaction = null,
  presetOptions = null,
  wallets,
  expenses,
  customCategories,
  members,
  relatives,
  onAddWallet,
  onAddCustomCategory,
  onUpdateCategory,
  onSaveTransaction
}) => {
  const allCategories = useMemo(() => {
    const overridesById = new Map(customCategories.map((c) => [c.id, c]));
    const defaultIds = new Set(DEFAULT_EXPENSE_CATEGORIES.map((c) => c.id));
    const mergedDefaults = DEFAULT_EXPENSE_CATEGORIES.map(
      (def) => overridesById.get(def.id) || def
    );
    const extraCustom = customCategories.filter((c) => !defaultIds.has(c.id));
    return [...mergedDefaults, ...extraCustom];
  }, [customCategories]);

  // Main form fields
  const [amount, setAmount] = useState<number>(0);
  const [selectedKind, setSelectedKind] = useState<ExpenseKind>('expense');
  const [selectedCategory, setSelectedCategory] = useState<string>('طعام وبقالة');
  const [selectedSubcategory, setSelectedSubcategory] = useState<string | undefined>(undefined);
  const [selectedWalletId, setSelectedWalletId] = useState<string>(wallets[0]?.id || 'wallet-monthly');
  const [note, setNote] = useState<string>('');
  const [date, setDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [time, setTime] = useState<string>(() =>
    new Date().toTimeString().slice(0, 5)
  );
  const [showMoreDetails, setShowMoreDetails] = useState<boolean>(false);
  const [photo, setPhoto] = useState<string | undefined>(undefined);
  const [isRecurring, setIsRecurring] = useState<boolean>(false);
  const [recurrenceRule, setRecurrenceRule] = useState<RecurrenceRule>({
    mode: 'monthly',
    dayOfMonth: 1,
    weekday: 1
  });
  const [groupName, setGroupName] = useState<string>('');
  const [contactName, setContactName] = useState<string>('');
  const [priority, setPriority] = useState<TransactionPriority>('essential');

  // Nested sheets & popups
  const [showKeypad, setShowKeypad] = useState<boolean>(false);
  const [showCategorySheet, setShowCategorySheet] = useState<boolean>(false);
  const [categoryTab, setCategoryTab] = useState<'expense' | 'income' | 'debts'>('expense');
  const [categorySearch, setCategorySearch] = useState<string>('');
  const [showNewCatForm, setShowNewCatForm] = useState<boolean>(false);
  const [newCatName, setNewCatName] = useState<string>('');
  const [newCatEmoji, setNewCatEmoji] = useState<string>('🛍️');
  const [editingCatTarget, setEditingCatTarget] = useState<ExpenseCategoryDef | null>(null);
  const [editCatName, setEditCatName] = useState<string>('');
  const [editCatEmoji, setEditCatEmoji] = useState<string>('🛍️');
  const [editCatSubcategoriesText, setEditCatSubcategoriesText] = useState<string>('');
  const [editCatRecurrenceMode, setEditCatRecurrenceMode] = useState<'none' | RecurrenceMode>('none');
  const [editCatDayOfMonth, setEditCatDayOfMonth] = useState<number>(1);
  const [editCatWeekday, setEditCatWeekday] = useState<number>(1);

  const [showWalletSheet, setShowWalletSheet] = useState<boolean>(false);
  const [showAddWalletForm, setShowAddWalletForm] = useState<boolean>(false);
  const [newWalletName, setNewWalletName] = useState<string>('');
  const [newWalletType, setNewWalletType] = useState<'نقدي' | 'بنكي' | 'ادخار'>('نقدي');
  const [newWalletEmoji, setNewWalletEmoji] = useState<string>('💵');
  const [newWalletInitBalance, setNewWalletInitBalance] = useState<number>(0);
  const [showWalletKeypad, setShowWalletKeypad] = useState<boolean>(false);

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (editingTransaction) {
      setAmount(Number(editingTransaction.amount) || 0);
      const kind = editingTransaction.kind || 'expense';
      setSelectedKind(kind);
      setCategoryTab(
        kind === 'income'
          ? 'income'
          : kind === 'debt_pay' || kind === 'debt_receive'
          ? 'debts'
          : 'expense'
      );
      setSelectedCategory(editingTransaction.category || 'أخرى');
      setSelectedSubcategory(editingTransaction.subcategory);
      setSelectedWalletId(editingTransaction.walletId || wallets[0]?.id || 'wallet-monthly');
      setNote(editingTransaction.note || '');
      setDate(editingTransaction.date || new Date().toISOString().slice(0, 10));
      setTime(editingTransaction.time || new Date().toTimeString().slice(0, 5));
      setShowMoreDetails(
        Boolean(
          editingTransaction.photo ||
            editingTransaction.isRecurring ||
            editingTransaction.groupName ||
            editingTransaction.contactName
        )
      );
      setPhoto(editingTransaction.photo);
      setIsRecurring(Boolean(editingTransaction.isRecurring));
      setRecurrenceRule(
        editingTransaction.recurrenceRule || {
          mode: 'monthly',
          dayOfMonth: Number(editingTransaction.date?.slice(8, 10)) || 1,
          weekday: 1
        }
      );
      setGroupName(editingTransaction.groupName || '');
      setContactName(editingTransaction.contactName || '');
      setPriority(editingTransaction.priority || 'essential');
    } else {
      const presetKind = presetOptions?.kind || 'expense';
      setAmount(0);
      setSelectedKind(presetKind);
      setCategoryTab(
        presetKind === 'income'
          ? 'income'
          : presetKind === 'debt_pay' || presetKind === 'debt_receive'
          ? 'debts'
          : 'expense'
      );
      setSelectedCategory(
        presetOptions?.category || (presetKind === 'income' ? 'إضافة رصيد' : 'طعام وبقالة')
      );
      setSelectedSubcategory(undefined);
      setSelectedWalletId(presetOptions?.walletId || wallets[0]?.id || 'wallet-monthly');
      setNote('');
      setDate(new Date().toISOString().slice(0, 10));
      setTime(new Date().toTimeString().slice(0, 5));
      setShowMoreDetails(false);
      setPhoto(undefined);
      setIsRecurring(false);
      setRecurrenceRule({
        mode: 'monthly',
        dayOfMonth: new Date().getDate(),
        weekday: new Date().getDay()
      });
      setGroupName('');
      setContactName('');
      setPriority('essential');
    }
    setShowCategorySheet(false);
    setShowWalletSheet(false);
    setShowAddWalletForm(false);
    setShowNewCatForm(false);
    setEditingCatTarget(null);
  }, [isOpen, editingTransaction, wallets]);

  const currentCategoryDef = useMemo(
    () =>
      allCategories.find(
        (c) => c.name === selectedCategory && c.kind === selectedKind
      ) || allCategories.find((c) => c.name === selectedCategory),
    [allCategories, selectedCategory, selectedKind]
  );

  const currentWallet = useMemo(
    () => wallets.find((w) => w.id === selectedWalletId) || wallets[0],
    [wallets, selectedWalletId]
  );

  const currentWalletBalance = useMemo(
    () => (currentWallet ? computeWalletBalance(currentWallet, expenses) : 0),
    [currentWallet, expenses]
  );

  const contactSuggestions = useMemo(() => {
    const names = new Set<string>();
    members.forEach((m) => names.add(m.name));
    relatives.forEach((r) => names.add(r.name));
    return Array.from(names).slice(0, 8);
  }, [members, relatives]);

  const filteredCategoriesForTab = useMemo(() => {
    const q = categorySearch.trim().toLowerCase();
    return allCategories.filter((cat) => {
      const matchTab =
        categoryTab === 'debts'
          ? cat.kind === 'debt_pay' || cat.kind === 'debt_receive'
          : cat.kind === categoryTab;
      if (!matchTab) return false;
      if (!q) return true;
      return (
        cat.name.toLowerCase().includes(q) ||
        (cat.description && cat.description.toLowerCase().includes(q)) ||
        (cat.subcategories && cat.subcategories.some((s) => s.toLowerCase().includes(q)))
      );
    });
  }, [allCategories, categoryTab, categorySearch]);

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setPhoto(reader.result as string);
    reader.readAsDataURL(file);
  };

  const handleCreateCustomCategory = () => {
    const clean = newCatName.trim();
    if (!clean) return;
    const targetKind: ExpenseKind =
      categoryTab === 'income'
        ? 'income'
        : categoryTab === 'debts'
        ? 'debt_pay'
        : 'expense';
    const created = onAddCustomCategory({
      name: clean,
      kind: targetKind,
      emoji: newCatEmoji,
      color: targetKind === 'income' ? '#16a34a' : '#1f6fe0'
    });
    setSelectedKind(created.kind);
    setSelectedCategory(created.name);
    setSelectedSubcategory(undefined);
    setNewCatName('');
    setShowNewCatForm(false);
    setShowCategorySheet(false);
  };

  const handleOpenEditCategory = (cat: ExpenseCategoryDef) => {
    setShowNewCatForm(false);
    setEditingCatTarget(cat);
    setEditCatName(cat.name);
    setEditCatEmoji(cat.emoji);
    setEditCatSubcategoriesText((cat.subcategories || []).join('، '));
    setEditCatRecurrenceMode(cat.defaultRecurrence?.mode || 'none');
    setEditCatDayOfMonth(cat.defaultRecurrence?.dayOfMonth || 1);
    setEditCatWeekday(cat.defaultRecurrence?.weekday ?? 1);
  };

  const handleSaveEditedCategory = () => {
    if (!editingCatTarget) return;
    const cleanName = editCatName.trim();
    if (!cleanName) return;

    const parsedSubs = editCatSubcategoriesText
      .split(/[،,\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    const defaultRecurrence: RecurrenceRule | undefined =
      editCatRecurrenceMode === 'none'
        ? undefined
        : {
            mode: editCatRecurrenceMode,
            dayOfMonth: editCatRecurrenceMode === 'day_of_month' ? editCatDayOfMonth : undefined,
            weekday: editCatRecurrenceMode === 'weekday' ? editCatWeekday : undefined
          };

    const updatedCat: ExpenseCategoryDef = {
      ...editingCatTarget,
      name: cleanName,
      emoji: editCatEmoji,
      subcategories: parsedSubs.length > 0 ? parsedSubs : undefined,
      defaultRecurrence
    };

    onUpdateCategory?.(updatedCat, editingCatTarget.name);

    if (selectedCategory === editingCatTarget.name && selectedKind === editingCatTarget.kind) {
      setSelectedCategory(updatedCat.name);
      if (defaultRecurrence) {
        setIsRecurring(true);
        setRecurrenceRule(defaultRecurrence);
      }
    }
    setEditingCatTarget(null);
  };

  const applyCategorySelection = (cat: ExpenseCategoryDef, sub?: string) => {
    setSelectedKind(cat.kind);
    setSelectedCategory(cat.name);
    setSelectedSubcategory(sub);
    if (cat.defaultRecurrence) {
      setIsRecurring(true);
      setRecurrenceRule(cat.defaultRecurrence);
      setShowMoreDetails(true);
    }
    setShowCategorySheet(false);
  };

  const handleCreateWallet = () => {
    const clean = newWalletName.trim();
    if (!clean) return;
    const created = onAddWallet({
      name: clean,
      type: newWalletType,
      initialBalance: newWalletInitBalance,
      emoji: newWalletEmoji
    });
    setSelectedWalletId(created.id);
    setNewWalletName('');
    setNewWalletInitBalance(0);
    setShowAddWalletForm(false);
    setShowWalletSheet(false);
  };

  const handleSubmit = () => {
    if (amount <= 0) {
      setShowKeypad(true);
      return;
    }
    onSaveTransaction({
      id: editingTransaction?.id,
      kind: selectedKind,
      amount,
      category: selectedCategory,
      subcategory: selectedSubcategory,
      note: note.trim() || undefined,
      date,
      time,
      walletId: selectedWalletId || wallets[0]?.id || 'wallet-monthly',
      photo,
      isRecurring,
      recurrenceRule: isRecurring ? recurrenceRule : undefined,
      groupName: groupName.trim() || undefined,
      contactName: contactName.trim() || undefined,
      priority
    });
  };

  if (!isOpen) return null;

  const kindMeta: Record<ExpenseKind, { label: string; badgeClass: string }> = {
    expense: { label: 'مصروف', badgeClass: 'bg-rose-100 text-rose-700 border-rose-200' },
    income: { label: 'دخل', badgeClass: 'bg-emerald-100 text-emerald-700 border-emerald-200' },
    debt_pay: { label: 'دفع دين / قسط', badgeClass: 'bg-amber-100 text-amber-800 border-amber-200' },
    debt_receive: { label: 'استلام دين / قسط', badgeClass: 'bg-teal-100 text-teal-800 border-teal-200' }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/55 sm:p-4 backdrop-blur-sm animate-fade-in"
        onClick={onClose}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="relative flex w-full sm:max-w-lg flex-col max-h-[94vh] overflow-hidden rounded-t-[30px] sm:rounded-[30px] border-4 border-white bg-[#fffaf0] shadow-2xl text-right"
        >
          {/* Top Bar */}
          <div className="flex items-center justify-between gap-2 border-b-2 border-amber-200/80 bg-white/90 px-5 py-3.5 shrink-0">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 border border-amber-200 text-slate-600 hover:text-slate-900 transition"
                aria-label="رجوع"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
              <div>
                <h3 className="font-display text-lg font-black text-[#1553b8]">
                  {editingTransaction ? 'تعديل معاملة مالية' : 'إضافة معاملة مالية'}
                </h3>
              </div>
            </div>
            <span
              className={`rounded-full border px-3 py-1 text-[11px] font-black ${kindMeta[selectedKind].badgeClass}`}
            >
              {kindMeta[selectedKind].label}
            </span>
          </div>

          {/* Scrollable Form Body (Mirroring Screenshot 4) */}
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3.5">
            {/* 1. Amount Row with Currency Badge + Calculator Trigger (NO native mobile keyboard!) */}
            <button
              type="button"
              onClick={() => setShowKeypad(true)}
              className="w-full flex items-center justify-between gap-3 rounded-2xl border-2 border-[#d8e3f8] bg-white px-3.5 py-3 shadow-xs hover:border-[#1f6fe0] active:scale-[0.99] transition text-right"
            >
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <span className="shrink-0 rounded-xl border-2 border-emerald-500/80 bg-emerald-50 px-2.5 py-1.5 text-xs font-black text-emerald-800">
                  ل.س جديدة
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] font-bold text-slate-400">
                    المبلغ (اضغط لفتح لوحة الأرقام)
                  </div>
                  <div
                    className={`font-display text-2xl font-black tabular-nums truncate ${
                      amount > 0 ? 'text-slate-900' : 'text-slate-300'
                    }`}
                  >
                    {amount > 0 ? amount.toLocaleString('ar-SY') : '0'}
                  </div>
                </div>
              </div>
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-sm">
                <Calculator className="h-5 w-5" />
              </span>
            </button>

            {/* 2. Category Selector Row (opens Categories Picker with 3 tabs) */}
            <button
              type="button"
              onClick={() => {
                setCategoryTab(
                  selectedKind === 'income'
                    ? 'income'
                    : selectedKind === 'debt_pay' || selectedKind === 'debt_receive'
                    ? 'debts'
                    : 'expense'
                );
                setCategorySearch('');
                setShowCategorySheet(true);
              }}
              className="w-full flex items-center justify-between gap-3 rounded-2xl border-2 border-[#e9dec4] bg-white px-3.5 py-3 hover:border-blue-400 transition text-right"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-amber-100/90 text-2xl border-2 border-white shadow-xs">
                  {currentCategoryDef?.emoji || '🏷️'}
                </span>
                <div className="min-w-0">
                  <div className="text-[10px] font-bold text-slate-400">القسم</div>
                  <div className="text-sm font-black text-slate-800 truncate">
                    {selectedCategory}
                    {selectedSubcategory ? ` · ${selectedSubcategory}` : ''}
                  </div>
                </div>
              </div>
              <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" />
            </button>

            {/* 3. Wallet Selector Row (opens Wallets Bottom Sheet mirroring Screenshot 1) */}
            <button
              type="button"
              onClick={() => {
                setShowAddWalletForm(false);
                setShowWalletSheet(true);
              }}
              className="w-full flex items-center justify-between gap-3 rounded-2xl border-2 border-[#e9dec4] bg-white px-3.5 py-3 hover:border-blue-400 transition text-right"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-2xl border-2 border-white shadow-xs">
                  {currentWallet?.emoji || '💵'}
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-black text-slate-800 truncate">
                    {currentWallet?.name || 'مصروف الشهر'}
                  </div>
                  <div
                    className={`text-xs font-extrabold tabular-nums ${
                      currentWalletBalance >= 0 ? 'text-emerald-600' : 'text-rose-600'
                    }`}
                  >
                    {currentWalletBalance.toLocaleString('ar-SY')} ل.س جديدة
                  </div>
                </div>
              </div>
              <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" />
            </button>

            {/* 4. Notes Row */}
            <div className="flex items-center gap-3 rounded-2xl border-2 border-[#e9dec4] bg-white px-3.5 py-2.5 focus-within:border-blue-400 transition">
              <FileText className="h-5 w-5 text-slate-400 shrink-0" />
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="الملاحظات (مثلاً: سوق الخضار، فاتورة الكهرباء...)"
                className="w-full bg-transparent text-xs font-bold text-slate-800 outline-none placeholder:text-slate-400"
              />
            </div>

            {/* 5. Transaction Date & Time Row */}
            <div className="grid grid-cols-12 gap-2 rounded-2xl border-2 border-[#e9dec4] bg-white px-3.5 py-2.5">
              <div className="col-span-7 flex items-center gap-2 border-l border-amber-100 pl-2">
                <Calendar className="h-4 w-4 text-[#1f6fe0] shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="text-[10px] font-bold text-slate-400">تاريخ المعاملة</div>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full bg-transparent text-xs font-black text-slate-800 outline-none tabular-nums"
                  />
                </div>
              </div>
              <div className="col-span-5 flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-amber-500 shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="text-[10px] font-bold text-slate-400">الوقت</div>
                  <input
                    type="time"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    className="w-full bg-transparent text-xs font-black text-slate-800 outline-none tabular-nums"
                  />
                </div>
              </div>
            </div>

            {/* 6. Collapsible "المزيد من التفاصيل" Toggle */}
            <button
              type="button"
              onClick={() => setShowMoreDetails((prev) => !prev)}
              className="w-full flex items-center justify-center gap-2 rounded-xl border border-amber-200/80 bg-amber-50/70 py-2 text-xs font-black text-slate-700 hover:bg-amber-100/70 transition"
            >
              <span>المزيد من التفاصيل</span>
              {showMoreDetails ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </button>

            {/* Expanded Extra Details (Mirroring Screenshot 4) */}
            {showMoreDetails && (
              <div className="space-y-3 rounded-2xl border-2 border-amber-200/70 bg-white/80 p-3.5 animate-fade-in">
                {/* Camera & Gallery Receipt Photo Buttons */}
                <div>
                  <input
                    ref={cameraInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handlePhotoSelect}
                    className="hidden"
                  />
                  <input
                    ref={galleryInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoSelect}
                    className="hidden"
                  />
                  <div className="grid grid-cols-2 divide-x divide-x-reverse divide-amber-200 overflow-hidden rounded-xl border-2 border-[#e9dec4] bg-[#fffdfa]">
                    <button
                      type="button"
                      onClick={() => cameraInputRef.current?.click()}
                      className="flex items-center justify-center gap-2 py-2.5 text-xs font-black text-slate-700 hover:bg-blue-50 hover:text-[#1553b8] transition"
                    >
                      <Camera className="h-4 w-4" />
                      <span>تصوير فاتورة</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => galleryInputRef.current?.click()}
                      className="flex items-center justify-center gap-2 py-2.5 text-xs font-black text-slate-700 hover:bg-blue-50 hover:text-[#1553b8] transition"
                    >
                      <ImageIcon className="h-4 w-4" />
                      <span>من المعرض</span>
                    </button>
                  </div>
                  {photo && (
                    <div className="relative mt-2 inline-block">
                      <img
                        src={photo}
                        alt="صورة الفاتورة"
                        className="h-20 w-28 rounded-xl object-cover border-2 border-amber-300 shadow-xs"
                      />
                      <button
                        type="button"
                        onClick={() => setPhoto(undefined)}
                        className="absolute -top-2 -left-2 flex h-6 w-6 items-center justify-center rounded-full bg-rose-500 text-white shadow-sm"
                        title="حذف الصورة"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Recurring Transaction Switch + Schedule Dropdown */}
                <div className="rounded-xl border border-[#e9dec4] bg-white px-3 py-2.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-black text-slate-700">
                      <Repeat className="h-4 w-4 text-[#1f6fe0]" />
                      <span>تكرار المعاملة</span>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={isRecurring}
                      onClick={() => setIsRecurring((v) => !v)}
                      className={`relative h-6 w-11 rounded-full transition ${
                        isRecurring ? 'bg-emerald-500' : 'bg-slate-300'
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-all ${
                          isRecurring ? 'left-0.5' : 'right-0.5'
                        }`}
                      />
                    </button>
                  </div>

                  {isRecurring && (
                    <div className="space-y-2 border-t border-amber-100 pt-2.5">
                      <label className="block text-[11px] font-black text-slate-600">
                        نمط التكرار
                      </label>
                      <select
                        value={recurrenceRule.mode}
                        onChange={(e) =>
                          setRecurrenceRule((prev) => ({
                            ...prev,
                            mode: e.target.value as RecurrenceMode
                          }))
                        }
                        className="w-full rounded-xl border-2 border-[#e9dec4] bg-[#fffaf0] px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:border-[#1f6fe0]"
                      >
                        <option value="daily">يومية (كل يوم)</option>
                        <option value="weekly">أسبوعية (كل أسبوع)</option>
                        <option value="biweekly">نصف شهرية (كل أسبوعين)</option>
                        <option value="monthly">شهرية (كل شهر)</option>
                        <option value="yearly">سنوية (كل سنة)</option>
                        <option value="day_of_month">حسب التاريخ (مثلاً: كل ٢٤ الشهر)</option>
                        <option value="weekday">حسب اليوم (مثلاً: كل يوم الإثنين)</option>
                      </select>

                      {recurrenceRule.mode === 'day_of_month' && (
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-black text-slate-600 shrink-0">
                            يتكرر كل يوم:
                          </span>
                          <select
                            value={recurrenceRule.dayOfMonth || 1}
                            onChange={(e) =>
                              setRecurrenceRule((prev) => ({
                                ...prev,
                                dayOfMonth: Number(e.target.value)
                              }))
                            }
                            className="flex-1 rounded-xl border-2 border-[#e9dec4] bg-white px-3 py-1.5 text-xs font-bold text-slate-800 outline-none focus:border-[#1f6fe0]"
                          >
                            {Array.from({ length: 31 }, (_, i) => i + 1).map((dayNum) => (
                              <option key={dayNum} value={dayNum}>
                                {dayNum} من كل شهر
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      {recurrenceRule.mode === 'weekday' && (
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-black text-slate-600 shrink-0">
                            يتكرر كل يوم:
                          </span>
                          <select
                            value={recurrenceRule.weekday ?? 1}
                            onChange={(e) =>
                              setRecurrenceRule((prev) => ({
                                ...prev,
                                weekday: Number(e.target.value)
                              }))
                            }
                            className="flex-1 rounded-xl border-2 border-[#e9dec4] bg-white px-3 py-1.5 text-xs font-bold text-slate-800 outline-none focus:border-[#1f6fe0]"
                          >
                            {WEEKDAY_NAMES_AR.map((dayLabel, idx) => (
                              <option key={dayLabel} value={idx}>
                                كل يوم {dayLabel}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Group ("المجموعة") */}
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 rounded-xl border border-[#e9dec4] bg-white px-3 py-2">
                    <Layers className="h-4 w-4 text-purple-500 shrink-0" />
                    <input
                      type="text"
                      value={groupName}
                      onChange={(e) => setGroupName(e.target.value)}
                      placeholder="المجموعة (مثلاً: البيت، الأولاد، السيارة...)"
                      className="w-full bg-transparent text-xs font-bold text-slate-800 outline-none"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {GROUP_SUGGESTIONS.map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setGroupName(groupName === g ? '' : g)}
                        className={`rounded-lg px-2 py-0.5 text-[10px] font-black border transition ${
                          groupName === g
                            ? 'border-purple-500 bg-purple-100 text-purple-800'
                            : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-purple-50'
                        }`}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Contact ("جهة الإتصال") */}
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 rounded-xl border border-[#e9dec4] bg-white px-3 py-2">
                    <UserCheck className="h-4 w-4 text-amber-500 shrink-0" />
                    <input
                      type="text"
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      placeholder="جهة الإتصال (مفيد للديون أو المشاركات)"
                      className="w-full bg-transparent text-xs font-bold text-slate-800 outline-none"
                    />
                  </div>
                  {contactSuggestions.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {contactSuggestions.map((person) => (
                        <button
                          key={person}
                          type="button"
                          onClick={() => setContactName(contactName === person ? '' : person)}
                          className={`rounded-lg px-2 py-0.5 text-[10px] font-black border transition ${
                            contactName === person
                              ? 'border-amber-500 bg-amber-100 text-amber-900'
                              : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-amber-50'
                          }`}
                        >
                          {person}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Priority Selector ("الأولوية": أساسي / عادي / ترفيهي — Matching Screenshot 4) */}
                <div className="pt-1">
                  <div className="text-xs font-black text-slate-700 mb-2">الأولوية</div>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setPriority('essential')}
                      className={`flex flex-col items-center justify-center gap-1 rounded-2xl border-2 py-2.5 transition ${
                        priority === 'essential'
                          ? 'border-emerald-600 bg-emerald-500 text-white shadow-sm'
                          : 'border-[#e9dec4] bg-white text-slate-600 hover:border-emerald-300'
                      }`}
                    >
                      <span className="text-xs font-black">أساسي</span>
                      <Smile className="h-6 w-6" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setPriority('normal')}
                      className={`flex flex-col items-center justify-center gap-1 rounded-2xl border-2 py-2.5 transition ${
                        priority === 'normal'
                          ? 'border-blue-600 bg-[#1f6fe0] text-white shadow-sm'
                          : 'border-[#e9dec4] bg-white text-slate-600 hover:border-blue-300'
                      }`}
                    >
                      <span className="text-xs font-black">عادي</span>
                      <Meh className="h-6 w-6" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setPriority('entertainment')}
                      className={`flex flex-col items-center justify-center gap-1 rounded-2xl border-2 py-2.5 transition ${
                        priority === 'entertainment'
                          ? 'border-purple-600 bg-purple-600 text-white shadow-sm'
                          : 'border-[#e9dec4] bg-white text-slate-600 hover:border-purple-300'
                      }`}
                    >
                      <span className="text-xs font-black">ترفيهي</span>
                      <Frown className="h-6 w-6" />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Sticky Bottom Primary Action ("إضافة معاملة" — Matching Screenshot 4) */}
          <div className="border-t-2 border-amber-200/80 bg-white/95 px-5 py-3.5 shrink-0">
            <button
              type="button"
              onClick={handleSubmit}
              className="w-full rounded-2xl bg-gradient-to-l from-[#38b057] to-[#279344] py-3.5 text-sm font-black text-white shadow-[0_6px_16px_rgba(39,147,68,0.3)] hover:brightness-105 active:scale-[0.99] transition"
            >
              {editingTransaction ? 'حفظ التعديلات ✓' : 'إضافة معاملة'}
            </button>
          </div>

          {/* SUB-SHEET A: Categories Picker ("الأقسام" — Matching Screenshots 2 & 3) */}
          {showCategorySheet && (
            <div className="absolute inset-0 z-20 flex flex-col bg-[#fffaf0] animate-fade-in">
              <div className="flex items-center justify-between border-b border-amber-200 bg-white px-4 py-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowCategorySheet(false)}
                    className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-600"
                  >
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  <h4 className="font-display text-base font-black text-[#1553b8]">الأقسام</h4>
                </div>
                <button
                  type="button"
                  onClick={() => setShowNewCatForm((v) => !v)}
                  className="flex items-center gap-1 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-black text-white shadow-xs hover:bg-emerald-600"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>قسم جديد</span>
                </button>
              </div>

              {/* 3 Tabs: الدخل | المصروف | الديون */}
              <div className="grid grid-cols-3 bg-white border-b-2 border-amber-100">
                {(
                  [
                    { id: 'income', label: 'الدخل' },
                    { id: 'expense', label: 'المصروف' },
                    { id: 'debts', label: 'الديون' }
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setCategoryTab(tab.id)}
                    className={`py-3 text-xs font-black border-b-3 transition ${
                      categoryTab === tab.id
                        ? 'border-[#1f6fe0] text-[#1553b8] bg-blue-50/40'
                        : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Search Bar */}
              <div className="p-3 bg-white/70 border-b border-amber-100">
                <div className="flex items-center gap-2 rounded-xl border-2 border-[#e9dec4] bg-white px-3 py-2">
                  <Search className="h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={categorySearch}
                    onChange={(e) => setCategorySearch(e.target.value)}
                    placeholder="بحث في الأقسام..."
                    className="w-full bg-transparent text-xs font-bold text-slate-800 outline-none"
                  />
                  {categorySearch && (
                    <button
                      type="button"
                      onClick={() => setCategorySearch('')}
                      className="text-slate-400 hover:text-slate-600"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Inline Add Custom Category Form */}
              {showNewCatForm && (
                <div className="m-3 rounded-2xl border-2 border-emerald-300 bg-emerald-50/80 p-3 space-y-2.5">
                  <div className="text-xs font-black text-emerald-900">
                    ✨ إضافة قسم جديد في «
                    {categoryTab === 'income'
                      ? 'الدخل'
                      : categoryTab === 'debts'
                      ? 'الديون'
                      : 'المصروف'}
                    »
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newCatName}
                      onChange={(e) => setNewCatName(e.target.value)}
                      placeholder="اسم القسم الجديد..."
                      className="flex-1 rounded-xl border border-emerald-300 bg-white px-3 py-2 text-xs font-bold outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleCreateCustomCategory}
                      className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-black text-white"
                    >
                      حفظ
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {CATEGORY_EMOJI_OPTIONS.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => setNewCatEmoji(em)}
                        className={`flex h-8 w-8 items-center justify-center rounded-lg border text-base ${
                          newCatEmoji === em
                            ? 'border-emerald-600 bg-white scale-110 shadow-xs'
                            : 'border-emerald-200 bg-white/70'
                        }`}
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Inline Edit Category & Subcategories Form */}
              {editingCatTarget && (
                <div className="m-3 rounded-2xl border-2 border-blue-300 bg-blue-50/75 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-[#1553b8]">
                      ✏️ تعديل القسم: {editingCatTarget.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => setEditingCatTarget(null)}
                      className="text-slate-400 hover:text-slate-700"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <input
                    type="text"
                    value={editCatName}
                    onChange={(e) => setEditCatName(e.target.value)}
                    placeholder="اسم القسم..."
                    className="w-full rounded-xl border border-blue-200 bg-white px-3 py-2 text-xs font-bold outline-none focus:border-[#1f6fe0]"
                  />

                  <div className="space-y-1">
                    <label className="block text-[11px] font-black text-slate-600">
                      التكرار الافتراضي للقسم (اختياري)
                    </label>
                    <select
                      value={editCatRecurrenceMode}
                      onChange={(e) =>
                        setEditCatRecurrenceMode(e.target.value as 'none' | RecurrenceMode)
                      }
                      className="w-full rounded-xl border border-blue-200 bg-white px-3 py-2 text-xs font-bold outline-none focus:border-[#1f6fe0]"
                    >
                      <option value="none">بدون تكرار افتراضي</option>
                      <option value="daily">يومي</option>
                      <option value="weekly">أسبوعي</option>
                      <option value="biweekly">نصف شهري</option>
                      <option value="monthly">شهري</option>
                      <option value="yearly">سنوي</option>
                      <option value="day_of_month">حسب التاريخ من كل شهر</option>
                      <option value="weekday">حسب يوم الأسبوع</option>
                    </select>

                    {editCatRecurrenceMode === 'day_of_month' && (
                      <select
                        value={editCatDayOfMonth}
                        onChange={(e) => setEditCatDayOfMonth(Number(e.target.value))}
                        className="w-full rounded-xl border border-blue-200 bg-white px-3 py-1.5 text-xs font-bold outline-none"
                      >
                        {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                          <option key={d} value={d}>
                            كل {d} من الشهر
                          </option>
                        ))}
                      </select>
                    )}

                    {editCatRecurrenceMode === 'weekday' && (
                      <select
                        value={editCatWeekday}
                        onChange={(e) => setEditCatWeekday(Number(e.target.value))}
                        className="w-full rounded-xl border border-blue-200 bg-white px-3 py-1.5 text-xs font-bold outline-none"
                      >
                        {WEEKDAY_NAMES_AR.map((dayLabel, idx) => (
                          <option key={dayLabel} value={idx}>
                            كل يوم {dayLabel}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[11px] font-black text-slate-600">
                      البنود الفرعية (افصل بينها بفاصلة أو سطر جديد)
                    </label>
                    <input
                      type="text"
                      value={editCatSubcategoriesText}
                      onChange={(e) => setEditCatSubcategoriesText(e.target.value)}
                      placeholder="مثلاً: راتب شهري، عمل إضافي"
                      className="w-full rounded-xl border border-blue-200 bg-white px-3 py-2 text-xs font-bold outline-none focus:border-[#1f6fe0]"
                    />
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {CATEGORY_EMOJI_OPTIONS.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => setEditCatEmoji(em)}
                        className={`flex h-8 w-8 items-center justify-center rounded-lg border text-base ${
                          editCatEmoji === em
                            ? 'border-[#1f6fe0] bg-white scale-110 shadow-xs'
                            : 'border-blue-200 bg-white/70'
                        }`}
                      >
                        {em}
                      </button>
                    ))}
                  </div>

                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setEditingCatTarget(null)}
                      className="flex-1 rounded-xl border border-slate-300 bg-white py-2 text-xs font-black text-slate-600"
                    >
                      إلغاء
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveEditedCategory}
                      className="flex-1 rounded-xl bg-[#1f6fe0] py-2 text-xs font-black text-white shadow-xs"
                    >
                      حفظ التعديل ✓
                    </button>
                  </div>
                </div>
              )}

              {/* Categories List */}
              <div className="flex-1 overflow-y-auto p-3 space-y-2">
                {filteredCategoriesForTab.map((cat) => {
                  const isActive = selectedCategory === cat.name && selectedKind === cat.kind && !selectedSubcategory;
                  return (
                    <div
                      key={cat.id}
                      className="rounded-2xl border border-amber-200/80 bg-white overflow-hidden shadow-2xs"
                    >
                      <div
                        className={`w-full flex items-center justify-between gap-2 px-3.5 py-3 text-right transition ${
                          isActive ? 'bg-blue-50/70' : 'hover:bg-amber-50/50'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => applyCategorySelection(cat)}
                          className="flex-1 flex items-center gap-3 min-w-0 text-right"
                        >
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-50 border border-amber-200 text-xl">
                            {cat.emoji}
                          </span>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-sm font-black text-slate-800">{cat.name}</span>
                              {cat.defaultRecurrence && (
                                <span className="rounded-full bg-blue-50 border border-blue-200 px-2 py-0.5 text-[10px] font-black text-[#1553b8]">
                                  🔁 {formatRecurrenceLabel(cat.defaultRecurrence)}
                                </span>
                              )}
                            </div>
                            {cat.description && (
                              <div className="text-[11px] font-bold text-slate-500 mt-0.5 leading-snug">
                                {cat.description}
                              </div>
                            )}
                          </div>
                        </button>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {isActive && <Check className="h-4 w-4 text-[#1f6fe0]" />}
                          <button
                            type="button"
                            onClick={() => handleOpenEditCategory(cat)}
                            className="flex h-8 w-8 items-center justify-center rounded-xl border border-amber-200 bg-amber-50/60 text-slate-600 hover:text-[#1f6fe0] hover:border-blue-300 transition"
                            title="تعديل القسم والبنود"
                            aria-label="تعديل القسم"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Subcategories (like under الراتب in Screenshot 2) */}
                      {cat.subcategories && cat.subcategories.length > 0 && (
                        <div className="border-t border-amber-100 bg-slate-50/60 px-4 py-1.5 space-y-1">
                          {cat.subcategories.map((sub) => (
                            <button
                              key={sub}
                              type="button"
                              onClick={() => applyCategorySelection(cat, sub)}
                              className="w-full flex items-center gap-2.5 rounded-xl px-2 py-2 text-right text-xs font-bold text-slate-700 hover:bg-blue-50 hover:text-[#1553b8] transition"
                            >
                              <span className="h-3 w-3 rounded-full bg-teal-400 shrink-0" />
                              <span>{sub}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Floating Green "+" Button (matching Screenshots 2 & 3) */}
              <button
                type="button"
                onClick={() => setShowNewCatForm(true)}
                aria-label="إضافة قسم جديد"
                className="absolute bottom-5 left-5 flex h-13 w-13 items-center justify-center rounded-full border-3 border-white bg-emerald-500 text-white shadow-lg hover:bg-emerald-600 active:scale-95 transition"
              >
                <Plus className="h-6 w-6 stroke-[2.5]" />
              </button>
            </div>
          )}

          {/* SUB-SHEET B: Wallets Bottom Sheet (Matching Screenshot 1) */}
          {showWalletSheet && (
            <div
              className="absolute inset-0 z-20 flex flex-col justify-end bg-slate-950/45 backdrop-blur-[2px] animate-fade-in"
              onClick={() => setShowWalletSheet(false)}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="rounded-t-[26px] border-t-4 border-white bg-[#fffaf0] shadow-2xl overflow-hidden"
              >
                <div className="flex items-center justify-between px-5 py-3 border-b border-amber-200 bg-white">
                  <div className="flex items-center gap-2 text-sm font-black text-[#1553b8]">
                    <Wallet className="h-4 w-4 text-emerald-600" />
                    <span>اختر المحفظة</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowWalletSheet(false)}
                    className="text-slate-400 hover:text-slate-700"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {!showAddWalletForm ? (
                  <>
                    <div className="max-h-64 overflow-y-auto divide-y divide-amber-100 bg-white">
                      {wallets.map((w) => {
                        const bal = computeWalletBalance(w, expenses);
                        const active = w.id === selectedWalletId;
                        return (
                          <button
                            key={w.id}
                            type="button"
                            onClick={() => {
                              setSelectedWalletId(w.id);
                              setShowWalletSheet(false);
                            }}
                            className={`w-full flex items-center justify-between gap-3 px-5 py-3.5 text-right transition ${
                              active ? 'bg-emerald-50/70' : 'hover:bg-amber-50/60'
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-100 text-2xl">
                                {w.emoji || '💵'}
                              </span>
                              <div>
                                <div className="text-sm font-black text-slate-800">{w.name}</div>
                                <div className="text-[11px] font-bold text-slate-400">{w.type}</div>
                              </div>
                            </div>
                            <div
                              className={`text-sm font-black tabular-nums ${
                                bal >= 0 ? 'text-emerald-600' : 'text-rose-600'
                              }`}
                            >
                              {bal.toLocaleString('ar-SY')} ل.س جديدة
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {/* Prominent Coral/Red Full-Width Button ("إضافة محفظة" — Screenshot 1) */}
                    <button
                      type="button"
                      onClick={() => setShowAddWalletForm(true)}
                      className="w-full bg-[#e1493f] py-3.5 text-sm font-black text-white hover:bg-[#cf3c32] transition"
                    >
                      إضافة محفظة
                    </button>
                  </>
                ) : (
                  <div className="p-5 space-y-3 bg-white">
                    <div className="text-xs font-black text-[#1553b8]">✨ إنشاء محفظة جديدة</div>
                    <input
                      type="text"
                      value={newWalletName}
                      onChange={(e) => setNewWalletName(e.target.value)}
                      placeholder="اسم المحفظة (مثلاً: مصروف الشهر، المطمورة، البنك...)"
                      className="w-full rounded-xl border-2 border-[#e9dec4] px-3 py-2.5 text-xs font-bold outline-none focus:border-blue-500"
                    />
                    <div className="grid grid-cols-3 gap-2">
                      {(['نقدي', 'ادخار', 'بنكي'] as const).map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setNewWalletType(t)}
                          className={`rounded-xl border-2 py-2 text-xs font-black transition ${
                            newWalletType === t
                              ? 'border-[#1f6fe0] bg-blue-50 text-[#1553b8]'
                              : 'border-[#e9dec4] text-slate-600'
                          }`}
                        >
                          {t}
                        </button>
                      ))}
                    </div>

                    {/* Initial Balance via Calculator Keypad (no mobile keyboard) */}
                    <button
                      type="button"
                      onClick={() => setShowWalletKeypad(true)}
                      className="w-full flex items-center justify-between rounded-xl border-2 border-emerald-200 bg-emerald-50/50 px-3 py-2.5 text-right"
                    >
                      <div>
                        <div className="text-[10px] font-bold text-slate-500">الرصيد الافتتاحي</div>
                        <div className="text-sm font-black text-emerald-700 tabular-nums">
                          {newWalletInitBalance.toLocaleString('ar-SY')} ل.س جديدة
                        </div>
                      </div>
                      <Calculator className="h-4 w-4 text-emerald-600" />
                    </button>

                    <div className="flex flex-wrap gap-1.5">
                      {WALLET_EMOJI_OPTIONS.map((em) => (
                        <button
                          key={em}
                          type="button"
                          onClick={() => setNewWalletEmoji(em)}
                          className={`flex h-9 w-9 items-center justify-center rounded-xl border text-lg ${
                            newWalletEmoji === em
                              ? 'border-blue-500 bg-blue-50'
                              : 'border-amber-200 bg-white'
                          }`}
                        >
                          {em}
                        </button>
                      ))}
                    </div>

                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setShowAddWalletForm(false)}
                        className="flex-1 rounded-xl bg-slate-100 py-2.5 text-xs font-black text-slate-600"
                      >
                        رجوع
                      </button>
                      <button
                        type="button"
                        onClick={handleCreateWallet}
                        className="flex-1 rounded-xl bg-[#e1493f] py-2.5 text-xs font-black text-white"
                      >
                        حفظ المحفظة
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Main Transaction Amount Calculator Keypad */}
      <CalculatorKeypadModal
        isOpen={showKeypad}
        initialValue={amount}
        title="تحديد المبلغ بالليرة السورية الجديدة"
        currencyLabel="ل.س جديدة"
        onConfirm={(val) => setAmount(val)}
        onClose={() => setShowKeypad(false)}
      />

      {/* New Wallet Initial Balance Calculator Keypad */}
      <CalculatorKeypadModal
        isOpen={showWalletKeypad}
        initialValue={newWalletInitBalance}
        title="الرصيد الافتتاحي للمحفظة"
        currencyLabel="ل.س جديدة"
        onConfirm={(val) => setNewWalletInitBalance(val)}
        onClose={() => setShowWalletKeypad(false)}
      />
    </>
  );
};
