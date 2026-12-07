import {
  FamilyMember,
  UserProfile,
  Memory,
  HealthEvent,
  ExpenseItem,
  RecipeItem,
  ShoppingItem,
  SavedItem,
  WirdItem,
  GrowthRecord,
  VaccineRecord,
  FontSize,
  ChatMessage,
  RelativeMember,
  CustomMemoryType,
  PrayerSettings,
  CustomDhikr,
  RamadanProgramItem,
  MentionNotification,
  WalletAccount,
  ExpenseCategoryDef,
  NumeralStyle,
  DateDisplayMode,
  TimeFormat,
  ChildEducationRecord,
  SavedInstitution,
  HouseholdBill,
  WeeklyMealPlan,
  RoznamaLayoutStyle,
  CustomHoliday
} from '../types';
import {
  seedMembers,
  seedUsers,
  seedMemories,
  seedEvents,
  seedExpenses,
  seedRecipes,
  seedShopping,
  seedSaved,
  seedWirds,
  seedGrowthRecords,
  seedVaccines,
  seedChatMessages,
  seedRelatives,
  cityCoords,
  DEFAULT_PRAYER_SETTINGS,
  defaultRamadanProgram
} from './mockData';
import { getCachedValue, setCachedAndPersist } from '../db/familyDb';

const KEYS = {
  MEMBERS: 'familyNotebookMembers',
  USERS: 'familyNotebookUsers',
  ACTIVE_USER: 'familyNotebookActiveUserId',
  MEMORIES: 'familyNotebookMemories',
  EVENTS: 'familyNotebookEvents',
  EXPENSES: 'familyNotebookExpenses',
  BUDGET_CAP: 'familyNotebookBudgetCap',
  RECIPES: 'familyNotebookRecipes',
  SHOPPING: 'familyNotebookShopping',
  SAVED: 'familyNotebookSaved',
  SAVED_PIN: 'familyNotebookSavedPin',
  SAVED_PIN_HASH: 'familyNotebookSavedPinHash',
  SAVED_PIN_SALT: 'familyNotebookSavedPinSalt',
  SAVED_PIN_ATTEMPTS: 'familyNotebookSavedPinAttempts',
  SAVED_PIN_LOCKOUT_UNTIL: 'familyNotebookSavedPinLockoutUntil',
  SAVED_LOCKED: 'familyNotebookSavedLocked',
  WIRDS: 'familyNotebookWird',
  GROWTH: 'familyNotebookGrowth',
  VACCINES: 'familyNotebookVaccines',
  TASBEEH: 'familyNotebookTasbeeh',
  CITY: 'familyNotebookCity',
  CUSTOM_CITY: 'familyNotebookCustomCity',
  ADHAN: 'familyNotebookAdhan',
  ADHAN_SOUND: 'familyNotebookAdhanSound',
  DEVICE_MODE: 'familyNotebookDeviceMode',
  FONT_SIZE: 'familyNotebookFontSize',
  CHAT_MESSAGES: 'familyNotebookChatMessages',
  RELATIVES: 'familyNotebookRelatives',
  QURAN_PAGE: 'familyNotebookQuranPage',
  QURAN_BOOKMARK: 'familyNotebookQuranBookmark',
  DAILY_TODOS: 'familyNotebookDailyTodos',
  QUIZ_QUESTIONS: 'familyNotebookQuizQuestions',
  CUSTOM_MEMORY_TYPES: 'familyNotebookCustomMemoryTypes',
  PRAYER_SETTINGS: 'familyNotebookPrayerSettings',
  CUSTOM_ADHKAR: 'familyNotebookCustomAdhkar',
  RAMADAN_PROGRAM: 'familyNotebookRamadanProgram',
  RAMADAN_DAYS: 'familyNotebookRamadanDays',
  RAMADAN_TASBEEH: 'familyNotebookRamadanTasbeeh',
  MENTION_NOTIFICATIONS: 'familyNotebookMentionNotifications',
  WALLETS: 'familyNotebookWallets',
  CUSTOM_EXPENSE_CATEGORIES: 'familyNotebookCustomExpenseCategories',
  NUMERAL_STYLE: 'familyNotebookNumeralStyle',
  DATE_DISPLAY_MODE: 'familyNotebookDateDisplayMode',
  TIME_FORMAT: 'familyNotebookTimeFormat',
  EDUCATION_RECORDS: 'familyNotebookEducationRecords',
  SAVED_INSTITUTIONS: 'familyNotebookSavedInstitutions',
  BILLS: 'familyNotebookBills',
  WEEKLY_MEAL_PLAN: 'familyNotebookWeeklyMealPlan',
  ROZNAMA_LAYOUT: 'familyNotebookRoznamaLayout',
  CUSTOM_HOLIDAYS: 'familyNotebookCustomHolidays',
  NOTIFICATION_SETTINGS: 'familyNotebookNotificationSettings',
  QUICK_SHORTCUTS: 'familyNotebookQuickShortcuts',
  DEMO_PURGED_FLAG: 'familyNotebookDemoPurgedV1'
};

