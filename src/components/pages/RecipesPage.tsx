import React, { useMemo, useRef, useState } from 'react';
import { MealPlanEntry, RecipeItem, WeekDayKey, WeeklyMealPlan } from '../../types';
import {
  UtensilsCrossed,
  Plus,
  Clock,
  Users,
  ShoppingCart,
  Camera,
  Trash2,
  Pencil,
  Home,
  Check,
  Dices,
  Sparkles,
  BookOpen,
  CalendarDays,
  Search,
  Library,
  X
} from 'lucide-react';
import {
  getIngredientQuantity,
  getRecipeStockStats,
  isIngredientAvailable,
  parseRecipeIngredients
} from '../../utils/recipeUtils';
import { convertDigits, useDisplayPrefs } from '../../utils/formatPrefs';
import { compressImageFile } from '../../utils/imageUtils';
import { QuantityPickerModal } from '../common/QuantityPickerModal';
import {
  MAIN_DISH_CATEGORIES,
  SYRIAN_FAMOUS_RECIPES,
  SYRIAN_RECIPE_CATEGORIES,
  SyrianRecipeCategory,
  SyrianRecipeSuggestion
} from '../../data/syrianRecipes';
import { WeeklyMealPlanView, WEEK_DAYS } from '../recipes/WeeklyMealPlanView';

interface RecipesPageProps {
  recipes: RecipeItem[];
  weeklyMealPlan: WeeklyMealPlan;
  onSetDayMeal: (day: WeekDayKey, entry: MealPlanEntry) => void;
  onToggleDayCooked: (day: WeekDayKey) => void;
  onClearDayMeal: (day: WeekDayKey) => void;
  onClearAllWeek: () => void;
  onAutoFillWeek: () => void;
  onAddWeekMissingToShopping: () => void;
  onOpenAddRecipe: () => void;
  onEditRecipe: (recipe: RecipeItem) => void;
  onViewRecipe: (recipe: RecipeItem) => void;
  onToggleIngredientAvailable: (recipeId: string, ingredient: string) => void;
  onUpdateIngredientQuantity: (recipeId: string, ingredient: string, quantity?: string) => void;
  onAddIngredientsToShopping: (recipe: RecipeItem) => void;
  onAddSuggestedRecipe?: (suggestion: SyrianRecipeSuggestion) => void;
  onSaveSyrianToMine: (dish: SyrianRecipeSuggestion, dayKey?: WeekDayKey) => RecipeItem;
  onEditSyrianRecipe: (dish: SyrianRecipeSuggestion, dayKey?: WeekDayKey) => void;
  onAddSyrianToShopping: (dish: SyrianRecipeSuggestion) => void;
  onUpdateRecipePhoto?: (recipeId: string, photoDataUrl?: string) => void;
}

type SuggestSource = 'all' | 'syrian' | 'mine';
type SuggestGroup = 'all' | 'mains' | 'مقبلات وسلطات' | 'حلويات' | 'كوكتيلات وعصائر';
type SuggestedEntry =
  | { source: 'syrian'; data: SyrianRecipeSuggestion }
  | { source: 'mine'; data: RecipeItem };

