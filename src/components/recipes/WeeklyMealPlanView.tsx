import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Clock,
  Dices,
  Eye,
  Pencil,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
  Users,
  UtensilsCrossed,
  X
} from 'lucide-react';
import {
  MealPlanEntry,
  RecipeItem,
  WeekDayKey,
  WeeklyMealPlan
} from '../../types';
import {
  SYRIAN_FAMOUS_RECIPES,
  SYRIAN_RECIPE_CATEGORIES,
  SyrianRecipeCategory,
  SyrianRecipeSuggestion
} from '../../data/syrianRecipes';
import {
  getRecipeStockStats,
  normalizeIngredientKey
} from '../../utils/recipeUtils';
import { convertDigits, useDisplayPrefs } from '../../utils/formatPrefs';

interface WeeklyMealPlanViewProps {
  recipes: RecipeItem[];
  weeklyMealPlan: WeeklyMealPlan;
  onSetDayMeal: (day: WeekDayKey, entry: MealPlanEntry) => void;
  onToggleDayCooked: (day: WeekDayKey) => void;
  onClearDayMeal: (day: WeekDayKey) => void;
  onClearAllWeek: () => void;
  onAutoFillWeek: () => void;
  onAddWeekMissingToShopping: () => void;
  onViewRecipe: (recipe: RecipeItem) => void;
  onEditRecipe: (recipe: RecipeItem) => void;
  onSaveSyrianToMine: (dish: SyrianRecipeSuggestion, dayKey?: WeekDayKey) => RecipeItem;
  onEditSyrianRecipe: (dish: SyrianRecipeSuggestion, dayKey?: WeekDayKey) => void;
  onAddSyrianToShopping: (dish: SyrianRecipeSuggestion) => void;
}

export const WEEK_DAYS: Array<{ key: WeekDayKey; label: string; jsDay: number }> = [
  { key: 'sat', label: 'السبت', jsDay: 6 },
  { key: 'sun', label: 'الأحد', jsDay: 0 },
  { key: 'mon', label: 'الإثنين', jsDay: 1 },
  { key: 'tue', label: 'الثلاثاء', jsDay: 2 },
  { key: 'wed', label: 'الأربعاء', jsDay: 3 },
  { key: 'thu', label: 'الخميس', jsDay: 4 },
  { key: 'fri', label: 'الجمعة', jsDay: 5 }
];

export function computeWeeklyMissingIngredientsCount(
  weeklyMealPlan: WeeklyMealPlan,
  recipes: RecipeItem[]
): number {
  const uniqueMissing = new Set<string>();

  for (const day of WEEK_DAYS) {
    const entry = weeklyMealPlan[day.key];
    if (!entry || entry.cooked) continue;

    if (entry.source === 'mine' && entry.recipeId) {
      const rec = recipes.find((r) => r.id === entry.recipeId);
      if (rec) {
        const stats = getRecipeStockStats(rec);
        stats.missing.forEach((ing) => uniqueMissing.add(normalizeIngredientKey(ing).toLowerCase()));
      }
    } else if (entry.source === 'syrian' && entry.recipeId) {
      const dish = SYRIAN_FAMOUS_RECIPES.find((d) => d.id === entry.recipeId);
      if (dish) {
        dish.ingredients.forEach((ing) =>
          uniqueMissing.add(normalizeIngredientKey(ing.name).toLowerCase())
        );
      }
    }
  }

  return uniqueMissing.size;
}