export interface QuickShortcutsConfig {
  count: 5 | 10 | 15;
  items: string[];
}

export interface NotificationSettings {
  notificationsEnabled: boolean;
  busAlertEnabled: boolean;
  busAlertMinutesBefore: number;
  busAlertSound: string;
}

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  notificationsEnabled: true,
  busAlertEnabled: true,
  busAlertMinutesBefore: 5,
  busAlertSound: 'default'
};

const DEFAULT_WALLETS: WalletAccount[] = [
  { id: 'wallet-monthly', name: 'مصروف الشهر', type: 'نقدي', initialBalance: 0, emoji: '💵' },
  { id: 'wallet-savings', name: 'المطمورة', type: 'ادخار', initialBalance: 0, emoji: '🏦' }
];

// Known legacy demo record IDs to remove once from existing browser localStorage
const LEGACY_DEMO_IDS: Record<string, string[]> = {
  [KEYS.USERS]: ['usr-mom', 'usr-dad', 'usr-grandma', 'usr-kid'],
  [KEYS.MEMBERS]: ['member-dad', 'member-mom', 'member-1', 'member-2'],
  [KEYS.MEMORIES]: ['seed-1', 'seed-2', 'seed-3', 'seed-4'],
  [KEYS.GROWTH]: ['gr-1', 'gr-2', 'gr-3', 'gr-4', 'gr-5', 'gr-6', 'gr-7', 'gr-8'],
  [KEYS.VACCINES]: ['vac-1', 'vac-2', 'vac-3', 'vac-4', 'vac-5', 'vac-6', 'vac-7', 'vac-8'],
  [KEYS.EVENTS]: ['evt-1', 'evt-2'],
  [KEYS.EXPENSES]: ['exp-1', 'exp-2', 'exp-3', 'exp-4', 'exp-5'],
  [KEYS.RECIPES]: ['rec-1', 'rec-2'],
  [KEYS.SHOPPING]: ['shop-1', 'shop-2', 'shop-3', 'shop-4'],
  [KEYS.SAVED]: ['sav-1', 'sav-2', 'sav-3'],
  [KEYS.WIRDS]: ['wrd-1', 'wrd-2', 'wrd-3', 'wrd-4', 'wrd-5'],
  [KEYS.CHAT_MESSAGES]: ['msg-1', 'msg-2', 'msg-3', 'msg-4'],
  [KEYS.RELATIVES]: ['rel-1', 'rel-2', 'rel-3', 'rel-4', 'rel-5', 'rel-6']
};

function purgeLegacyDemoDataOnce(): void {
  if (typeof window === 'undefined') return;
  try {
    if (localStorage.getItem(KEYS.DEMO_PURGED_FLAG) === 'true') return;

    Object.entries(LEGACY_DEMO_IDS).forEach(([storageKey, demoIds]) => {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return;
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const demoSet = new Set(demoIds);
          const filtered = parsed.filter((item) => !item || !demoSet.has(item.id));
          if (storageKey === KEYS.USERS && filtered.length === 0) {
            localStorage.setItem(storageKey, JSON.stringify(seedUsers));
          } else {
            localStorage.setItem(storageKey, JSON.stringify(filtered));
          }
        }
      } catch {
        // Ignore malformed legacy entry
      }
    });

    const activeId = localStorage.getItem(KEYS.ACTIVE_USER);
    if (activeId && LEGACY_DEMO_IDS[KEYS.USERS].includes(activeId)) {
      localStorage.setItem(KEYS.ACTIVE_USER, seedUsers[0].id);
    }

    localStorage.setItem(KEYS.DEMO_PURGED_FLAG, 'true');
  } catch (e) {
    console.warn('Demo purge skipped', e);
  }
}

