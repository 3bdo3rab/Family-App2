import React, { useMemo, useState } from 'react';
import {
  ExpenseCategoryDef,
  ExpenseKind,
  RecurrenceMode,
  RecurrenceRule
} from '../../types';
import {
  DEFAULT_EXPENSE_CATEGORIES,
  WEEKDAY_NAMES_AR,
  formatRecurrenceLabel
} from './AddTransactionModal';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Pencil,
  Plus,
  Search,
  Trash2,
  X
} from 'lucide-react';

const CATEGORY_EMOJI_OPTIONS = [
  '💵',
  '🏆',
  '🎁',
  '🏷️',
  '💼',
  '🛒',
  '⛽',
  '💡',
  '💊',
  '📚',
  '🏠',
  '🚗',
  '📱',
  '🎉',
  '📦'
];

export function mergeExpenseCategories(
  customCategories: ExpenseCategoryDef[]
): ExpenseCategoryDef[] {
  const overridesById = new Map(customCategories.map((c) => [c.id, c]));
  const defaultIds = new Set(DEFAULT_EXPENSE_CATEGORIES.map((c) => c.id));
  const mergedDefaults = DEFAULT_EXPENSE_CATEGORIES.map(
    (def) => overridesById.get(def.id) || def
  );
  const extraCustom = customCategories.filter((c) => !defaultIds.has(c.id));
  return [...mergedDefaults, ...extraCustom];
}

interface CategoryManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  customCategories: ExpenseCategoryDef[];
  onAddCustomCategory: (cat: Omit<ExpenseCategoryDef, 'id'>) => ExpenseCategoryDef;
  onUpdateCategory: (cat: ExpenseCategoryDef, previousName?: string) => void;
  onDeleteCustomCategory?: (id: string) => void;
}