export const WeeklyMealPlanView: React.FC<WeeklyMealPlanViewProps> = ({
  recipes,
  weeklyMealPlan,
  onSetDayMeal,
  onToggleDayCooked,
  onClearDayMeal,
  onClearAllWeek,
  onAutoFillWeek,
  onAddWeekMissingToShopping,
  onViewRecipe,
  onSaveSyrianToMine,
  onEditSyrianRecipe,
  onAddSyrianToShopping
}) => {
  const { numeralStyle } = useDisplayPrefs();
  const todayJsDay = new Date().getDay();

  // Day Picker Modal State
  const [pickingDay, setPickingDay] = useState<WeekDayKey | null>(null);
  const [pickerTab, setPickerTab] = useState<'mine' | 'syrian' | 'custom'>('mine');
  const [pickerCategory, setPickerCategory] = useState<'all' | SyrianRecipeCategory>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  const [customNote, setCustomNote] = useState('');

  // Syrian Dish Detail Modal State (for opening Syrian/auto-filled meals right from the weekly plan)
  const [viewingSyrian, setViewingSyrian] = useState<{
    dish: SyrianRecipeSuggestion;
    dayKey: WeekDayKey;
  } | null>(null);

  const plannedCount = useMemo(
    () => WEEK_DAYS.filter((d) => Boolean(weeklyMealPlan[d.key])).length,
    [weeklyMealPlan]
  );

  const missingCount = useMemo(
    () => computeWeeklyMissingIngredientsCount(weeklyMealPlan, recipes),
    [weeklyMealPlan, recipes]
  );

  const filteredMyRecipes = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return recipes;
    return recipes.filter((r) => r.name.toLowerCase().includes(q));
  }, [recipes, searchTerm]);

  const filteredSyrian = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return SYRIAN_FAMOUS_RECIPES.filter((d) => {
      if (pickerCategory !== 'all' && d.category !== pickerCategory) return false;
      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q) ||
        d.cityTag.toLowerCase().includes(q)
      );
    });
  }, [searchTerm, pickerCategory]);

  const openPickerForDay = (day: WeekDayKey, preferredTab?: 'mine' | 'syrian' | 'custom') => {
    const existing = weeklyMealPlan[day];
    setPickingDay(day);
    setSearchTerm('');
    setPickerCategory('all');
    setCustomTitle(existing?.source === 'custom' ? existing.title : '');
    setCustomNote(existing?.note || '');
    if (preferredTab) {
      setPickerTab(preferredTab);
    } else if (existing?.source === 'custom') {
      setPickerTab('custom');
    } else {
      setPickerTab(recipes.length > 0 ? 'mine' : 'syrian');
    }
  };

  const handleOpenDayMealCard = (dayKey: WeekDayKey, entry: MealPlanEntry) => {
    // 1. Direct linked saved recipe
    if (entry.source === 'mine' && entry.recipeId) {
      const directRec = recipes.find((r) => r.id === entry.recipeId);
      if (directRec) {
        onViewRecipe(directRec);
        return;
      }
    }

    // 2. Check if already saved in "طبخاتي" by normalized name
    const matchedSaved = recipes.find(
      (r) => r.name.trim().toLowerCase() === entry.title.trim().toLowerCase()
    );
    if (matchedSaved) {
      onViewRecipe(matchedSaved);
      return;
    }

    // 3. Look up in Syrian archive (by ID or name)
    const matchedSyrian =
      (entry.recipeId
        ? SYRIAN_FAMOUS_RECIPES.find((d) => d.id === entry.recipeId)
        : undefined) ||
      SYRIAN_FAMOUS_RECIPES.find(
        (d) => d.name.trim().toLowerCase() === entry.title.trim().toLowerCase()
      );

    if (matchedSyrian) {
      setViewingSyrian({ dish: matchedSyrian, dayKey });
      return;
    }

    // 4. Custom meal -> open picker directly on custom tab for editing
    openPickerForDay(dayKey, 'custom');
  };

  const handleSelectCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pickingDay || !customTitle.trim()) return;
    onSetDayMeal(pickingDay, {
      source: 'custom',
      title: customTitle.trim(),
      emoji: '🍽️',
      note: customNote.trim() || undefined,
      cooked: false
    });
    setPickingDay(null);
  };

  const pickingDayLabel = WEEK_DAYS.find((d) => d.key === pickingDay)?.label || '';

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Compact Weekly Action Bar */}
      <div className="rounded-[24px] border-3 border-white bg-[#fffaf0] p-3.5 shadow-[0_0_0_1px_#e9dec4,0_8px_18px_rgba(120,95,40,0.09)] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-black text-[#1553b8]">
              خطة الغداء لهذا الأسبوع ({convertDigits(`${plannedCount}/7`, numeralStyle)})
            </h3>
            <p className="text-[11px] font-bold text-slate-500">
              اضغط على أي طبخة لفتح بطاقتها، تعديلها، حفظها بدفترك، أو إضافة مكوناتها للتسوق
            </p>
          </div>
          {plannedCount > 0 && (
            <button
              type="button"
              onClick={onClearAllWeek}
              className="text-[11px] font-black text-rose-600 hover:underline"
            >
              تفريغ الجدول
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onAddWeekMissingToShopping}
            disabled={plannedCount === 0}
            className={`toy-btn toy-btn-green flex-1 justify-center py-2 text-xs ${
              plannedCount === 0 ? 'opacity-50 pointer-events-none' : ''
            }`}
          >
            <ShoppingCart className="h-4 w-4" />
            <span>
              {missingCount > 0
                ? `أضف نواقص الأسبوع للتسوق (${convertDigits(missingCount, numeralStyle)})`
                : 'أضف نواقص الأسبوع للتسوق'}
            </span>
          </button>

          <button
            type="button"
            onClick={onAutoFillWeek}
            className="toy-btn toy-btn-blue py-2 px-3 text-xs"
            title="تعبئة الأيام الفارغة تلقائياً بطبخات سورية ومن طبخاتك"
          >
            <Dices className="h-4 w-4" />
            <span>عبّي الأسبوع تلقائياً</span>
          </button>
        </div>
      </div>

      {/* 7-Day Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {WEEK_DAYS.map((day) => {
          const entry = weeklyMealPlan[day.key];
          const isToday = day.jsDay === todayJsDay;
          const linkedRecipe = entry
            ? (entry.source === 'mine' && entry.recipeId
                ? recipes.find((r) => r.id === entry.recipeId)
                : undefined) ||
              recipes.find((r) => r.name.trim().toLowerCase() === entry.title.trim().toLowerCase())
            : undefined;
          const linkedSyrian =
            entry && !linkedRecipe
              ? (entry.recipeId
                  ? SYRIAN_FAMOUS_RECIPES.find((d) => d.id === entry.recipeId)
                  : undefined) ||
                SYRIAN_FAMOUS_RECIPES.find(
                  (d) => d.name.trim().toLowerCase() === entry.title.trim().toLowerCase()
                )
              : undefined;
          const stockStats = linkedRecipe ? getRecipeStockStats(linkedRecipe) : null;
          const hasRichCard = Boolean(linkedRecipe || linkedSyrian);

          return (
            <div
              key={day.key}
              className={`rounded-2xl border-2 p-3 transition ${
                entry?.cooked
                  ? 'border-emerald-200 bg-emerald-50/55'
                  : isToday
                  ? 'border-[#1f6fe0] bg-blue-50/45 shadow-xs'
                  : 'border-amber-200/80 bg-white'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                {/* Day Pill & Title */}
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <div
                    className={`flex h-10 w-14 shrink-0 flex-col items-center justify-center rounded-xl text-xs font-black ${
                      isToday
                        ? 'bg-[#1f6fe0] text-white shadow-xs'
                        : 'bg-amber-100/80 text-amber-950'
                    }`}
                  >
                    <span>{day.label}</span>
                    {isToday && <span className="text-[9px] font-bold text-blue-100">اليوم</span>}
                  </div>

                  {entry ? (
                    <button
                      type="button"
                      onClick={() => handleOpenDayMealCard(day.key, entry)}
                      className="min-w-0 flex-1 text-right group cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="text-base shrink-0">{entry.emoji || '🍲'}</span>
                        <span
                          className={`text-sm font-black truncate group-hover:text-[#1f6fe0] transition ${
                            entry.cooked
                              ? 'line-through text-emerald-900/75'
                              : 'text-slate-800'
                          }`}
                        >
                          {entry.title}
                        </span>
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                        {entry.source === 'syrian' && !linkedRecipe && (
                          <span className="rounded-md bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-emerald-800">
                            سورية 🇸🇾
                          </span>
                        )}
                        {linkedSyrian && (
                          <span className="rounded-md bg-blue-50 border border-blue-200/80 px-1.5 py-0.5 text-[#1553b8]">
                            {convertDigits(linkedSyrian.ingredients.length, numeralStyle)} مكونات
                          </span>
                        )}
                        {stockStats && (
                          <span
                            className={`rounded-md px-1.5 py-0.5 ${
                              stockStats.missingCount === 0
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-900'
                            }`}
                          >
                            {stockStats.missingCount === 0
                              ? 'مكوناتها بالبيت 🏠'
                              : `نواقص: ${convertDigits(stockStats.missingCount, numeralStyle)}`}
                          </span>
                        )}
                        {entry.note && (
                          <span className="text-slate-400 truncate max-w-[140px]">
                            · {entry.note}
                          </span>
                        )}
                      </div>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openPickerForDay(day.key)}
                      className="flex flex-1 items-center gap-1.5 rounded-xl border border-dashed border-amber-300 bg-amber-50/40 px-3 py-2 text-xs font-bold text-slate-500 hover:border-blue-400 hover:bg-blue-50/50 hover:text-[#1553b8] transition"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>اختر طبخة يوم {day.label}...</span>
                    </button>
                  )}
                </div>

                {/* Day Controls */}
                {entry && (
                  <div className="flex items-center gap-1 shrink-0">
                    {hasRichCard && (
                      <button
                        type="button"
                        onClick={() => handleOpenDayMealCard(day.key, entry)}
                        title="فتح بطاقة الطبخة"
                        className="flex h-8 w-8 items-center justify-center rounded-xl border border-blue-200 bg-blue-50/80 text-[#1553b8] hover:bg-blue-100 transition active:scale-95"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onToggleDayCooked(day.key)}
                      title={entry.cooked ? 'إلغاء علامة انطبخت' : 'تحديد أنها انطبخت'}
                      className={`flex h-8 w-8 items-center justify-center rounded-xl border transition active:scale-95 ${
                        entry.cooked
                          ? 'border-emerald-500 bg-emerald-500 text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-400 hover:border-emerald-400 hover:text-emerald-600'
                      }`}
                    >
                      <Check className="h-4 w-4 stroke-[2.8]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openPickerForDay(day.key)}
                      title="تغيير الطبخة"
                      className="flex h-8 w-8 items-center justify-center rounded-xl border border-amber-200 bg-amber-50/70 text-slate-600 hover:bg-blue-50 hover:text-[#1553b8] transition"
                    >
                      <UtensilsCrossed className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onClearDayMeal(day.key)}
                      title="مسح اليوم"
                      className="flex h-8 w-8 items-center justify-center rounded-xl border border-rose-200 bg-rose-50/70 text-rose-600 hover:bg-rose-100 transition"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Syrian Archive Dish Detail Modal (Opened from Weekly Meal Plan) */}
      {viewingSyrian && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-3.5 backdrop-blur-xs animate-fade-in"
          onClick={() => setViewingSyrian(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-[28px] border-4 border-white bg-[#fffdf8] p-5 shadow-2xl text-right space-y-4"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-2 border-b border-amber-200/80 pb-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-100 to-orange-100 border border-amber-200 text-2xl">
                  {viewingSyrian.dish.emoji}
                </div>
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-black text-emerald-800">
                    🇸🇾 أرشيف الأكلات · {viewingSyrian.dish.cityTag}
                  </span>
                  <h3 className="font-display text-lg font-black text-slate-800 mt-0.5">
                    {viewingSyrian.dish.name}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewingSyrian(null)}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-100 text-slate-700 hover:bg-amber-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Meta Chips */}
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-600">
              <span className="inline-flex items-center gap-1 rounded-xl bg-amber-50 border border-amber-200/80 px-2.5 py-1">
                <Clock className="h-3.5 w-3.5 text-amber-600" />
                {convertDigits(viewingSyrian.dish.prepTime, numeralStyle)}
              </span>
              <span className="inline-flex items-center gap-1 rounded-xl bg-blue-50 border border-blue-200/80 px-2.5 py-1">
                <Users className="h-3.5 w-3.5 text-blue-600" />
                {convertDigits(viewingSyrian.dish.servings, numeralStyle)} أشخاص
              </span>
              <span className="rounded-xl bg-slate-100 px-2.5 py-1 font-black text-slate-700">
                {viewingSyrian.dish.category}
              </span>
            </div>

            {/* Ingredients List */}
            <div className="rounded-2xl border border-amber-200/80 bg-[#fffaf0] p-3 space-y-2">
              <h4 className="text-xs font-black text-[#1553b8]">
                المكونات ({convertDigits(viewingSyrian.dish.ingredients.length, numeralStyle)})
              </h4>
              <div className="space-y-1.5">
                {viewingSyrian.dish.ingredients.map((ing) => (
                  <div
                    key={ing.name}
                    className="flex items-center justify-between gap-2 rounded-xl border border-amber-200/60 bg-white px-3 py-1.5 text-xs"
                  >
                    <span className="font-bold text-slate-800">{ing.name}</span>
                    {ing.quantity && (
                      <span className="shrink-0 rounded-lg bg-blue-50 border border-blue-200/70 px-2 py-0.5 text-[11px] font-black text-[#1553b8] tabular-nums">
                        {convertDigits(ing.quantity, numeralStyle)}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Steps */}
            <div className="rounded-2xl border border-amber-200/80 bg-white p-3 space-y-1.5">
              <h4 className="text-xs font-black text-[#1553b8]">طريقة التحضير</h4>
              <p className="text-xs font-semibold leading-relaxed text-slate-700 whitespace-pre-line">
                {convertDigits(viewingSyrian.dish.steps, numeralStyle)}
              </p>
            </div>

            {/* Actions */}
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => onAddSyrianToShopping(viewingSyrian.dish)}
                className="toy-btn toy-btn-green w-full justify-center py-2.5 text-xs"
              >
                <ShoppingCart className="h-4 w-4" />
                <span>أضف المكونات لقائمة التسوق</span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = viewingSyrian;
                    setViewingSyrian(null);
                    onEditSyrianRecipe(target.dish, target.dayKey);
                  }}
                  className="toy-btn toy-btn-orange justify-center py-2 text-xs"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>تعديل وحفظ بدفتري</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const target = viewingSyrian;
                    onSaveSyrianToMine(target.dish, target.dayKey);
                    setViewingSyrian(null);
                  }}
                  className="toy-btn toy-btn-blue justify-center py-2 text-xs"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>أضفها لطبخاتي</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Day Meal Picker Modal */}
      {pickingDay && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-3.5 backdrop-blur-xs animate-fade-in"
          onClick={() => setPickingDay(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88vh] w-full max-w-md flex flex-col rounded-[28px] border-4 border-white bg-[#fffdf8] p-4 shadow-2xl text-right space-y-3"
          >
            <div className="flex items-center justify-between border-b border-amber-200/80 pb-2.5">
              <div>
                <h3 className="font-display text-base font-black text-[#1553b8]">
                  طبخة يوم {pickingDayLabel} 🍲
                </h3>
                <p className="text-[11px] font-bold text-slate-500">
                  اختر من طبخاتك أو أرشيف الأكلات أو اكتب اسماً حراً
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPickingDay(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-100 text-slate-700 hover:bg-amber-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* 3 Tabs */}
            <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-amber-200/80 bg-white p-1">
              {(
                [
                  { id: 'mine', label: `طبخاتي (${convertDigits(recipes.length, numeralStyle)})` },
                  { id: 'syrian', label: 'الأرشيف 🇸🇾' },
                  { id: 'custom', label: 'اسم حر ✍️' }
                ] as Array<{ id: 'mine' | 'syrian' | 'custom'; label: string }>
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPickerTab(tab.id)}
                  className={`rounded-xl py-1.5 text-xs font-black transition ${
                    pickerTab === tab.id
                      ? 'bg-[#1f6fe0] text-white shadow-xs'
                      : 'text-slate-600 hover:bg-amber-50'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {pickerTab !== 'custom' && (
              <div className="relative">
                <Search className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="ابحث عن طبخة، مقبلات، حلويات أو عصير..."
                  className="w-full rounded-xl border-2 border-amber-200 bg-white py-2 pr-9 pl-3 text-xs font-bold text-slate-800 focus:border-blue-500 focus:outline-none"
                />
              </div>
            )}

            {/* Category filter chips for Syrian Archive */}
            {pickerTab === 'syrian' && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                <button
                  type="button"
                  onClick={() => setPickerCategory('all')}
                  className={`shrink-0 rounded-xl border px-2.5 py-1 text-[11px] font-black transition ${
                    pickerCategory === 'all'
                      ? 'border-[#1f6fe0] bg-[#1f6fe0] text-white'
                      : 'border-amber-200 bg-white text-slate-600 hover:bg-amber-50'
                  }`}
                >
                  الكل
                </button>
                {SYRIAN_RECIPE_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setPickerCategory(cat.id)}
                    className={`shrink-0 rounded-xl border px-2.5 py-1 text-[11px] font-black transition ${
                      pickerCategory === cat.id
                        ? 'border-[#1f6fe0] bg-[#1f6fe0] text-white'
                        : 'border-amber-200 bg-white text-slate-600 hover:bg-amber-50'
                    }`}
                  >
                    {cat.emoji} {cat.label}
                  </button>
                ))}
              </div>
            )}

            <div className="flex-1 overflow-y-auto space-y-1.5 max-h-[44vh] pl-0.5">
              {pickerTab === 'mine' &&
                (filteredMyRecipes.length === 0 ? (
                  <div className="py-8 text-center text-xs font-bold text-slate-500 space-y-2">
                    <p>لا توجد طبخات محفوظة مطابقة.</p>
                    <button
                      type="button"
                      onClick={() => setPickerTab('syrian')}
                      className="text-[#1f6fe0] font-black hover:underline"
                    >
                      تصفّح أرشيف الأكلات السورية 🇸🇾 ←
                    </button>
                  </div>
                ) : (
                  filteredMyRecipes.map((rec) => {
                    const stats = getRecipeStockStats(rec);
                    return (
                      <button
                        key={rec.id}
                        type="button"
                        onClick={() => {
                          onSetDayMeal(pickingDay, {
                            recipeId: rec.id,
                            source: 'mine',
                            title: rec.name,
                            emoji: '🍲',
                            cooked: false
                          });
                          setPickingDay(null);
                        }}
                        className="w-full flex items-center justify-between gap-2 rounded-xl border border-amber-200/80 bg-white px-3 py-2.5 text-right hover:border-blue-400 hover:bg-blue-50/40 transition"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-black text-slate-800 truncate">
                            🍲 {rec.name}
                          </div>
                          {stats.total > 0 && (
                            <div className="text-[10px] font-bold text-slate-500">
                              {stats.missingCount === 0
                                ? 'كل مكوناتها متوفرة بالبيت 🏠'
                                : `ينقصها ${convertDigits(stats.missingCount, numeralStyle)} مكونات`}
                            </div>
                          )}
                        </div>
                        <span className="shrink-0 rounded-lg bg-blue-50 px-2 py-1 text-[10px] font-black text-[#1553b8]">
                          اختيار
                        </span>
                      </button>
                    );
                  })
                ))}

              {pickerTab === 'syrian' &&
                (filteredSyrian.length === 0 ? (
                  <div className="py-8 text-center text-xs font-bold text-slate-500">
                    لا توجد نتائج مطابقة للبحث.
                  </div>
                ) : (
                  filteredSyrian.map((dish) => (
                    <button
                      key={dish.id}
                      type="button"
                      onClick={() => {
                        onSetDayMeal(pickingDay, {
                          recipeId: dish.id,
                          source: 'syrian',
                          title: dish.name,
                          emoji: dish.emoji,
                          cooked: false
                        });
                        setPickingDay(null);
                      }}
                      className="w-full flex items-center justify-between gap-2 rounded-xl border border-amber-200/80 bg-white px-3 py-2.5 text-right hover:border-emerald-400 hover:bg-emerald-50/40 transition"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-black text-slate-800 truncate">
                          {dish.emoji} {dish.name}
                        </div>
                        <div className="text-[10px] font-bold text-slate-500">
                          {dish.cityTag} · {dish.category} ·{' '}
                          {convertDigits(dish.ingredients.length, numeralStyle)} مكونات
                        </div>
                      </div>
                      <span className="shrink-0 rounded-lg bg-emerald-50 px-2 py-1 text-[10px] font-black text-emerald-800">
                        اختيار
                      </span>
                    </button>
                  ))
                ))}

              {pickerTab === 'custom' && (
                <form onSubmit={handleSelectCustom} className="space-y-3 pt-1">
                  <div>
                    <label className="block text-xs font-black text-slate-700 mb-1">
                      اسم الطبخة أو الوجبة
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={60}
                      value={customTitle}
                      onChange={(e) => setCustomTitle(e.target.value)}
                      placeholder="مثلاً: نواشف ومقالي، مشاوي، شاورما بيتية..."
                      className="w-full rounded-xl border-2 border-amber-200 bg-white px-3 py-2 text-xs font-bold text-slate-800 focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-black text-slate-700 mb-1">
                      ملاحظة جانبية (اختياري)
                    </label>
                    <input
                      type="text"
                      maxLength={80}
                      value={customNote}
                      onChange={(e) => setCustomNote(e.target.value)}
                      placeholder="مثلاً: مع فتوش ولبن عيران"
                      className="w-full rounded-xl border-2 border-amber-200 bg-white px-3 py-2 text-xs font-bold text-slate-800 focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <button type="submit" className="toy-btn toy-btn-green w-full justify-center py-2 text-xs">
                    تثبيت ليوم {pickingDayLabel} ✓
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
