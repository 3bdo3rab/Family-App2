export type Role = 'أب' | 'أم' | 'ابن' | 'ابنة' | 'جد' | 'جدة' | 'قريب' | 'صديق' | 'أخرى';

export interface FamilyMember {
  id: string;
  name: string;
  birthDate: string;
  emoji: string;
  photo?: string;
  face?: string;
  role?: Role;
  hasAccount?: boolean;
  linkedUid?: string;
  inviteTag?: string;
}

export interface UserProfile {
  id: string;
  name: string;
  role: Role;
  avatar: string;
  email?: string;
  isCurrent?: boolean;
}

export type MemoryType = string;

export interface CustomMemoryType {
  id: string;
  label: string;
  icon: string;
  createdBy?: string;
}

export interface Memory {
  id: string;
  title: string;
  child: string;
  details: string;
  date: string;
  dateLabel?: string;
  icon?: string;
  type: MemoryType;
  photo?: string;
  audioData?: string;
  audioDuration?: string;
  taggedMembers?: string[];
}

export type EventType = 'health' | 'medicine' | 'event';

export interface HealthEvent {
  id: string;
  title: string;
  type: EventType;
  child: string;
  date: string;
  time?: string;
  completed?: boolean;
  notes?: string;
  photo?: string;
  taggedMembers?: string[];
}

export interface GrowthRecord {
  id: string;
  child: string;
  date: string;
  ageMonths: number;
  weightKg: number;
  heightCm: number;
  notes?: string;
}

export interface VaccineRecord {
  id: string;
  child: string;
  vaccineName: string;
  ageStage: string;
  recommendedMonth: number;
  completed: boolean;
  dateCompleted?: string;
  description?: string;
}

export type ExpenseKind = 'expense' | 'income' | 'debt_pay' | 'debt_receive';

export type TransactionPriority = 'essential' | 'normal' | 'entertainment';

export interface WalletAccount {
  id: string;
  name: string;
  type: 'نقدي' | 'بنكي' | 'ادخار';
  initialBalance: number;
  emoji?: string;
}

export type RecurrenceFrequency = 'daily' | 'weekly' | 'biweekly' | 'monthly' | 'yearly';
export type RecurrenceMode = RecurrenceFrequency | 'day_of_month' | 'weekday';

export interface RecurrenceRule {
  mode: RecurrenceMode;
  dayOfMonth?: number;
  weekday?: number;
}

export interface ExpenseCategoryDef {
  id: string;
  name: string;
  kind: ExpenseKind;
  emoji: string;
  color: string;
  description?: string;
  subcategories?: string[];
  defaultRecurrence?: RecurrenceRule;
}

export interface ExpenseItem {
  id: string;
  kind: ExpenseKind;
  amount: number;
  category: string;
  subcategory?: string;
  note?: string;
  date: string;
  time?: string;
  payer?: string;
  walletId?: string;
  photo?: string;
  isRecurring?: boolean;
  recurrenceRule?: RecurrenceRule;
  groupName?: string;
  contactName?: string;
  priority?: TransactionPriority;
  linkedShoppingId?: string;
}

export interface RecipeItem {
  id: string;
  name: string;
  ingredients: string;
  availableIngredients?: string[];
  ingredientQuantities?: Record<string, string>;
  steps: string;
  prepTime?: string;
  servings?: number;
  photo?: string;
  taggedMembers?: string[];
}

export interface ShoppingItem {
  id: string;
  name: string;
  done: boolean;
  category?: string;
  quantity?: string;
  quantityValue?: number;
  quantityUnit?: string;
  priceNewSyp?: number;
  priceMode?: 'unit' | 'total';
  note?: string;
  taggedMembers?: string[];
  linkedExpenseId?: string;
  addedBy?: string;
  addedByAvatar?: string;
  addedAt?: string;
  updatedAt?: number;
  isDeleted?: boolean;
}

export type SavedType = 'medicine' | 'prescription' | 'document' | 'warranty' | 'number' | 'other';

export interface SavedItem {
  id: string;
  title: string;
  child: string;
  type: SavedType;
  details: string;
  photo?: string;
  taggedMembers?: string[];
}

export interface WirdItem {
  id: string;
  title: string;
  done: boolean;
  count?: number;
}

export interface HourlyWeatherItem {
  time: string;
  temp: number;
  icon: string;
  desc: string;
  precipProb: number;
  windSpeed: number;
}

export interface DailyWeatherItem {
  date: string;
  dayName: string;
  icon: string;
  desc: string;
  tempMax: number;
  tempMin: number;
  precipProb: number;
  windMax: number;
  uvMax: number;
  sunrise: string;
  sunset: string;
}

export interface WeatherData {
  cityName: string;
  temp: number;
  feelsLike?: number;
  tempMax?: number;
  tempMin?: number;
  icon: string;
  desc: string;
  humidity: number;
  windSpeed: number;
  windGusts?: number;
  windDirection?: string;
  pressure?: number;
  uvIndex?: number;
  precipProb?: number;
  visibilityKm?: number;
  sunrise?: string;
  sunset?: string;
  hourly?: HourlyWeatherItem[];
  daily?: DailyWeatherItem[];
  loading?: boolean;
  error?: string;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderAvatar: string;
  senderRole: Role;
  text: string;
  timestamp: string;
  taggedMembers?: string[];
  reactions?: Record<string, string[]>;
  audioData?: string;
  audioDuration?: string;
  isPinned?: boolean;
}

export type RelativeSide = 'father' | 'mother' | 'both';