export const CategoryManagerModal: React.FC<CategoryManagerModalProps> = ({
  isOpen,
  onClose,
  customCategories,
  onAddCustomCategory,
  onUpdateCategory,
  onDeleteCustomCategory
}) => {
  const [activeTab, setActiveTab] = useState<'income' | 'expense' | 'debts'>('income');
  const [search, setSearch] = useState('');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({
    'cat-salary': true
  });

  // Add Main Category OR Subcategory form
  const [showAddForm, setShowAddForm] = useState(false);
  const [isMainCategoryMode, setIsMainCategoryMode] = useState(true);
  const [selectedParentId, setSelectedParentId] = useState<string>('');
  const [newName, setNewName] = useState('');
  const [newEmoji, setNewEmoji] = useState('💵');
  const [newRecMode, setNewRecMode] = useState<'none' | RecurrenceMode>('none');
  const [newRecDay, setNewRecDay] = useState<number>(1);
  const [newRecWeekday, setNewRecWeekday] = useState<number>(1);

  // Edit existing main category
  const [editingCat, setEditingCat] = useState<ExpenseCategoryDef | null>(null);
  const [editName, setEditName] = useState('');
  const [editEmoji, setEditEmoji] = useState('💵');
  const [editSubsText, setEditSubsText] = useState('');
  const [editRecMode, setEditRecMode] = useState<'none' | RecurrenceMode>('none');
  const [editRecDay, setEditRecDay] = useState<number>(1);
  const [editRecWeekday, setEditRecWeekday] = useState<number>(1);

  // Edit single subcategory inline
  const [editingSub, setEditingSub] = useState<{
    cat: ExpenseCategoryDef;
    oldSub: string;
    value: string;
  } | null>(null);

  const allCategories = useMemo(
    () => mergeExpenseCategories(customCategories),
    [customCategories]
  );

  const tabCategories = useMemo(() => {
    return allCategories.filter((c) => {
      if (activeTab === 'income') return c.kind === 'income';
      if (activeTab === 'debts') return c.kind === 'debt_pay' || c.kind === 'debt_receive';
      return c.kind === 'expense';
    });
  }, [allCategories, activeTab]);

  const filteredCategories = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return tabCategories;
    return tabCategories.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.subcategories?.some((s) => s.toLowerCase().includes(q))
    );
  }, [tabCategories, search]);

  if (!isOpen) return null;

  const defaultIds = new Set(DEFAULT_EXPENSE_CATEGORIES.map((c) => c.id));

  const buildRule = (
    mode: 'none' | RecurrenceMode,
    dayOfMonth: number,
    weekday: number
  ): RecurrenceRule | undefined => {
    if (mode === 'none') return undefined;
    return {
      mode,
      dayOfMonth: mode === 'day_of_month' ? dayOfMonth : undefined,
      weekday: mode === 'weekday' ? weekday : undefined
    };
  };

  const openAddPanel = (mainMode: boolean, parentId?: string) => {
    setEditingCat(null);
    setEditingSub(null);
    setIsMainCategoryMode(mainMode);
    setSelectedParentId(parentId || tabCategories[0]?.id || '');
    setNewName('');
    setNewEmoji(activeTab === 'income' ? '💵' : activeTab === 'debts' ? '📤' : '🛒');
    setNewRecMode('none');
    setShowAddForm(true);
  };

  const handleCreate = () => {
    const clean = newName.trim();
    if (!clean) return;

    if (isMainCategoryMode) {
      const targetKind: ExpenseKind =
        activeTab === 'income'
          ? 'income'
          : activeTab === 'debts'
          ? 'debt_pay'
          : 'expense';
      onAddCustomCategory({
        name: clean,
        kind: targetKind,
        emoji: newEmoji,
        color: targetKind === 'income' ? '#16a34a' : '#1f6fe0',
        defaultRecurrence: buildRule(newRecMode, newRecDay, newRecWeekday)
      });
    } else {
      const parent =
        tabCategories.find((c) => c.id === selectedParentId) || tabCategories[0];
      if (!parent) return;
      const existingSubs = parent.subcategories || [];
      if (!existingSubs.includes(clean)) {
        onUpdateCategory({
          ...parent,
          subcategories: [...existingSubs, clean]
        });
      }
      setExpandedIds((prev) => ({ ...prev, [parent.id]: true }));
    }

    setNewName('');
    setShowAddForm(false);
  };

  const startEditCategory = (cat: ExpenseCategoryDef) => {
    setShowAddForm(false);
    setEditingSub(null);
    setEditingCat(cat);
    setEditName(cat.name);
    setEditEmoji(cat.emoji);
    setEditSubsText((cat.subcategories || []).join('، '));
    setEditRecMode(cat.defaultRecurrence?.mode || 'none');
    setEditRecDay(cat.defaultRecurrence?.dayOfMonth || 1);
    setEditRecWeekday(cat.defaultRecurrence?.weekday ?? 1);
  };

  const handleSaveCategoryEdit = () => {
    if (!editingCat) return;
    const clean = editName.trim();
    if (!clean) return;
    const subs = editSubsText
      .split(/[،,\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    onUpdateCategory(
      {
        ...editingCat,
        name: clean,
        emoji: editEmoji,
        subcategories: subs.length > 0 ? subs : undefined,
        defaultRecurrence: buildRule(editRecMode, editRecDay, editRecWeekday)
      },
      editingCat.name
    );
    setEditingCat(null);
  };

  const handleSaveSubcategoryEdit = () => {
    if (!editingSub) return;
    const clean = editingSub.value.trim();
    if (!clean) return;
    const updatedSubs = (editingSub.cat.subcategories || []).map((s) =>
      s === editingSub.oldSub ? clean : s
    );
    onUpdateCategory({
      ...editingSub.cat,
      subcategories: updatedSubs
    });
    setEditingSub(null);
  };

  const handleDeleteSubcategory = (cat: ExpenseCategoryDef, subToRemove: string) => {
    const updatedSubs = (cat.subcategories || []).filter((s) => s !== subToRemove);
    onUpdateCategory({
      ...cat,
      subcategories: updatedSubs.length > 0 ? updatedSubs : undefined
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/55 sm:p-4 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex w-full sm:max-w-lg flex-col h-[90vh] sm:h-[85vh] overflow-hidden rounded-t-[30px] sm:rounded-[30px] border-4 border-white bg-[#fffaf0] shadow-2xl text-right"
      >
        {/* Top Bar */}
        <div className="flex items-center justify-between border-b-2 border-amber-200/80 bg-white px-4 py-3.5 shrink-0">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 border border-amber-200 text-slate-600 hover:text-slate-900"
              aria-label="رجوع"
            >
              <ArrowRight className="h-4 w-4" />
            </button>
            <h3 className="font-display text-base sm:text-lg font-black text-[#1553b8]">
              تعديل الأقسام والبنود
            </h3>
          </div>
          <button
            type="button"
            onClick={() => openAddPanel(true)}
            className="flex items-center gap-1 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-black text-white shadow-xs hover:bg-emerald-600"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>إضافة قسم</span>
          </button>
        </div>

        {/* 3 Tabs: الدخل | المصروف | الديون */}
        <div className="grid grid-cols-3 bg-white border-b-2 border-amber-100 shrink-0">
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
              onClick={() => {
                setActiveTab(tab.id);
                setShowAddForm(false);
                setEditingCat(null);
                setEditingSub(null);
              }}
              className={`py-3 text-xs font-black border-b-3 transition ${
                activeTab === tab.id
                  ? 'border-[#1f6fe0] text-[#1553b8] bg-blue-50/40'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Search */}
        <div className="p-3 bg-white/70 border-b border-amber-100 shrink-0">
          <div className="flex items-center gap-2 rounded-xl border-2 border-[#e9dec4] bg-white px-3 py-2">
            <Search className="h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث في الأقسام والبنود..."
              className="w-full bg-transparent text-xs font-bold text-slate-800 outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2.5 pb-20">
          {/* Add Main Category or Subcategory Panel (Matches user's screenshots!) */}
          {showAddForm && (
            <div className="rounded-2xl border-2 border-emerald-300 bg-emerald-50/80 p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-emerald-900">
                  {isMainCategoryMode ? '✨ إضافة قسم رئيسي جديد' : '🌿 إضافة بند فرعي لقسم رئيسي'}
                </span>
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="text-slate-400 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Switch: إضافة قسم رئيسي */}
              <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-white px-3 py-2">
                <span className="text-xs font-black text-slate-700">إضافة قسم رئيسي</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={isMainCategoryMode}
                  onClick={() => setIsMainCategoryMode((v) => !v)}
                  className={`relative h-6 w-11 rounded-full transition ${
                    isMainCategoryMode ? 'bg-emerald-500' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-all ${
                      isMainCategoryMode ? 'left-0.5' : 'right-0.5'
                    }`}
                  />
                </button>
              </div>

              {/* Parent Selector when adding a Subcategory */}
              {!isMainCategoryMode && (
                <div className="space-y-1">
                  <label className="block text-[11px] font-black text-emerald-900">
                    القسم الرئيسي
                  </label>
                  <select
                    value={selectedParentId}
                    onChange={(e) => setSelectedParentId(e.target.value)}
                    className="w-full rounded-xl border border-emerald-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 outline-none"
                  >
                    {tabCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.emoji} {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder={isMainCategoryMode ? 'إسم القسم الرئيسي...' : 'إسم البند الفرعي (مثلاً: راتب شهري، إضافي)...'}
                className="w-full rounded-xl border border-emerald-300 bg-white px-3 py-2 text-xs font-bold outline-none focus:border-emerald-500"
              />

              {isMainCategoryMode && (
                <>
                  <div className="space-y-1">
                    <label className="block text-[11px] font-black text-emerald-900">
                      التكرار الافتراضي للقسم (اختياري)
                    </label>
                    <select
                      value={newRecMode}
                      onChange={(e) =>
                        setNewRecMode(e.target.value as 'none' | RecurrenceMode)
                      }
                      className="w-full rounded-xl border border-emerald-300 bg-white px-3 py-2 text-xs font-bold outline-none"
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
                    {newRecMode === 'day_of_month' && (
                      <select
                        value={newRecDay}
                        onChange={(e) => setNewRecDay(Number(e.target.value))}
                        className="w-full rounded-xl border border-emerald-300 bg-white px-3 py-1.5 text-xs font-bold outline-none"
                      >
                        {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                          <option key={d} value={d}>
                            كل {d} من الشهر
                          </option>
                        ))}
                      </select>
                    )}
                    {newRecMode === 'weekday' && (
                      <select
                        value={newRecWeekday}
                        onChange={(e) => setNewRecWeekday(Number(e.target.value))}
                        className="w-full rounded-xl border border-emerald-300 bg-white px-3 py-1.5 text-xs font-bold outline-none"
                      >
                        {WEEKDAY_NAMES_AR.map((dayLabel, idx) => (
                          <option key={dayLabel} value={idx}>
                            كل يوم {dayLabel}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {CATEGORY_EMOJI_OPTIONS.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => setNewEmoji(em)}
                        className={`flex h-8 w-8 items-center justify-center rounded-lg border text-base ${
                          newEmoji === em
                            ? 'border-emerald-600 bg-white scale-110 shadow-xs'
                            : 'border-emerald-200 bg-white/70'
                        }`}
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                </>
              )}

              <button
                type="button"
                onClick={handleCreate}
                className="w-full rounded-xl bg-emerald-600 py-2.5 text-xs font-black text-white shadow-xs hover:bg-emerald-700"
              >
                {isMainCategoryMode ? 'إضافة قسم رئيسي' : 'إضافة بند فرعي'}
              </button>
            </div>
          )}

          {/* Edit Main Category Panel */}
          {editingCat && (
            <div className="rounded-2xl border-2 border-blue-300 bg-blue-50/80 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-[#1553b8]">
                  ✏️ تعديل القسم: {editingCat.name}
                </span>
                <button
                  type="button"
                  onClick={() => setEditingCat(null)}
                  className="text-slate-400 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                placeholder="اسم القسم..."
                className="w-full rounded-xl border border-blue-200 bg-white px-3 py-2 text-xs font-bold outline-none focus:border-[#1f6fe0]"
              />

              <div className="space-y-1">
                <label className="block text-[11px] font-black text-slate-600">
                  التكرار الافتراضي للقسم
                </label>
                <select
                  value={editRecMode}
                  onChange={(e) =>
                    setEditRecMode(e.target.value as 'none' | RecurrenceMode)
                  }
                  className="w-full rounded-xl border border-blue-200 bg-white px-3 py-2 text-xs font-bold outline-none"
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
                {editRecMode === 'day_of_month' && (
                  <select
                    value={editRecDay}
                    onChange={(e) => setEditRecDay(Number(e.target.value))}
                    className="w-full rounded-xl border border-blue-200 bg-white px-3 py-1.5 text-xs font-bold outline-none"
                  >
                    {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                      <option key={d} value={d}>
                        كل {d} من الشهر
                      </option>
                    ))}
                  </select>
                )}
                {editRecMode === 'weekday' && (
                  <select
                    value={editRecWeekday}
                    onChange={(e) => setEditRecWeekday(Number(e.target.value))}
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
                  البنود الفرعية (افصل بفاصلة أو سطر جديد)
                </label>
                <input
                  type="text"
                  value={editSubsText}
                  onChange={(e) => setEditSubsText(e.target.value)}
                  placeholder="مثلاً: راتب شهري، عمل إضافي"
                  className="w-full rounded-xl border border-blue-200 bg-white px-3 py-2 text-xs font-bold outline-none"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {CATEGORY_EMOJI_OPTIONS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setEditEmoji(em)}
                    className={`flex h-8 w-8 items-center justify-center rounded-lg border text-base ${
                      editEmoji === em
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
                  onClick={() => setEditingCat(null)}
                  className="flex-1 rounded-xl border border-slate-300 bg-white py-2 text-xs font-black text-slate-600"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  onClick={handleSaveCategoryEdit}
                  className="flex-1 rounded-xl bg-[#1f6fe0] py-2 text-xs font-black text-white shadow-xs"
                >
                  حفظ التعديل ✓
                </button>
              </div>
            </div>
          )}

          {/* Edit Single Subcategory Inline */}
          {editingSub && (
            <div className="rounded-2xl border-2 border-teal-300 bg-teal-50/80 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-teal-900">
                  تعديل بند فرعي في «{editingSub.cat.name}»
                </span>
                <button
                  type="button"
                  onClick={() => setEditingSub(null)}
                  className="text-slate-400 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={editingSub.value}
                  onChange={(e) =>
                    setEditingSub((prev) => (prev ? { ...prev, value: e.target.value } : null))
                  }
                  className="flex-1 rounded-xl border border-teal-300 bg-white px-3 py-2 text-xs font-bold outline-none"
                />
                <button
                  type="button"
                  onClick={handleSaveSubcategoryEdit}
                  className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-black text-white"
                >
                  حفظ
                </button>
              </div>
            </div>
          )}

          {/* Categories & Subcategories List */}
          {filteredCategories.map((cat) => {
            const subs = cat.subcategories || [];
            const isExpanded = expandedIds[cat.id] ?? true;
            const isCustom = !defaultIds.has(cat.id);

            return (
              <div
                key={cat.id}
                className="rounded-2xl border border-amber-200/80 bg-white overflow-hidden shadow-2xs"
              >
                <div className="flex items-center justify-between gap-2 px-3.5 py-3">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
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
                      {subs.length > 0 && (
                        <div className="text-[10px] font-bold text-slate-400">
                          {subs.length} بنود فرعية
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openAddPanel(false, cat.id)}
                      className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-2 py-1 text-[10px] font-black text-emerald-700 hover:bg-emerald-100"
                      title="إضافة بند فرعي"
                    >
                      + فرعي
                    </button>
                    <button
                      type="button"
                      onClick={() => startEditCategory(cat)}
                      className="flex h-8 w-8 items-center justify-center rounded-xl border border-amber-200 bg-amber-50/60 text-slate-600 hover:text-[#1f6fe0]"
                      title="تعديل القسم"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    {isCustom && onDeleteCustomCategory && (
                      <button
                        type="button"
                        onClick={() => onDeleteCustomCategory(cat.id)}
                        className="flex h-8 w-8 items-center justify-center rounded-xl border border-rose-200 bg-rose-50/60 text-rose-500 hover:bg-rose-100"
                        title="حذف القسم"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {subs.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedIds((prev) => ({ ...prev, [cat.id]: !isExpanded }))
                        }
                        className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-400 hover:text-slate-700"
                      >
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                      </button>
                    )}
                  </div>
                </div>

                {/* Subcategories */}
                {subs.length > 0 && isExpanded && (
                  <div className="border-t border-amber-100 bg-slate-50/60 px-4 py-1.5 space-y-1">
                    {subs.map((sub) => (
                      <div
                        key={sub}
                        className="flex items-center justify-between gap-2 rounded-xl px-2 py-1.5 hover:bg-white transition"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="h-3 w-3 rounded-full bg-teal-400 shrink-0" />
                          <span className="text-xs font-bold text-slate-700 truncate">{sub}</span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setEditingSub({ cat, oldSub: sub, value: sub })
                            }
                            className="p-1 text-slate-400 hover:text-[#1f6fe0]"
                            title="تعديل البند الفرعي"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSubcategory(cat, sub)}
                            className="p-1 text-slate-300 hover:text-rose-500"
                            title="حذف البند الفرعي"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Floating Green "+" Button */}
        <button
          type="button"
          onClick={() => openAddPanel(true)}
          aria-label="إضافة قسم رئيسي أو فرعي"
          className="absolute bottom-5 left-5 flex h-13 w-13 items-center justify-center rounded-full border-3 border-white bg-emerald-500 text-white shadow-lg hover:bg-emerald-600 active:scale-95 transition"
        >
          <Plus className="h-6 w-6 stroke-[2.5]" />
        </button>
      </div>
    </div>
  );
};