export const RecipesPage: React.FC<RecipesPageProps> = ({
  recipes,
  weeklyMealPlan,
  onSetDayMeal,
  onToggleDayCooked,
  onClearDayMeal,
  onClearAllWeek,
  onAutoFillWeek,
  onAddWeekMissingToShopping,
  onOpenAddRecipe,
  onEditRecipe,
  onViewRecipe,
  onToggleIngredientAvailable,
  onUpdateIngredientQuantity,
  onAddIngredientsToShopping,
  onAddSuggestedRecipe,
  onSaveSyrianToMine,
  onEditSyrianRecipe,
  onAddSyrianToShopping,
  onUpdateRecipePhoto
}) => {
  const [activeMode, setActiveMode] = useState<'book' | 'weekly' | 'archive'>('book');
  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const { numeralStyle } = useDisplayPrefs();
  const plannedDaysCount = WEEK_DAYS.filter((d) => Boolean(weeklyMealPlan[d.key])).length;
  const [qtyTarget, setQtyTarget] = useState<{
    recipeId: string;
    ingredient: string;
    currentQty?: string;
  } | null>(null);

  // Archive View State
  const [archiveCategory, setArchiveCategory] = useState<'all' | SyrianRecipeCategory>('all');
  const [archiveSearch, setArchiveSearch] = useState('');
  const [viewingArchiveDish, setViewingArchiveDish] = useState<SyrianRecipeSuggestion | null>(null);

  // Recipe Suggestion Modal ("شو نطبخ اليوم؟")
  const [showSuggestModal, setShowSuggestModal] = useState(false);
  const [suggestSource, setSuggestSource] = useState<SuggestSource>('all');
  const [suggestGroup, setSuggestGroup] = useState<SuggestGroup>('all');
  const [currentSuggestion, setCurrentSuggestion] = useState<SuggestedEntry | null>(null);

  const savedRecipesByLowerName = useMemo(() => {
    const map = new Map<string, RecipeItem>();
    recipes.forEach((r) => map.set(r.name.trim().toLowerCase(), r));
    return map;
  }, [recipes]);

  const archiveCategoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    SYRIAN_FAMOUS_RECIPES.forEach((d) => {
      counts[d.category] = (counts[d.category] || 0) + 1;
    });
    return counts;
  }, []);

  const filteredArchive = useMemo(() => {
    const q = archiveSearch.trim().toLowerCase();
    return SYRIAN_FAMOUS_RECIPES.filter((dish) => {
      if (archiveCategory !== 'all' && dish.category !== archiveCategory) return false;
      if (!q) return true;
      return (
        dish.name.toLowerCase().includes(q) ||
        dish.category.toLowerCase().includes(q) ||
        dish.cityTag.toLowerCase().includes(q) ||
        dish.ingredients.some((ing) => ing.name.toLowerCase().includes(q))
      );
    });
  }, [archiveCategory, archiveSearch]);

  const pickSuggestion = (
    source: SuggestSource,
    group: SuggestGroup = suggestGroup,
    excludeId?: string
  ): SuggestedEntry | null => {
    const syrianFiltered = SYRIAN_FAMOUS_RECIPES.filter((dish) => {
      if (group === 'all') return true;
      if (group === 'mains') return MAIN_DISH_CATEGORIES.includes(dish.category);
      return dish.category === group;
    });

    const syrianPool: SuggestedEntry[] = syrianFiltered.map((s) => ({
      source: 'syrian',
      data: s
    }));
    const myPool: SuggestedEntry[] = recipes.map((r) => ({
      source: 'mine',
      data: r
    }));

    const pool =
      source === 'syrian'
        ? syrianPool
        : source === 'mine'
        ? myPool
        : group === 'all' || group === 'mains'
        ? [...myPool, ...syrianPool]
        : syrianPool;

    if (pool.length === 0) return null;
    if (pool.length === 1) return pool[0];

    const filtered = excludeId ? pool.filter((p) => p.data.id !== excludeId) : pool;
    const candidates = filtered.length > 0 ? filtered : pool;
    return candidates[Math.floor(Math.random() * candidates.length)];
  };

  const openSuggestModal = (source: SuggestSource = 'all') => {
    setSuggestSource(source);
    setSuggestGroup('all');
    setCurrentSuggestion(pickSuggestion(source, 'all'));
    setShowSuggestModal(true);
  };

  const handleChangeSuggestSource = (nextSource: SuggestSource) => {
    setSuggestSource(nextSource);
    setCurrentSuggestion(pickSuggestion(nextSource, suggestGroup));
  };

  const handleChangeSuggestGroup = (nextGroup: SuggestGroup) => {
    setSuggestGroup(nextGroup);
    setCurrentSuggestion(pickSuggestion(suggestSource, nextGroup));
  };

  const handleShuffleSuggestion = () => {
    setCurrentSuggestion((prev) => pickSuggestion(suggestSource, suggestGroup, prev?.data.id));
  };

  const handleCardPhotoChange = (recipeId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !onUpdateRecipePhoto) return;
    void compressImageFile(file, { maxDim: 640, maxBytes: 70000 }).then((compressed) => {
      onUpdateRecipePhoto(recipeId, compressed);
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h2 className="font-display text-2xl font-black text-[#1553b8] flex items-center gap-2">
            <UtensilsCrossed className="h-6 w-6 text-[#f2892a]" />
            دفتر الطبخات
          </h2>
          <p className="text-xs font-bold text-[#7b8496]">
            فعّل 🏠 للمتوفر بالبيت لتُضاف النواقص فقط إلى التسوق
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => openSuggestModal('all')}
            className="toy-btn toy-btn-blue text-xs py-2 px-3"
          >
            <Dices className="h-4 w-4" /> شو نطبخ اليوم؟
          </button>
          <button onClick={onOpenAddRecipe} className="toy-btn toy-btn-orange text-xs py-2 px-3.5">
            <Plus className="h-4 w-4" /> طبخة جديدة
          </button>
        </div>
      </div>

      {/* Segmented Mode Switcher: Recipe Book vs Weekly Meal Plan vs Archive */}
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl border-2 border-amber-200/80 bg-[#fffaf0] p-1.5 shadow-xs">
        <button
          type="button"
          onClick={() => setActiveMode('book')}
          className={`flex items-center justify-center gap-1 rounded-xl py-2 px-1.5 text-[11px] sm:text-xs font-black transition active:scale-95 ${
            activeMode === 'book'
              ? 'bg-[#1f6fe0] text-white shadow-xs'
              : 'text-slate-600 hover:bg-amber-100/60'
          }`}
        >
          <BookOpen className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">طبخاتي ({convertDigits(recipes.length, numeralStyle)})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveMode('weekly')}
          className={`flex items-center justify-center gap-1 rounded-xl py-2 px-1.5 text-[11px] sm:text-xs font-black transition active:scale-95 ${
            activeMode === 'weekly'
              ? 'bg-gradient-to-r from-[#ff9b4e] to-[#f2892a] text-white shadow-xs'
              : 'text-slate-600 hover:bg-amber-100/60'
          }`}
        >
          <CalendarDays className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">
            الأسبوع ({convertDigits(`${plannedDaysCount}/7`, numeralStyle)})
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveMode('archive')}
          className={`flex items-center justify-center gap-1 rounded-xl py-2 px-1.5 text-[11px] sm:text-xs font-black transition active:scale-95 ${
            activeMode === 'archive'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-amber-100/60'
          }`}
        >
          <Library className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">
            الأرشيف ({convertDigits(SYRIAN_FAMOUS_RECIPES.length, numeralStyle)})
          </span>
        </button>
      </div>

      {activeMode === 'weekly' ? (
        <WeeklyMealPlanView
          recipes={recipes}
          weeklyMealPlan={weeklyMealPlan}
          onSetDayMeal={onSetDayMeal}
          onToggleDayCooked={onToggleDayCooked}
          onClearDayMeal={onClearDayMeal}
          onClearAllWeek={onClearAllWeek}
          onAutoFillWeek={onAutoFillWeek}
          onAddWeekMissingToShopping={onAddWeekMissingToShopping}
          onViewRecipe={onViewRecipe}
          onEditRecipe={onEditRecipe}
          onSaveSyrianToMine={onSaveSyrianToMine}
          onEditSyrianRecipe={onEditSyrianRecipe}
          onAddSyrianToShopping={onAddSyrianToShopping}
        />
      ) : activeMode === 'archive' ? (
        <div className="space-y-4 animate-fade-in text-right">
          {/* Search & Category Chips Bar */}
          <div className="rounded-[24px] border-3 border-white bg-[#fffaf0] p-3.5 shadow-[0_0_0_1px_#e9dec4,0_8px_18px_rgba(120,95,40,0.09)] space-y-3">
            <div className="relative">
              <Search className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={archiveSearch}
                onChange={(e) => setArchiveSearch(e.target.value)}
                placeholder="ابحث في الأرشيف عن طبخة، مقبلات، حلويات، أو عصير..."
                className="w-full rounded-xl border-2 border-amber-200 bg-white py-2 pr-9 pl-3 text-xs font-bold text-slate-800 focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              <button
                type="button"
                onClick={() => setArchiveCategory('all')}
                className={`shrink-0 rounded-xl border px-3 py-1.5 text-xs font-black transition active:scale-95 ${
                  archiveCategory === 'all'
                    ? 'border-[#1f6fe0] bg-[#1f6fe0] text-white shadow-xs'
                    : 'border-amber-200 bg-white text-slate-700 hover:bg-amber-50'
                }`}
              >
                الكل ({convertDigits(SYRIAN_FAMOUS_RECIPES.length, numeralStyle)})
              </button>
              {SYRIAN_RECIPE_CATEGORIES.map((cat) => {
                const count = archiveCategoryCounts[cat.id] || 0;
                const active = archiveCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setArchiveCategory(cat.id)}
                    className={`shrink-0 rounded-xl border px-3 py-1.5 text-xs font-black transition active:scale-95 ${
                      active
                        ? 'border-[#1f6fe0] bg-[#1f6fe0] text-white shadow-xs'
                        : 'border-amber-200 bg-white text-slate-700 hover:bg-amber-50'
                    }`}
                  >
                    {cat.emoji} {cat.label} ({convertDigits(count, numeralStyle)})
                  </button>
                );
              })}
            </div>
          </div>

          {/* Archive Cards Grid */}
          {filteredArchive.length === 0 ? (
            <div className="rounded-3xl border-2 border-dashed border-amber-300 bg-white/75 p-10 text-center space-y-2">
              <span className="text-4xl block">🔍</span>
              <p className="text-sm font-black text-slate-700">لا توجد وصفات مطابقة لبحثك</p>
              <button
                type="button"
                onClick={() => {
                  setArchiveSearch('');
                  setArchiveCategory('all');
                }}
                className="text-xs font-black text-[#1f6fe0] hover:underline"
              >
                إظهار كل الأرشيف
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {filteredArchive.map((dish) => {
                const savedRec = savedRecipesByLowerName.get(dish.name.trim().toLowerCase());
                return (
                  <div
                    key={dish.id}
                    onClick={() => setViewingArchiveDish(dish)}
                    className="group cursor-pointer rounded-[22px] border-3 border-white bg-[#fffaf0] p-3.5 shadow-[0_0_0_1px_#e9dec4,0_6px_14px_rgba(120,95,40,0.08)] hover:-translate-y-0.5 hover:shadow-lg transition flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-100 to-orange-100 border border-amber-200/80 text-2xl">
                            {dish.emoji}
                          </span>
                          <div className="min-w-0">
                            <span className="inline-block rounded-md bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[10px] font-black text-emerald-800">
                              {dish.category}
                            </span>
                            <h3 className="font-display text-sm font-black text-slate-800 group-hover:text-[#1f6fe0] transition truncate mt-0.5">
                              {dish.name}
                            </h3>
                          </div>
                        </div>
                        {savedRec && (
                          <span className="shrink-0 rounded-lg bg-blue-100 px-2 py-0.5 text-[10px] font-black text-[#1553b8]">
                            بدفتري ✓
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold text-slate-500">
                        <span className="inline-flex items-center gap-1 rounded-lg bg-white border border-amber-200/70 px-2 py-0.5">
                          <Clock className="h-3 w-3 text-amber-500" />
                          {convertDigits(dish.prepTime, numeralStyle)}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-lg bg-white border border-amber-200/70 px-2 py-0.5">
                          <Users className="h-3 w-3 text-blue-500" />
                          {convertDigits(dish.servings, numeralStyle)}
                        </span>
                        <span className="rounded-lg bg-white border border-amber-200/70 px-2 py-0.5">
                          {convertDigits(dish.ingredients.length, numeralStyle)} مكونات
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-1">
                        {dish.ingredients.slice(0, 4).map((ing) => (
                          <span
                            key={ing.name}
                            className="rounded-md bg-white/90 border border-amber-200/60 px-1.5 py-0.5 text-[10px] font-bold text-slate-600"
                          >
                            {ing.name}
                          </span>
                        ))}
                        {dish.ingredients.length > 4 && (
                          <span className="text-[10px] font-black text-[#1f6fe0] px-1">
                            +{convertDigits(dish.ingredients.length - 4, numeralStyle)}
                          </span>
                        )}
                      </div>
                    </div>

                    <div
                      className="flex items-center justify-between gap-1.5 border-t border-amber-200/60 pt-2.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => onAddSyrianToShopping(dish)}
                        className="flex items-center gap-1 rounded-xl border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-black text-emerald-800 hover:bg-emerald-100 active:scale-95 transition"
                      >
                        <ShoppingCart className="h-3.5 w-3.5" />
                        <span>للتسوق</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (savedRec) {
                            onViewRecipe(savedRec);
                          } else {
                            onSaveSyrianToMine(dish);
                          }
                        }}
                        className={`flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-black active:scale-95 transition ${
                          savedRec
                            ? 'border border-blue-200 bg-blue-50 text-[#1553b8] hover:bg-blue-100'
                            : 'bg-[#1f6fe0] text-white hover:brightness-105'
                        }`}
                      >
                        {savedRec ? (
                          <>
                            <BookOpen className="h-3.5 w-3.5" />
                            <span>فتح بدفتري</span>
                          </>
                        ) : (
                          <>
                            <Plus className="h-3.5 w-3.5" />
                            <span>لطبخاتي</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {recipes.length === 0 ? (
          <div className="col-span-full py-14 text-center rounded-3xl border-2 border-dashed border-amber-300 bg-white/60 p-6">
            <span className="text-5xl">🍲</span>
            <h4 className="mt-3 text-base font-black text-slate-800">ما في وصفات مسجلة بعد</h4>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button onClick={onOpenAddRecipe} className="toy-btn toy-btn-blue text-xs py-2 px-4">
                + إضافة طبخة
              </button>
              <button
                type="button"
                onClick={() => setActiveMode('archive')}
                className="toy-btn toy-btn-green text-xs py-2 px-4"
              >
                تصفّح الأرشيف 🇸🇾
              </button>
            </div>
          </div>
        ) : (
          recipes.map((recipe) => {
            const stats = getRecipeStockStats(recipe);
            const visibleIngredients = stats.all.slice(0, 5);
            const hiddenCount = Math.max(0, stats.all.length - visibleIngredients.length);
            const isAllReady = stats.total > 0 && stats.missingCount === 0;

            return (
              <div
                key={recipe.id}
                onClick={() => onViewRecipe(recipe)}
                className="group cursor-pointer overflow-hidden rounded-[24px] border-4 border-white bg-[#fffaf0] p-4 shadow-[0_0_0_1px_#e9dec4,0_8px_18px_rgba(120,95,40,0.1)] transition hover:-translate-y-0.5 hover:shadow-xl text-right flex flex-col justify-between"
              >
                {/* Hidden File Input for this Recipe Card */}
                <input
                  type="file"
                  accept="image/*"
                  ref={(el) => {
                    fileInputRefs.current[recipe.id] = el;
                  }}
                  onChange={(e) => handleCardPhotoChange(recipe.id, e)}
                  onClick={(e) => e.stopPropagation()}
                  className="hidden"
                />

                <div>
                  {/* Recipe Photo Banner OR Top Icon Row */}
                  {recipe.photo ? (
                    <div className="relative mb-3 h-40 w-full overflow-hidden rounded-2xl border-2 border-white bg-amber-100 shadow-sm">
                      <img
                        src={recipe.photo}
                        alt={recipe.name}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                      <div
                        className="absolute bottom-2 left-2 flex items-center gap-1.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => fileInputRefs.current[recipe.id]?.click()}
                          className="flex items-center gap-1 rounded-xl bg-white/95 px-2.5 py-1 text-[11px] font-black text-slate-800 shadow-md hover:bg-white active:scale-95 transition"
                        >
                          <Camera className="h-3.5 w-3.5 text-amber-600" />
                          <span>تغيير</span>
                        </button>
                        {onUpdateRecipePhoto && (
                          <button
                            type="button"
                            onClick={() => onUpdateRecipePhoto(recipe.id, undefined)}
                            title="حذف الصورة"
                            className="flex h-7 w-7 items-center justify-center rounded-xl bg-red-500/90 text-white shadow-md hover:bg-red-600 active:scale-95 transition"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-100 to-orange-100 text-2xl border border-amber-200/60">
                          🍲
                        </div>
                        {onUpdateRecipePhoto && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              fileInputRefs.current[recipe.id]?.click();
                            }}
                            className="flex items-center gap-1 rounded-xl border border-dashed border-amber-300 bg-white/90 px-2.5 py-1.5 text-[11px] font-black text-amber-900 hover:bg-amber-50 active:scale-95 transition"
                          >
                            <Camera className="h-3.5 w-3.5 text-amber-600" />
                            <span>صورة</span>
                          </button>
                        )}
                      </div>

                      <div className="text-[11px] font-bold text-slate-500 space-y-0.5 text-left">
                        {recipe.prepTime && (
                          <div className="flex items-center justify-end gap-1">
                            <span>{recipe.prepTime}</span>
                            <Clock className="h-3 w-3 text-amber-500" />
                          </div>
                        )}
                        {recipe.servings && (
                          <div className="flex items-center justify-end gap-1">
                            <span>{convertDigits(recipe.servings, numeralStyle)} أشخاص</span>
                            <Users className="h-3 w-3 text-blue-500" />
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Title + Edit Button Row */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-display text-lg font-black text-slate-800 group-hover:text-blue-600 transition truncate">
                        {recipe.name}
                      </h3>
                      {recipe.photo && (recipe.prepTime || recipe.servings) && (
                        <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                          {recipe.prepTime && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-500">
                              <Clock className="h-3 w-3 text-amber-500" />
                              {recipe.prepTime}
                            </span>
                          )}
                          {recipe.servings && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-500">
                              <Users className="h-3 w-3 text-blue-500" />
                              {convertDigits(recipe.servings, numeralStyle)}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onEditRecipe(recipe);
                      }}
                      title="تعديل الطبخة"
                      className="flex items-center gap-1 shrink-0 rounded-xl border border-amber-300/90 bg-white px-2.5 py-1 text-[11px] font-black text-slate-700 hover:border-blue-400 hover:bg-blue-50 hover:text-[#1553b8] active:scale-95 transition"
                    >
                      <Pencil className="h-3 w-3" />
                      <span>تعديل</span>
                    </button>
                  </div>

                  {/* Minimalist Interactive Ingredients Checklist with Quantity Button */}
                  <div
                    className="mt-2.5 border-t border-amber-200/70 pt-2.5 space-y-1.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-black text-slate-500">
                        المكونات ({convertDigits(stats.total, numeralStyle)})
                      </span>
                      {stats.total > 0 && (
                        <span
                          className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                            isAllReady
                              ? 'bg-emerald-100 text-emerald-800'
                              : stats.availableCount > 0
                              ? 'bg-amber-100 text-amber-900'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {isAllReady
                            ? 'جاهزة ✨'
                            : `بالبيت ${convertDigits(stats.availableCount, numeralStyle)}/${convertDigits(stats.total, numeralStyle)}`}
                        </span>
                      )}
                    </div>

                    {stats.all.length === 0 ? (
                      <p className="text-xs font-bold text-slate-400 py-1">لا توجد مكونات</p>
                    ) : (
                      <div className="space-y-1">
                        {visibleIngredients.map((ing) => {
                          const atHome = isIngredientAvailable(ing, recipe.availableIngredients);
                          const ingQty = getIngredientQuantity(ing, recipe.ingredientQuantities);

                          return (
                            <div
                              key={ing}
                              className={`flex items-center justify-between gap-1.5 rounded-xl border px-2 py-1.5 transition ${
                                atHome
                                  ? 'border-emerald-200 bg-emerald-50/75 text-emerald-900'
                                  : 'border-amber-200/70 bg-white/90 text-slate-700'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => onToggleIngredientAvailable(recipe.id, ing)}
                                title={atHome ? 'متوفر بالبيت' : 'تحديد أنه متوفر بالبيت'}
                                className="flex items-center gap-2 min-w-0 flex-1 text-right active:scale-[0.99] transition"
                              >
                                <span
                                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border transition ${
                                    atHome
                                      ? 'border-emerald-500 bg-emerald-500 text-white'
                                      : 'border-slate-300 bg-slate-50 text-slate-400 hover:border-emerald-400'
                                  }`}
                                >
                                  <Home className="h-3.5 w-3.5" />
                                </span>
                                <span
                                  className={`text-xs font-bold truncate ${
                                    atHome ? 'line-through decoration-emerald-500/60 text-emerald-800/80' : ''
                                  }`}
                                >
                                  {ing}
                                </span>
                              </button>

                              {/* Compact Quantity Button */}
                              <button
                                type="button"
                                onClick={() =>
                                  setQtyTarget({
                                    recipeId: recipe.id,
                                    ingredient: ing,
                                    currentQty: ingQty
                                  })
                                }
                                title="تحديد كمية المكون"
                                className={`shrink-0 rounded-lg border px-2 py-0.5 text-[10px] font-black transition active:scale-95 tabular-nums ${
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

                        {hiddenCount > 0 && (
                          <button
                            type="button"
                            onClick={() => onViewRecipe(recipe)}
                            className="w-full text-center text-[11px] font-black text-[#1f6fe0] hover:underline pt-0.5"
                          >
                            +{convertDigits(hiddenCount, numeralStyle)} مكونات أخرى
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Card Footer */}
                <div className="mt-3.5 pt-2.5 border-t border-amber-100 flex items-center justify-between gap-2">
                  {isAllReady ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onAddIngredientsToShopping(recipe);
                      }}
                      className="flex items-center gap-1 rounded-xl border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-xs font-black text-emerald-800 whitespace-nowrap"
                    >
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      كلها بالبيت
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onAddIngredientsToShopping(recipe);
                      }}
                      className="toy-btn toy-btn-green text-xs py-1.5 px-3 whitespace-nowrap"
                    >
                      <ShoppingCart className="h-3.5 w-3.5" />
                      {stats.missingCount > 0
                        ? `أضف النواقص (${convertDigits(stats.missingCount, numeralStyle)})`
                        : 'أضف للتسوق'}
                    </button>
                  )}

                  <span className="text-xs font-black text-[#1f6fe0] hover:underline whitespace-nowrap">
                    التحضير ←
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>
      )}

      {/* Archive Dish Full Detail Modal */}
      {viewingArchiveDish && (() => {
        const dish = viewingArchiveDish;
        const savedRec = savedRecipesByLowerName.get(dish.name.trim().toLowerCase());
        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-3.5 backdrop-blur-xs animate-fade-in"
            onClick={() => setViewingArchiveDish(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-[28px] border-4 border-white bg-[#fffdf8] p-5 shadow-2xl text-right space-y-4"
            >
              <div className="flex items-start justify-between gap-2 border-b border-amber-200/80 pb-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-100 to-orange-100 border border-amber-200 text-2xl">
                    {dish.emoji}
                  </div>
                  <div className="min-w-0">
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-black text-emerald-800">
                      🇸🇾 {dish.category} · {dish.cityTag}
                    </span>
                    <h3 className="font-display text-lg font-black text-slate-800 mt-0.5">
                      {dish.name}
                    </h3>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setViewingArchiveDish(null)}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-100 text-slate-700 hover:bg-amber-200"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-600">
                <span className="inline-flex items-center gap-1 rounded-xl bg-amber-50 border border-amber-200/80 px-2.5 py-1">
                  <Clock className="h-3.5 w-3.5 text-amber-600" />
                  {convertDigits(dish.prepTime, numeralStyle)}
                </span>
                <span className="inline-flex items-center gap-1 rounded-xl bg-blue-50 border border-blue-200/80 px-2.5 py-1">
                  <Users className="h-3.5 w-3.5 text-blue-600" />
                  {convertDigits(dish.servings, numeralStyle)} أشخاص
                </span>
              </div>

              <div className="rounded-2xl border border-amber-200/80 bg-[#fffaf0] p-3 space-y-2">
                <h4 className="text-xs font-black text-[#1553b8]">
                  المكونات ({convertDigits(dish.ingredients.length, numeralStyle)})
                </h4>
                <div className="space-y-1.5">
                  {dish.ingredients.map((ing) => (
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

              <div className="rounded-2xl border border-amber-200/80 bg-white p-3 space-y-1.5">
                <h4 className="text-xs font-black text-[#1553b8]">طريقة التحضير</h4>
                <p className="text-xs font-semibold leading-relaxed text-slate-700 whitespace-pre-line">
                  {convertDigits(dish.steps, numeralStyle)}
                </p>
              </div>

              {/* Quick Schedule to Weekday */}
              <div className="rounded-2xl border border-blue-200/70 bg-blue-50/40 p-3 space-y-2">
                <span className="block text-[11px] font-black text-[#1553b8]">
                  📅 تثبيت سريع بجدول الأسبوع:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {WEEK_DAYS.map((day) => (
                    <button
                      key={day.key}
                      type="button"
                      onClick={() => {
                        onSetDayMeal(day.key, {
                          recipeId: savedRec ? savedRec.id : dish.id,
                          source: savedRec ? 'mine' : 'syrian',
                          title: dish.name,
                          emoji: dish.emoji,
                          cooked: false
                        });
                        setViewingArchiveDish(null);
                      }}
                      className="rounded-lg border border-blue-200 bg-white px-2.5 py-1 text-[11px] font-black text-slate-700 hover:bg-[#1f6fe0] hover:text-white transition active:scale-95"
                    >
                      {day.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Actions */}
              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  onClick={() => onAddSyrianToShopping(dish)}
                  className="toy-btn toy-btn-green w-full justify-center py-2.5 text-xs"
                >
                  <ShoppingCart className="h-4 w-4" />
                  <span>أضف المكونات لقائمة التسوق</span>
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setViewingArchiveDish(null);
                      if (savedRec) {
                        onEditRecipe(savedRec);
                      } else {
                        onEditSyrianRecipe(dish);
                      }
                    }}
                    className="toy-btn toy-btn-orange justify-center py-2 text-xs"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>{savedRec ? 'تعديل بدفتري' : 'تعديل وحفظ بدفتري'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (savedRec) {
                        setViewingArchiveDish(null);
                        onViewRecipe(savedRec);
                      } else {
                        onSaveSyrianToMine(dish);
                        setViewingArchiveDish(null);
                      }
                    }}
                    className="toy-btn toy-btn-blue justify-center py-2 text-xs"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    <span>{savedRec ? 'فتح بدفتري' : 'أضفها لطبخاتي'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Reusable Compact Quantity Picker for Recipe Ingredients */}
      <QuantityPickerModal
        isOpen={Boolean(qtyTarget)}
        itemLabel={qtyTarget?.ingredient || ''}
        initialQuantity={qtyTarget?.currentQty}
        onSave={({ quantity }) => {
          if (!qtyTarget) return;
          onUpdateIngredientQuantity(qtyTarget.recipeId, qtyTarget.ingredient, quantity);
        }}
        onClose={() => setQtyTarget(null)}
      />

      {/* Syrian + My Recipes Suggestion Modal ("شو نطبخ اليوم؟") */}
      {showSuggestModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-3.5 backdrop-blur-xs animate-fade-in"
          onClick={() => setShowSuggestModal(false)}
        >
          <div
            className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-[28px] border-4 border-white bg-[#fffaf0] p-5 shadow-2xl text-right space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-amber-200/80 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-b from-[#4a9aff] to-[#1f6fe0] text-white shadow-sm">
                  <Dices className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-display text-lg font-black text-[#1553b8]">شو نطبخ اليوم؟</h3>
                  <p className="text-[11px] font-bold text-slate-500">
                    اقتراحات طبخات سورية، مقبلات، حلويات وعصائر أو من طبخاتك
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowSuggestModal(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-100 text-slate-700 hover:bg-amber-200 transition"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Source Filter Tabs */}
            <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-amber-200/80 bg-white p-1.5">
              {(
                [
                  { id: 'all', label: 'الكل ✨' },
                  { id: 'syrian', label: 'الأرشيف 🇸🇾' },
                  { id: 'mine', label: `طبخاتي (${convertDigits(recipes.length, numeralStyle)})` }
                ] as Array<{ id: SuggestSource; label: string }>
              ).map((tab) => {
                const active = suggestSource === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => handleChangeSuggestSource(tab.id)}
                    className={`rounded-xl py-2 px-2 text-xs font-black transition active:scale-95 ${
                      active
                        ? 'bg-[#1f6fe0] text-white shadow-xs'
                        : 'text-slate-600 hover:bg-amber-50'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Group Filter Pills (when browsing all or archive) */}
            {suggestSource !== 'mine' && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
                {(
                  [
                    { id: 'all', label: 'الكل' },
                    { id: 'mains', label: '🍲 طبخات رئيسية' },
                    { id: 'مقبلات وسلطات', label: '🥗 مقبلات' },
                    { id: 'حلويات', label: '🍯 حلويات' },
                    { id: 'كوكتيلات وعصائر', label: '🥤 عصائر' }
                  ] as Array<{ id: SuggestGroup; label: string }>
                ).map((grp) => (
                  <button
                    key={grp.id}
                    type="button"
                    onClick={() => handleChangeSuggestGroup(grp.id)}
                    className={`shrink-0 rounded-xl border px-2.5 py-1 text-[11px] font-black transition ${
                      suggestGroup === grp.id
                        ? 'border-amber-500 bg-amber-100 text-amber-950'
                        : 'border-amber-200/80 bg-white text-slate-600 hover:bg-amber-50'
                    }`}
                  >
                    {grp.label}
                  </button>
                ))}
              </div>
            )}

            {/* Suggestion Card Body */}
            {!currentSuggestion ? (
              <div className="rounded-2xl border-2 border-dashed border-amber-300 bg-white/80 p-6 text-center space-y-2.5">
                <span className="text-4xl block">📖</span>
                <p className="text-sm font-black text-slate-800">ما أضفتِ طبخات بدفترك بعد</p>
                <p className="text-xs font-bold text-slate-500">
                  جربي اختيار «الأرشيف 🇸🇾» لاقتراح أكلات سورية مشهورة، أو أضيفي أول طبخة!
                </p>
                <div className="flex justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleChangeSuggestSource('syrian')}
                    className="toy-btn toy-btn-blue text-xs py-1.5 px-3"
                  >
                    اقترح من الأرشيف 🇸🇾
                  </button>
                </div>
              </div>
            ) : currentSuggestion.source === 'syrian' ? (
              (() => {
                const dish = currentSuggestion.data;
                const savedRec = savedRecipesByLowerName.get(dish.name.trim().toLowerCase());
                return (
                  <div className="rounded-2xl border-2 border-amber-200 bg-white p-4 shadow-xs space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-100 to-orange-100 text-2xl border border-amber-200">
                          {dish.emoji}
                        </span>
                        <div className="min-w-0">
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-black text-emerald-800">
                            🇸🇾 {dish.category} · {dish.cityTag}
                          </span>
                          <h4 className="font-display text-lg font-black text-slate-800 mt-0.5">
                            {dish.name}
                          </h4>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-slate-600">
                      <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 border border-amber-200/70 px-2 py-0.5">
                        <Clock className="h-3 w-3 text-amber-600" />
                        {convertDigits(dish.prepTime, numeralStyle)}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-lg bg-blue-50 border border-blue-200/70 px-2 py-0.5">
                        <Users className="h-3 w-3 text-blue-600" />
                        {convertDigits(dish.servings, numeralStyle)} أشخاص
                      </span>
                    </div>

                    <div className="rounded-xl border border-amber-100 bg-[#fffdfa] p-2.5 space-y-1.5">
                      <span className="block text-[11px] font-black text-slate-500">
                        المكونات الأساسية:
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {dish.ingredients.map((ing) => (
                          <span
                            key={ing.name}
                            className="inline-flex items-center gap-1 rounded-lg border border-amber-200/80 bg-white px-2 py-1 text-[11px] font-bold text-slate-700"
                          >
                            <span>{ing.name}</span>
                            {ing.quantity && (
                              <span className="text-[10px] font-black text-[#1553b8] tabular-nums">
                                ({convertDigits(ing.quantity, numeralStyle)})
                              </span>
                            )}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-2 pt-1">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleShuffleSuggestion}
                          className="toy-btn toy-btn-blue flex-1 py-2 text-xs justify-center"
                        >
                          <Dices className="h-4 w-4" /> اقتراح آخر
                        </button>
                        <button
                          type="button"
                          onClick={() => onAddSyrianToShopping(dish)}
                          className="toy-btn toy-btn-green flex-1 py-2 text-xs justify-center"
                        >
                          <ShoppingCart className="h-4 w-4" /> أضف للتسوق
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setShowSuggestModal(false);
                            if (savedRec) {
                              onEditRecipe(savedRec);
                            } else {
                              onEditSyrianRecipe(dish);
                            }
                          }}
                          className="flex-1 flex items-center justify-center gap-1 rounded-xl border-2 border-amber-300 bg-amber-50 py-1.5 px-2.5 text-xs font-black text-amber-950 hover:bg-amber-100 transition active:scale-95"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          <span>{savedRec ? 'تعديل بدفتري' : 'تعديل وحفظ'}</span>
                        </button>

                        {onAddSuggestedRecipe && (
                          <button
                            type="button"
                            disabled={Boolean(savedRec)}
                            onClick={() => onAddSuggestedRecipe(dish)}
                            className={`flex-1 flex items-center justify-center gap-1 rounded-xl py-1.5 px-2.5 text-xs font-black transition active:scale-95 ${
                              savedRec
                                ? 'border-2 border-emerald-300 bg-emerald-50 text-emerald-800 cursor-default'
                                : 'border-2 border-blue-200 bg-blue-50 text-[#1553b8] hover:bg-blue-100'
                            }`}
                          >
                            {savedRec ? (
                              <>
                                <Check className="h-3.5 w-3.5" /> بدفترك ✓
                              </>
                            ) : (
                              <>
                                <Plus className="h-3.5 w-3.5" /> أضفها لطبخاتي
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })()
            ) : (
              (() => {
                const myRecipe = currentSuggestion.data;
                const ingList = parseRecipeIngredients(myRecipe.ingredients);
                return (
                  <div className="rounded-2xl border-2 border-blue-200 bg-white p-4 shadow-xs space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {myRecipe.photo ? (
                          <img
                            src={myRecipe.photo}
                            alt={myRecipe.name}
                            className="h-12 w-12 shrink-0 rounded-2xl object-cover border border-blue-200"
                          />
                        ) : (
                          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-100 text-2xl">
                            🍲
                          </span>
                        )}
                        <div className="min-w-0">
                          <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 border border-blue-200 px-2 py-0.5 text-[10px] font-black text-[#1553b8]">
                            <BookOpen className="h-3 w-3" /> من طبخاتي المحفوظة
                          </span>
                          <h4 className="font-display text-lg font-black text-slate-800 mt-0.5 truncate">
                            {myRecipe.name}
                          </h4>
                        </div>
                      </div>
                    </div>

                    {(myRecipe.prepTime || myRecipe.servings) && (
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-slate-600">
                        {myRecipe.prepTime && (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 border border-amber-200/70 px-2 py-0.5">
                            <Clock className="h-3 w-3 text-amber-600" />
                            {myRecipe.prepTime}
                          </span>
                        )}
                        {myRecipe.servings && (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-blue-50 border border-blue-200/70 px-2 py-0.5">
                            <Users className="h-3 w-3 text-blue-600" />
                            {convertDigits(myRecipe.servings, numeralStyle)} أشخاص
                          </span>
                        )}
                      </div>
                    )}

                    {ingList.length > 0 && (
                      <div className="rounded-xl border border-blue-100 bg-blue-50/40 p-2.5 space-y-1.5">
                        <span className="block text-[11px] font-black text-slate-500">
                          المكونات ({convertDigits(ingList.length, numeralStyle)}):
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {ingList.slice(0, 8).map((ing) => {
                            const qty = getIngredientQuantity(ing, myRecipe.ingredientQuantities);
                            return (
                              <span
                                key={ing}
                                className="inline-flex items-center gap-1 rounded-lg border border-blue-200/80 bg-white px-2 py-1 text-[11px] font-bold text-slate-700"
                              >
                                <span>{ing}</span>
                                {qty && (
                                  <span className="text-[10px] font-black text-[#1553b8] tabular-nums">
                                    ({convertDigits(qty, numeralStyle)})
                                  </span>
                                )}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleShuffleSuggestion}
                        className="toy-btn toy-btn-blue flex-1 py-2 text-xs justify-center"
                      >
                        <Dices className="h-4 w-4" /> اقتراح آخر
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowSuggestModal(false);
                          onViewRecipe(myRecipe);
                        }}
                        className="toy-btn toy-btn-orange flex-1 py-2 text-xs justify-center"
                      >
                        <Sparkles className="h-4 w-4" /> فتح الطبخة
                      </button>
                    </div>
                  </div>
                );
              })()
            )}
          </div>
        </div>
      )}
    </div>
  );
};
