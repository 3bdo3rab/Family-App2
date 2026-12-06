import React, { useMemo, useRef, useState } from 'react';
import { ExpenseItem, ExpenseKind, TransactionPriority, WalletAccount } from '../../types';
import { CalculatorKeypadModal } from '../common/CalculatorKeypadModal';
import { computeWalletBalance, formatRecurrenceLabel } from '../modals/AddTransactionModal';
import { formatDisplayDate, useDisplayPrefs } from '../../utils/formatPrefs';
import {
  Coins,
  Plus,
  Pencil,
  Trash2,
  TrendingUp,
  TrendingDown,
  Wallet,
  Target,
  Calculator,
  ShoppingCart,
  Repeat,
  UserCheck,
  Layers,
  Image as ImageIcon,
  X,
  ArrowUpCircle,
  ArrowDownCircle,
  ArrowLeftRight,
  FolderInput,
  ListFilter,
  AlignRight,
  Calendar
} from 'lucide-react';

interface ExpensePageProps {
  expenses: ExpenseItem[];
  wallets: WalletAccount[];
  monthlyBudgetCap: number;
  onUpdateBudgetCap: (newCap: number) => void;
  onAddWallet: (wallet: Omit<WalletAccount, 'id'>) => WalletAccount;
  onUpdateWallet?: (wallet: WalletAccount) => void;
  onDeleteWallet?: (id: string) => void;
  onTransferBetweenWallets?: (
    fromWalletId: string,
    toWalletId: string,
    amount: number,
    note?: string,
    date?: string,
    time?: string,
    isRecurring?: boolean
  ) => void;
  onMoveWalletTransactions?: (fromWalletId: string, toWalletId: string) => void;
  onQuickWalletBalanceAction?: (
    walletId: string,
    kind: 'income' | 'expense',
    amount: number
  ) => void;
  onOpenAddExpense: (preset?: {
    kind?: ExpenseKind;
    walletId?: string;
    category?: string;
  }) => void;
  onOpenManageCategories: () => void;
  onEditExpense: (item: ExpenseItem) => void;
  onDeleteExpense: (id: string) => void;
}

const categoryColors: Record<string, string> = {
  'طعام وبقالة': '#1f6fe0',
  طعام: '#1f6fe0',
  'البنزين والمواصلات': '#14a3a3',
  مواصلات: '#14a3a3',
  'فواتير وكهرباء': '#f2892a',
  فواتير: '#f2892a',
  'صحة وأدوية': '#e5473b',
  صحة: '#e5473b',
  'تعليم ومدرسة': '#7a4fd6',
  تعليم: '#7a4fd6',
  ملابس: '#ec5b8f',
  'مصاريف المنزل': '#0d9488',
  'ترفيه ورحلات': '#f7b928',
  ترفيه: '#f7b928',
  'دفع ديون و أقساط': '#e11d48',
  'استلام ديون و أقساط': '#059669',
  أخرى: '#7b8496'
};