purgeLegacyDemoDataOnce();

function safeGet<T>(key: string, fallback: T): T {
  const cached = getCachedValue<T>(key);
  if (cached !== undefined) {
    return cached;
  }
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as T;
    setCachedAndPersist(key, parsed);
    return parsed;
  } catch {
    return fallback;
  }
}

function safeSet<T>(key: string, value: T): void {
  setCachedAndPersist(key, value);
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // IndexedDB holds the full dataset even if localStorage hits its 5MB quota
  }
}

export const Storage = {
  getMembers(): FamilyMember[] {
    return safeGet<FamilyMember[]>(KEYS.MEMBERS, seedMembers);
  },
  setMembers(members: FamilyMember[]): void {
    safeSet(KEYS.MEMBERS, members);
  },

  getUsers(): UserProfile[] {
    const stored = safeGet<UserProfile[]>(KEYS.USERS, seedUsers);
    return stored.length > 0 ? stored : seedUsers;
  },
  setUsers(users: UserProfile[]): void {
    safeSet(KEYS.USERS, users.length > 0 ? users : seedUsers);
  },

  getActiveUserId(): string {
    return localStorage.getItem(KEYS.ACTIVE_USER) || seedUsers[0].id;
  },
  setActiveUserId(id: string): void {
    localStorage.setItem(KEYS.ACTIVE_USER, id);
  },

  getMemories(): Memory[] {
    return safeGet<Memory[]>(KEYS.MEMORIES, seedMemories);
  },
  setMemories(memories: Memory[]): void {
    safeSet(KEYS.MEMORIES, memories);
  },

  getGrowthRecords(): GrowthRecord[] {
    return safeGet<GrowthRecord[]>(KEYS.GROWTH, seedGrowthRecords);
  },
  setGrowthRecords(records: GrowthRecord[]): void {
    safeSet(KEYS.GROWTH, records);
  },

  getVaccines(): VaccineRecord[] {
    return safeGet<VaccineRecord[]>(KEYS.VACCINES, seedVaccines);
  },
  setVaccines(vaccines: VaccineRecord[]): void {
    safeSet(KEYS.VACCINES, vaccines);
  },

  getEvents(): HealthEvent[] {
    return safeGet<HealthEvent[]>(KEYS.EVENTS, seedEvents);
  },
  setEvents(events: HealthEvent[]): void {
    safeSet(KEYS.EVENTS, events);
  },

  getExpenses(): ExpenseItem[] {
    return safeGet<ExpenseItem[]>(KEYS.EXPENSES, seedExpenses);
  },
  setExpenses(expenses: ExpenseItem[]): void {
    safeSet(KEYS.EXPENSES, expenses);
  },

  getMonthlyBudgetCap(): number {
    const raw = localStorage.getItem(KEYS.BUDGET_CAP);
    return raw ? parseFloat(raw) : 150000;
  },
  setMonthlyBudgetCap(cap: number): void {
    localStorage.setItem(KEYS.BUDGET_CAP, String(cap));
  },

  getRecipes(): RecipeItem[] {
    return safeGet<RecipeItem[]>(KEYS.RECIPES, seedRecipes);
  },
  setRecipes(recipes: RecipeItem[]): void {
    safeSet(KEYS.RECIPES, recipes);
  },

  getShopping(): ShoppingItem[] {
    return safeGet<ShoppingItem[]>(KEYS.SHOPPING, seedShopping);
  },
  setShopping(shopping: ShoppingItem[]): void {
    safeSet(KEYS.SHOPPING, shopping);
  },

  getSaved(): SavedItem[] {
    return safeGet<SavedItem[]>(KEYS.SAVED, seedSaved);
  },
  setSaved(saved: SavedItem[]): void {
    safeSet(KEYS.SAVED, saved);
  },

  // NOTE: UI lock only — protects SavedPage behind a PIN gate, NOT data encryption at rest.
  getSavedPin(): string {
    return '';
  },
  hasSavedPin(): boolean {
    return Boolean(
      localStorage.getItem(KEYS.SAVED_PIN_HASH) || localStorage.getItem(KEYS.SAVED_PIN)
    );
  },
  async migrateLegacySavedPin(): Promise<boolean> {
    const legacyPin = localStorage.getItem(KEYS.SAVED_PIN);
    if (legacyPin !== null) {
      if (/^\d{4}$/.test(legacyPin) && !localStorage.getItem(KEYS.SAVED_PIN_HASH)) {
        await this.setSavedPin(legacyPin);
      } else {
        localStorage.removeItem(KEYS.SAVED_PIN);
      }
    }
    return Boolean(localStorage.getItem(KEYS.SAVED_PIN_HASH));
  },
  async setSavedPin(pin: string): Promise<void> {
    let salt = localStorage.getItem(KEYS.SAVED_PIN_SALT);
    if (!salt) {
      const bytes = new Uint8Array(16);
      crypto.getRandomValues(bytes);
      salt = Array.from(bytes)
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
      localStorage.setItem(KEYS.SAVED_PIN_SALT, salt);
    }
    const data = new TextEncoder().encode(`${salt}:${pin}`);
    const digest = await crypto.subtle.digest('SHA-256', data);
    const hashHex = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    localStorage.setItem(KEYS.SAVED_PIN_HASH, hashHex);
    localStorage.removeItem(KEYS.SAVED_PIN);
  },
  async verifySavedPin(pin: string): Promise<boolean> {
    await this.migrateLegacySavedPin();
    const storedHash = localStorage.getItem(KEYS.SAVED_PIN_HASH);
    const salt = localStorage.getItem(KEYS.SAVED_PIN_SALT);
    if (!storedHash || !salt) return false;
    const data = new TextEncoder().encode(`${salt}:${pin}`);
    const digest = await crypto.subtle.digest('SHA-256', data);
    const candidateHex = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    return candidateHex === storedHash;
  },
  getSavedPinLockoutSeconds(): number {
    const until = Number(localStorage.getItem(KEYS.SAVED_PIN_LOCKOUT_UNTIL) || 0);
    if (!Number.isFinite(until) || until <= Date.now()) return 0;
    return Math.ceil((until - Date.now()) / 1000);
  },
  getSavedPinFailedAttempts(): number {
    const until = Number(localStorage.getItem(KEYS.SAVED_PIN_LOCKOUT_UNTIL) || 0);
    if (until > 0 && until <= Date.now()) {
      localStorage.removeItem(KEYS.SAVED_PIN_LOCKOUT_UNTIL);
      localStorage.removeItem(KEYS.SAVED_PIN_ATTEMPTS);
      return 0;
    }
    const n = Number(localStorage.getItem(KEYS.SAVED_PIN_ATTEMPTS) || 0);
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  },
  recordSavedPinFailedAttempt(): { failedAttempts: number; lockoutSeconds: number } {
    const nextAttempts = this.getSavedPinFailedAttempts() + 1;
    localStorage.setItem(KEYS.SAVED_PIN_ATTEMPTS, String(nextAttempts));
    let lockoutSeconds = 0;
    if (nextAttempts >= 5) {
      const lockoutUntil = Date.now() + 30000;
      localStorage.setItem(KEYS.SAVED_PIN_LOCKOUT_UNTIL, String(lockoutUntil));
      lockoutSeconds = 30;
    }
    return { failedAttempts: nextAttempts, lockoutSeconds };
  },
  clearSavedPinLockout(): void {
    localStorage.removeItem(KEYS.SAVED_PIN_ATTEMPTS);
    localStorage.removeItem(KEYS.SAVED_PIN_LOCKOUT_UNTIL);
  },

  getIsSavedLocked(): boolean {
    return localStorage.getItem(KEYS.SAVED_LOCKED) === 'true';
  },
  setIsSavedLocked(locked: boolean): void {
    localStorage.setItem(KEYS.SAVED_LOCKED, locked ? 'true' : 'false');
  },

  getWirds(): WirdItem[] {
    return safeGet<WirdItem[]>(KEYS.WIRDS, seedWirds);
  },
  setWirds(wirds: WirdItem[]): void {
    safeSet(KEYS.WIRDS, wirds);
  },

  getTasbeeh(): number {
    const raw = localStorage.getItem(KEYS.TASBEEH);
    return raw ? parseInt(raw, 10) : 0;
  },
  setTasbeeh(count: number): void {
    localStorage.setItem(KEYS.TASBEEH, String(count));
  },

  getCity(): string {
    const saved = localStorage.getItem(KEYS.CITY);
    if (saved && cityCoords[saved]) return saved;
    return 'damascus';
  },
  setCity(city: string): void {
    localStorage.setItem(KEYS.CITY, cityCoords[city] ? city : 'damascus');
  },

  getCustomCity(): { name: string; lat: number; lon: number } | null {
    return safeGet(KEYS.CUSTOM_CITY, null);
  },
  setCustomCity(city: { name: string; lat: number; lon: number }): void {
    safeSet(KEYS.CUSTOM_CITY, city);
  },

  getAdhanEnabled(): boolean {
    return localStorage.getItem(KEYS.ADHAN) === 'on';
  },
  setAdhanEnabled(enabled: boolean): void {
    localStorage.setItem(KEYS.ADHAN, enabled ? 'on' : 'off');
  },

  getNotificationSettings(): NotificationSettings {
    const saved = safeGet<Partial<NotificationSettings>>(
      KEYS.NOTIFICATION_SETTINGS,
      DEFAULT_NOTIFICATION_SETTINGS
    );
    return {
      notificationsEnabled:
        typeof saved.notificationsEnabled === 'boolean' ? saved.notificationsEnabled : true,
      busAlertEnabled:
        typeof saved.busAlertEnabled === 'boolean' ? saved.busAlertEnabled : true,
      busAlertMinutesBefore:
        typeof saved.busAlertMinutesBefore === 'number' && saved.busAlertMinutesBefore > 0
          ? saved.busAlertMinutesBefore
          : 5,
      busAlertSound:
        typeof saved.busAlertSound === 'string' && saved.busAlertSound.trim()
          ? saved.busAlertSound
          : 'default'
    };
  },
  setNotificationSettings(settings: NotificationSettings): void {
    safeSet(KEYS.NOTIFICATION_SETTINGS, settings);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('family-notification-settings-updated'));
    }
  },

  getAdhanSoundEnabled(): boolean {
    return localStorage.getItem(KEYS.ADHAN_SOUND) !== 'off';
  },
  setAdhanSoundEnabled(enabled: boolean): void {
    localStorage.setItem(KEYS.ADHAN_SOUND, enabled ? 'on' : 'off');
  },

  getDeviceMode(): 'responsive' | 'android_mockup' {
    return (localStorage.getItem(KEYS.DEVICE_MODE) as 'responsive' | 'android_mockup') || 'responsive';
  },
  setDeviceMode(mode: 'responsive' | 'android_mockup'): void {
    localStorage.setItem(KEYS.DEVICE_MODE, mode);
  },

  getFontSize(): FontSize {
    return (localStorage.getItem(KEYS.FONT_SIZE) as FontSize) || 'normal';
  },
  setFontSize(size: FontSize): void {
    localStorage.setItem(KEYS.FONT_SIZE, size);
    this.applyFontSize(size);
  },
  applyFontSize(size: FontSize): void {
    if (typeof document !== 'undefined') {
      const map: Record<FontSize, string> = {
        normal: '13px',
        medium: '14.5px',
        large: '16px',
        xlarge: '18px'
      };
      const px = map[size] || '13px';
      document.documentElement.style.fontSize = px;
      document.documentElement.setAttribute('data-font-size', size);
    }
  },

  getChatMessages(): ChatMessage[] {
    return safeGet<ChatMessage[]>(KEYS.CHAT_MESSAGES, seedChatMessages);
  },
  setChatMessages(messages: ChatMessage[], fromRemote = false): void {
    safeSet(KEYS.CHAT_MESSAGES, messages);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new Event(fromRemote ? 'family-chat-remote-updated' : 'family-chat-local-updated')
      );
    }
  },

  getRelatives(): RelativeMember[] {
    return safeGet<RelativeMember[]>(KEYS.RELATIVES, seedRelatives);
  },
  setRelatives(relatives: RelativeMember[]): void {
    safeSet(KEYS.RELATIVES, relatives);
  },

  getQuranPage(): number {
    const raw = localStorage.getItem(KEYS.QURAN_PAGE);
    const num = raw ? parseInt(raw, 10) : 1;
    return num >= 1 && num <= 604 ? num : 1;
  },
  setQuranPage(page: number): void {
    localStorage.setItem(KEYS.QURAN_PAGE, String(page));
  },

  getQuranBookmark(): number {
    const raw = localStorage.getItem(KEYS.QURAN_BOOKMARK);
    const num = raw ? parseInt(raw, 10) : 1;
    return num >= 1 && num <= 604 ? num : 1;
  },
  setQuranBookmark(page: number): void {
    localStorage.setItem(KEYS.QURAN_BOOKMARK, String(page));
  },

  getDailyTodos(): Array<{ id: number; text: string; done: boolean }> {
    return safeGet<Array<{ id: number; text: string; done: boolean }>>(KEYS.DAILY_TODOS, []);
  },
  setDailyTodos(todos: Array<{ id: number; text: string; done: boolean }>): void {
    safeSet(KEYS.DAILY_TODOS, todos);
  },

  getQuizQuestions(): Array<{ id: number; question: string; options: string[]; answerIndex: number; hint: string }> {
    return safeGet(KEYS.QUIZ_QUESTIONS, []);
  },
  setQuizQuestions(questions: Array<{ id: number; question: string; options: string[]; answerIndex: number; hint: string }>): void {
    safeSet(KEYS.QUIZ_QUESTIONS, questions);
  },

  getCustomMemoryTypes(): CustomMemoryType[] {
    return safeGet<CustomMemoryType[]>(KEYS.CUSTOM_MEMORY_TYPES, []);
  },
  setCustomMemoryTypes(types: CustomMemoryType[]): void {
    safeSet(KEYS.CUSTOM_MEMORY_TYPES, types);
  },

  getPrayerSettings(): PrayerSettings {
    const saved = safeGet<Partial<PrayerSettings>>(KEYS.PRAYER_SETTINGS, {});
    return {
      ...DEFAULT_PRAYER_SETTINGS,
      ...saved,
      offsets: {
        ...DEFAULT_PRAYER_SETTINGS.offsets,
        ...(saved.offsets || {})
      }
    };
  },
  setPrayerSettings(settings: PrayerSettings): void {
    safeSet(KEYS.PRAYER_SETTINGS, settings);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('family-display-prefs-changed'));
    }
  },

  getCustomAdhkar(): CustomDhikr[] {
    return safeGet<CustomDhikr[]>(KEYS.CUSTOM_ADHKAR, []);
  },
  setCustomAdhkar(items: CustomDhikr[]): void {
    safeSet(KEYS.CUSTOM_ADHKAR, items);
  },

  getRamadanProgram(): RamadanProgramItem[] {
    return safeGet<RamadanProgramItem[]>(KEYS.RAMADAN_PROGRAM, defaultRamadanProgram);
  },
  setRamadanProgram(items: RamadanProgramItem[]): void {
    safeSet(KEYS.RAMADAN_PROGRAM, items);
  },

  getRamadanCompletedDays(): number[] {
    return safeGet<number[]>(KEYS.RAMADAN_DAYS, []);
  },
  setRamadanCompletedDays(days: number[]): void {
    safeSet(KEYS.RAMADAN_DAYS, days);
  },

  getRamadanTasbeeh(): Record<string, number> {
    return safeGet<Record<string, number>>(KEYS.RAMADAN_TASBEEH, {});
  },
  setRamadanTasbeeh(counts: Record<string, number>): void {
    safeSet(KEYS.RAMADAN_TASBEEH, counts);
  },

  getNotifications(): MentionNotification[] {
    return safeGet<MentionNotification[]>(KEYS.MENTION_NOTIFICATIONS, []);
  },
  setNotifications(items: MentionNotification[]): void {
    safeSet(KEYS.MENTION_NOTIFICATIONS, items);
  },

  getWallets(): WalletAccount[] {
    const saved = safeGet<WalletAccount[]>(KEYS.WALLETS, DEFAULT_WALLETS);
    return saved.length > 0 ? saved : DEFAULT_WALLETS;
  },
  setWallets(wallets: WalletAccount[]): void {
    safeSet(KEYS.WALLETS, wallets.length > 0 ? wallets : DEFAULT_WALLETS);
  },

  getCustomExpenseCategories(): ExpenseCategoryDef[] {
    return safeGet<ExpenseCategoryDef[]>(KEYS.CUSTOM_EXPENSE_CATEGORIES, []);
  },
  setCustomExpenseCategories(categories: ExpenseCategoryDef[]): void {
    safeSet(KEYS.CUSTOM_EXPENSE_CATEGORIES, categories);
  },

  getNumeralStyle(): NumeralStyle {
    const val = localStorage.getItem(KEYS.NUMERAL_STYLE);
    return val === 'arabic' || val === 'english' ? val : 'english';
  },
  setNumeralStyle(style: NumeralStyle): void {
    localStorage.setItem(KEYS.NUMERAL_STYLE, style);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('family-display-prefs-changed'));
    }
  },

  getDateDisplayMode(): DateDisplayMode {
    const val = localStorage.getItem(KEYS.DATE_DISPLAY_MODE);
    return val === 'gregorian' || val === 'hijri' || val === 'both' ? val : 'gregorian';
  },
  setDateDisplayMode(mode: DateDisplayMode): void {
    localStorage.setItem(KEYS.DATE_DISPLAY_MODE, mode);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('family-display-prefs-changed'));
    }
  },

  getTimeFormat(): TimeFormat {
    const val = localStorage.getItem(KEYS.TIME_FORMAT);
    return val === '12' || val === '24' ? val : '12';
  },
  setTimeFormat(format: TimeFormat): void {
    localStorage.setItem(KEYS.TIME_FORMAT, format);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('family-display-prefs-changed'));
    }
  },

  getEducationRecords(): ChildEducationRecord[] {
    return safeGet<ChildEducationRecord[]>(KEYS.EDUCATION_RECORDS, []);
  },
  setEducationRecords(records: ChildEducationRecord[]): void {
    safeSet(KEYS.EDUCATION_RECORDS, records);
  },

  getSavedInstitutions(): SavedInstitution[] {
    return safeGet<SavedInstitution[]>(KEYS.SAVED_INSTITUTIONS, []);
  },
  setSavedInstitutions(institutions: SavedInstitution[]): void {
    safeSet(KEYS.SAVED_INSTITUTIONS, institutions);
  },

  getBills(): HouseholdBill[] {
    return safeGet<HouseholdBill[]>(KEYS.BILLS, []);
  },
  setBills(bills: HouseholdBill[]): void {
    safeSet(KEYS.BILLS, bills);
  },

  getWeeklyMealPlan(): WeeklyMealPlan {
    return safeGet<WeeklyMealPlan>(KEYS.WEEKLY_MEAL_PLAN, {});
  },
  setWeeklyMealPlan(plan: WeeklyMealPlan): void {
    safeSet(KEYS.WEEKLY_MEAL_PLAN, plan);
  },

  getRoznamaLayout(): RoznamaLayoutStyle {
    const raw = localStorage.getItem(KEYS.ROZNAMA_LAYOUT);
    if (
      raw === 'original' ||
      raw === 'large_prayers' ||
      raw === 'gregorian_calendar' ||
      raw === 'hijri_calendar' ||
      raw === 'analog_clock'
    ) {
      return raw;
    }
    return 'original';
  },
  setRoznamaLayout(layout: RoznamaLayoutStyle): void {
    localStorage.setItem(KEYS.ROZNAMA_LAYOUT, layout);
  },

  getCustomHolidays(): CustomHoliday[] {
    return safeGet<CustomHoliday[]>(KEYS.CUSTOM_HOLIDAYS, []);
  },
  setCustomHolidays(items: CustomHoliday[]): void {
    safeSet(KEYS.CUSTOM_HOLIDAYS, items);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('family-custom-holidays-changed'));
    }
  },

  getQuickShortcutsConfig(): QuickShortcutsConfig {
    const saved = safeGet<Partial<QuickShortcutsConfig>>(KEYS.QUICK_SHORTCUTS, {
      count: 5,
      items: []
    });
    const validCount: 5 | 10 | 15 =
      saved.count === 10 || saved.count === 15 ? saved.count : 5;
    const items = Array.isArray(saved.items)
      ? saved.items.filter((x): x is string => typeof x === 'string')
      : [];
    return { count: validCount, items };
  },
  setQuickShortcutsConfig(cfg: QuickShortcutsConfig): void {
    safeSet(KEYS.QUICK_SHORTCUTS, cfg);
  },

  exportAllBackupData(): string {
    const payload = {
      app: 'دفتر العيلة - Family Notebook Backup',
      version: '2.1.0',
      exportedAt: new Date().toISOString(),
      data: {
        members: this.getMembers(),
        users: this.getUsers(),
        relatives: this.getRelatives(),
        memories: this.getMemories(),
        growthRecords: this.getGrowthRecords(),
        vaccines: this.getVaccines(),
        events: this.getEvents(),
        expenses: this.getExpenses(),
        monthlyBudgetCap: this.getMonthlyBudgetCap(),
        recipes: this.getRecipes(),
        shopping: this.getShopping(),
        saved: this.getSaved(),
        wirds: this.getWirds(),
        chat: this.getChatMessages(),
        educationRecords: this.getEducationRecords(),
        savedInstitutions: this.getSavedInstitutions(),
        bills: this.getBills(),
        weeklyMealPlan: this.getWeeklyMealPlan(),
        customHolidays: this.getCustomHolidays(),
        city: this.getCity()
      }
    };
    return JSON.stringify(payload, null, 2);
  },

  importAllBackupData(jsonStr: string): boolean {
    try {
      const parsed = JSON.parse(jsonStr);
      const d = parsed.data || parsed;
      if (Array.isArray(d.members)) this.setMembers(d.members);
      if (Array.isArray(d.users)) this.setUsers(d.users);
      if (Array.isArray(d.relatives)) this.setRelatives(d.relatives);
      if (Array.isArray(d.memories)) this.setMemories(d.memories);
      if (Array.isArray(d.growthRecords)) this.setGrowthRecords(d.growthRecords);
      if (Array.isArray(d.vaccines)) this.setVaccines(d.vaccines);
      if (Array.isArray(d.events)) this.setEvents(d.events);
      if (Array.isArray(d.expenses)) this.setExpenses(d.expenses);
      if (typeof d.monthlyBudgetCap === 'number') this.setMonthlyBudgetCap(d.monthlyBudgetCap);
      if (Array.isArray(d.recipes)) this.setRecipes(d.recipes);
      if (Array.isArray(d.shopping)) this.setShopping(d.shopping);
      if (Array.isArray(d.saved)) this.setSaved(d.saved);
      if (Array.isArray(d.wirds)) this.setWirds(d.wirds);
      if (Array.isArray(d.chat)) this.setChatMessages(d.chat);
      if (Array.isArray(d.educationRecords)) this.setEducationRecords(d.educationRecords);
      if (Array.isArray(d.savedInstitutions)) this.setSavedInstitutions(d.savedInstitutions);
      if (Array.isArray(d.bills)) this.setBills(d.bills);
      if (d.weeklyMealPlan && typeof d.weeklyMealPlan === 'object') {
        this.setWeeklyMealPlan(d.weeklyMealPlan);
      }
      if (Array.isArray(d.customHolidays)) {
        this.setCustomHolidays(d.customHolidays);
      }
      return true;
    } catch (e) {
      console.error('Backup restore failed', e);
      return false;
    }
  }
};