export interface RelativeMember {
  id: string;
  name: string;
  side: RelativeSide;
  relation: string;
  phone?: string;
  city?: string;
  birthday?: string;
  notes?: string;
  emoji?: string;
  lastContactDate?: string;
  lastContactType?: 'call' | 'visit' | 'message';
}

export type AppTab =
  | 'الرئيسية'
  | 'محادثة'
  | 'أمور_البيت'
  | 'الأقسام'
  | 'ذكرياتنا'
  | 'العيلة'
  | 'المستخدمون'
  | 'الاقارب'
  | 'الروزنامة'
  | 'الصحة'
  | 'المصروف'
  | 'المطبخ'
  | 'الطبخات'
  | 'الفواتير'
  | 'محفوظات'
  | 'التعليم'
  | 'إسلاميات'
  | 'ألعابنا'
  | 'هندسة_فلاتر';

export type IslamicSubTab = 'home' | 'ramadan' | 'prayer' | 'qibla' | 'adhkar' | 'wird' | 'adhan';

export type AsrSchool = 0 | 1; // 0 = الشافعي/المالكي/الحنبلي، 1 = الحنفي
export type LastThirdMethod = 'maghrib_to_fajr' | 'isha_to_fajr' | 'sunset_to_sunrise';

export interface PrayerOffsets {
  Fajr: number;
  Sunrise: number;
  Dhuhr: number;
  Asr: number;
  Maghrib: number;
  Isha: number;
}

export interface PrayerSettings {
  method: number;
  asrSchool: AsrSchool;
  lastThirdMethod: LastThirdMethod;
  offsets: PrayerOffsets;
  hijriAdjustment: number;
}

export type AdhkarCategoryKey = 'morning' | 'evening' | 'sleep' | 'custom';

export interface CustomDhikr {
  id: string;
  category: AdhkarCategoryKey;
  text: string;
  count: string;
  addedBy?: string;
}

export interface RamadanProgramItem {
  id: string;
  title: string;
  timeLabel?: string;
  done: boolean;
}

export type MentionSourceType = 'memory' | 'event' | 'saved' | 'shopping' | 'recipe' | 'chat';

export interface MentionNotification {
  id: string;
  targetMember: string;
  fromUser: string;
  fromAvatar?: string;
  sourceType: MentionSourceType;
  sourceId: string;
  sourceTitle: string;
  targetTab: AppTab;
  createdAt: string;
  read: boolean;
}

export type DeviceMode = 'responsive' | 'android_mockup';

export type FontSize = 'normal' | 'medium' | 'large' | 'xlarge';

export type NumeralStyle = 'arabic' | 'english';

export type DateDisplayMode = 'gregorian' | 'hijri' | 'both';

export type TimeFormat = '12' | '24';

export type RoznamaLayoutStyle =
  | 'original'
  | 'large_prayers'
  | 'gregorian_calendar'
  | 'hijri_calendar'
  | 'analog_clock';

export type EducationStage = 'kindergarten' | 'school';

export interface SavedInstitution {
  id: string;
  name: string;
  stage: EducationStage;
  defaultBusDepart?: string;
  defaultBusReturn?: string;
  phone?: string;
}

export interface ChildEducationRecord {
  id: string;
  stage: EducationStage;
  memberId?: string;
  childName: string;
  childEmoji: string;
  institutionName: string;
  level: string;
  section?: string;
  startDate?: string;
  endDate?: string;
  busDepartTime?: string;
  busReturnTime?: string;
  busDriverPhone?: string;
  teacherName?: string;
  notes?: string;
  accentColor?: 'sun' | 'sky' | 'mint' | 'berry';
}

export type BillCategory =
  | 'electricity'
  | 'amperes'
  | 'internet'
  | 'rent'
  | 'education'
  | 'water'
  | 'phone'
  | 'gas'
  | 'other';

export type BillFrequency = 'weekly' | 'monthly' | 'yearly';

export interface HouseholdBill {
  id: string;
  title: string;
  category: BillCategory;
  amount: number;
  frequency?: BillFrequency;
  dueDay: number; // 1 - 31 (monthly & yearly)
  dueWeekday?: number; // 0 = الأحد .. 6 = السبت (weekly)
  dueMonth?: number; // 1 - 12 (yearly)
  paidMonths: string[]; // period keys: 'YYYY-MM', 'W-YYYY-MM-DD', 'Y-YYYY'
  linkedExpenseByMonth?: Record<string, string>; // { periodKey: expenseId }
  providerInfo?: string;
  note?: string;
}

export type WeekDayKey = 'sat' | 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri';

export interface MealPlanEntry {
  recipeId?: string;
  source: 'mine' | 'syrian' | 'custom';
  title: string;
  emoji?: string;
  note?: string;
  cooked?: boolean;
}

export type WeeklyMealPlan = Partial<Record<WeekDayKey, MealPlanEntry>>;

export type FamilyDomainId =
  | 'shopping_kitchen'
  | 'finance'
  | 'family_home'
  | 'calendar_health'
  | 'memories_feed'
  | 'activity';

export interface FamilyWorkspaceInfo {
  familyId: string;
  name: string;
  ownerId: string;
  inviteCode: string;
  role: 'owner' | 'member';
}

export interface CustomHoliday {
  id: string;
  replacesId?: string;
  title: string;
  calendar: 'gregorian' | 'hijri';
  month: number; // 1..12
  day: number; // 1..31 (gregorian) or 1..30 (hijri)
  icon: string;
  note?: string;
}