const priorityBadgeMap: Record<TransactionPriority, { label: string; cls: string }> = {
  essential: { label: '😊 أساسي', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  normal: { label: '😐 عادي', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
  entertainment: { label: '🙃 ترفيهي', cls: 'bg-purple-50 text-purple-700 border-purple-200' }
};

export const ExpensePage: React.FC<ExpensePageProps> = ({
  expenses,
  wallets,
  monthlyBudgetCap,
  onUpdateBudgetCap,
  onAddWallet,
  onUpdateWallet,
  onDeleteWallet,
  onTransferBetweenWallets,
  onMoveWalletTransactions,
  onQuickWalletBalanceAction,
  onOpenAddExpense,
  onOpenManageCategories,
  onEditExpense,
  onDeleteExpense
}) => {
  const [selectedWalletFilter, setSelectedWalletFilter] = useState<string>('ALL');
  const [showCapKeypad, setShowCapKeypad] = useState<boolean>(false);
  const [previewPhoto, setPreviewPhoto] = useState<string | null>(null);
  const { numeralStyle, dateDisplayMode, hijriAdjustment } = useDisplayPrefs();
  const transactionsSectionRef = useRef<HTMLDivElement>(null);

  // Wallet Action Sheet & Sub-modals
  const [activeWalletMenu, setActiveWalletMenu] = useState<WalletAccount | null>(null);
  const [transferSourceWallet, setTransferSourceWallet] = useState<WalletAccount | null>(null);
  const [transferTargetId, setTransferTargetId] = useState<string>('');
  const [transferAmount, setTransferAmount] = useState<number>(0);
  const [transferNote, setTransferNote] = useState<string>('');
  const [transferDate, setTransferDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [transferTime, setTransferTime] = useState<string>(() => new Date().toTimeString().slice(0, 5));
  const [transferIsRecurring, setTransferIsRecurring] = useState<boolean>(false);
  const [showTransferKeypad, setShowTransferKeypad] = useState<boolean>(false);
  const [quickBalanceModal, setQuickBalanceModal] = useState<{
    wallet: WalletAccount;
    kind: 'income' | 'expense';
  } | null>(null);
  const [quickBalanceAmount, setQuickBalanceAmount] = useState<number>(0);
  const [showQuickBalanceKeypad, setShowQuickBalanceKeypad] = useState<boolean>(false);
  const [moveTxSourceWallet, setMoveTxSourceWallet] = useState<WalletAccount | null>(null);
  const [moveTxTargetId, setMoveTxTargetId] = useState<string>('');

  // Quick Add / Edit Wallet inline modal
  const [showAddWalletModal, setShowAddWalletModal] = useState<boolean>(false);
  const [editingWallet, setEditingWallet] = useState<WalletAccount | null>(null);
  const [newWalletName, setNewWalletName] = useState<string>('');
  const [newWalletType, setNewWalletType] = useState<'نقدي' | 'بنكي' | 'ادخار'>('نقدي');
  const [newWalletInitBalance, setNewWalletInitBalance] = useState<number>(0);
  const [showWalletInitKeypad, setShowWalletInitKeypad] = useState<boolean>(false);

  const visibleExpenses = useMemo(() => {
    if (selectedWalletFilter === 'ALL') return expenses;
    return expenses.filter((e) => (e.walletId || 'wallet-monthly') === selectedWalletFilter);
  }, [expenses, selectedWalletFilter]);

  let totalIncome = 0;
  let totalExpense = 0;
  let totalDebtPaid = 0;
  let totalDebtReceived = 0;
  const categoryTotals: Record<string, number> = {};

  visibleExpenses.forEach((item) => {
    const amt = Number(item.amount) || 0;
    if (item.kind === 'income') {
      totalIncome += amt;
    } else if (item.kind === 'debt_receive') {
      totalDebtReceived += amt;
    } else if (item.kind === 'debt_pay') {
      totalDebtPaid += amt;
      categoryTotals[item.category] = (categoryTotals[item.category] || 0) + amt;
    } else {
      totalExpense += amt;
      categoryTotals[item.category] = (categoryTotals[item.category] || 0) + amt;
    }
  });

  const totalOutflow = totalExpense + totalDebtPaid;
  const totalInflow = totalIncome + totalDebtReceived;

  const totalWalletsInitial = useMemo(() => {
    if (selectedWalletFilter === 'ALL') {
      return wallets.reduce((s, w) => s + (Number(w.initialBalance) || 0), 0);
    }
    const found = wallets.find((w) => w.id === selectedWalletFilter);
    return found ? Number(found.initialBalance) || 0 : 0;
  }, [wallets, selectedWalletFilter]);

  const netBalance = totalWalletsInitial + totalInflow - totalOutflow;
  const capPercent =
    monthlyBudgetCap > 0 ? Math.min(100, Math.round((totalExpense / monthlyBudgetCap) * 100)) : 0;
  const isOverCap = totalExpense > monthlyBudgetCap;

  const sortedCategories = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1]);

  // Build conic-gradient string for the Donut chart
  let currentAngle = 0;
  const gradientStops: string[] = [];
  if (totalOutflow > 0) {
    sortedCategories.forEach(([cat, val]) => {
      const sliceDeg = (val / totalOutflow) * 360;
      const color = categoryColors[cat] || '#1f6fe0';
      gradientStops.push(`${color} ${currentAngle}deg ${currentAngle + sliceDeg}deg`);
      currentAngle += sliceDeg;
    });
  }
  const conicGradient =
    gradientStops.length > 0
      ? `conic-gradient(${gradientStops.join(', ')})`
      : 'conic-gradient(#e2e8f0 0deg 360deg)';

  const openNewWalletModal = () => {
    setEditingWallet(null);
    setNewWalletName('');
    setNewWalletType('نقدي');
    setNewWalletInitBalance(0);
    setShowAddWalletModal(true);
  };

  const openEditWalletModal = (wallet: WalletAccount) => {
    setEditingWallet(wallet);
    setNewWalletName(wallet.name);
    setNewWalletType(wallet.type);
    setNewWalletInitBalance(Number(wallet.initialBalance) || 0);
    setShowAddWalletModal(true);
  };

  const handleSaveNewWallet = () => {
    const clean = newWalletName.trim();
    if (!clean) return;
    const emoji = newWalletType === 'ادخار' ? '🏦' : newWalletType === 'بنكي' ? '💳' : '💵';
    if (editingWallet && onUpdateWallet) {
      onUpdateWallet({
        ...editingWallet,
        name: clean,
        type: newWalletType,
        initialBalance: newWalletInitBalance,
        emoji
      });
    } else {
      onAddWallet({
        name: clean,
        type: newWalletType,
        initialBalance: newWalletInitBalance,
        emoji
      });
    }
    setEditingWallet(null);
    setNewWalletName('');
    setNewWalletInitBalance(0);
    setShowAddWalletModal(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-black text-[#1553b8] flex items-center gap-2">
            <Coins className="h-6 w-6 text-amber-500" />
            مصروف وميزانية البيت الذكية
          </h2>
          <p className="text-xs font-bold text-[#7b8496]">
            إدارة المحافظ، الدخل والمصروف والديون بالليرة السورية الجديدة مع الخصم التلقائي من قائمة التسوق
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenManageCategories}
            className="toy-btn toy-btn-blue text-xs py-2.5 px-4"
          >
            <Pencil className="h-4 w-4" /> تعديل الأقسام والبنود
          </button>
          <button onClick={() => onOpenAddExpense()} className="toy-btn toy-btn-green text-xs py-2.5 px-4">
            <Plus className="h-4 w-4" /> إضافة معاملة
          </button>
        </div>
      </div>

      {/* Wallets Horizontal Strip */}
      <div className="rounded-[24px] border-4 border-white bg-[#fffaf0] p-4 shadow-[0_0_0_1px_#e9dec4,0_8px_18px_rgba(120,95,40,0.08)] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-black text-[#1553b8] flex items-center gap-1.5">
            <Wallet className="h-4 w-4 text-emerald-600" />
            المحافظ المالية
          </span>
          <div className="flex items-center gap-1.5">
            <select
              value={selectedWalletFilter}
              onChange={(e) => setSelectedWalletFilter(e.target.value)}
              aria-label="تحديد المحفظة"
              className="rounded-xl border border-[#e9dec4] bg-white px-2.5 py-1 text-[11px] font-black text-[#1553b8] outline-none focus:border-blue-400"
            >
              <option value="ALL">📊 كل المحافظ</option>
              {wallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.emoji || '💵'} {w.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={openNewWalletModal}
              className="inline-flex items-center gap-1 rounded-xl bg-rose-50 border border-rose-200 px-2.5 py-1 text-[11px] font-black text-rose-700 hover:bg-rose-100 transition"
            >
              <Plus className="h-3.5 w-3.5" />
              إضافة محفظة
            </button>
          </div>
        </div>

        <div className="flex gap-2.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedWalletFilter('ALL')}
            className={`shrink-0 rounded-2xl border-2 px-3.5 py-2.5 text-right transition min-w-[140px] ${
              selectedWalletFilter === 'ALL'
                ? 'border-[#1f6fe0] bg-blue-50/80 shadow-xs'
                : 'border-[#e9dec4] bg-white hover:border-blue-300'
            }`}
          >
            <div className="text-[11px] font-black text-slate-600">📊 كل المحافظ</div>
            <div className="mt-1 font-display text-sm font-black text-[#1553b8] tabular-nums">
              {wallets
                .reduce((s, w) => s + computeWalletBalance(w, expenses), 0)
                .toLocaleString('ar-SY')}{' '}
              <span className="text-[10px]">ل.س جديدة</span>
            </div>
          </button>

          {wallets.map((w) => {
            const bal = computeWalletBalance(w, expenses);
            const isSelected = selectedWalletFilter === w.id;
            return (
              <div
                key={w.id}
                onClick={() => setActiveWalletMenu(w)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') setActiveWalletMenu(w);
                }}
                className={`shrink-0 cursor-pointer rounded-2xl border-2 px-3.5 py-2.5 text-right transition min-w-[165px] ${
                  isSelected
                    ? 'border-emerald-500 bg-emerald-50/75 shadow-xs'
                    : 'border-[#e9dec4] bg-white hover:border-emerald-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black text-slate-800 truncate">
                    {w.emoji || '💵'} {w.name}
                  </span>
                  <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold text-slate-500">
                    {w.type}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <div
                    className={`font-display text-sm font-black tabular-nums ${
                      bal >= 0 ? 'text-emerald-700' : 'text-rose-600'
                    }`}
                  >
                    {bal.toLocaleString('ar-SY')} <span className="text-[10px]">ل.س جديدة</span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedWalletFilter(isSelected ? 'ALL' : w.id);
                      }}
                      title={isSelected ? 'إلغاء تحديد المحفظة' : 'تحديد هذه المحفظة'}
                      className={`rounded-lg px-2 py-0.5 text-[10px] font-black border transition ${
                        isSelected
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-blue-200 bg-blue-50 text-[#1553b8] hover:bg-blue-100'
                      }`}
                    >
                      {isSelected ? '✓ محدد' : 'تحديد'}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openEditWalletModal(w);
                      }}
                      title="تعديل المحفظة"
                      aria-label="تعديل المحفظة"
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-amber-200 bg-amber-50/80 text-slate-500 hover:text-[#1553b8] hover:border-blue-300 transition"
                    >
                      <Pencil className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Summary + Donut Card */}
      <div className="rounded-[26px] border-4 border-white bg-[#fffaf0] p-4 shadow-[0_0_0_1px_#e9dec4,0_8px_18px_rgba(120,95,40,0.1)]">
        <div className="grid grid-cols-2 items-center gap-3.5">
          {/* Right (in RTL): 3 Stacked Summary Cards */}
          <div className="space-y-2.5 min-w-0">
            <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/85 px-2.5 py-2 text-center shadow-xs">
              <div className="flex items-center justify-center gap-1 text-emerald-700">
                <TrendingUp className="h-3.5 w-3.5 shrink-0" />
                <span className="text-[11px] font-black truncate">الدخل الإجمالي</span>
              </div>
              <div className="mt-0.5 flex items-baseline justify-center gap-1 flex-wrap">
                <b className="text-xl sm:text-2xl font-black text-emerald-800 tabular-nums leading-tight">
                  +{totalIncome.toLocaleString('ar-SY')}
                </b>
                <span className="text-[9px] font-bold text-emerald-700">ل.س جديدة</span>
              </div>
            </div>

            <div className="rounded-2xl border border-red-200/80 bg-red-50/85 px-2.5 py-2 text-center shadow-xs">
              <div className="flex items-center justify-center gap-1 text-red-600">
                <TrendingDown className="h-3.5 w-3.5 shrink-0" />
                <span className="text-[11px] font-black truncate">المصروف الإجمالي</span>
              </div>
              <div className="mt-0.5 flex items-baseline justify-center gap-1 flex-wrap">
                <b className="text-xl sm:text-2xl font-black text-red-700 tabular-nums leading-tight">
                  -{totalExpense.toLocaleString('ar-SY')}
                </b>
                <span className="text-[9px] font-bold text-red-600">ل.س جديدة</span>
              </div>
            </div>

            <div className="rounded-2xl border border-blue-200/80 bg-blue-50/85 px-2.5 py-2 text-center shadow-xs">
              <div className="flex items-center justify-center gap-1 text-blue-700">
                <Wallet className="h-3.5 w-3.5 shrink-0" />
                <span className="text-[11px] font-black truncate">الصافي المتبقي</span>
              </div>
              <div className="mt-0.5 flex items-baseline justify-center gap-1 flex-wrap">
                <b
                  className={`text-xl sm:text-2xl font-black tabular-nums leading-tight ${
                    netBalance >= 0 ? 'text-blue-900' : 'text-red-700'
                  }`}
                >
                  {netBalance >= 0 ? '+' : ''}
                  {netBalance.toLocaleString('ar-SY')}
                </b>
                <span className="text-[9px] font-bold text-blue-700">ل.س جديدة</span>
              </div>
            </div>
          </div>

          {/* Left (in RTL): Category Donut Visual */}
          <div className="flex items-center justify-center">
            <div
              className="relative flex h-36 w-36 sm:h-44 sm:w-44 shrink-0 items-center justify-center rounded-full shadow-inner"
              style={{
                background: sortedCategories.length > 0 ? conicGradient : '#e2e8f0'
              }}
            >
              <div className="flex h-22 w-22 sm:h-26 sm:w-26 flex-col items-center justify-center rounded-full bg-[#fffaf0] text-center shadow-sm px-2">
                <span className="text-[11px] font-bold text-slate-400">الإجمالي</span>
                <b className="text-base sm:text-lg font-black text-slate-800 tabular-nums leading-tight">
                  {totalOutflow.toLocaleString('ar-SY')}
                </b>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Debts Mini Strip (shown when debt transactions exist) */}
      {(totalDebtPaid > 0 || totalDebtReceived > 0) && (
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl border-2 border-white bg-amber-50/90 px-4 py-3 flex items-center justify-between shadow-xs">
            <span className="text-xs font-black text-amber-900">📤 دفع ديون وأقساط</span>
            <span className="text-sm font-black text-rose-700 tabular-nums">
              {totalDebtPaid.toLocaleString('ar-SY')} ل.س
            </span>
          </div>
          <div className="rounded-2xl border-2 border-white bg-teal-50/90 px-4 py-3 flex items-center justify-between shadow-xs">
            <span className="text-xs font-black text-teal-900">📥 استلام ديون وأقساط</span>
            <span className="text-sm font-black text-emerald-700 tabular-nums">
              {totalDebtReceived.toLocaleString('ar-SY')} ل.س
            </span>
          </div>
        </div>
      )}

      {/* Monthly Budget Cap + Category Breakdown Bars Card */}
      <div className="rounded-[26px] border-4 border-white bg-[#fffaf0] p-5 shadow-[0_0_0_1px_#e9dec4,0_8px_18px_rgba(120,95,40,0.1)] space-y-4">
        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="font-display text-base font-black text-[#1553b8] flex items-center gap-1.5">
              <Target className="h-4 w-4 text-amber-500" />
              سقف ميزانية الشهر
            </h3>
            <button
              type="button"
              onClick={() => setShowCapKeypad(true)}
              className="inline-flex items-center gap-1 rounded-xl bg-blue-50 border border-blue-200 px-2.5 py-1 text-xs font-black text-[#1f6fe0] hover:bg-blue-100 transition"
            >
              <Calculator className="h-3.5 w-3.5" />
              <span>تعديل السقف</span>
            </button>
          </div>

          <div className="my-2">
            <div className="flex items-baseline justify-between text-xs font-bold text-slate-600 mb-1.5">
              <span>المصروف من السقف المحدد:</span>
              <span className="font-black text-sm text-slate-900 tabular-nums">
                {totalExpense.toLocaleString('ar-SY')} / {monthlyBudgetCap.toLocaleString('ar-SY')}{' '}
                <span className="text-[10px] text-slate-500">ل.س جديدة</span>
              </span>
            </div>

            {/* Progress Bar */}
            <div className="h-4 w-full rounded-full bg-amber-100 p-0.5 overflow-hidden border border-amber-200">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  isOverCap
                    ? 'bg-gradient-to-l from-red-600 to-red-500'
                    : capPercent > 80
                    ? 'bg-gradient-to-l from-amber-500 to-orange-500'
                    : 'bg-gradient-to-l from-[#5fdc7f] to-[#2fa84f]'
                }`}
                style={{ width: `${capPercent}%` }}
              />
            </div>
          </div>
        </div>

        {/* Category Bars */}
        {sortedCategories.length > 0 && (
          <div className="space-y-2.5 pt-1">
            {sortedCategories.map(([cat, amount]) => {
              const pct = totalOutflow > 0 ? Math.round((amount / totalOutflow) * 100) : 0;
              const barColor = categoryColors[cat] || '#1f6fe0';
              return (
                <div key={cat} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-3 w-3 rounded-sm inline-block"
                        style={{ backgroundColor: barColor }}
                      />
                      <span className="text-slate-800">{cat}</span>
                    </div>
                    <span className="text-slate-600 tabular-nums">
                      {amount.toLocaleString('ar-SY')} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-200/70 overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${pct}%`, backgroundColor: barColor }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div
          className={`rounded-2xl p-3.5 text-xs font-bold border ${
            isOverCap
              ? 'bg-red-50 border-red-200 text-red-800'
              : capPercent > 80
              ? 'bg-amber-50 border-amber-200 text-amber-900'
              : 'bg-emerald-50 border-emerald-200 text-emerald-900'
          }`}
        >
          {isOverCap ? (
            <span>
              ⚠️ تجاوزتم سقف الميزانية المحدد بمقدار{' '}
              <b className="tabular-nums">
                {(totalExpense - monthlyBudgetCap).toLocaleString('ar-SY')}
              </b>{' '}
              ل.س جديدة
            </span>
          ) : (
            <span>
              ✅ استهلكتم <b className="tabular-nums">{capPercent}%</b> من ميزانية الشهر · متبقي
              لكم{' '}
              <b className="tabular-nums">
                {(monthlyBudgetCap - totalExpense).toLocaleString('ar-SY')}
              </b>{' '}
              ل.س جديدة ضمن السقف
            </span>
          )}
        </div>
      </div>

      {/* Transactions List */}
      <div
        ref={transactionsSectionRef}
        className="rounded-[26px] border-4 border-white bg-[#fffaf0] p-5 shadow-[0_0_0_1px_#e9dec4,0_8px_18px_rgba(120,95,40,0.1)]"
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-display text-base font-black text-[#1553b8]">سجل المعاملات المالية</h3>
          <span className="text-[11px] font-bold text-slate-400">
            {visibleExpenses.length} معاملة
          </span>
        </div>

        <div className="space-y-2">
          {visibleExpenses.length === 0 ? (
            <div className="py-8 text-center text-xs font-bold text-slate-400">
              ما في معاملات مسجلة بعد. اضغط على «إضافة معاملة» أو اشترِ بنداً مسعّراً من قائمة التسوق 🪙
            </div>
          ) : (
            visibleExpenses
              .slice()
              .reverse()
              .map((item) => {
                const isPositive = item.kind === 'income' || item.kind === 'debt_receive';
                const isDebt = item.kind === 'debt_pay' || item.kind === 'debt_receive';
                const walletObj = wallets.find(
                  (w) => w.id === (item.walletId || 'wallet-monthly')
                );
                const prioInfo = item.priority ? priorityBadgeMap[item.priority] : null;
                const cleanNote = item.note
                  ? item.note.replace(/^شراء من قائمة التسوق:\s*/i, '').trim()
                  : '';

                return (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-amber-200/80 bg-white px-3 py-2.5 shadow-xs transition hover:shadow-sm space-y-1.5"
                  >
                    {/* Top Row: Icon + Category & Item Name (Right) | Big Amount + Actions (Left) */}
                    <div className="flex items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-lg shadow-inner ${
                            item.linkedShoppingId
                              ? 'bg-teal-100'
                              : isDebt
                              ? 'bg-amber-100'
                              : isPositive
                              ? 'bg-emerald-100'
                              : 'bg-red-100'
                          }`}
                        >
                          {item.linkedShoppingId
                            ? '🛒'
                            : item.kind === 'debt_pay'
                            ? '📤'
                            : item.kind === 'debt_receive'
                            ? '📥'
                            : isPositive
                            ? '💰'
                            : '💸'}
                        </span>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-baseline gap-1.5">
                            <b className="text-[15px] font-black text-slate-900 leading-tight">
                              {item.category}
                            </b>
                            {item.subcategory && (
                              <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                                {item.subcategory}
                              </span>
                            )}
                          </div>
                          {cleanNote && (
                            <div
                              className={`text-xs font-black truncate mt-0.5 ${
                                item.linkedShoppingId ? 'text-[#1553b8]' : 'text-slate-600'
                              }`}
                            >
                              {cleanNote}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <div className="text-left leading-tight">
                          <span
                            className={`block font-display text-lg font-black tabular-nums ${
                              isPositive ? 'text-emerald-700' : 'text-red-600'
                            }`}
                          >
                            {isPositive ? '+' : '−'}
                            {Number(item.amount).toLocaleString('ar-SY')}
                          </span>
                          <span className="block text-[9.5px] font-bold text-slate-400">
                            ل.س جديدة
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onEditExpense(item)}
                          className="p-1 text-slate-400 hover:text-blue-600 transition"
                          title="تعديل"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteExpense(item.id)}
                          className="p-1 text-slate-300 hover:text-red-500 transition"
                          title="حذف"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Bottom Row: Compact Metadata Strip */}
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-amber-100/70 pt-1.5 text-[10.5px] font-bold text-slate-400 tabular-nums">
                      <span>
                        {formatDisplayDate(item.date, {
                          mode: dateDisplayMode,
                          hijriAdjustment,
                          numeralStyle
                        })}
                        {item.time ? ` · ${item.time}` : ''}
                      </span>
                      {walletObj && (
                        <span className="text-slate-500">
                          · {walletObj.emoji || '💵'} {walletObj.name}
                        </span>
                      )}
                      {item.payer && <span>· بواسطة {item.payer}</span>}
                      {item.linkedShoppingId && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-teal-50 border border-teal-200 px-1.5 py-0.2 text-[9.5px] font-black text-teal-800">
                          <ShoppingCart className="h-2.5 w-2.5" />
                          تسوق
                        </span>
                      )}
                      {prioInfo && (
                        <span
                          className={`rounded-full border px-1.5 py-0.2 text-[9.5px] font-black ${prioInfo.cls}`}
                        >
                          {prioInfo.label}
                        </span>
                      )}
                      {item.isRecurring && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-blue-50 border border-blue-200 px-1.5 py-0.2 text-[9.5px] font-black text-blue-700">
                          <Repeat className="h-2.5 w-2.5" /> {formatRecurrenceLabel(item.recurrenceRule)}
                        </span>
                      )}
                      {item.groupName && (
                        <span className="inline-flex items-center gap-0.5 text-purple-600">
                          <Layers className="h-3 w-3" /> {item.groupName}
                        </span>
                      )}
                      {item.contactName && (
                        <span className="inline-flex items-center gap-0.5 text-amber-700">
                          <UserCheck className="h-3 w-3" /> {item.contactName}
                        </span>
                      )}
                      {item.photo && (
                        <button
                          type="button"
                          onClick={() => setPreviewPhoto(item.photo!)}
                          className="inline-flex items-center gap-1 text-[#1f6fe0] hover:underline"
                        >
                          <ImageIcon className="h-3 w-3" /> الفاتورة
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
          )}
        </div>
      </div>

      {/* Calculator Keypad for Monthly Budget Cap */}
      <CalculatorKeypadModal
        isOpen={showCapKeypad}
        initialValue={monthlyBudgetCap}
        title="تعديل سقف ميزانية الشهر"
        currencyLabel="ل.س جديدة"
        quickAdds={[500, 1000, 5000, 10000]}
        onConfirm={(val) => {
          if (val > 0) onUpdateBudgetCap(val);
        }}
        onClose={() => setShowCapKeypad(false)}
      />

      {/* Quick Add Wallet Modal */}
      {showAddWalletModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm"
          onClick={() => setShowAddWalletModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-[26px] border-4 border-white bg-[#fffaf0] p-5 shadow-2xl space-y-3.5 text-right"
          >
            <div className="flex items-center justify-between border-b border-amber-200 pb-2.5">
              <h4 className="font-display text-lg font-black text-[#1553b8]">
                {editingWallet ? `تعديل محفظة «${editingWallet.name}»` : 'إضافة محفظة جديدة'}
              </h4>
              <button
                type="button"
                onClick={() => setShowAddWalletModal(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <input
              type="text"
              value={newWalletName}
              onChange={(e) => setNewWalletName(e.target.value)}
              placeholder="اسم المحفظة (مثلاً: مصروف البيت، المطمورة...)"
              className="w-full rounded-xl border-2 border-[#e9dec4] bg-white px-3 py-2.5 text-xs font-bold outline-none focus:border-blue-500"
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
                      : 'border-[#e9dec4] bg-white text-slate-600'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowWalletInitKeypad(true)}
              className="w-full flex items-center justify-between rounded-xl border-2 border-emerald-200 bg-white px-3.5 py-2.5 text-right"
            >
              <div>
                <div className="text-[10px] font-bold text-slate-400">
                  الرصيد الافتتاحي (اضغط لفتح لوحة الأرقام)
                </div>
                <div className="text-base font-black text-emerald-700 tabular-nums">
                  {newWalletInitBalance.toLocaleString('ar-SY')} ل.س جديدة
                </div>
              </div>
              <Calculator className="h-5 w-5 text-emerald-600" />
            </button>

            <div className="flex gap-2 pt-1">
              {editingWallet && wallets.length > 1 && onDeleteWallet && (
                <button
                  type="button"
                  onClick={() => {
                    onDeleteWallet(editingWallet.id);
                    if (selectedWalletFilter === editingWallet.id) {
                      setSelectedWalletFilter('ALL');
                    }
                    setShowAddWalletModal(false);
                  }}
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-black text-rose-600 hover:bg-rose-100"
                >
                  حذف
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowAddWalletModal(false)}
                className="toy-btn toy-btn-secondary flex-1 py-2 text-xs justify-center"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleSaveNewWallet}
                className="toy-btn toy-btn-red flex-1 py-2 text-xs justify-center"
              >
                {editingWallet ? 'حفظ التعديل ✓' : 'حفظ المحفظة'}
              </button>
            </div>
          </div>
        </div>
      )}

      <CalculatorKeypadModal
        isOpen={showWalletInitKeypad}
        initialValue={newWalletInitBalance}
        title="الرصيد الافتتاحي للمحفظة"
        currencyLabel="ل.س جديدة"
        onConfirm={(val) => setNewWalletInitBalance(val)}
        onClose={() => setShowWalletInitKeypad(false)}
      />

      {/* Wallet Action Bottom Sheet (Matching App Design) */}
      {activeWalletMenu && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/45 backdrop-blur-xs"
          onClick={() => setActiveWalletMenu(null)}
        >
          <div
            className="w-full max-w-md rounded-t-[30px] border-t-4 border-x-4 border-white bg-[#fffaf0] p-5 pb-7 shadow-[0_-12px_35px_rgba(21,83,184,0.18)] space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drag Handle */}
            <div className="mx-auto h-1.5 w-12 rounded-full bg-[#e2d6bc]" />

            {/* Wallet Summary Header */}
            <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#e9dec4] bg-white px-4 py-3 shadow-xs">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-50 border border-amber-200 text-xl">
                  {activeWalletMenu.emoji || '💵'}
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <b className="text-sm font-black text-[#1553b8] truncate">
                      {activeWalletMenu.name}
                    </b>
                    <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold text-slate-500">
                      {activeWalletMenu.type}
                    </span>
                  </div>
                  <div className="text-xs font-black text-emerald-700 tabular-nums mt-0.5">
                    {computeWalletBalance(activeWalletMenu, expenses).toLocaleString('ar-SY')}{' '}
                    <span className="text-[10px] font-bold text-slate-500">ل.س جديدة</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveWalletMenu(null)}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-50 text-slate-500 hover:bg-amber-100 transition"
                aria-label="إغلاق"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* 6 Wallet Actions */}
            <div className="rounded-2xl border border-[#e9dec4] bg-white divide-y divide-[#f2ead8] overflow-hidden shadow-xs">
              <button
                type="button"
                onClick={() => {
                  const w = activeWalletMenu;
                  setActiveWalletMenu(null);
                  setQuickBalanceAmount(0);
                  setQuickBalanceModal({ wallet: w, kind: 'expense' });
                }}
                className="flex w-full items-center gap-3 px-4 py-3.5 text-right hover:bg-rose-50/70 transition"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
                  <ArrowUpCircle className="h-5 w-5" />
                </span>
                <span className="text-sm font-black text-slate-800">سحب رصيد</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const w = activeWalletMenu;
                  setActiveWalletMenu(null);
                  setQuickBalanceAmount(0);
                  setQuickBalanceModal({ wallet: w, kind: 'income' });
                }}
                className="flex w-full items-center gap-3 px-4 py-3.5 text-right hover:bg-emerald-50/70 transition"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600">
                  <ArrowDownCircle className="h-5 w-5" />
                </span>
                <span className="text-sm font-black text-slate-800">إضافة رصيد</span>
              </button>

              {wallets.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    const w = activeWalletMenu;
                    const firstOther = wallets.find((item) => item.id !== w.id);
                    setActiveWalletMenu(null);
                    setTransferSourceWallet(w);
                    setTransferTargetId(firstOther?.id || '');
                    setTransferAmount(0);
                    setTransferNote('');
                    setTransferDate(new Date().toISOString().slice(0, 10));
                    setTransferTime(new Date().toTimeString().slice(0, 5));
                    setTransferIsRecurring(false);
                  }}
                  className="flex w-full items-center gap-3 px-4 py-3.5 text-right hover:bg-blue-50/70 transition"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-[#1553b8]">
                    <ArrowLeftRight className="h-5 w-5" />
                  </span>
                  <span className="text-sm font-black text-slate-800">تحويل رصيد بين المحافظ</span>
                </button>
              )}
            </div>

            <div className="rounded-2xl border border-[#e9dec4] bg-white divide-y divide-[#f2ead8] overflow-hidden shadow-xs">
              {wallets.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    const w = activeWalletMenu;
                    const firstOther = wallets.find((item) => item.id !== w.id);
                    setActiveWalletMenu(null);
                    setMoveTxSourceWallet(w);
                    setMoveTxTargetId(firstOther?.id || '');
                  }}
                  className="flex w-full items-center gap-3 px-4 py-3.5 text-right hover:bg-amber-50/70 transition"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                    <FolderInput className="h-5 w-5" />
                  </span>
                  <span className="text-sm font-black text-slate-800">نقل المعاملات</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  const w = activeWalletMenu;
                  setSelectedWalletFilter(w.id);
                  setActiveWalletMenu(null);
                  setTimeout(() => {
                    transactionsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }, 80);
                }}
                className="flex w-full items-center gap-3 px-4 py-3.5 text-right hover:bg-teal-50/70 transition"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-100 text-teal-700">
                  <ListFilter className="h-5 w-5" />
                </span>
                <span className="text-sm font-black text-slate-800">عرض المعاملات</span>
              </button>
            </div>

            <div className="rounded-2xl border border-[#e9dec4] bg-white overflow-hidden shadow-xs">
              <button
                type="button"
                onClick={() => {
                  const w = activeWalletMenu;
                  setActiveWalletMenu(null);
                  openEditWalletModal(w);
                }}
                className="flex w-full items-center gap-3 px-4 py-3.5 text-right hover:bg-blue-50/70 transition"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
                  <Pencil className="h-5 w-5" />
                </span>
                <span className="text-sm font-black text-slate-800">تعديل</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Add / Withdraw Balance Modal (Matching Screenshots 1 & 2 in App Theme) */}
      {quickBalanceModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
          onClick={() => setQuickBalanceModal(null)}
        >
          <div
            className="w-full max-w-sm rounded-[26px] border-4 border-white bg-[#fffaf0] p-5 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Amount Input Row */}
            <div className="flex items-center gap-3 pt-1">
              <span className="shrink-0 rounded-xl border-2 border-[#e9dec4] bg-white px-3 py-2 text-xs font-black text-[#1553b8] shadow-xs">
                ل.س
              </span>
              <button
                type="button"
                onClick={() => setShowQuickBalanceKeypad(true)}
                className="flex-1 border-b-2 border-[#e2d6bc] pb-2 text-right font-black text-lg tabular-nums transition hover:border-[#1553b8]"
              >
                {quickBalanceAmount > 0 ? (
                  <span className="text-slate-800">
                    {quickBalanceAmount.toLocaleString('ar-SY')}
                  </span>
                ) : (
                  <span className="text-slate-400 text-base">المبلغ</span>
                )}
              </button>
            </div>

            {/* Bottom Actions Row */}
            <div className="flex items-center justify-end gap-5 pt-1">
              <button
                type="button"
                onClick={() => setQuickBalanceModal(null)}
                className="text-sm font-bold text-slate-500 hover:text-slate-700 transition px-2 py-1"
              >
                إغلاق
              </button>
              <button
                type="button"
                disabled={quickBalanceAmount <= 0}
                onClick={() => {
                  if (quickBalanceAmount > 0 && onQuickWalletBalanceAction) {
                    onQuickWalletBalanceAction(
                      quickBalanceModal.wallet.id,
                      quickBalanceModal.kind,
                      quickBalanceAmount
                    );
                    setQuickBalanceModal(null);
                  }
                }}
                className={`rounded-xl px-4 py-2 text-sm font-black transition disabled:opacity-40 ${
                  quickBalanceModal.kind === 'income'
                    ? 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-xs'
                    : 'bg-rose-600 text-white hover:bg-rose-700 shadow-xs'
                }`}
              >
                {quickBalanceModal.kind === 'income' ? 'إضافة رصيد' : 'سحب رصيد'}
              </button>
            </div>
          </div>
        </div>
      )}

      <CalculatorKeypadModal
        isOpen={showQuickBalanceKeypad}
        initialValue={quickBalanceAmount}
        title={quickBalanceModal?.kind === 'income' ? 'إضافة رصيد للمحفظة' : 'سحب رصيد من المحفظة'}
        currencyLabel="ل.س جديدة"
        onConfirm={(val) => setQuickBalanceAmount(val)}
        onClose={() => setShowQuickBalanceKeypad(false)}
      />

      {/* Transfer Balance Between Wallets Modal (Matching Screenshot 3 in App Theme) */}
      {transferSourceWallet && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
          onClick={() => setTransferSourceWallet(null)}
        >
          <div
            className="w-full max-w-sm rounded-[28px] border-4 border-white bg-[#fffaf0] p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h4 className="font-display text-sm font-black text-[#1553b8]">
                تحويل رصيد بين المحافظ
              </h4>
              <button
                type="button"
                onClick={() => setTransferSourceWallet(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-100 text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Amount Row */}
            <div className="flex items-center gap-3">
              <span className="shrink-0 rounded-xl border-2 border-[#e9dec4] bg-white px-3 py-2 text-xs font-black text-[#1553b8] shadow-xs">
                ل.س
              </span>
              <button
                type="button"
                onClick={() => setShowTransferKeypad(true)}
                className="flex-1 border-b-2 border-[#e2d6bc] pb-2 text-right font-black text-lg tabular-nums transition hover:border-[#1553b8]"
              >
                {transferAmount > 0 ? (
                  <span className="text-slate-800">{transferAmount.toLocaleString('ar-SY')}</span>
                ) : (
                  <span className="text-slate-400 text-base">المبلغ</span>
                )}
              </button>
            </div>

            {/* From Wallet Row */}
            <div className="flex items-center gap-3 rounded-2xl border border-[#e9dec4] bg-white px-3.5 py-2.5 shadow-xs">
              <span className="text-xs font-black text-slate-500 shrink-0">من :</span>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 border border-emerald-200 text-lg">
                {transferSourceWallet.emoji || '💵'}
              </span>
              <div className="min-w-0 flex-1">
                <select
                  value={transferSourceWallet.id}
                  onChange={(e) => {
                    const nextSource = wallets.find((w) => w.id === e.target.value);
                    if (nextSource) {
                      setTransferSourceWallet(nextSource);
                      if (transferTargetId === nextSource.id) {
                        const other = wallets.find((w) => w.id !== nextSource.id);
                        setTransferTargetId(other?.id || '');
                      }
                    }
                  }}
                  className="w-full bg-transparent text-sm font-black text-slate-800 focus:outline-none"
                >
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
                <div className="text-[11px] font-bold text-slate-500 tabular-nums">
                  {computeWalletBalance(transferSourceWallet, expenses).toLocaleString('ar-SY')} ل.س
                </div>
              </div>
            </div>

            {/* To Wallet Row */}
            {(() => {
              const targetWallet = wallets.find((w) => w.id === transferTargetId);
              return (
                <div className="flex items-center gap-3 rounded-2xl border border-[#e9dec4] bg-white px-3.5 py-2.5 shadow-xs">
                  <span className="text-xs font-black text-slate-500 shrink-0">إلى :</span>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 border border-blue-200 text-lg">
                    {targetWallet?.emoji || '💵'}
                  </span>
                  <div className="min-w-0 flex-1">
                    <select
                      value={transferTargetId}
                      onChange={(e) => setTransferTargetId(e.target.value)}
                      className="w-full bg-transparent text-sm font-black text-slate-800 focus:outline-none"
                    >
                      {wallets
                        .filter((w) => w.id !== transferSourceWallet.id)
                        .map((w) => (
                          <option key={w.id} value={w.id}>
                            {w.name}
                          </option>
                        ))}
                    </select>
                    {targetWallet && (
                      <div className="text-[11px] font-bold text-slate-500 tabular-nums">
                        {computeWalletBalance(targetWallet, expenses).toLocaleString('ar-SY')} ل.س
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* Notes Row */}
            <div className="flex items-center gap-3 border-b-2 border-[#e2d6bc] pb-2">
              <AlignRight className="h-5 w-5 text-slate-400 shrink-0" />
              <input
                type="text"
                value={transferNote}
                onChange={(e) => setTransferNote(e.target.value)}
                placeholder="الملاحظات"
                className="w-full bg-transparent text-sm font-bold text-slate-800 placeholder:text-slate-400 focus:outline-none"
              />
            </div>

            {/* Date & Time Row */}
            <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#e9dec4] bg-white px-3.5 py-2.5 shadow-xs">
              <div className="flex items-center gap-2 text-xs font-black text-slate-700 shrink-0">
                <Calendar className="h-4 w-4 text-[#1553b8]" />
                <span>تاريخ المعاملة</span>
              </div>
              <div className="flex items-center gap-2 text-xs font-bold text-slate-600 tabular-nums">
                <input
                  type="date"
                  value={transferDate}
                  onChange={(e) => setTransferDate(e.target.value)}
                  className="bg-transparent text-xs font-bold text-slate-700 focus:outline-none"
                />
                <span className="text-slate-300">|</span>
                <input
                  type="time"
                  value={transferTime}
                  onChange={(e) => setTransferTime(e.target.value)}
                  className="bg-transparent text-xs font-bold text-slate-700 focus:outline-none"
                />
              </div>
            </div>

            {/* Recurring Toggle Row */}
            <div className="flex items-center justify-between rounded-2xl border border-[#e9dec4] bg-white px-3.5 py-2.5 shadow-xs">
              <span className="text-xs font-black text-slate-700">تكرار المعاملة</span>
              <button
                type="button"
                role="switch"
                aria-checked={transferIsRecurring}
                onClick={() => setTransferIsRecurring((v) => !v)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
                  transferIsRecurring ? 'bg-[#1553b8]' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition duration-200 ${
                    transferIsRecurring ? '-translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Full-Width Confirm Button */}
            <button
              type="button"
              disabled={transferAmount <= 0 || !transferTargetId}
              onClick={() => {
                if (transferAmount > 0 && transferTargetId && onTransferBetweenWallets) {
                  onTransferBetweenWallets(
                    transferSourceWallet.id,
                    transferTargetId,
                    transferAmount,
                    transferNote.trim() || undefined,
                    transferDate,
                    transferTime,
                    transferIsRecurring
                  );
                  setTransferSourceWallet(null);
                }
              }}
              className="toy-btn toy-btn-red w-full py-3 text-sm font-black justify-center disabled:opacity-45"
            >
              تحويل
            </button>
          </div>
        </div>
      )}

      <CalculatorKeypadModal
        isOpen={showTransferKeypad}
        initialValue={transferAmount}
        title="مبلغ التحويل بين المحافظ"
        currencyLabel="ل.س جديدة"
        onConfirm={(val) => setTransferAmount(val)}
        onClose={() => setShowTransferKeypad(false)}
      />

      {/* Move All Transactions Modal */}
      {moveTxSourceWallet && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
          onClick={() => setMoveTxSourceWallet(null)}
        >
          <div
            className="w-full max-w-sm rounded-[26px] border-4 border-white bg-[#fffaf0] p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h4 className="font-display text-base font-black text-[#1553b8]">
                نقل معاملات «{moveTxSourceWallet.name}»
              </h4>
              <button
                type="button"
                onClick={() => setMoveTxSourceWallet(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-100 text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-xs font-bold text-slate-600 leading-relaxed">
              سيتم نقل جميع المعاملات المسجلة في محفظة{' '}
              <b className="text-slate-900">{moveTxSourceWallet.name}</b> إلى المحفظة المختارة أدناه:
            </p>

            <div>
              <label className="text-xs font-black text-slate-600 block mb-1">
                نقل إلى محفظة
              </label>
              <select
                value={moveTxTargetId}
                onChange={(e) => setMoveTxTargetId(e.target.value)}
                className="toy-input"
              >
                {wallets
                  .filter((w) => w.id !== moveTxSourceWallet.id)
                  .map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.emoji || '💵'} {w.name}
                    </option>
                  ))}
              </select>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setMoveTxSourceWallet(null)}
                className="toy-btn toy-btn-secondary flex-1 py-2 text-xs justify-center"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={!moveTxTargetId}
                onClick={() => {
                  if (moveTxTargetId && onMoveWalletTransactions) {
                    onMoveWalletTransactions(moveTxSourceWallet.id, moveTxTargetId);
                    setMoveTxSourceWallet(null);
                  }
                }}
                className="toy-btn toy-btn-green flex-1 py-2 text-xs justify-center disabled:opacity-50"
              >
                تأكيد النقل ✓
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Receipt Photo Preview Modal */}
      {previewPhoto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => setPreviewPhoto(null)}
        >
          <div className="relative max-w-md w-full" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setPreviewPhoto(null)}
              className="absolute -top-3 -left-3 flex h-9 w-9 items-center justify-center rounded-full bg-white text-slate-700 shadow-lg"
            >
              <X className="h-4 w-4" />
            </button>
            <img
              src={previewPhoto}
              alt="صورة الفاتورة"
              className="w-full max-h-[80vh] object-contain rounded-2xl border-4 border-white shadow-2xl bg-white"
            />
          </div>
        </div>
      )}
    </div>
  );
};
