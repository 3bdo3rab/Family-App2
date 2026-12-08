import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import { MessageCircle, BellRing, X } from 'lucide-react';
import {
  AppTab,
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
  Role,
  MemoryType,
  EventType,
  ExpenseKind,
  SavedType,
  RelativeMember,
  IslamicSubTab,
  CustomMemoryType,
  MentionNotification,
  MentionSourceType,
  WalletAccount,
  ExpenseCategoryDef,
  RecurrenceRule,
  TransactionPriority,
  ChildEducationRecord,
  SavedInstitution,
  HouseholdBill,
  WeekDayKey,
  MealPlanEntry,
  WeeklyMealPlan,
  FamilyDomainId,
  FamilyWorkspaceInfo,
  ChatMessage
} from './types';
import { Storage } from './data/storage';
import { DEFAULT_MEMORY_TYPES, seedUsers } from './data/mockData';
import { TopBar } from './components/common/TopBar';
import { Sidebar } from './components/common/Sidebar';
import { MobileBottomNav } from './components/common/MobileBottomNav';
import { HomePage } from './components/pages/HomePage';
import { MemoriesPage } from './components/pages/MemoriesPage';
import { FamilyPage } from './components/pages/FamilyPage';
import { CalendarPage } from './components/pages/CalendarPage';
import { HealthPage } from './components/pages/HealthPage';
import { ExpensePage } from './components/pages/ExpensePage';
import {
  KitchenPage,
  computeShoppingItemTotalNewSyp,
  formatNewSyp
} from './components/pages/KitchenPage';
import { RecipesPage } from './components/pages/RecipesPage';
import { BillsPage } from './components/pages/BillsPage';
import { SavedPage } from './components/pages/SavedPage';
import { IslamicPage } from './components/pages/IslamicPage';
import { GamesPage } from './components/pages/GamesPage';
import { HubPage } from './components/pages/HubPage';
import { CleanArchitecturePage } from './components/pages/CleanArchitecturePage';
import { HomeAffairsPage } from './components/pages/HomeAffairsPage';
import { EducationPage } from './components/pages/EducationPage';
import { ChatPage } from './components/pages/ChatPage';
import { RelativesPage } from './components/pages/RelativesPage';
import { UsersPage } from './components/pages/UsersPage';
import { Modals } from './components/modals/Modals';
import { AddTransactionModal } from './components/modals/AddTransactionModal';
import { CategoryManagerModal } from './components/modals/CategoryManagerModal';
import { SettingsModal } from './components/modals/SettingsModal';
import { FamilySyncModal } from './components/modals/FamilySyncModal';
import { NotificationsModal, isNotificationForUser } from './components/modals/NotificationsModal';
import { OfflineIndicator } from './components/common/OfflineIndicator';
import { ConfirmDialogHost, confirmDelete } from './components/common/ConfirmDialog';
import { formatCurrentTimeNow, getLocalISODate, useDisplayPrefs, useGlobalNumeralSync } from './utils/formatPrefs';
import { initNativeNotifications, sendNativeNotification, syncBusNotifications } from './utils/nativeNotifications';
import { updateWidgetShopping } from './utils/androidWidgetBridge';
import { addSyncLog } from './utils/syncLogger';
import {
  MAIN_DISH_CATEGORIES,
  SYRIAN_FAMOUS_RECIPES,
  SyrianRecipeSuggestion
} from './data/syrianRecipes';
import { WEEK_DAYS } from './components/recipes/WeeklyMealPlanView';
import {
  FAMILY_DOMAIN_IDS,
  RemoteDomainSnapshot,
  createFamilyWorkspace,
  ensureUserAccount,
  joinFamilyWorkspaceByCode,
  loadFamilyWorkspaceInfo,
  mergeShoppingLists,
  nextItemStamp,
  normalizeIncomingDomainPayload,
  pushFamilyDomain,
  renameFamilyWorkspace,
  rotateFamilyInviteCode,
  signInFamilyWithGoogle,
  signOutFamily,
  subscribeAuth,
  subscribeToFamilyDomains,
  unlinkFromFamilyWorkspace
} from './firebase/familySyncService';
import {
  enqueueSyncOperation,
  getPendingSyncCount,
  getPendingSyncItems,
  markSyncItemFailed,
  removeSyncItemIfUnchanged
} from './db/familyDb';
import {
  getIngredientQuantity,
  isIngredientAvailable,
  normalizeIngredientKey,
  parseQuantityString,
  parseRecipeIngredients
} from './utils/recipeUtils';
import {
  ensureMemberInviteTags,
  formatMemberInviteCode,
  isMemberAppUser,
  parseMemberInviteCode
} from './utils/familyAccounts';

const memberToUserProfile = (m: FamilyMember): UserProfile => ({
  id: m.id,
  name: m.name,
  role: m.role || 'أخرى',
  avatar: m.emoji || '👤',
  isCurrent: false
});

const mergeAndUnifyFamilyProfiles = (
  rawMembers: FamilyMember[],
  rawUsers: UserProfile[],
  rawActiveId: string
): { members: FamilyMember[]; users: UserProfile[]; activeUserId: string } => {
  const mergedMembers: FamilyMember[] = [...rawMembers];
  const existingIds = new Set(mergedMembers.map((m) => m.id));
  const existingNames = new Set(mergedMembers.map((m) => m.name.trim().toLowerCase()));

  // Promote any legacy custom users (excluding the generic 'usr-default' placeholder) into account-enabled family members
  for (const u of rawUsers) {
    const cleanName = (u.name || '').trim();
    if (!cleanName || u.id === 'usr-default' || cleanName === 'حساب العيلة') continue;
    if (!existingIds.has(u.id) && !existingNames.has(cleanName.toLowerCase())) {
      mergedMembers.push({
        id: u.id,
        name: cleanName,
        birthDate: '',
        emoji: u.avatar || '👤',
        role: u.role || 'أخرى',
        hasAccount: true
      });
      existingIds.add(u.id);
      existingNames.add(cleanName.toLowerCase());
    }
  }

  const taggedMembers = ensureMemberInviteTags(mergedMembers);

  // Only account-enabled members (e.g. Father, Mother, Adults) appear in the app-user switcher; children stay as family members
  const accountMembers = taggedMembers.filter(isMemberAppUser);
  const unifiedUsers: UserProfile[] =
    accountMembers.length > 0
      ? accountMembers.map(memberToUserProfile)
      : taggedMembers.length > 0
      ? [memberToUserProfile(taggedMembers[0])]
      : seedUsers;

  const matchedById = unifiedUsers.find((u) => u.id === rawActiveId);
  const resolvedActiveId = matchedById ? matchedById.id : unifiedUsers[0].id;

  return {
    members: taggedMembers,
    users: unifiedUsers,
    activeUserId: resolvedActiveId
  };
};

export default function App() {
  const { numeralStyle } = useDisplayPrefs();
  useGlobalNumeralSync(numeralStyle);

  // Navigation & View Mode
  const [activeTab, setActiveTab] = useState<AppTab>('الرئيسية');
  const [islamicSubTab, setIslamicSubTab] = useState<IslamicSubTab>('home');
  const [sectionResetKey, setSectionResetKey] = useState<number>(0);

  // Unified Family Members = App Users (single source of truth)
  const initialUnified = useRef<{
    members: FamilyMember[];
    users: UserProfile[];
    activeUserId: string;
  } | null>(null);
  if (!initialUnified.current) {
    const unified = mergeAndUnifyFamilyProfiles(
      Storage.getMembers(),
      Storage.getUsers(),
      Storage.getActiveUserId()
    );
    Storage.setMembers(unified.members);
    Storage.setUsers(unified.users);
    Storage.setActiveUserId(unified.activeUserId);
    initialUnified.current = unified;
  }

  const [members, setMembers] = useState<FamilyMember[]>(initialUnified.current.members);
  const [users, setUsers] = useState<UserProfile[]>(initialUnified.current.users);
  const [activeUserId, setActiveUserId] = useState<string>(initialUnified.current.activeUserId);
  const activeUser = users.find((u) => u.id === activeUserId) || users[0];

  // Core Data State
  const [memories, setMemories] = useState<Memory[]>(() => Storage.getMemories());
  const [growthRecords, setGrowthRecords] = useState<GrowthRecord[]>(() => Storage.getGrowthRecords());
  const [vaccines, setVaccines] = useState<VaccineRecord[]>(() => Storage.getVaccines());
  const [events, setEvents] = useState<HealthEvent[]>(() => Storage.getEvents());
  const [expenses, setExpenses] = useState<ExpenseItem[]>(() => Storage.getExpenses());
  const [monthlyBudgetCap, setMonthlyBudgetCap] = useState<number>(() => Storage.getMonthlyBudgetCap());
  const [recipes, setRecipes] = useState<RecipeItem[]>(() => Storage.getRecipes());
  const [shopping, setShopping] = useState<ShoppingItem[]>(() => Storage.getShopping());
  const [savedItems, setSavedItems] = useState<SavedItem[]>(() => Storage.getSaved());
  const [wirds, setWirds] = useState<WirdItem[]>(() => Storage.getWirds());
  const [relatives, setRelatives] = useState<RelativeMember[]>(() => Storage.getRelatives());
  const [customMemoryTypes, setCustomMemoryTypes] = useState<CustomMemoryType[]>(() =>
    Storage.getCustomMemoryTypes()
  );
  const [notifications, setNotifications] = useState<MentionNotification[]>(() =>
    Storage.getNotifications()
  );
  const [wallets, setWallets] = useState<WalletAccount[]>(() => Storage.getWallets());
  const [customExpenseCategories, setCustomExpenseCategories] = useState<ExpenseCategoryDef[]>(() =>
    Storage.getCustomExpenseCategories()
  );
  const [educationRecords, setEducationRecords] = useState<ChildEducationRecord[]>(() =>
    Storage.getEducationRecords()
  );
  const [savedInstitutions, setSavedInstitutions] = useState<SavedInstitution[]>(() =>
    Storage.getSavedInstitutions()
  );
  const [bills, setBills] = useState<HouseholdBill[]>(() => Storage.getBills());
  const [weeklyMealPlan, setWeeklyMealPlan] = useState<WeeklyMealPlan>(() =>
    Storage.getWeeklyMealPlan()
  );

  // Real-Time Family Cloud Sync State (Firebase Auth + Firestore)
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [workspace, setWorkspace] = useState<FamilyWorkspaceInfo | null>(null);
  const [showCloudSyncModal, setShowCloudSyncModal] = useState<boolean>(false);
  const [cloudSyncing, setCloudSyncing] = useState<boolean>(false);
  const [lastSyncedLabel, setLastSyncedLabel] = useState<string | null>(null);
  const [inviteTargetMemberId, setInviteTargetMemberId] = useState<string | null>(null);
  const pendingClaimTagRef = useRef<string | null>(null);
  const pendingJoinProfileRef = useRef<{
    name: string;
    role: Role;
    birthDate: string;
  } | null>(null);
  const justJoinedWorkspaceRef = useRef<boolean>(false);

  const applyingRemoteRef = useRef<Record<FamilyDomainId, boolean>>({
    shopping_kitchen: false,
    finance: false,
    family_home: false,
    calendar_health: false,
    memories_feed: false,
    activity: false
  });
  const domainVersionsRef = useRef<Record<FamilyDomainId, number>>({
    shopping_kitchen: 1,
    finance: 1,
    family_home: 1,
    calendar_health: 1,
    memories_feed: 1,
    activity: 1
  });
  const syncReadyRef = useRef<boolean>(false);
  const domainHydratedRef = useRef<Record<FamilyDomainId, boolean>>({
    shopping_kitchen: false,
    finance: false,
    family_home: false,
    calendar_health: false,
    memories_feed: false,
    activity: false
  });
  const deletedShoppingIdsRef = useRef<Set<string>>(new Set());
  const mountedDomainsRef = useRef<Record<FamilyDomainId, boolean>>({
    shopping_kitchen: false,
    finance: false,
    family_home: false,
    calendar_health: false,
    memories_feed: false,
    activity: false
  });
  const syncTimersRef = useRef<Partial<Record<FamilyDomainId, number>>>({});
  const flushingQueueRef = useRef<boolean>(false);
  const skipNextEffectPushRef = useRef<Record<FamilyDomainId, boolean>>({
    shopping_kitchen: false,
    finance: false,
    family_home: false,
    calendar_health: false,
    memories_feed: false,
    activity: false
  });
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(0);

  const activeShopping = useMemo(
    () => shopping.filter((item) => !item.isDeleted),
    [shopping]
  );
  const prevNotifIdsRef = useRef<Set<string> | null>(null);
  const prevChatIdsRef = useRef<Set<string> | null>(null);
  const activeUserRef = useRef(activeUser);
  activeUserRef.current = activeUser;

  useEffect(() => {
    void initNativeNotifications();
  }, []);

  useEffect(() => {
    const syncBus = () => {
      void syncBusNotifications(educationRecords, Storage.getNotificationSettings());
    };
    syncBus();
    window.addEventListener('family-notification-settings-updated', syncBus);
    return () => window.removeEventListener('family-notification-settings-updated', syncBus);
  }, [educationRecords]);

  const androidBackHandlerRef = useRef<() => 'handled' | 'exit'>(() => 'exit');
  androidBackHandlerRef.current = () => {
    if (viewingMemory) {
      setViewingMemory(null);
      return 'handled';
    }
    if (viewingRecipe) {
      setViewingRecipe(null);
      return 'handled';
    }
    if (viewingSaved) {
      setViewingSaved(null);
      return 'handled';
    }
    if (showCategoryManager) {
      setShowCategoryManager(false);
      return 'handled';
    }
    if (showExpenseModal) {
      setShowExpenseModal(false);
      setEditingExpense(null);
      return 'handled';
    }
    if (showMemoryModal) {
      setShowMemoryModal(false);
      setEditingMemory(null);
      return 'handled';
    }
    if (showEventModal) {
      setShowEventModal(false);
      return 'handled';
    }
    if (showRecipeModal) {
      setShowRecipeModal(false);
      setEditingRecipe(null);
      return 'handled';
    }
    if (showMemberModal) {
      setShowMemberModal(false);
      return 'handled';
    }
    if (showSettingsModal) {
      setShowSettingsModal(false);
      return 'handled';
    }
    if (showCloudSyncModal) {
      setShowCloudSyncModal(false);
      return 'handled';
    }
    if (showNotificationsModal) {
      setShowNotificationsModal(false);
      return 'handled';
    }
    if (showQuickAddModal) {
      setShowQuickAddModal(false);
      return 'handled';
    }
    if (showQuickShoppingModal) {
      setShowQuickShoppingModal(false);
      return 'handled';
    }
    if (tabHistoryRef.current.length > 0) {
      const prevTab = tabHistoryRef.current.pop()!;
      setActiveTab(prevTab);
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return 'handled';
    }
    if (activeTab !== 'الرئيسية') {
      setActiveTab('الرئيسية');
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return 'handled';
    }
    return 'exit';
  };

  useEffect(() => {
    (window as unknown as { __handleAndroidBack?: () => 'handled' | 'exit' }).__handleAndroidBack =
      () => androidBackHandlerRef.current();
    return () => {
      delete (window as unknown as { __handleAndroidBack?: () => 'handled' | 'exit' })
        .__handleAndroidBack;
    };
  }, []);

  // Modals State
  const [showMemberModal, setShowMemberModal] = useState(false);
  const [defaultMemberHasAccount, setDefaultMemberHasAccount] = useState(false);
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);

  const [showMemoryModal, setShowMemoryModal] = useState(false);
  const [editingMemory, setEditingMemory] = useState<Memory | null>(null);
  const [viewingMemory, setViewingMemory] = useState<Memory | null>(null);

  const [showEventModal, setShowEventModal] = useState(false);
  const [eventPresetType, setEventPresetType] = useState<EventType | undefined>();
  const [eventPresetDate, setEventPresetDate] = useState<string | undefined>();

  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [editingExpense, setEditingExpense] = useState<ExpenseItem | null>(null);
  const [expensePreset, setExpensePreset] = useState<{
    kind?: ExpenseKind;
    walletId?: string;
    category?: string;
  } | null>(null);
  const [showCategoryManager, setShowCategoryManager] = useState(false);

  const [showRecipeModal, setShowRecipeModal] = useState(false);
  const [editingRecipe, setEditingRecipe] = useState<RecipeItem | null>(null);
  const [viewingRecipe, setViewingRecipe] = useState<RecipeItem | null>(null);

  const [showSavedModal, setShowSavedModal] = useState(false);
  const [viewingSaved, setViewingSaved] = useState<SavedItem | null>(null);

  const [showAddUserModal, setShowAddUserModal] = useState(false);
  const [showQuickAddModal, setShowQuickAddModal] = useState(false);
  const [showQuickShoppingModal, setShowQuickShoppingModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showNotificationsModal, setShowNotificationsModal] = useState(false);

  // Toast & Live Mention Banner State
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [liveMentionBanner, setLiveMentionBanner] = useState<MentionNotification | null>(null);
  const [dismissedUnreadBanner, setDismissedUnreadBanner] = useState<boolean>(false);

  // Universal section navigation: tapping any section icon always returns to that section's main screen
  const tabHistoryRef = useRef<AppTab[]>([]);

  const handleNavigateSection = (tab: AppTab) => {
    if (tab !== activeTab) {
      if (tab === 'الرئيسية') {
        tabHistoryRef.current = [];
      } else {
        tabHistoryRef.current = [...tabHistoryRef.current.slice(-19), activeTab];
      }
    }
    setActiveTab(tab);
    setIslamicSubTab('home');
    setViewingMemory(null);
    setViewingRecipe(null);
    setViewingSaved(null);
    setShowSettingsModal(false);
    setShowNotificationsModal(false);
    setShowQuickAddModal(false);
    if (tab !== 'إسلاميات') {
      setSectionResetKey((k) => k + 1);
    }
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  const triggerLiveMentionBanner = (notif: MentionNotification) => {
    setLiveMentionBanner(notif);
    setTimeout(() => {
      setLiveMentionBanner((prev) => (prev?.id === notif.id ? null : prev));
    }, 6500);
  };

  const createMentionNotifications = (
    taggedMembers: string[] | undefined,
    sourceType: MentionSourceType,
    sourceId: string,
    sourceTitle: string,
    targetTab: AppTab
  ) => {
    if (!taggedMembers || taggedMembers.length === 0) return;

    const nowLabel = formatCurrentTimeNow();

    const newNotifs: MentionNotification[] = taggedMembers.map((target, idx) => ({
      id: `notif-${Date.now()}-${idx}`,
      targetMember: target,
      fromUser: activeUser.name,
      fromAvatar: activeUser.avatar,
      sourceType,
      sourceId,
      sourceTitle,
      targetTab,
      createdAt: `اليوم · ${nowLabel}`,
      read: false
    }));

    setNotifications((prev) => {
      const updated = [...newNotifs, ...prev].slice(0, 100);
      Storage.setNotifications(updated);
      return updated;
    });
    setDismissedUnreadBanner(false);

    const taggedList = taggedMembers.map((t) => `@${t}`).join(' ، ');
    showToast(`🔔 تم إرسال إشعار «في حدا ذكرك» إلى ${taggedList}`);

    const bannerTarget =
      newNotifs.find((n) => isNotificationForUser(n, activeUser.name)) || newNotifs[0];
    if (bannerTarget) {
      triggerLiveMentionBanner(bannerTarget);
    }
  };

  const handleOpenNotification = (notif: MentionNotification) => {
    setNotifications((prev) => {
      const updated = prev.map((n) => (n.id === notif.id ? { ...n, read: true } : n));
      Storage.setNotifications(updated);
      return updated;
    });
    setShowNotificationsModal(false);
    setLiveMentionBanner(null);
    setActiveTab(notif.targetTab);

    if (notif.sourceType === 'memory') {
      const mem = memories.find((m) => m.id === notif.sourceId);
      if (mem) setViewingMemory(mem);
    } else if (notif.sourceType === 'recipe') {
      const rec = recipes.find((r) => r.id === notif.sourceId);
      if (rec) setViewingRecipe(rec);
    } else if (notif.sourceType === 'saved') {
      const sav = savedItems.find((s) => s.id === notif.sourceId);
      if (sav) setViewingSaved(sav);
    }
  };

  const handleMarkAllNotificationsRead = () => {
    const updated = notifications.map((n) => ({ ...n, read: true }));
    setNotifications(updated);
    Storage.setNotifications(updated);
    showToast('تم تحديد جميع الإشعارات كمقروءة ✓');
  };

  const handleDeleteNotification = async (id: string) => {
    const target = notifications.find((n) => n.id === id);
    const ok = await confirmDelete({
      title: 'حذف الإشعار؟',
      itemName: target?.sourceTitle,
      message: 'هل تريد إزالة هذا الإشعار من السجل؟'
    });
    if (!ok) return;
    const updated = notifications.filter((n) => n.id !== id);
    setNotifications(updated);
    Storage.setNotifications(updated);
  };

  const handleClearAllNotifications = async () => {
    const ok = await confirmDelete({
      title: 'مسح جميع الإشعارات؟',
      message: 'سيتم تنظيف سجل الإشعارات بالكامل.',
      confirmLabel: 'نعم، مسح الكل'
    });
    if (!ok) return;
    setNotifications([]);
    Storage.setNotifications([]);
    showToast('تم مسح سجل الإشعارات');
  };

  // Reload all state after JSON Backup Restore
  const handleRestoreBackupSuccess = () => {
    const unified = mergeAndUnifyFamilyProfiles(
      Storage.getMembers(),
      Storage.getUsers(),
      Storage.getActiveUserId()
    );
    setMembers(unified.members);
    Storage.setMembers(unified.members);
    setUsers(unified.users);
    Storage.setUsers(unified.users);
    setActiveUserId(unified.activeUserId);
    Storage.setActiveUserId(unified.activeUserId);
    setMemories(Storage.getMemories());
    setGrowthRecords(Storage.getGrowthRecords());
    setVaccines(Storage.getVaccines());
    setEvents(Storage.getEvents());
    setExpenses(Storage.getExpenses());
    setMonthlyBudgetCap(Storage.getMonthlyBudgetCap());
    setRecipes(Storage.getRecipes());
    setShopping(Storage.getShopping());
    setSavedItems(Storage.getSaved());
    setWirds(Storage.getWirds());
    setRelatives(Storage.getRelatives());
    setEducationRecords(Storage.getEducationRecords());
    setSavedInstitutions(Storage.getSavedInstitutions());
    setBills(Storage.getBills());
    setWeeklyMealPlan(Storage.getWeeklyMealPlan());
  };

  // --- Real-Time Family Cloud Sync Engine ---
  const buildDomainsSnapshot = useCallback((): Record<FamilyDomainId, Record<string, unknown>> => {
    return {
      shopping_kitchen: {
        shopping,
        recipes,
        weeklyMealPlan
      },
      finance: {
        expenses,
        bills,
        wallets,
        customExpenseCategories,
        monthlyBudgetCap
      },
      family_home: {
        members,
        users,
        relatives,
        educationRecords,
        savedInstitutions
      },
      calendar_health: {
        events,
        growthRecords,
        vaccines,
        savedItems,
        wirds
      },
      memories_feed: {
        memories,
        customMemoryTypes
      },
      activity: {
        notifications,
        chatMessages: Storage.getChatMessages()
      }
    };
  }, [
    shopping,
    recipes,
    weeklyMealPlan,
    expenses,
    bills,
    wallets,
    customExpenseCategories,
    monthlyBudgetCap,
    members,
    users,
    relatives,
    educationRecords,
    savedInstitutions,
    events,
    growthRecords,
    vaccines,
    savedItems,
    wirds,
    memories,
    customMemoryTypes,
    notifications
  ]);

  const authUserRef = useRef(authUser);
  authUserRef.current = authUser;
  const workspaceRef = useRef(workspace);
  workspaceRef.current = workspace;
  const flushSyncQueueRef = useRef<() => Promise<void>>(async () => {});
  const flushingStartedAtRef = useRef<number>(0);
  const flushAgainRequestedRef = useRef<boolean>(false);

  const flushSyncQueue = useCallback(async () => {
    if (flushingQueueRef.current) {
      if (flushingStartedAtRef.current > 0 && Date.now() - flushingStartedAtRef.current > 30000) {
        flushingQueueRef.current = false;
        flushingStartedAtRef.current = 0;
        addSyncLog({
          type: 'info',
          domainId: 'system',
          summary: 'حارس المهلة: تصفير قفل الرفع بعد تجاوز 30 ثانية'
        });
      } else {
        flushAgainRequestedRef.current = true;
        addSyncLog({
          type: 'info',
          domainId: 'system',
          summary: 'تخطي flush: الرفع جارٍ حالياً (سيُعاد تلقائياً)'
        });
        return;
      }
    }
    if (!authUser || !workspace) {
      addSyncLog({
        type: 'info',
        domainId: 'system',
        summary: 'تخطي flush: لا يوجد مستخدم أو عائلة'
      });
      return;
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      addSyncLog({
        type: 'info',
        domainId: 'system',
        summary: 'تخطي flush: الجهاز غير متصل بالإنترنت'
      });
      return;
    }

    flushingQueueRef.current = true;
    flushingStartedAtRef.current = Date.now();
    try {
      const pending = await getPendingSyncItems();
      if (pending.length === 0) {
        setPendingSyncCount(0);
        return;
      }
      setCloudSyncing(true);
      for (const item of pending) {
        if (!domainHydratedRef.current[item.domainId]) {
          addSyncLog({
            type: 'info',
            domainId: item.domainId,
            summary: 'تخطي flush: الدومين غير مهدرج بعد'
          });
          continue;
        }
        try {
          const nextVer = (domainVersionsRef.current[item.domainId] || 1) + 1;
          const queuedDoneCount =
            item.domainId === 'shopping_kitchen' &&
            item.payload &&
            Array.isArray(item.payload.shopping)
              ? (item.payload.shopping as ShoppingItem[]).filter((i) => !i?.isDeleted && i?.done).length
              : 0;
          addSyncLog({
            type: 'info',
            domainId: item.domainId,
            summary:
              item.domainId === 'shopping_kitchen'
                ? `بدء رفع (v${nextVer}، مشطوب بالصف: ${queuedDoneCount})`
                : `بدء رفع (v${nextVer})`
          });
          let timeoutId: ReturnType<typeof setTimeout> | undefined;
          const timeoutPromise = new Promise<never>((_, reject) => {
            timeoutId = setTimeout(() => {
              reject(new Error('انتهت مهلة الرفع'));
            }, 20000);
          });
          try {
            await Promise.race([
              pushFamilyDomain(
                workspace.familyId,
                item.domainId,
                item.payload,
                authUser,
                activeUser?.name || authUser.displayName || 'عضو العيلة',
                nextVer,
                item.deletedShoppingIds
              ),
              timeoutPromise
            ]);
          } finally {
            if (timeoutId !== undefined) clearTimeout(timeoutId);
          }
          domainVersionsRef.current[item.domainId] = Math.max(
            domainVersionsRef.current[item.domainId] || 1,
            nextVer
          );
          addSyncLog({
            type: 'push_ok',
            domainId: item.domainId,
            summary: `رفع ناجح (v${nextVer})`
          });
          let removed = true;
          if (typeof item.id === 'number') {
            removed = await removeSyncItemIfUnchanged(item.id, item.updatedAt);
          }
          if (item.domainId === 'shopping_kitchen' && removed) {
            deletedShoppingIdsRef.current.clear();
          }
          if (!removed) {
            flushAgainRequestedRef.current = true;
          }
          setLastSyncedLabel(formatCurrentTimeNow());
        } catch (err) {
          console.error('Queued domain sync failed:', err);
          const errCode =
            err && typeof err === 'object' && 'code' in err
              ? String((err as { code: unknown }).code)
              : '';
          const errMsg = err instanceof Error ? err.message : 'خطأ غير معروف';
          const fullErr = errCode && !errMsg.includes(errCode) ? `[${errCode}] ${errMsg}` : errMsg;
          addSyncLog({
            type: 'push_err',
            domainId: item.domainId,
            summary: `فشل الرفع: ${fullErr}`
          });
          if (typeof item.id === 'number') {
            await markSyncItemFailed(item.id, fullErr);
          }
          const domainLabels: Record<FamilyDomainId, string> = {
            shopping_kitchen: 'قائمة التسوق',
            finance: 'المصروف والميزانية',
            family_home: 'أفراد العيلة',
            calendar_health: 'الروزنامة والصحة',
            memories_feed: 'الذكريات',
            activity: 'المحادثة والإشعارات'
          };
          showToast(`⚠️ تعذرت مزامنة ${domainLabels[item.domainId]}: ${fullErr}`);
          break;
        }
      }
      setPendingSyncCount(await getPendingSyncCount());
    } finally {
      flushingQueueRef.current = false;
      flushingStartedAtRef.current = 0;
      setCloudSyncing(false);
      if (flushAgainRequestedRef.current) {
        flushAgainRequestedRef.current = false;
        window.setTimeout(() => {
          void flushSyncQueueRef.current();
        }, 50);
      }
    }
  }, [authUser, workspace, activeUser?.name]);

  flushSyncQueueRef.current = flushSyncQueue;

  const scheduleDomainPush = useCallback(
    (
      domainId: FamilyDomainId,
      payload: Record<string, unknown>,
      options?: { immediate?: boolean }
    ) => {
      // Never enqueue or push on initial React mount before any real user edit
      if (!mountedDomainsRef.current[domainId]) {
        mountedDomainsRef.current[domainId] = true;
        return;
      }
      if (applyingRemoteRef.current[domainId]) {
        applyingRemoteRef.current[domainId] = false;
        return;
      }
      if (!options?.immediate && skipNextEffectPushRef.current[domainId]) {
        skipNextEffectPushRef.current[domainId] = false;
        return;
      }
      if (options?.immediate) {
        skipNextEffectPushRef.current[domainId] = true;
      }

      const deletedIds =
        domainId === 'shopping_kitchen' && deletedShoppingIdsRef.current.size > 0
          ? Array.from(deletedShoppingIdsRef.current)
          : undefined;

      // Always persist to IndexedDB Outbox immediately (even when offline!)
      const doneCount =
        domainId === 'shopping_kitchen' && Array.isArray(payload.shopping)
          ? (payload.shopping as ShoppingItem[]).filter((i) => !i?.isDeleted && i?.done).length
          : 0;
      const enqueuePromise = enqueueSyncOperation(domainId, payload, deletedIds)
        .then(() => {
          addSyncLog({
            type: 'info',
            domainId,
            summary:
              domainId === 'shopping_kitchen'
                ? `تم الإدراج في الصف (${options?.immediate ? 'فوري' : 'تلقائي'}، مشطوب: ${doneCount})`
                : 'تم الإدراج في الصف'
          });
          return getPendingSyncCount();
        })
        .then((count) => setPendingSyncCount(count))
        .catch((err) => {
          console.error('Outbox enqueue failed:', err);
        });

      if (!authUserRef.current || !workspaceRef.current || !domainHydratedRef.current[domainId]) {
        addSyncLog({
          type: 'info',
          domainId,
          summary: `تخطي الجدولة: غير جاهز (auth=${Boolean(authUserRef.current)}, ws=${Boolean(workspaceRef.current)}, hyd=${Boolean(domainHydratedRef.current[domainId])})`
        });
        return;
      }
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        addSyncLog({
          type: 'info',
          domainId,
          summary: 'تخطي الجدولة: الجهاز غير متصل بالإنترنت'
        });
        return;
      }

      const existingTimer = syncTimersRef.current[domainId];
      if (existingTimer) {
        window.clearTimeout(existingTimer);
        delete syncTimersRef.current[domainId];
      }

      if (options?.immediate) {
        // Wait for IndexedDB enqueue to finish BEFORE flushing so the queue is never missed!
        void enqueuePromise.then(() => flushSyncQueueRef.current());
        return;
      }

      syncTimersRef.current[domainId] = window.setTimeout(() => {
        delete syncTimersRef.current[domainId];
        void enqueuePromise.then(() => flushSyncQueueRef.current());
      }, 250);
    },
    []
  );

  // Auto-flush Outbox when internet returns, app resumes, or app goes to background
  useEffect(() => {
    void getPendingSyncCount().then(setPendingSyncCount).catch(() => {});
    const onOnline = () => void flushSyncQueue();
    const onVisible = () => {
      if (document.visibilityState === 'visible' || document.visibilityState === 'hidden') {
        void flushSyncQueue();
      }
    };
    const onPageHide = () => void flushSyncQueue();
    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('pagehide', onPageHide);
    const retryTimer = window.setInterval(() => {
      if (pendingSyncCount > 0) {
        void flushSyncQueue();
      }
    }, 15000);
    return () => {
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('pagehide', onPageHide);
      window.clearInterval(retryTimer);
    };
  }, [flushSyncQueue, pendingSyncCount]);

  // Firebase Auth listener -> hydrate user account & linked family workspace
  useEffect(() => {
    const unsub = subscribeAuth(async (user) => {
      setAuthUser(user);
      if (!user) {
        setWorkspace(null);
        syncReadyRef.current = false;
        setAuthLoading(false);
        return;
      }
      try {
        const account = await ensureUserAccount(user);
        if (account.familyId) {
          const ws = await loadFamilyWorkspaceInfo(user, account.familyId);
          setWorkspace(ws);
        } else {
          setWorkspace(null);
        }
      } catch (err) {
        console.error('Auth workspace bootstrap error:', err);
      } finally {
        setAuthLoading(false);
      }
    });
    return () => unsub();
  }, []);

  // Enforce single-device identity lock: if authUser is linked to a family member, keep this device bound to them
  useEffect(() => {
    if (!authUser) return;
    const linked = members.find((m) => m.linkedUid === authUser.uid && isMemberAppUser(m));
    if (linked && activeUserId !== linked.id) {
      setActiveUserId(linked.id);
      Storage.setActiveUserId(linked.id);
    }
  }, [authUser, members, activeUserId]);

  // Subscribe to all 6 Firestore domain docs whenever connected to a family workspace
  useEffect(() => {
    if (!authUser || !workspace) {
      syncReadyRef.current = false;
      Object.keys(domainHydratedRef.current).forEach((k) => {
        domainHydratedRef.current[k as FamilyDomainId] = false;
      });
      return;
    }

    syncReadyRef.current = false;
    Object.keys(domainHydratedRef.current).forEach((k) => {
      domainHydratedRef.current[k as FamilyDomainId] = false;
    });
    const readyTimer = window.setTimeout(() => {
      syncReadyRef.current = true;
    }, 1200);

    const applyRemoteDomain = (snap: RemoteDomainSnapshot) => {
      if (snap.hasPendingWrites) return;
      const { domainId, payload: rawPayload, version, updatedBy } = snap;
      const payload = normalizeIncomingDomainPayload(domainId, rawPayload);
      const isShoppingDomain = domainId === 'shopping_kitchen';
      const timerPending = !!syncTimersRef.current[domainId];
      const currentVer = domainVersionsRef.current[domainId] || 0;
      const ownEchoStale = updatedBy === authUser.uid && version <= currentVer;
      // Non-shopping domains: never overwrite pending local edits, ignore stale own echoes.
      if (!isShoppingDomain && (timerPending || ownEchoStale)) {
        addSyncLog({
          type: 'remote_snap',
          domainId,
          summary: `لقطة واردة (v${version}) — تم تجاهلها (${timerPending ? 'رفع معلّق' : 'صدى قديم'})`
        });
        return;
      }
      // Shopping is merged item-by-item (newest updatedAt wins), so an incoming snapshot is
      // never dropped. While a local push is pending or for our own echo, merge ONLY the
      // shopping list and leave recipes / meal plan untouched.
      const shoppingOnly = isShoppingDomain && (timerPending || ownEchoStale);
      if (isShoppingDomain) {
        const rawList = Array.isArray(payload.shopping) ? (payload.shopping as ShoppingItem[]) : [];
        const activeList = rawList.filter((i) => !i?.isDeleted);
        const activeCount = activeList.length;
        const deletedCount = rawList.length - activeCount;
        const remoteDoneCount = activeList.filter((i) => i?.done).length;
        addSyncLog({
          type: 'remote_snap',
          domainId,
          summary: `لقطة تسوق واردة (${activeCount} نشط / ${remoteDoneCount} مشطوب، ${deletedCount} محذوف، v${version}) — ${
            shoppingOnly ? 'تم دمج التسوق فقط' : 'تم دمجها بالكامل'
          }`
        });
      } else {
        addSyncLog({
          type: 'remote_snap',
          domainId,
          summary: `لقطة واردة (v${version}) — تم التطبيق`
        });
      }
      domainVersionsRef.current[domainId] = Math.max(currentVer || 1, version);
      applyingRemoteRef.current[domainId] = true;

      try {
        if (domainId === 'shopping_kitchen') {
          if (Array.isArray(payload.shopping)) {
            const remoteShopping = payload.shopping as ShoppingItem[];
            setShopping((localShopping) => {
              const merged = mergeShoppingLists(
                remoteShopping,
                localShopping,
                'remote',
                deletedShoppingIdsRef.current
              );
              Storage.setShopping(merged);
              return merged;
            });
          }
          if (!shoppingOnly && Array.isArray(payload.recipes)) {
            const list = payload.recipes as RecipeItem[];
            setRecipes(list);
            Storage.setRecipes(list);
          }
          if (
            !shoppingOnly &&
            payload.weeklyMealPlan &&
            typeof payload.weeklyMealPlan === 'object'
          ) {
            const plan = payload.weeklyMealPlan as WeeklyMealPlan;
            setWeeklyMealPlan(plan);
            Storage.setWeeklyMealPlan(plan);
          }
        } else if (domainId === 'finance') {
          if (Array.isArray(payload.expenses)) {
            const list = payload.expenses as ExpenseItem[];
            setExpenses(list);
            Storage.setExpenses(list);
          }
          if (Array.isArray(payload.bills)) {
            const list = payload.bills as HouseholdBill[];
            setBills(list);
            Storage.setBills(list);
          }
          if (Array.isArray(payload.wallets) && payload.wallets.length > 0) {
            const list = payload.wallets as WalletAccount[];
            setWallets(list);
            Storage.setWallets(list);
          }
          if (Array.isArray(payload.customExpenseCategories)) {
            const list = payload.customExpenseCategories as ExpenseCategoryDef[];
            setCustomExpenseCategories(list);
            Storage.setCustomExpenseCategories(list);
          }
          if (typeof payload.monthlyBudgetCap === 'number' && payload.monthlyBudgetCap > 0) {
            setMonthlyBudgetCap(payload.monthlyBudgetCap);
            Storage.setMonthlyBudgetCap(payload.monthlyBudgetCap);
          }
        } else if (domainId === 'family_home') {
          const remoteMembers = Array.isArray(payload.members)
            ? (payload.members as FamilyMember[])
            : members;
          const remoteUsers = Array.isArray(payload.users)
            ? (payload.users as UserProfile[])
            : users;
          if (Array.isArray(payload.members) || Array.isArray(payload.users)) {
            const hadMissingTags = remoteMembers.some((m) => isMemberAppUser(m) && !m.inviteTag);
            let workingMembers = ensureMemberInviteTags(remoteMembers);
            let preferredActiveId = activeUserId;
            let newlyBoundMember: FamilyMember | undefined;

            if (authUser) {
              const joinProfile = pendingJoinProfileRef.current;
              const emojiForJoinRole = (role: Role): string => {
                if (role === 'أم') return '👩🏻';
                if (role === 'جد') return '👴🏻';
                if (role === 'جدة') return '👵🏻';
                return '👨🏻';
              };

              const alreadyLinked = workingMembers.find(
                (m) => m.linkedUid === authUser.uid && isMemberAppUser(m)
              );
              if (alreadyLinked) {
                if (joinProfile) {
                  workingMembers = workingMembers.map((m) =>
                    m.id === alreadyLinked.id
                      ? {
                          ...m,
                          name: joinProfile.name || m.name,
                          role: joinProfile.role || m.role,
                          birthDate: joinProfile.birthDate || m.birthDate,
                          emoji: m.emoji || emojiForJoinRole(joinProfile.role)
                        }
                      : m
                  );
                  newlyBoundMember = workingMembers.find((m) => m.id === alreadyLinked.id);
                }
                preferredActiveId = alreadyLinked.id;
                pendingClaimTagRef.current = null;
                pendingJoinProfileRef.current = null;
                justJoinedWorkspaceRef.current = false;
              } else {
                const pendingTag = pendingClaimTagRef.current?.toUpperCase();
                if (pendingTag) {
                  const matchedByTag = workingMembers.find(
                    (m) => isMemberAppUser(m) && m.inviteTag?.toUpperCase() === pendingTag
                  );
                  if (matchedByTag) {
                    newlyBoundMember = matchedByTag;
                  }
                }
                if (!newlyBoundMember && joinProfile) {
                  const matchedUnlinkedByRole = workingMembers.find(
                    (m) => isMemberAppUser(m) && !m.linkedUid && m.role === joinProfile.role
                  );
                  if (matchedUnlinkedByRole) {
                    newlyBoundMember = matchedUnlinkedByRole;
                  } else {
                    const newPartnerMember: FamilyMember = {
                      id: `mem-${Date.now()}`,
                      name: joinProfile.name,
                      birthDate: joinProfile.birthDate || '',
                      emoji: emojiForJoinRole(joinProfile.role),
                      role: joinProfile.role,
                      hasAccount: true,
                      linkedUid: authUser.uid
                    };
                    workingMembers = [...workingMembers, newPartnerMember];
                    newlyBoundMember = newPartnerMember;
                  }
                }
                if (!newlyBoundMember && justJoinedWorkspaceRef.current) {
                  const unlinkedAdults = workingMembers.filter(
                    (m) => isMemberAppUser(m) && !m.linkedUid
                  );
                  if (unlinkedAdults.length === 1) {
                    newlyBoundMember = unlinkedAdults[0];
                  }
                }
                if (newlyBoundMember) {
                  workingMembers = workingMembers.map((m) =>
                    m.id === newlyBoundMember!.id
                      ? {
                          ...m,
                          name: joinProfile?.name || m.name,
                          role: joinProfile?.role || m.role,
                          birthDate: joinProfile?.birthDate || m.birthDate,
                          hasAccount: true,
                          linkedUid: authUser.uid
                        }
                      : m
                  );
                  preferredActiveId = newlyBoundMember.id;
                }
              }
              pendingJoinProfileRef.current = null;
            }

            const unified = mergeAndUnifyFamilyProfiles(workingMembers, remoteUsers, preferredActiveId);
            setMembers(unified.members);
            Storage.setMembers(unified.members);
            setUsers(unified.users);
            Storage.setUsers(unified.users);
            setActiveUserId(unified.activeUserId);
            Storage.setActiveUserId(unified.activeUserId);

            if (newlyBoundMember && authUser) {
              pendingClaimTagRef.current = null;
              justJoinedWorkspaceRef.current = false;
              setShowCloudSyncModal(false);
              showToast(
                `🎉 أهلاً يا ${newlyBoundMember.name}! تم فتح التطبيق بحسابك وتفاصيلك في بيت العيلة`
              );
              // Push linkedUid update back so other devices immediately see this member as connected
              window.setTimeout(() => {
                const nextVer = (domainVersionsRef.current.family_home || 1) + 1;
                domainVersionsRef.current.family_home = nextVer;
                void pushFamilyDomain(
                  workspace.familyId,
                  'family_home',
                  {
                    members: unified.members,
                    users: unified.users,
                    relatives: Array.isArray(payload.relatives) ? payload.relatives : relatives,
                    educationRecords: Array.isArray(payload.educationRecords)
                      ? payload.educationRecords
                      : educationRecords,
                    savedInstitutions: Array.isArray(payload.savedInstitutions)
                      ? payload.savedInstitutions
                      : savedInstitutions
                  },
                  authUser,
                  newlyBoundMember!.name,
                  nextVer
                ).catch((e) => console.error('Failed pushing linkedUid:', e));
              }, 700);
            } else if (hadMissingTags && authUser) {
              // Backfill stable inviteTag values to Firestore so personal invite codes match across devices
              window.setTimeout(() => {
                const nextVer = (domainVersionsRef.current.family_home || 1) + 1;
                domainVersionsRef.current.family_home = nextVer;
                void pushFamilyDomain(
                  workspace.familyId,
                  'family_home',
                  {
                    members: unified.members,
                    users: unified.users,
                    relatives: Array.isArray(payload.relatives) ? payload.relatives : relatives,
                    educationRecords: Array.isArray(payload.educationRecords)
                      ? payload.educationRecords
                      : educationRecords,
                    savedInstitutions: Array.isArray(payload.savedInstitutions)
                      ? payload.savedInstitutions
                      : savedInstitutions
                  },
                  authUser,
                  activeUser?.name || authUser.displayName || 'عضو العيلة',
                  nextVer
                ).catch((e) => console.error('Failed backfilling invite tags:', e));
              }, 900);
            }
          }
          if (Array.isArray(payload.relatives)) {
            const list = payload.relatives as RelativeMember[];
            setRelatives(list);
            Storage.setRelatives(list);
          }
          if (Array.isArray(payload.educationRecords)) {
            const list = payload.educationRecords as ChildEducationRecord[];
            setEducationRecords(list);
            Storage.setEducationRecords(list);
          }
          if (Array.isArray(payload.savedInstitutions)) {
            const list = payload.savedInstitutions as SavedInstitution[];
            setSavedInstitutions(list);
            Storage.setSavedInstitutions(list);
          }
        } else if (domainId === 'calendar_health') {
          if (Array.isArray(payload.events)) {
            const list = payload.events as HealthEvent[];
            setEvents(list);
            Storage.setEvents(list);
          }
          if (Array.isArray(payload.growthRecords)) {
            const list = payload.growthRecords as GrowthRecord[];
            setGrowthRecords(list);
            Storage.setGrowthRecords(list);
          }
          if (Array.isArray(payload.vaccines)) {
            const list = payload.vaccines as VaccineRecord[];
            setVaccines(list);
            Storage.setVaccines(list);
          }
          if (Array.isArray(payload.savedItems)) {
            const list = payload.savedItems as SavedItem[];
            setSavedItems(list);
            Storage.setSaved(list);
          }
          if (Array.isArray(payload.wirds)) {
            const list = payload.wirds as WirdItem[];
            setWirds(list);
            Storage.setWirds(list);
          }
        } else if (domainId === 'memories_feed') {
          if (Array.isArray(payload.memories)) {
            const list = payload.memories as Memory[];
            setMemories(list);
            Storage.setMemories(list);
          }
          if (Array.isArray(payload.customMemoryTypes)) {
            const list = payload.customMemoryTypes as CustomMemoryType[];
            setCustomMemoryTypes(list);
            Storage.setCustomMemoryTypes(list);
          }
        } else if (domainId === 'activity') {
          if (Array.isArray(payload.notifications)) {
            const list = payload.notifications as MentionNotification[];
            const prevIds = prevNotifIdsRef.current;
            if (prevIds !== null) {
              const currentName = activeUserRef.current.name;
              const newMentions = list.filter(
                (n) =>
                  !prevIds.has(n.id) &&
                  !n.read &&
                  n.fromUser !== currentName &&
                  isNotificationForUser(n, currentName)
              );
              newMentions.forEach((n) => {
                void sendNativeNotification(
                  `🔔 إشارة من ${n.fromUser}`,
                  n.sourceTitle || 'ذكرك في دفتر العيلة'
                );
              });
            }
            prevNotifIdsRef.current = new Set(list.map((n) => n.id));
            setNotifications(list);
            Storage.setNotifications(list);
          }
          if (Array.isArray(payload.chatMessages)) {
            const msgs = payload.chatMessages as ChatMessage[];
            const prevChatIds = prevChatIdsRef.current;
            if (prevChatIds !== null) {
              const currentId = activeUserRef.current.id;
              const currentName = activeUserRef.current.name;
              const incomingMsgs = msgs.filter(
                (m) =>
                  !prevChatIds.has(m.id) &&
                  m.senderId !== currentId &&
                  m.senderName !== currentName
              );
              incomingMsgs.forEach((m) => {
                const body = m.text?.trim()
                  ? m.text.trim()
                  : m.audioData
                  ? '🎤 رسالة صوتية جديدة'
                  : 'رسالة جديدة في محادثة العيلة';
                void sendNativeNotification(`💬 ${m.senderName}`, body);
              });
            }
            prevChatIdsRef.current = new Set(msgs.map((m) => m.id));
            Storage.setChatMessages(msgs, true);
          }
        }
        setLastSyncedLabel(formatCurrentTimeNow());
      } finally {
        window.setTimeout(() => {
          applyingRemoteRef.current[domainId] = false;
        }, 500);
      }
    };

    const unsub = subscribeToFamilyDomains(
      workspace.familyId,
      applyRemoteDomain,
      (err) => {
        console.error('Family sync listener error:', err);
      },
      (hydratedDomainId) => {
        domainHydratedRef.current[hydratedDomainId] = true;
        void flushSyncQueue();
      }
    );

    return () => {
      window.clearTimeout(readyTimer);
      unsub();
    };
  }, [authUser, workspace?.familyId]);

  // Domain Auto-Push Effects (only push when connected & change originated locally)
  useEffect(() => {
    updateWidgetShopping(activeShopping);
    scheduleDomainPush('shopping_kitchen', { shopping, recipes, weeklyMealPlan });
  }, [activeShopping, shopping, recipes, weeklyMealPlan, scheduleDomainPush]);

  useEffect(() => {
    scheduleDomainPush('finance', {
      expenses,
      bills,
      wallets,
      customExpenseCategories,
      monthlyBudgetCap
    });
  }, [expenses, bills, wallets, customExpenseCategories, monthlyBudgetCap, scheduleDomainPush]);

  useEffect(() => {
    scheduleDomainPush('family_home', {
      members,
      users,
      relatives,
      educationRecords,
      savedInstitutions
    });
  }, [members, users, relatives, educationRecords, savedInstitutions, scheduleDomainPush]);

  useEffect(() => {
    scheduleDomainPush('calendar_health', {
      events,
      growthRecords,
      vaccines,
      savedItems,
      wirds
    });
  }, [events, growthRecords, vaccines, savedItems, wirds, scheduleDomainPush]);

  useEffect(() => {
    scheduleDomainPush('memories_feed', { memories, customMemoryTypes });
  }, [memories, customMemoryTypes, scheduleDomainPush]);

  useEffect(() => {
    scheduleDomainPush('activity', {
      notifications,
      chatMessages: Storage.getChatMessages()
    });
  }, [notifications, scheduleDomainPush]);

  // Push local family chat messages in real time too
  useEffect(() => {
    const onLocalChatUpdate = () => {
      scheduleDomainPush('activity', {
        notifications,
        chatMessages: Storage.getChatMessages()
      });
    };
    window.addEventListener('family-chat-local-updated', onLocalChatUpdate);
    return () => window.removeEventListener('family-chat-local-updated', onLocalChatUpdate);
  }, [notifications, scheduleDomainPush]);

  // Fallback auto-claim if workspace & members are already loaded after entering a personal invite code
  useEffect(() => {
    if (!authUser || !workspace) return;
    if (!pendingClaimTagRef.current && !justJoinedWorkspaceRef.current) return;
    const alreadyLinked = members.find((m) => m.linkedUid === authUser.uid && isMemberAppUser(m));
    if (alreadyLinked) {
      pendingClaimTagRef.current = null;
      justJoinedWorkspaceRef.current = false;
      return;
    }

    let targetMember: FamilyMember | undefined;
    const pendingTag = pendingClaimTagRef.current?.toUpperCase();
    if (pendingTag) {
      targetMember = members.find(
        (m) => isMemberAppUser(m) && m.inviteTag?.toUpperCase() === pendingTag
      );
    }
    if (!targetMember && justJoinedWorkspaceRef.current) {
      const unlinked = members.filter((m) => isMemberAppUser(m) && !m.linkedUid);
      if (unlinked.length === 1) {
        targetMember = unlinked[0];
      }
    }
    if (!targetMember) return;

    const updatedMembers = members.map((m) =>
      m.id === targetMember!.id ? { ...m, hasAccount: true, linkedUid: authUser.uid } : m
    );
    const unified = mergeAndUnifyFamilyProfiles(updatedMembers, [], targetMember.id);
    setMembers(unified.members);
    Storage.setMembers(unified.members);
    setUsers(unified.users);
    Storage.setUsers(unified.users);
    setActiveUserId(unified.activeUserId);
    Storage.setActiveUserId(unified.activeUserId);
    pendingClaimTagRef.current = null;
    justJoinedWorkspaceRef.current = false;
    setShowCloudSyncModal(false);
    showToast(`🎉 أهلاً يا ${targetMember.name}! تم فتح التطبيق بحسابك وتفاصيلك في بيت العيلة`);
  }, [authUser, workspace, members]);

  // Manual one-tap profile claim (used only if user entered the general code & >1 unclaimed adult profiles exist)
  const handleClaimMemberProfile = (memberId: string) => {
    if (!authUser) return;
    const target = members.find((m) => m.id === memberId && isMemberAppUser(m));
    if (!target) return;

    const updatedMembers = members.map((m) =>
      m.id === target.id ? { ...m, hasAccount: true, linkedUid: authUser.uid } : m
    );
    const unified = mergeAndUnifyFamilyProfiles(updatedMembers, [], target.id);
    setMembers(unified.members);
    Storage.setMembers(unified.members);
    setUsers(unified.users);
    Storage.setUsers(unified.users);
    setActiveUserId(unified.activeUserId);
    Storage.setActiveUserId(unified.activeUserId);
    pendingClaimTagRef.current = null;
    justJoinedWorkspaceRef.current = false;
    setShowCloudSyncModal(false);
    showToast(`🎉 أهلاً يا ${target.name}! تم تثبيت حسابك وتفاصيلك على هذا الجوال`);

    if (workspace) {
      const nextVer = (domainVersionsRef.current.family_home || 1) + 1;
      domainVersionsRef.current.family_home = nextVer;
      void pushFamilyDomain(
        workspace.familyId,
        'family_home',
        {
          members: unified.members,
          users: unified.users,
          relatives,
          educationRecords,
          savedInstitutions
        },
        authUser,
        target.name,
        nextVer
      ).catch((e) => console.error('Failed pushing claimed profile:', e));
    }
  };

  // Cloud Sync Modal Handlers
  const handleSignInGoogle = async () => {
    const user = await signInFamilyWithGoogle();
    const account = await ensureUserAccount(user);

    // Match signed-in Google user to an existing linked family member if already on this device
    const linkedMember = members.find((m) => m.linkedUid === user.uid && isMemberAppUser(m));
    if (linkedMember) {
      setActiveUserId(linkedMember.id);
      Storage.setActiveUserId(linkedMember.id);
    }

    if (account.familyId) {
      const ws = await loadFamilyWorkspaceInfo(user, account.familyId);
      setWorkspace(ws);
      showToast(`☁️ أهلاً بك! تم الاتصال بـ «${ws?.name || 'بيت العيلة'}»`);
    } else {
      showToast('تم تسجيل الدخول بنجاح ✓ أدخل كود الدعوة أو أنشئ بيتك العائلي');
    }
  };

  const handleSignOutCloud = async () => {
    await signOutFamily();
    setWorkspace(null);
    setLastSyncedLabel(null);
    showToast('تم تسجيل الخروج من السحابة');
  };

  const handleCreateFamilyWorkspace = async (
    familyName: string,
    creatorProfile?: { name: string; role: Role; birthDate?: string }
  ) => {
    if (!authUser) return;

    const emojiForRole = (role: Role): string => {
      if (role === 'أم') return '👩🏻';
      if (role === 'جد') return '👴🏻';
      if (role === 'جدة') return '👵🏻';
      return '👨🏻';
    };

    // Bind the creator's personal profile (name, role, linkedUid) permanently to this device
    let updatedMembers = [...members];
    let targetCreatorId = activeUserId;
    const cleanCreatorName = (creatorProfile?.name || '').trim();
    const creatorRole: Role = creatorProfile?.role || 'أب';

    const existingCreator =
      updatedMembers.find((m) => m.linkedUid === authUser.uid) ||
      updatedMembers.find((m) => m.id === activeUserId);

    if (existingCreator) {
      targetCreatorId = existingCreator.id;
      updatedMembers = updatedMembers.map((m) =>
        m.id === existingCreator.id
          ? {
              ...m,
              name: cleanCreatorName || m.name,
              role: creatorProfile?.role || m.role || 'أب',
              birthDate: creatorProfile?.birthDate || m.birthDate || '',
              emoji: m.emoji || emojiForRole(creatorRole),
              hasAccount: true,
              linkedUid: authUser.uid
            }
          : m
      );
    } else if (cleanCreatorName) {
      const createdMember: FamilyMember = {
        id: `mem-${Date.now()}`,
        name: cleanCreatorName,
        birthDate: creatorProfile?.birthDate || '',
        emoji: emojiForRole(creatorRole),
        role: creatorRole,
        hasAccount: true,
        linkedUid: authUser.uid
      };
      targetCreatorId = createdMember.id;
      updatedMembers = [createdMember, ...updatedMembers];
    }

    const unified = mergeAndUnifyFamilyProfiles(updatedMembers, [], targetCreatorId);
    updatedMembers = unified.members;
    const updatedUsers = unified.users;
    setMembers(updatedMembers);
    Storage.setMembers(updatedMembers);
    setUsers(updatedUsers);
    Storage.setUsers(updatedUsers);
    setActiveUserId(unified.activeUserId);
    Storage.setActiveUserId(unified.activeUserId);

    const snapshot = {
      ...buildDomainsSnapshot(),
      family_home: {
        members: updatedMembers,
        users: updatedUsers,
        relatives,
        educationRecords,
        savedInstitutions
      }
    };
    const ws = await createFamilyWorkspace(authUser, familyName, snapshot);
    setWorkspace(ws);
    setLastSyncedLabel(formatCurrentTimeNow());
    if (inviteTargetMemberId) {
      const target = updatedMembers.find((m) => m.id === inviteTargetMemberId);
      showToast(
        `🏡 تم إنشاء «${ws.name}»! كود دعوة ${target?.name || 'فرد العيلة'} جاهز الآن للنسخ أو المشاركة 🔑`
      );
    } else {
      showToast(`🏡 تم إنشاء «${ws.name}»! يمكنك الآن إضافة أفراد العيلة ومشاركة أكواد دعوتهم 🔑`);
    }
  };

  const handleJoinFamilyWorkspace = async (
    rawInviteInput: string,
    joinProfile?: { name: string; role: Role; birthDate: string }
  ): Promise<string | null> => {
    if (!authUser) return 'يرجى تسجيل الدخول أولاً.';
    const { workspaceCode, memberTag } = parseMemberInviteCode(rawInviteInput);
    if (!workspaceCode || workspaceCode.length < 6) {
      return 'أدخل كود الدعوة بشكل صحيح.';
    }
    pendingClaimTagRef.current = memberTag || null;
    pendingJoinProfileRef.current = joinProfile || null;
    justJoinedWorkspaceRef.current = true;
    const res = await joinFamilyWorkspaceByCode(authUser, workspaceCode);
    if ('error' in res) {
      pendingClaimTagRef.current = null;
      pendingJoinProfileRef.current = null;
      justJoinedWorkspaceRef.current = false;
      return res.error;
    }
    setWorkspace(res);
    setLastSyncedLabel(formatCurrentTimeNow());
    showToast(`🎉 تم الاتصال بـ «${res.name}»! جارٍ فتح حسابك ومزامنة بيانات العيلة...`);
    return null;
  };

  const handleCopyMemberCode = async (member: FamilyMember) => {
    if (!workspace?.inviteCode) {
      setInviteTargetMemberId(member.id);
      setShowCloudSyncModal(true);
      showToast(`لتجهيز كود دعوة خاص لـ ${member.name}، سجّل الدخول وأنشئ البيت العائلي مرة واحدة ☁️`);
      return;
    }
    const personalCode = formatMemberInviteCode(workspace.inviteCode, member.inviteTag);
    try {
      await navigator.clipboard.writeText(personalCode);
      showToast(`🔑 تم نسخ كود دعوة ${member.name}: ${personalCode}`);
      setInviteTargetMemberId(null);
    } catch {
      showToast(`كود دعوة ${member.name}: ${personalCode}`);
    }
  };

  const handleShareMemberInvite = async (member: FamilyMember) => {
    if (!workspace?.inviteCode) {
      setInviteTargetMemberId(member.id);
      setShowCloudSyncModal(true);
      showToast(`لتجهيز كود دعوة خاص لـ ${member.name}، سجّل الدخول وأنشئ البيت العائلي مرة واحدة ☁️`);
      return;
    }

    const personalCode = formatMemberInviteCode(workspace.inviteCode, member.inviteTag);
    const shareText = `🏡 أهلاً ${member.name}! هذه دعوتك الخاصة للانضمام إلى «${workspace.name}» في تطبيق دفتر العيلة.\nافتح التطبيق، سجّل الدخول بـ Google، وأدخل كود دعوتك الخاص:\n🔑 ${personalCode}\nوسيفتح التطبيق مباشرة بحسابك وتفاصيلك!`;

    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: `كود دعوة ${member.name} إلى ${workspace.name}`,
          text: shareText
        });
        setInviteTargetMemberId(null);
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return;
        }
      }
    }

    await handleCopyMemberCode(member);
  };

  const handleRotateInviteCode = async () => {
    if (!authUser || !workspace) return;
    const updated = await rotateFamilyInviteCode(authUser, workspace);
    setWorkspace(updated);
    showToast('🔑 تم تجديد كود الدعوة العائلي بنجاح');
  };

  const handleRenameFamilyWorkspace = async (newName: string) => {
    if (!authUser || !workspace) return;
    const updatedName = await renameFamilyWorkspace(authUser, workspace.familyId, newName);
    setWorkspace((prev) => (prev ? { ...prev, name: updatedName } : prev));
    showToast(`تم تعديل اسم بيت العيلة إلى «${updatedName}» 🏡`);
  };

  const handleLeaveFamilyWorkspace = async () => {
    if (!authUser || !workspace) return;
    await unlinkFromFamilyWorkspace(authUser, workspace);
    setWorkspace(null);
    setLastSyncedLabel(null);
    showToast('تم فصل الجوال عن البيت العائلي');
  };

  const handleForceSyncNow = async () => {
    if (!authUser || !workspace) return;
    setCloudSyncing(true);
    try {
      const snapshot = buildDomainsSnapshot();
      for (const domainId of FAMILY_DOMAIN_IDS) {
        const nextVer = (domainVersionsRef.current[domainId] || 1) + 1;
        domainVersionsRef.current[domainId] = nextVer;
        await pushFamilyDomain(
          workspace.familyId,
          domainId,
          snapshot[domainId],
          authUser,
          activeUser?.name || authUser.displayName || 'عضو العيلة',
          nextVer
        );
      }
      setLastSyncedLabel(formatCurrentTimeNow());
      showToast('☁️ تمت مزامنة جميع البيانات مع جوالات العائلة بنجاح ✓');
    } catch {
      showToast('⚠️ تعذر إتمام المزامنة، تحقق من اتصال الإنترنت');
    } finally {
      setCloudSyncing(false);
    }
  };

  // --- Household Bills & Flexible Obligations CRUD (weekly / monthly / yearly, auto-linked with Expenses) ---
  const handleSaveBill = (
    data: Omit<HouseholdBill, 'id' | 'paidMonths' | 'linkedExpenseByMonth'> & { id?: string }
  ) => {
    const normalizedFreq = data.frequency || 'monthly';
    if (data.id) {
      const updated = bills.map((b) =>
        b.id === data.id
          ? {
              ...b,
              title: data.title,
              category: data.category,
              frequency: normalizedFreq,
              amount: data.amount,
              dueDay: data.dueDay,
              dueWeekday: normalizedFreq === 'weekly' ? data.dueWeekday : undefined,
              dueMonth: normalizedFreq === 'yearly' ? data.dueMonth : undefined,
              providerInfo: data.providerInfo,
              note: data.note
            }
          : b
      );
      setBills(updated);
      Storage.setBills(updated);
      showToast(`تم تحديث «${data.title}» ✓`);
    } else {
      const newBill: HouseholdBill = {
        id: `bill-${Date.now()}`,
        title: data.title,
        category: data.category,
        frequency: normalizedFreq,
        amount: data.amount,
        dueDay: data.dueDay,
        dueWeekday: normalizedFreq === 'weekly' ? data.dueWeekday : undefined,
        dueMonth: normalizedFreq === 'yearly' ? data.dueMonth : undefined,
        providerInfo: data.providerInfo,
        note: data.note,
        paidMonths: []
      };
      const updated = [newBill, ...bills];
      setBills(updated);
      Storage.setBills(updated);
      showToast(`تمت إضافة «${data.title}» 💡`);
    }
  };

  const handleToggleBillPaid = (billId: string, periodKey: string) => {
    const target = bills.find((b) => b.id === billId);
    if (!target) return;

    const alreadyPaid = target.paidMonths.includes(periodKey);
    const linkedMap = { ...(target.linkedExpenseByMonth || {}) };
    const periodNote = periodKey.startsWith('W-')
      ? `دفع التزام أسبوعي: ${target.title} (أسبوع ${periodKey.slice(2)})`
      : periodKey.startsWith('Y-')
      ? `دفع التزام سنوي: ${target.title} (${periodKey.slice(2)})`
      : `دفع فاتورة: ${target.title} (${periodKey})`;

    if (!alreadyPaid) {
      let createdExpenseId: string | undefined;
      if (target.amount > 0) {
        const now = new Date();
        const expId = `exp-bill-${Date.now()}`;
        const newExpense: ExpenseItem = {
          id: expId,
          kind: 'expense',
          amount: target.amount,
          category: 'مصاريف المنزل',
          subcategory: target.title,
          note: periodNote,
          date: getLocalISODate(now),
          time: now.toTimeString().slice(0, 5),
          walletId: wallets[0]?.id || 'wallet-monthly',
          payer: activeUser.name.split(' ')[0],
          priority: 'essential',
          isRecurring: true
        };
        const nextExpenses = [...expenses, newExpense];
        setExpenses(nextExpenses);
        Storage.setExpenses(nextExpenses);
        createdExpenseId = expId;
        linkedMap[periodKey] = expId;
      }

      const updatedBills = bills.map((b) =>
        b.id === billId
          ? {
              ...b,
              paidMonths: [...b.paidMonths, periodKey],
              linkedExpenseByMonth: createdExpenseId ? linkedMap : b.linkedExpenseByMonth
            }
          : b
      );
      setBills(updatedBills);
      Storage.setBills(updatedBills);
      showToast(
        target.amount > 0
          ? `✅ تم دفع «${target.title}» وتسجيل ${formatNewSyp(target.amount)} ل.س في المصاريف`
          : `✅ تم تحديد «${target.title}» كمدفوعة`
      );
    } else {
      const linkedExpId = linkedMap[periodKey];
      if (linkedExpId) {
        const nextExpenses = expenses.filter((e) => e.id !== linkedExpId);
        setExpenses(nextExpenses);
        Storage.setExpenses(nextExpenses);
        delete linkedMap[periodKey];
      }

      const updatedBills = bills.map((b) =>
        b.id === billId
          ? {
              ...b,
              paidMonths: b.paidMonths.filter((m) => m !== periodKey),
              linkedExpenseByMonth: linkedMap
            }
          : b
      );
      setBills(updatedBills);
      Storage.setBills(updatedBills);
      showToast(`تم التراجع عن دفع «${target.title}» وتحديث المصاريف`);
    }
  };

  const handleDeleteBill = async (billId: string) => {
    const target = bills.find((b) => b.id === billId);
    const ok = await confirmDelete({
      title: 'حذف الالتزام؟',
      itemName: target?.title,
      message: 'هل تريد حذف هذا الالتزام من جدول الفواتير والالتزامات؟'
    });
    if (!ok) return;
    const updated = bills.filter((b) => b.id !== billId);
    setBills(updated);
    Storage.setBills(updated);
    showToast('تم حذف الالتزام');
  };

  // --- Weekly Meal Plan CRUD + One-Tap Weekly Shopping Sync ---
  const handleSetDayMeal = (day: WeekDayKey, entry: MealPlanEntry) => {
    const updated: WeeklyMealPlan = { ...weeklyMealPlan, [day]: entry };
    setWeeklyMealPlan(updated);
    Storage.setWeeklyMealPlan(updated);
    const dayLabel = WEEK_DAYS.find((d) => d.key === day)?.label || '';
    showToast(`🍲 تم تثبيت «${entry.title}» ليوم ${dayLabel}`);
  };

  const handleToggleDayCooked = (day: WeekDayKey) => {
    const current = weeklyMealPlan[day];
    if (!current) return;
    const updated: WeeklyMealPlan = {
      ...weeklyMealPlan,
      [day]: { ...current, cooked: !current.cooked }
    };
    setWeeklyMealPlan(updated);
    Storage.setWeeklyMealPlan(updated);
  };

  const handleClearDayMeal = async (day: WeekDayKey) => {
    const current = weeklyMealPlan[day];
    if (!current) return;
    const dayLabel = WEEK_DAYS.find((d) => d.key === day)?.label || '';
    const ok = await confirmDelete({
      title: `مسح طبخة يوم ${dayLabel}؟`,
      itemName: current.title,
      message: 'سيصبح هذا اليوم فارغاً في جدول الأسبوع.'
    });
    if (!ok) return;
    const updated: WeeklyMealPlan = { ...weeklyMealPlan };
    delete updated[day];
    setWeeklyMealPlan(updated);
    Storage.setWeeklyMealPlan(updated);
  };

  const handleClearAllWeek = async () => {
    const ok = await confirmDelete({
      title: 'تفريغ جدول الأسبوع بالكامل؟',
      message: 'سيتم مسح جميع الطبخات المجدولة لتبدأ أسبوعاً جديداً.',
      confirmLabel: 'نعم، تفريغ'
    });
    if (!ok) return;
    setWeeklyMealPlan({});
    Storage.setWeeklyMealPlan({});
    showToast('تم تفريغ جدول طبخات الأسبوع');
  };

  const handleAutoFillWeek = () => {
    const emptyDays = WEEK_DAYS.filter((d) => !weeklyMealPlan[d.key]);
    if (emptyDays.length === 0) {
      showToast('جميع أيام الأسبوع ممتلئة بالفعل! ✓');
      return;
    }

    const usedTitles = new Set(
      Object.values(weeklyMealPlan)
        .filter(Boolean)
        .map((e) => e!.title.trim().toLowerCase())
    );

    const pool: MealPlanEntry[] = [
      ...recipes.map(
        (r): MealPlanEntry => ({
          recipeId: r.id,
          source: 'mine',
          title: r.name,
          emoji: '🍲',
          cooked: false
        })
      ),
      ...SYRIAN_FAMOUS_RECIPES.filter((d) => MAIN_DISH_CATEGORIES.includes(d.category)).map(
        (d): MealPlanEntry => ({
          recipeId: d.id,
          source: 'syrian',
          title: d.name,
          emoji: d.emoji,
          cooked: false
        })
      )
    ].filter((item) => !usedTitles.has(item.title.trim().toLowerCase()));

    // Shuffle pool
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    const updated: WeeklyMealPlan = { ...weeklyMealPlan };
    emptyDays.forEach((day, idx) => {
      const pick = shuffled[idx % shuffled.length];
      if (pick) {
        updated[day.key] = { ...pick };
      }
    });

    setWeeklyMealPlan(updated);
    Storage.setWeeklyMealPlan(updated);
    showToast(`🎲 تمت تعبئة ${emptyDays.length} أيام في جدول الأسبوع تلقائياً!`);
  };

  const handleAddWeekMissingToShopping = () => {
    const existingLower = new Set(shopping.map((s) => s.name.trim().toLowerCase()));
    const aggregated = new Map<
      string,
      { name: string; quantity?: string; dishes: string[] }
    >();

    for (const day of WEEK_DAYS) {
      const entry = weeklyMealPlan[day.key];
      if (!entry || entry.cooked) continue;

      if (entry.source === 'mine' && entry.recipeId) {
        const rec = recipes.find((r) => r.id === entry.recipeId);
        if (!rec) continue;
        const allIngs = parseRecipeIngredients(rec.ingredients);
        const missing = allIngs.filter(
          (ing) => !isIngredientAvailable(ing, rec.availableIngredients)
        );
        missing.forEach((ing) => {
          const norm = normalizeIngredientKey(ing);
          const key = norm.toLowerCase();
          const qty = getIngredientQuantity(ing, rec.ingredientQuantities);
          const prev = aggregated.get(key);
          if (prev) {
            if (!prev.dishes.includes(rec.name)) prev.dishes.push(rec.name);
            if (!prev.quantity && qty) prev.quantity = qty;
          } else {
            aggregated.set(key, { name: norm, quantity: qty, dishes: [rec.name] });
          }
        });
      } else if (entry.source === 'syrian' && entry.recipeId) {
        const dish = SYRIAN_FAMOUS_RECIPES.find((d) => d.id === entry.recipeId);
        if (!dish) continue;
        dish.ingredients.forEach((ing) => {
          const norm = normalizeIngredientKey(ing.name);
          const key = norm.toLowerCase();
          const prev = aggregated.get(key);
          if (prev) {
            if (!prev.dishes.includes(dish.name)) prev.dishes.push(dish.name);
            if (!prev.quantity && ing.quantity) prev.quantity = ing.quantity;
          } else {
            aggregated.set(key, {
              name: norm,
              quantity: ing.quantity,
              dishes: [dish.name]
            });
          }
        });
      }
    }

    if (aggregated.size === 0) {
      showToast('✅ لا توجد مكونات ناقصة في جدول الأسبوع حالياً!');
      return;
    }

    const newItems: ShoppingItem[] = [];
    let idx = 0;
    aggregated.forEach((val, key) => {
      const dishHint = val.dishes.length === 1 ? val.dishes[0] : `${val.dishes[0]} +${val.dishes.length - 1}`;
      const labeledName = `${val.name} (${dishHint})`;
      if (!existingLower.has(key) && !existingLower.has(labeledName.toLowerCase())) {
        const parsedQty = val.quantity ? parseQuantityString(val.quantity) : undefined;
        newItems.push({
          id: `shop-wk-${Date.now()}-${idx++}`,
          name: labeledName,
          category: 'طبخات',
          quantity: val.quantity,
          quantityValue: parsedQty?.value,
          quantityUnit: parsedQty?.unit,
          addedBy: activeUser.name,
          addedByAvatar: activeUser.avatar,
          addedAt: formatCurrentTimeNow(),
          done: false
        });
      }
    });

    if (newItems.length === 0) {
      showToast('🛒 كل نواقص الأسبوع موجودة بالفعل في قائمة التسوق');
      return;
    }

    const updated = [...newItems, ...shopping];
    setShopping(updated);
    Storage.setShopping(updated);
    showToast(`🛒 تمت إضافة ${newItems.length} مكونات ناقصة لطبخات الأسبوع إلى قائمة التسوق!`);
  };

  // Education (Kindergarten & School) CRUD + Auto-save Institution
  const handleSaveEducationRecord = (data: Omit<ChildEducationRecord, 'id'> & { id?: string }) => {
    const cleanInstitution = data.institutionName.trim();
    const recordPayload: Omit<ChildEducationRecord, 'id'> = {
      ...data,
      institutionName: cleanInstitution
    };

    if (data.id) {
      const updated = educationRecords.map((r) =>
        r.id === data.id ? { ...recordPayload, id: data.id } : r
      );
      setEducationRecords(updated);
      Storage.setEducationRecords(updated);
      showToast(`تم تحديث بطاقة ${data.childName} ✓`);
    } else {
      const created: ChildEducationRecord = {
        ...recordPayload,
        id: `edu-${Date.now()}`
      };
      const updated = [created, ...educationRecords];
      setEducationRecords(updated);
      Storage.setEducationRecords(updated);
      showToast(`تمت إضافة بطاقة ${data.childName} بنجاح 🚌`);
    }

    // Auto-save kindergarten/school name & default bus schedule for sibling reuse
    if (cleanInstitution) {
      const normalized = cleanInstitution.toLowerCase();
      const existingIdx = savedInstitutions.findIndex(
        (inst) => inst.stage === data.stage && inst.name.trim().toLowerCase() === normalized
      );
      let nextInstitutions: SavedInstitution[];
      if (existingIdx >= 0) {
        nextInstitutions = savedInstitutions.map((inst, idx) =>
          idx === existingIdx
            ? {
                ...inst,
                name: cleanInstitution,
                defaultBusDepart: data.busDepartTime || inst.defaultBusDepart,
                defaultBusReturn: data.busReturnTime || inst.defaultBusReturn,
                phone: data.busDriverPhone || inst.phone
              }
            : inst
        );
      } else {
        const newInst: SavedInstitution = {
          id: `inst-${Date.now()}`,
          name: cleanInstitution,
          stage: data.stage,
          defaultBusDepart: data.busDepartTime || undefined,
          defaultBusReturn: data.busReturnTime || undefined,
          phone: data.busDriverPhone || undefined
        };
        nextInstitutions = [newInst, ...savedInstitutions];
      }
      setSavedInstitutions(nextInstitutions);
      Storage.setSavedInstitutions(nextInstitutions);
    }
  };

  const handleDeleteEducationRecord = async (id: string) => {
    const target = educationRecords.find((r) => r.id === id);
    const ok = await confirmDelete({
      title: 'حذف بطاقة الطفل؟',
      itemName: target ? `${target.childName} · ${target.institutionName}` : undefined,
      message: 'هل تريد حذف هذه البطاقة من قسم الروضة والمدرسة؟'
    });
    if (!ok) return;
    const updated = educationRecords.filter((r) => r.id !== id);
    setEducationRecords(updated);
    Storage.setEducationRecords(updated);
    showToast('تم حذف البطاقة');
  };

  const handleDeleteSavedInstitution = async (id: string) => {
    const target = savedInstitutions.find((inst) => inst.id === id);
    const ok = await confirmDelete({
      title: 'حذف الاسم المحفوظ؟',
      itemName: target?.name,
      message: 'سيتم إزالته من قائمة الاختيار السريع فقط.'
    });
    if (!ok) return;
    const updated = savedInstitutions.filter((inst) => inst.id !== id);
    setSavedInstitutions(updated);
    Storage.setSavedInstitutions(updated);
    showToast('تم حذف الاسم المحفوظ');
  };

  // Personal Profile Edit Trigger (from TopBar — edits the bound owner of this device)
  const handleEditMyProfile = () => {
    const myMember =
      (authUser && members.find((m) => m.linkedUid === authUser.uid)) ||
      members.find((m) => m.id === activeUser.id);
    if (myMember) {
      setDefaultMemberHasAccount(true);
      setEditingMemberId(myMember.id);
      setShowMemberModal(true);
    } else {
      setDefaultMemberHasAccount(true);
      setEditingMemberId(null);
      setShowMemberModal(true);
    }
  };

  const handleSaveUser = (data: { name: string; role: Role; avatar: string }) => {
    const newMember: FamilyMember = {
      id: `mem-${Date.now()}`,
      name: data.name.trim(),
      birthDate: '',
      emoji: data.avatar || '👤',
      role: data.role,
      hasAccount: true
    };
    const hasExistingAccount = members.some(isMemberAppUser) && activeUserId !== 'usr-default';
    const preferredActiveId = hasExistingAccount ? activeUserId : newMember.id;
    const unified = mergeAndUnifyFamilyProfiles([...members, newMember], [], preferredActiveId);
    setMembers(unified.members);
    Storage.setMembers(unified.members);
    setUsers(unified.users);
    Storage.setUsers(unified.users);
    setActiveUserId(unified.activeUserId);
    Storage.setActiveUserId(unified.activeUserId);
    setShowAddUserModal(false);
    showToast(`تمت إضافة ${newMember.name} كمستخدم في العيلة ♡`);
  };

  // Member CRUD (Single-device identity: adding partner NEVER switches your phone to their account)
  const handleSaveMember = (data: {
    id?: string;
    name: string;
    birthDate: string;
    emoji: string;
    photo?: string;
    role: Role;
    hasAccount: boolean;
  }) => {
    const cleanName = data.name.trim();
    if (
      (data.role === 'أب' || data.role === 'أم') &&
      members.some((m) => m.role === data.role && m.id !== data.id)
    ) {
      showToast(
        data.role === 'أب'
          ? 'صفة «أب» مسجلة مسبقاً في العيلة ولا يمكن تكرارها.'
          : 'صفة «أم» مسجلة مسبقاً في العيلة ولا يمكن تكرارها.'
      );
      return;
    }
    const hasAccount =
      typeof data.hasAccount === 'boolean' ? data.hasAccount : isMemberAppUser({ role: data.role });

    if (data.id) {
      const updatedMembers = members.map((m) =>
        m.id === data.id
          ? {
              ...m,
              name: cleanName,
              birthDate: data.birthDate,
              emoji: data.emoji,
              photo: data.photo,
              role: data.role,
              hasAccount
            }
          : m
      );
      const lockedSelf = authUser
        ? updatedMembers.find((m) => m.linkedUid === authUser.uid && isMemberAppUser(m))
        : undefined;
      const unified = mergeAndUnifyFamilyProfiles(
        updatedMembers,
        [],
        lockedSelf?.id || activeUserId
      );
      setMembers(unified.members);
      Storage.setMembers(unified.members);
      setUsers(unified.users);
      Storage.setUsers(unified.users);
      setActiveUserId(unified.activeUserId);
      Storage.setActiveUserId(unified.activeUserId);
      showToast('تم تحديث بيانات العضو بنجاح ♡');
    } else {
      const isFirstAccount = members.filter(isMemberAppUser).length === 0 && hasAccount;
      const newMember: FamilyMember = {
        id: `mem-${Date.now()}`,
        name: cleanName,
        birthDate: data.birthDate,
        emoji: data.emoji,
        photo: data.photo,
        role: data.role,
        hasAccount,
        linkedUid: isFirstAccount && authUser ? authUser.uid : undefined
      };
      const shouldActivate = hasAccount && (isFirstAccount || activeUserId === 'usr-default');
      const preferredActiveId = shouldActivate ? newMember.id : activeUserId;
      const unified = mergeAndUnifyFamilyProfiles([...members, newMember], [], preferredActiveId);
      setMembers(unified.members);
      Storage.setMembers(unified.members);
      setUsers(unified.users);
      Storage.setUsers(unified.users);
      setActiveUserId(unified.activeUserId);
      Storage.setActiveUserId(unified.activeUserId);

      if (shouldActivate) {
        showToast(`أهلاً يا ${cleanName}! تم حفظ ملفك الشخصي على هذا الجوال ♡`);
      } else if (hasAccount) {
        showToast(`انضاف ${cleanName} كمستخدم للتطبيق ♡ كود دعوته جاهز في بطاقته 🔑`);
      } else {
        showToast(`انضاف ${cleanName} لأفراد العيلة مبارك ♡`);
      }
    }
    setShowMemberModal(false);
    setEditingMemberId(null);
    setDefaultMemberHasAccount(false);
  };

  const handleDeleteMember = async (id: string) => {
    const target = members.find((m) => m.id === id);
    const ok = await confirmDelete({
      title: 'حذف فرد من العيلة؟',
      itemName: target?.name,
      message: 'هل أنت متأكد من إزالة هذا الفرد من قائمة العيلة؟'
    });
    if (!ok) return;
    const updatedMembers = members.filter((m) => m.id !== id);
    const unified = mergeAndUnifyFamilyProfiles(updatedMembers, [], activeUserId === id ? '' : activeUserId);
    setMembers(unified.members);
    Storage.setMembers(unified.members);
    setUsers(unified.users);
    Storage.setUsers(unified.users);
    setActiveUserId(unified.activeUserId);
    Storage.setActiveUserId(unified.activeUserId);

    setShowMemberModal(false);
    setEditingMemberId(null);
    setDefaultMemberHasAccount(false);
    showToast('تم حذف العضو من القائمة');
  };

  // Custom Memory Types CRUD (any member can add new memory types with custom icon)
  const handleAddCustomMemoryType = (data: { label: string; icon: string }): CustomMemoryType => {
    const newType: CustomMemoryType = {
      id: `custom-${Date.now()}`,
      label: data.label.trim(),
      icon: data.icon || '✨',
      createdBy: activeUser?.name
    };
    const updated = [...customMemoryTypes, newType];
    setCustomMemoryTypes(updated);
    Storage.setCustomMemoryTypes(updated);
    showToast(`تمت إضافة نوع الذكرى «${newType.label}» ${newType.icon}`);
    return newType;
  };

  // Memory CRUD (with Voice Audio & @Tag support)
  const handleSaveMemory = (data: {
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
  }) => {
    const allMemoryTypes = [...DEFAULT_MEMORY_TYPES, ...customMemoryTypes];
    const matchedType = allMemoryTypes.find((t) => t.id === data.type);

    if (data.id) {
      const updated = memories.map((m) =>
        m.id === data.id
          ? {
              ...m,
              title: data.title,
              child: data.child,
              type: data.type,
              date: data.date,
              details: data.details,
              photo: data.photo,
              audioData: data.audioData,
              audioDuration: data.audioDuration,
              icon: matchedType?.icon || m.icon || '✨',
              taggedMembers: data.taggedMembers
            }
          : m
      );
      setMemories(updated);
      Storage.setMemories(updated);
      setEditingMemory(null);
      setShowMemoryModal(false);
      showToast('تم تعديل الذكرى بنجاح ♡');
      return;
    }

    const newMem: Memory = {
      id: `mem-${Date.now()}`,
      title: data.title,
      child: data.child,
      type: data.type,
      date: data.date,
      dateLabel: 'الآن',
      details: data.details,
      photo: data.photo,
      audioData: data.audioData,
      audioDuration: data.audioDuration,
      icon: matchedType?.icon || '✨',
      taggedMembers: data.taggedMembers
    };
    const updated = [newMem, ...memories];
    setMemories(updated);
    Storage.setMemories(updated);
    setShowMemoryModal(false);
    if (data.taggedMembers && data.taggedMembers.length > 0) {
      createMentionNotifications(data.taggedMembers, 'memory', newMem.id, newMem.title, 'ذكرياتنا');
    } else {
      showToast(data.audioData ? 'انحفظت الذكرى مع التسجيل الصوتي بنجاح 🎙️♡' : 'انحفظت الذكرى بالدفتر بنجاح ♡');
    }
  };

  const handleDeleteMemory = async (id: string) => {
    const target = memories.find((m) => m.id === id);
    const ok = await confirmDelete({
      title: 'حذف الذكرى؟',
      itemName: target?.title,
      message: 'هل تريد حذف هذه الذكرى من دفتر العيلة؟'
    });
    if (!ok) return;
    const updated = memories.filter((m) => m.id !== id);
    setMemories(updated);
    Storage.setMemories(updated);
    setViewingMemory(null);
    showToast('انحذفت الذكرى');
  };

  // Growth & Vaccines CRUD (Stage 2)
  const handleAddGrowthRecord = (record: Omit<GrowthRecord, 'id'>) => {
    const newRec: GrowthRecord = {
      ...record,
      id: `gr-${Date.now()}`
    };
    const updated = [...growthRecords, newRec];
    setGrowthRecords(updated);
    Storage.setGrowthRecords(updated);
    showToast(`تم تسجيل قياس النمو لـ ${record.child} 📈`);
  };

  const handleDeleteGrowthRecord = async (id: string) => {
    const target = growthRecords.find((r) => r.id === id);
    const ok = await confirmDelete({
      title: 'حذف قياس النمو؟',
      itemName: target ? `${target.child} · عمر ${target.ageMonths} شهر` : undefined,
      message: 'هل تريد حذف هذا القياس من السجل؟'
    });
    if (!ok) return;
    const updated = growthRecords.filter((r) => r.id !== id);
    setGrowthRecords(updated);
    Storage.setGrowthRecords(updated);
    showToast('تم حذف القياس');
  };

  const handleToggleVaccine = (id: string) => {
    const todayStr = getLocalISODate();
    const updated = vaccines.map((v) =>
      v.id === id
        ? { ...v, completed: !v.completed, dateCompleted: !v.completed ? todayStr : undefined }
        : v
    );
    setVaccines(updated);
    Storage.setVaccines(updated);
    showToast('تم تحديث حالة اللقاح 💉');
  };

  const handleScheduleVaccineInCalendar = (vaccine: VaccineRecord) => {
    const nextWeek = getLocalISODate(new Date(Date.now() + 7 * 86400000));
    const newEvt: HealthEvent = {
      id: `evt-vac-${Date.now()}`,
      title: `موعد ${vaccine.vaccineName}`,
      type: 'health',
      child: vaccine.child,
      date: nextWeek,
      time: '10:30',
      notes: `${vaccine.ageStage} — ${vaccine.description || ''}`
    };
    const updated = [...events, newEvt];
    setEvents(updated);
    Storage.setEvents(updated);
    showToast(`📅 تمت جدولة "${vaccine.vaccineName}" لـ ${vaccine.child} بالروزنامة!`);
  };

  // Events CRUD
  const handleSaveEvent = (data: {
    title: string;
    type: EventType;
    child: string;
    date: string;
    time?: string;
    notes?: string;
    photo?: string;
    taggedMembers?: string[];
  }) => {
    const newEvt: HealthEvent = {
      id: `evt-${Date.now()}`,
      title: data.title,
      type: data.type,
      child: data.child,
      date: data.date,
      time: data.time,
      notes: data.notes,
      photo: data.photo,
      taggedMembers: data.taggedMembers
    };
    const updated = [...events, newEvt];
    setEvents(updated);
    Storage.setEvents(updated);
    setShowEventModal(false);
    if (data.taggedMembers && data.taggedMembers.length > 0) {
      createMentionNotifications(data.taggedMembers, 'event', newEvt.id, newEvt.title, 'الروزنامة');
    } else {
      showToast(data.photo ? 'انحفظ الموعد مع الصورة المرفقة 📸♡' : 'انحفظ الموعد بالروزنامة ♡');
    }
  };

  const handleDeleteEvent = async (id: string) => {
    const target = events.find((e) => e.id === id);
    const ok = await confirmDelete({
      title: 'حذف الموعد؟',
      itemName: target?.title,
      message: 'هل تريد إزالة هذا الموعد من الروزنامة والصحة؟'
    });
    if (!ok) return;
    const updated = events.filter((e) => e.id !== id);
    setEvents(updated);
    Storage.setEvents(updated);
    showToast('انحذف الموعد');
  };

  // Expenses & Budget Cap CRUD (Stage 3)
  const handleUpdateBudgetCap = (newCap: number) => {
    setMonthlyBudgetCap(newCap);
    Storage.setMonthlyBudgetCap(newCap);
    showToast('تم تحديث سقف ميزانية الشهر بنجاح 🪙');
  };

  const handleAddWallet = (walletData: Omit<WalletAccount, 'id'>): WalletAccount => {
    const newWallet: WalletAccount = {
      ...walletData,
      id: `wallet-${Date.now()}`
    };
    const updated = [...wallets, newWallet];
    setWallets(updated);
    Storage.setWallets(updated);
    showToast(`تمت إضافة المحفظة «${newWallet.name}» بنجاح 💵`);
    return newWallet;
  };

  const handleUpdateWallet = (wallet: WalletAccount) => {
    const updated = wallets.map((w) => (w.id === wallet.id ? wallet : w));
    setWallets(updated);
    Storage.setWallets(updated);
    showToast(`تم تحديث المحفظة «${wallet.name}» ✓`);
  };

  const handleDeleteWallet = (id: string) => {
    if (wallets.length <= 1) {
      showToast('يجب الإبقاء على محفظة واحدة على الأقل');
      return;
    }
    const updated = wallets.filter((w) => w.id !== id);
    setWallets(updated);
    Storage.setWallets(updated);
    showToast('تم حذف المحفظة');
  };

  const handleTransferBetweenWallets = (
    fromWalletId: string,
    toWalletId: string,
    amount: number,
    note?: string,
    date?: string,
    time?: string,
    isRecurring?: boolean
  ) => {
    if (fromWalletId === toWalletId || amount <= 0) return;
    const fromWallet = wallets.find((w) => w.id === fromWalletId);
    const toWallet = wallets.find((w) => w.id === toWalletId);
    if (!fromWallet || !toWallet) return;

    const now = new Date();
    const dateStr = date || getLocalISODate(now);
    const timeStr = time || now.toTimeString().slice(0, 5);
    const payer = activeUser.name.split(' ')[0];
    const baseTs = Date.now();

    const outItem: ExpenseItem = {
      id: `exp-${baseTs}-out`,
      kind: 'expense',
      amount,
      category: 'تحويل بين المحافظ',
      note: note ? `${note} (إلى ${toWallet.name})` : `تحويل إلى ${toWallet.name}`,
      date: dateStr,
      time: timeStr,
      walletId: fromWalletId,
      isRecurring: Boolean(isRecurring),
      recurrenceRule: isRecurring ? { mode: 'monthly', dayOfMonth: Number(dateStr.slice(8, 10)) || 1 } : undefined,
      payer
    };
    const inItem: ExpenseItem = {
      id: `exp-${baseTs + 1}-in`,
      kind: 'income',
      amount,
      category: 'تحويل بين المحافظ',
      note: note ? `${note} (من ${fromWallet.name})` : `تحويل من ${fromWallet.name}`,
      date: dateStr,
      time: timeStr,
      walletId: toWalletId,
      isRecurring: Boolean(isRecurring),
      recurrenceRule: isRecurring ? { mode: 'monthly', dayOfMonth: Number(dateStr.slice(8, 10)) || 1 } : undefined,
      payer
    };

    const updated = [...expenses, outItem, inItem];
    setExpenses(updated);
    Storage.setExpenses(updated);
    showToast(`تم تحويل ${amount.toLocaleString('ar-SY')} ل.س إلى «${toWallet.name}» ✓`);
  };

  const handleQuickWalletBalanceAction = (
    walletId: string,
    kind: 'income' | 'expense',
    amount: number
  ) => {
    if (amount <= 0) return;
    const targetWallet = wallets.find((w) => w.id === walletId);
    if (!targetWallet) return;

    const now = new Date();
    const newItem: ExpenseItem = {
      id: `exp-${Date.now()}`,
      kind,
      amount,
      category: kind === 'income' ? 'إضافة رصيد' : 'سحب رصيد',
      note: `${kind === 'income' ? 'إضافة رصيد إلى' : 'سحب رصيد من'} ${targetWallet.name}`,
      date: getLocalISODate(now),
      time: now.toTimeString().slice(0, 5),
      walletId,
      payer: activeUser.name.split(' ')[0]
    };

    const updated = [...expenses, newItem];
    setExpenses(updated);
    Storage.setExpenses(updated);
    showToast(
      kind === 'income'
        ? `تمت إضافة ${amount.toLocaleString('ar-SY')} ل.س إلى «${targetWallet.name}» ✓`
        : `تم سحب ${amount.toLocaleString('ar-SY')} ل.س من «${targetWallet.name}» ✓`
    );
  };

  const handleMoveWalletTransactions = (fromWalletId: string, toWalletId: string) => {
    if (fromWalletId === toWalletId) return;
    const toWallet = wallets.find((w) => w.id === toWalletId);
    if (!toWallet) return;

    let movedCount = 0;
    const updated = expenses.map((e) => {
      if ((e.walletId || 'wallet-monthly') === fromWalletId) {
        movedCount += 1;
        return { ...e, walletId: toWalletId };
      }
      return e;
    });

    if (movedCount === 0) {
      showToast('لا توجد معاملات في هذه المحفظة لنقلها');
      return;
    }

    setExpenses(updated);
    Storage.setExpenses(updated);
    showToast(`تم نقل ${movedCount} معاملة إلى «${toWallet.name}» ✓`);
  };

  const handleAddCustomExpenseCategory = (
    catData: Omit<ExpenseCategoryDef, 'id'>
  ): ExpenseCategoryDef => {
    const newCat: ExpenseCategoryDef = {
      ...catData,
      id: `cat-custom-${Date.now()}`
    };
    const updated = [...customExpenseCategories, newCat];
    setCustomExpenseCategories(updated);
    Storage.setCustomExpenseCategories(updated);
    showToast(`تمت إضافة القسم «${newCat.name}» ${newCat.emoji}`);
    return newCat;
  };

  const handleUpdateExpenseCategory = (
    updatedCat: ExpenseCategoryDef,
    previousName?: string
  ) => {
    const exists = customExpenseCategories.some((c) => c.id === updatedCat.id);
    const updatedList = exists
      ? customExpenseCategories.map((c) => (c.id === updatedCat.id ? updatedCat : c))
      : [...customExpenseCategories, updatedCat];
    setCustomExpenseCategories(updatedList);
    Storage.setCustomExpenseCategories(updatedList);

    if (previousName && previousName !== updatedCat.name) {
      const updatedExpenses = expenses.map((e) =>
        e.category === previousName && e.kind === updatedCat.kind
          ? { ...e, category: updatedCat.name }
          : e
      );
      setExpenses(updatedExpenses);
      Storage.setExpenses(updatedExpenses);
    }

    showToast(`تم تحديث القسم «${updatedCat.name}» ${updatedCat.emoji}`);
  };

  const handleDeleteCustomExpenseCategory = (id: string) => {
    const updated = customExpenseCategories.filter((c) => c.id !== id);
    setCustomExpenseCategories(updated);
    Storage.setCustomExpenseCategories(updated);
    showToast('تم حذف القسم المخصص');
  };

  const handleSaveExpense = (data: {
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
  }) => {
    if (data.id) {
      const updated = expenses.map((e) =>
        e.id === data.id
          ? {
              ...e,
              kind: data.kind,
              amount: data.amount,
              category: data.category,
              subcategory: data.subcategory,
              note: data.note,
              date: data.date,
              time: data.time,
              walletId: data.walletId,
              photo: data.photo,
              isRecurring: data.isRecurring,
              recurrenceRule: data.isRecurring ? data.recurrenceRule : undefined,
              groupName: data.groupName,
              contactName: data.contactName,
              priority: data.priority
            }
          : e
      );
      setExpenses(updated);
      Storage.setExpenses(updated);
      setEditingExpense(null);
      setShowExpenseModal(false);
      showToast('تم تعديل المعاملة المالية بنجاح ♡');
      return;
    }

    const newExp: ExpenseItem = {
      id: `exp-${Date.now()}`,
      kind: data.kind,
      amount: data.amount,
      category: data.category,
      subcategory: data.subcategory,
      note: data.note,
      date: data.date,
      time: data.time,
      walletId: data.walletId,
      photo: data.photo,
      isRecurring: data.isRecurring,
      recurrenceRule: data.isRecurring ? data.recurrenceRule : undefined,
      groupName: data.groupName,
      contactName: data.contactName,
      priority: data.priority,
      payer: activeUser.name.split(' ')[0]
    };
    const updated = [...expenses, newExp];
    setExpenses(updated);
    Storage.setExpenses(updated);
    setShowExpenseModal(false);
    showToast('انحفظت المعاملة المالية بنجاح ♡');
  };

  const handleDeleteExpense = async (id: string) => {
    const targetExp = expenses.find((e) => e.id === id);
    const ok = await confirmDelete({
      title: 'حذف المعاملة المالية؟',
      itemName: targetExp?.note || targetExp?.category,
      message: 'سيتم حذف هذه الحركة وتحديث رصيد الميزانية.'
    });
    if (!ok) return;
    const updated = expenses.filter((e) => e.id !== id);
    setExpenses(updated);
    Storage.setExpenses(updated);
    if (targetExp?.linkedShoppingId) {
      const syncedShopping = shopping.map((s) =>
        s.id === targetExp.linkedShoppingId ? { ...s, linkedExpenseId: undefined } : s
      );
      setShopping(syncedShopping);
      Storage.setShopping(syncedShopping);
    }
    showToast('انحذفت المعاملة');
  };

  // Recipes & Smart Recipe-to-Shopping Sync (with Pantry Home-Availability)
  const handleOpenAddRecipe = () => {
    setEditingRecipe(null);
    setShowRecipeModal(true);
  };

  const handleOpenEditRecipe = (recipe: RecipeItem) => {
    setViewingRecipe(null);
    setEditingRecipe(recipe);
    setShowRecipeModal(true);
  };

  const handleSaveRecipe = (data: {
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
  }) => {
    if (data.id) {
      const existing = recipes.find((r) => r.id === data.id);
      const prevTags = existing?.taggedMembers || [];
      const updatedRec: RecipeItem = {
        id: data.id,
        name: data.name,
        ingredients: data.ingredients,
        availableIngredients: data.availableIngredients,
        ingredientQuantities: data.ingredientQuantities,
        steps: data.steps,
        prepTime: data.prepTime,
        servings: data.servings,
        photo: data.photo,
        taggedMembers: data.taggedMembers
      };
      const updated = recipes.map((r) => (r.id === data.id ? updatedRec : r));
      setRecipes(updated);
      Storage.setRecipes(updated);
      setShowRecipeModal(false);
      setEditingRecipe(null);
      setViewingRecipe((prev) => (prev && prev.id === data.id ? updatedRec : prev));

      const newlyTagged = (data.taggedMembers || []).filter((t) => !prevTags.includes(t));
      if (newlyTagged.length > 0) {
        createMentionNotifications(newlyTagged, 'recipe', updatedRec.id, updatedRec.name, 'الطبخات');
      } else {
        showToast('تم حفظ تعديلات الطبخة بنجاح ✓');
      }
      return;
    }

    const newRec: RecipeItem = {
      id: `rec-${Date.now()}`,
      name: data.name,
      ingredients: data.ingredients,
      availableIngredients: data.availableIngredients,
      ingredientQuantities: data.ingredientQuantities,
      steps: data.steps,
      prepTime: data.prepTime,
      servings: data.servings,
      photo: data.photo,
      taggedMembers: data.taggedMembers
    };
    const updated = [newRec, ...recipes];
    setRecipes(updated);
    Storage.setRecipes(updated);
    setShowRecipeModal(false);
    setEditingRecipe(null);
    if (data.taggedMembers && data.taggedMembers.length > 0) {
      createMentionNotifications(data.taggedMembers, 'recipe', newRec.id, newRec.name, 'الطبخات');
    } else {
      showToast(data.photo ? 'انحفظت الطبخة مع صورتها بالدفتر 📸🍲' : 'انحفظت الطبخة بالدفتر ♡');
    }
  };

  const handleSaveSyrianToMine = (
    suggestion: SyrianRecipeSuggestion,
    dayKey?: WeekDayKey
  ): RecipeItem => {
    const existing = recipes.find(
      (r) => r.name.trim().toLowerCase() === suggestion.name.trim().toLowerCase()
    );

    let savedRec: RecipeItem;
    if (existing) {
      savedRec = existing;
      showToast(`«${suggestion.name}» موجودة مسبقاً في دفتر طبخاتك ✓`);
    } else {
      const ingredientQuantities: Record<string, string> = {};
      suggestion.ingredients.forEach((ing) => {
        if (ing.quantity && ing.quantity.trim()) {
          ingredientQuantities[normalizeIngredientKey(ing.name).toLowerCase()] =
            ing.quantity.trim();
        }
      });

      savedRec = {
        id: `rec-${Date.now()}`,
        name: suggestion.name,
        ingredients: suggestion.ingredients.map((i) => i.name).join('\n'),
        ingredientQuantities:
          Object.keys(ingredientQuantities).length > 0 ? ingredientQuantities : undefined,
        steps: suggestion.steps,
        prepTime: suggestion.prepTime,
        servings: suggestion.servings
      };

      const updated = [savedRec, ...recipes];
      setRecipes(updated);
      Storage.setRecipes(updated);
      showToast(`تمت إضافة «${suggestion.name}» لدفتر طبخاتك 🇸🇾🍲`);
    }

    if (dayKey) {
      const currentEntry = weeklyMealPlan[dayKey];
      const updatedPlan: WeeklyMealPlan = {
        ...weeklyMealPlan,
        [dayKey]: {
          recipeId: savedRec.id,
          source: 'mine',
          title: savedRec.name,
          emoji: suggestion.emoji || currentEntry?.emoji || '🍲',
          note: currentEntry?.note,
          cooked: currentEntry?.cooked || false
        }
      };
      setWeeklyMealPlan(updatedPlan);
      Storage.setWeeklyMealPlan(updatedPlan);
    }

    return savedRec;
  };

  const handleAddSuggestedRecipe = (suggestion: SyrianRecipeSuggestion) => {
    handleSaveSyrianToMine(suggestion);
  };

  const handleEditSyrianRecipe = (suggestion: SyrianRecipeSuggestion, dayKey?: WeekDayKey) => {
    const saved = handleSaveSyrianToMine(suggestion, dayKey);
    handleOpenEditRecipe(saved);
  };

  const handleAddSyrianToShopping = (suggestion: SyrianRecipeSuggestion) => {
    if (!suggestion.ingredients || suggestion.ingredients.length === 0) {
      showToast('لا توجد مكونات لهذه الوصفة');
      return;
    }

    const existingNames = new Set(shopping.map((s) => s.name.trim().toLowerCase()));
    const newShoppingItems: ShoppingItem[] = [];

    suggestion.ingredients.forEach((ing, idx) => {
      const normName = normalizeIngredientKey(ing.name);
      const labeledName = `${normName} (${suggestion.name})`;
      if (
        !existingNames.has(normName.toLowerCase()) &&
        !existingNames.has(labeledName.toLowerCase())
      ) {
        const parsedQty = ing.quantity ? parseQuantityString(ing.quantity) : undefined;
        newShoppingItems.push({
          id: `shop-syr-${Date.now()}-${idx}`,
          name: labeledName,
          category: 'طبخات',
          quantity: ing.quantity,
          quantityValue: parsedQty?.value,
          quantityUnit: parsedQty?.unit,
          addedBy: activeUser.name,
          addedByAvatar: activeUser.avatar,
          addedAt: formatCurrentTimeNow(),
          done: false
        });
      }
    });

    if (newShoppingItems.length === 0) {
      showToast('🛒 كل مكونات هذه الوصفة موجودة بالفعل في قائمة التسوق');
      return;
    }

    const updated = [...newShoppingItems, ...shopping];
    setShopping(updated);
    Storage.setShopping(updated);
    showToast(`🛒 تمت إضافة ${newShoppingItems.length} مكونات من «${suggestion.name}» لقائمة التسوق!`);
  };

  const handleToggleRecipeIngredient = (recipeId: string, ingredient: string) => {
    const cleanTarget = normalizeIngredientKey(ingredient);
    if (!cleanTarget) return;

    const updated = recipes.map((r) => {
      if (r.id !== recipeId) return r;
      const current = r.availableIngredients || [];
      const exists = isIngredientAvailable(cleanTarget, current);
      const nextAvailable = exists
        ? current.filter(
            (entry) => normalizeIngredientKey(entry).toLowerCase() !== cleanTarget.toLowerCase()
          )
        : [...current, cleanTarget];
      return { ...r, availableIngredients: nextAvailable };
    });

    setRecipes(updated);
    Storage.setRecipes(updated);
    setViewingRecipe((prev) => {
      if (!prev || prev.id !== recipeId) return prev;
      return updated.find((r) => r.id === recipeId) || prev;
    });
  };

  const handleUpdateRecipeIngredientQuantity = (
    recipeId: string,
    ingredient: string,
    quantity?: string
  ) => {
    const key = normalizeIngredientKey(ingredient).toLowerCase();
    if (!key) return;

    const updated = recipes.map((r) => {
      if (r.id !== recipeId) return r;
      const nextMap: Record<string, string> = { ...(r.ingredientQuantities || {}) };
      if (quantity && quantity.trim()) {
        nextMap[key] = quantity.trim();
      } else {
        delete nextMap[key];
      }
      return {
        ...r,
        ingredientQuantities: Object.keys(nextMap).length > 0 ? nextMap : undefined
      };
    });

    setRecipes(updated);
    Storage.setRecipes(updated);
    setViewingRecipe((prev) => {
      if (!prev || prev.id !== recipeId) return prev;
      return updated.find((r) => r.id === recipeId) || prev;
    });
  };

  const handleSetAllRecipeIngredients = (recipeId: string, available: boolean) => {
    const updated = recipes.map((r) => {
      if (r.id !== recipeId) return r;
      return {
        ...r,
        availableIngredients: available ? parseRecipeIngredients(r.ingredients) : []
      };
    });
    setRecipes(updated);
    Storage.setRecipes(updated);
    setViewingRecipe((prev) => {
      if (!prev || prev.id !== recipeId) return prev;
      return updated.find((r) => r.id === recipeId) || prev;
    });
  };

  const handleUpdateRecipePhoto = async (recipeId: string, photoDataUrl?: string) => {
    if (!photoDataUrl) {
      const target = recipes.find((r) => r.id === recipeId);
      const ok = await confirmDelete({
        title: 'حذف صورة الطبخة؟',
        itemName: target?.name,
        message: 'ستبقى الطبخة ومكوناتها محفوظة بدون الصورة.'
      });
      if (!ok) return;
    }
    const updated = recipes.map((r) => (r.id === recipeId ? { ...r, photo: photoDataUrl } : r));
    setRecipes(updated);
    Storage.setRecipes(updated);
    setViewingRecipe((prev) => (prev && prev.id === recipeId ? { ...prev, photo: photoDataUrl } : prev));
    showToast(photoDataUrl ? 'تمت إضافة صورة الطبخة بنجاح 📸🍲' : 'تم حذف صورة الطبخة');
  };

  const handleDeleteRecipe = async (id: string) => {
    const target = recipes.find((r) => r.id === id);
    const ok = await confirmDelete({
      title: 'حذف الطبخة؟',
      itemName: target?.name,
      message: 'هل تريد حذف هذه الطبخة من دفتر الطبخات؟'
    });
    if (!ok) return;
    const updated = recipes.filter((r) => r.id !== id);
    setRecipes(updated);
    Storage.setRecipes(updated);
    setViewingRecipe(null);
    showToast('انحذفت الطبخة');
  };

  const handleAddRecipeIngredientsToShopping = (recipe: RecipeItem) => {
    const allIngredients = parseRecipeIngredients(recipe.ingredients);

    if (allIngredients.length === 0) {
      showToast('لا توجد مكونات مكتوبة في هذه الوصفة');
      return;
    }

    const missingIngredients = allIngredients.filter(
      (ing) => !isIngredientAvailable(ing, recipe.availableIngredients)
    );

    if (missingIngredients.length === 0) {
      showToast('✅ كل مكونات هذه الطبخة متوفرة بالبيت، لا حاجة للشراء!');
      return;
    }

    const existingNames = new Set(shopping.map((s) => s.name.trim().toLowerCase()));
    const newShoppingItems: ShoppingItem[] = [];

    missingIngredients.forEach((ingName, idx) => {
      const labeledName = `${ingName} (${recipe.name})`;
      if (
        !existingNames.has(ingName.toLowerCase()) &&
        !existingNames.has(labeledName.toLowerCase())
      ) {
        const ingQty = getIngredientQuantity(ingName, recipe.ingredientQuantities);
        const parsedQty = ingQty ? parseQuantityString(ingQty) : undefined;
        newShoppingItems.push({
          id: `shop-rec-${Date.now()}-${idx}`,
          name: labeledName,
          category: 'طبخات',
          quantity: ingQty,
          quantityValue: parsedQty?.value,
          quantityUnit: parsedQty?.unit,
          addedBy: activeUser.name,
          addedByAvatar: activeUser.avatar,
          addedAt: formatCurrentTimeNow(),
          done: false
        });
      }
    });

    if (newShoppingItems.length === 0) {
      showToast('🛒 كل النواقص موجودة بالفعل في قائمة التسوق');
      return;
    }

    const updated = [...newShoppingItems, ...shopping];
    setShopping(updated);
    Storage.setShopping(updated);
    setViewingRecipe(null);
    const skippedAtHome = allIngredients.length - missingIngredients.length;
    showToast(
      skippedAtHome > 0
        ? `🛒 تمت إضافة ${newShoppingItems.length} نواقص فقط من "${recipe.name}" (وتم تخطي ${skippedAtHome} متوفرة بالبيت 🏠)`
        : `🛒 تمت إضافة ${newShoppingItems.length} مكونات من "${recipe.name}" لقائمة التسوق!`
    );
  };

  // Shopping CRUD with automatic Budget/Expense deduction on purchase
  const mapShoppingCatToExpenseCat = (shopCat?: string): string => {
    if (shopCat === 'منظفات') return 'مصاريف المنزل';
    if (shopCat === 'صغار') return 'مصاريف المنزل';
    return 'طعام وبقالة';
  };

  const handleToggleShopping = (id: string) => {
    const target = shopping.find((i) => i.id === id);
    if (!target) return;

    const nextDone = !target.done;
    const itemTotal = computeShoppingItemTotalNewSyp(target);
    let nextLinkedExpenseId = target.linkedExpenseId;

    if (nextDone && itemTotal > 0) {
      const expId = target.linkedExpenseId || `exp-shop-${Date.now()}`;
      const existingIdx = expenses.findIndex((e) => e.id === expId);
      const now = new Date();
      const newExpense: ExpenseItem = {
        id: expId,
        kind: 'expense',
        amount: itemTotal,
        category: mapShoppingCatToExpenseCat(target.category),
        note: `شراء من قائمة التسوق: ${target.name}${target.quantity ? ` (${target.quantity})` : ''}`,
        date: getLocalISODate(now),
        time: now.toTimeString().slice(0, 5),
        walletId: wallets[0]?.id || 'wallet-monthly',
        payer: activeUser.name.split(' ')[0],
        priority: 'essential',
        linkedShoppingId: target.id
      };

      const nextExpenses =
        existingIdx >= 0
          ? expenses.map((e, i) => (i === existingIdx ? newExpense : e))
          : [...expenses, newExpense];

      setExpenses(nextExpenses);
      Storage.setExpenses(nextExpenses);
      nextLinkedExpenseId = expId;
      showToast(`💸 تم شراء «${target.name}» وخصم ${formatNewSyp(itemTotal)} ل.س جديدة من الميزانية`);
    } else if (!nextDone && target.linkedExpenseId) {
      const nextExpenses = expenses.filter((e) => e.id !== target.linkedExpenseId);
      setExpenses(nextExpenses);
      Storage.setExpenses(nextExpenses);
      nextLinkedExpenseId = undefined;
      showToast(`تم إلغاء الشراء واسترجاع ${formatNewSyp(itemTotal)} ل.س جديدة إلى الميزانية`);
    }

    const updated = shopping.map((item) =>
      item.id === id
        ? {
            ...item,
            done: nextDone,
            linkedExpenseId: nextLinkedExpenseId,
            updatedAt: nextItemStamp(item.updatedAt)
          }
        : item
    );
    setShopping(updated);
    Storage.setShopping(updated);
    addSyncLog({
      type: 'info',
      domainId: 'shopping_kitchen',
      summary: `شطب/إلغاء: ${target.name} -> ${nextDone ? 'تم الشراء' : 'غير مشطوب'}`
    });
    scheduleDomainPush(
      'shopping_kitchen',
      { shopping: updated, recipes, weeklyMealPlan },
      { immediate: true }
    );
  };

  const handleAddShopping = (item: {
    name: string;
    category?: string;
    quantity?: string;
    quantityValue?: number;
    quantityUnit?: string;
    addedBy: string;
    addedByAvatar?: string;
    taggedMembers?: string[];
  }) => {
    const newItem: ShoppingItem = {
      id: `shop-${Date.now()}`,
      name: item.name,
      category: item.category,
      quantity: item.quantity,
      quantityValue: item.quantityValue,
      quantityUnit: item.quantityUnit,
      addedBy: item.addedBy,
      addedByAvatar: item.addedByAvatar,
      taggedMembers: item.taggedMembers,
      addedAt: formatCurrentTimeNow(),
      updatedAt: Date.now(),
      done: false
    };
    const updated = [newItem, ...shopping];
    setShopping(updated);
    Storage.setShopping(updated);
    if (item.taggedMembers && item.taggedMembers.length > 0) {
      createMentionNotifications(item.taggedMembers, 'shopping', newItem.id, newItem.name, 'المطبخ');
    } else {
      showToast(`انضاف الغرض لقائمة التسوق بواسطة ${item.addedBy} 🛒`);
    }
  };

  const handleUpdateShopping = (
    id: string,
    updates: Partial<ShoppingItem>,
    newlyTaggedMembers?: string[]
  ) => {
    const existingItem = shopping.find((i) => i.id === id);
    if (!existingItem) return;

    const mergedItem: ShoppingItem = { ...existingItem, ...updates };
    const newTotal = computeShoppingItemTotalNewSyp(mergedItem);
    let syncedLinkedExpenseId = mergedItem.linkedExpenseId;

    // If item is already marked purchased, keep its auto-deducted budget expense in sync!
    if (mergedItem.done) {
      if (newTotal > 0) {
        const expId = mergedItem.linkedExpenseId || `exp-shop-${Date.now()}`;
        const existingIdx = expenses.findIndex((e) => e.id === expId);
        const now = new Date();
        const syncedExp: ExpenseItem = {
          id: expId,
          kind: 'expense',
          amount: newTotal,
          category: mapShoppingCatToExpenseCat(mergedItem.category),
          note: `شراء من قائمة التسوق: ${mergedItem.name}${
            mergedItem.quantity ? ` (${mergedItem.quantity})` : ''
          }`,
          date:
            existingIdx >= 0 ? expenses[existingIdx].date : getLocalISODate(now),
          time:
            existingIdx >= 0 ? expenses[existingIdx].time : now.toTimeString().slice(0, 5),
          walletId:
            existingIdx >= 0
              ? expenses[existingIdx].walletId
              : wallets[0]?.id || 'wallet-monthly',
          payer: activeUser.name.split(' ')[0],
          priority: 'essential',
          linkedShoppingId: mergedItem.id
        };
        const nextExpenses =
          existingIdx >= 0
            ? expenses.map((e, idx) => (idx === existingIdx ? syncedExp : e))
            : [...expenses, syncedExp];
        setExpenses(nextExpenses);
        Storage.setExpenses(nextExpenses);
        syncedLinkedExpenseId = expId;
      } else if (mergedItem.linkedExpenseId) {
        const nextExpenses = expenses.filter((e) => e.id !== mergedItem.linkedExpenseId);
        setExpenses(nextExpenses);
        Storage.setExpenses(nextExpenses);
        syncedLinkedExpenseId = undefined;
      }
    }

    const updated = shopping.map((item) =>
      item.id === id
        ? {
            ...mergedItem,
            linkedExpenseId: syncedLinkedExpenseId,
            updatedAt: nextItemStamp(existingItem.updatedAt)
          }
        : item
    );
    setShopping(updated);
    Storage.setShopping(updated);

    if (newlyTaggedMembers && newlyTaggedMembers.length > 0) {
      createMentionNotifications(
        newlyTaggedMembers,
        'shopping',
        mergedItem.id,
        mergedItem.name,
        'المطبخ'
      );
    } else if (mergedItem.done && newTotal > 0) {
      showToast(`تم التحديث وخصم ${formatNewSyp(newTotal)} ل.س جديدة من الميزانية 💸`);
    } else {
      showToast('تم حفظ الكمية والسعر بالليرة السورية الجديدة ✓');
    }
  };

  const handleDeleteShopping = async (id: string) => {
    const target = shopping.find((i) => i.id === id);
    const ok = await confirmDelete({
      title: 'حذف من قائمة التسوق؟',
      itemName: target?.name,
      message: 'هل تريد إزالة هذا الغرض من القائمة؟'
    });
    if (!ok) return;
    deletedShoppingIdsRef.current.add(id);
    const updated = shopping.map((i) =>
      i.id === id ? { ...i, isDeleted: true, updatedAt: nextItemStamp(i.updatedAt) } : i
    );
    setShopping(updated);
    Storage.setShopping(updated);
    scheduleDomainPush(
      'shopping_kitchen',
      { shopping: updated, recipes, weeklyMealPlan },
      { immediate: true }
    );
  };

  const handleClearDoneShopping = async () => {
    const ok = await confirmDelete({
      title: 'مسح المشتريات المكتملة؟',
      message: 'سيتم إزالة جميع البنود التي تم شراؤها من القائمة.',
      confirmLabel: 'نعم، مسح'
    });
    if (!ok) return;
    shopping
      .filter((i) => i.done && !i.isDeleted)
      .forEach((i) => deletedShoppingIdsRef.current.add(i.id));
    const updated = shopping.map((i) =>
      i.done && !i.isDeleted
        ? { ...i, isDeleted: true, updatedAt: nextItemStamp(i.updatedAt) }
        : i
    );
    setShopping(updated);
    Storage.setShopping(updated);
    scheduleDomainPush(
      'shopping_kitchen',
      { shopping: updated, recipes, weeklyMealPlan },
      { immediate: true }
    );
    showToast('تم مسح العناصر المكتملة');
  };

  // Saved CRUD
  const handleSaveSaved = (data: {
    title: string;
    child: string;
    type: SavedType;
    details: string;
    photo?: string;
    taggedMembers?: string[];
  }) => {
    const newSaved: SavedItem = {
      id: `sav-${Date.now()}`,
      title: data.title,
      child: data.child,
      type: data.type,
      details: data.details,
      photo: data.photo,
      taggedMembers: data.taggedMembers
    };
    const updated = [newSaved, ...savedItems];
    setSavedItems(updated);
    Storage.setSaved(updated);
    setShowSavedModal(false);
    if (data.taggedMembers && data.taggedMembers.length > 0) {
      createMentionNotifications(data.taggedMembers, 'saved', newSaved.id, newSaved.title, 'محفوظات');
    } else {
      showToast('انحفظت المحفوظة بنجاح 🔖');
    }
  };

  const handleDeleteSaved = async (id: string) => {
    const target = savedItems.find((s) => s.id === id);
    const ok = await confirmDelete({
      title: 'حذف المحفوظة؟',
      itemName: target?.title,
      message: 'هل تريد حذف هذا العنصر من المحفوظات؟'
    });
    if (!ok) return;
    const updated = savedItems.filter((s) => s.id !== id);
    setSavedItems(updated);
    Storage.setSaved(updated);
    setViewingSaved(null);
    showToast('انحذفت المحفوظة');
  };

  // Wirds CRUD
  const handleToggleWird = (id: string) => {
    const updated = wirds.map((w) => (w.id === id ? { ...w, done: !w.done } : w));
    setWirds(updated);
    Storage.setWirds(updated);
  };

  const handleAddWird = (titles: string | string[]) => {
    const list = (Array.isArray(titles) ? titles : [titles])
      .map((t) => t.trim())
      .filter(Boolean);
    if (list.length === 0) return;
    const base = Date.now();
    const created: WirdItem[] = list.map((title, idx) => ({
      id: `wrd-${base}-${idx}`,
      title,
      done: false
    }));
    setWirds((prev) => {
      const updated = [...prev, ...created];
      Storage.setWirds(updated);
      return updated;
    });
  };

  const handleDeleteWird = async (id: string) => {
    const target = wirds.find((w) => w.id === id);
    const ok = await confirmDelete({
      title: 'حذف الورد؟',
      itemName: target?.title,
      message: 'هل تريد إزالة هذا الورد من قائمة الأوراد؟'
    });
    if (!ok) return;
    const updated = wirds.filter((w) => w.id !== id);
    setWirds(updated);
    Storage.setWirds(updated);
  };

  const handleClearDoneWird = async () => {
    const ok = await confirmDelete({
      title: 'مسح الأوراد المنجزة؟',
      message: 'سيتم مسح الأوراد التي أتممتها اليوم.',
      confirmLabel: 'نعم، مسح'
    });
    if (!ok) return;
    const updated = wirds.filter((w) => !w.done);
    setWirds(updated);
    Storage.setWirds(updated);
    showToast('تم مسح الأوراد المنجزة');
  };

  // Relatives CRUD & Kinship
  const handleAddRelative = (newRelData: Omit<RelativeMember, 'id'>) => {
    const newRel: RelativeMember = {
      ...newRelData,
      id: `rel-${Date.now()}`
    };
    const updated = [newRel, ...relatives];
    setRelatives(updated);
    Storage.setRelatives(updated);
  };

  const handleUpdateRelative = (updatedRel: RelativeMember) => {
    const updated = relatives.map((r) => (r.id === updatedRel.id ? updatedRel : r));
    setRelatives(updated);
    Storage.setRelatives(updated);
  };

  const handleDeleteRelative = async (id: string) => {
    const target = relatives.find((r) => r.id === id);
    const ok = await confirmDelete({
      title: 'حذف القريب؟',
      itemName: target?.name,
      message: 'هل تريد إزالة هذا الاسم من قائمة الأقارب؟'
    });
    if (!ok) return;
    const updated = relatives.filter((r) => r.id !== id);
    setRelatives(updated);
    Storage.setRelatives(updated);
    showToast('تم حذف القريب من القائمة');
  };

  const handleLogContact = (id: string, type: 'call' | 'visit' | 'message') => {
    const todayStr = getLocalISODate();
    const updated = relatives.map((r) =>
      r.id === id ? { ...r, lastContactDate: todayStr, lastContactType: type } : r
    );
    setRelatives(updated);
    Storage.setRelatives(updated);
    const target = relatives.find((r) => r.id === id);
    const actionText = type === 'call' ? 'اتصال هاتفي' : type === 'visit' ? 'زيارة' : 'رسالة';
    showToast(`تم تسجيل ${actionText} مع ${target?.name || 'القريب'} اليوم بنجاح ♡`);
  };

  const handleScheduleBirthdayInCalendar = (name: string, birthday: string) => {
    const currentYear = new Date().getFullYear();
    const mmdd = birthday.slice(5);
    const eventDate = `${currentYear}-${mmdd}`;
    const newEvt: HealthEvent = {
      id: `evt-bday-${Date.now()}`,
      title: `عيد ميلاد ${name} 🎂`,
      type: 'event',
      child: 'كل العيلة',
      date: eventDate,
      notes: `تذكير بمناسبة عيد ميلاد ${name} (صلة الرحم)`
    };
    const updated = [...events, newEvt];
    setEvents(updated);
    Storage.setEvents(updated);
    showToast(`📅 انضاف عيد ميلاد ${name} إلى الروزنامة!`);
  };

  // Quick Action routing
  const handleTriggerQuickOption = (option: string) => {
    setShowQuickAddModal(false);
    if (option === 'memory') setShowMemoryModal(true);
    if (option === 'member') {
      setEditingMemberId(null);
      setShowMemberModal(true);
    }
    if (option === 'shopping') setShowQuickShoppingModal(true);
    if (option === 'event') setShowEventModal(true);
    if (option === 'expense') setShowExpenseModal(true);
    if (option === 'recipe') handleOpenAddRecipe();
    if (option === 'saved') setShowSavedModal(true);
  };

  // Content Renderer
  const renderCurrentPage = () => {
    switch (activeTab) {
      case 'الرئيسية':
        return (
          <HomePage
            members={members}
            memories={memories}
            customMemoryTypes={customMemoryTypes}
            onOpenAddMemory={() => setShowMemoryModal(true)}
            onOpenAddMember={() => {
              setEditingMemberId(null);
              setShowMemberModal(true);
            }}
            onSelectMember={() => {
              setActiveTab('ذكرياتنا');
            }}
            onNavigateTab={(tab) => setActiveTab(tab)}
            onViewMemory={(mem) => setViewingMemory(mem)}
            onShowToast={showToast}
          />
        );
      case 'أمور_البيت':
        return <HomeAffairsPage onNavigateTab={(tab) => setActiveTab(tab)} />;
      case 'محادثة':
        return (
          <ChatPage
            activeUser={activeUser}
            members={members}
            users={users}
            onNotifyMentions={(taggedNames, messageText, messageId) => {
              createMentionNotifications(taggedNames, 'chat', messageId, messageText, 'محادثة');
            }}
            onShowToast={showToast}
          />
        );
      case 'ذكرياتنا':
        return (
          <MemoriesPage
            memories={memories}
            members={members}
            customMemoryTypes={customMemoryTypes}
            onOpenAddMemory={() => {
              setEditingMemory(null);
              setShowMemoryModal(true);
            }}
            onEditMemory={(mem) => {
              setEditingMemory(mem);
              setShowMemoryModal(true);
            }}
            onViewMemory={(mem) => setViewingMemory(mem)}
          />
        );
      case 'العيلة':
        return (
          <FamilyPage
            members={members}
            memories={memories}
            activeUserId={activeUser.id}
            cloudConnected={Boolean(workspace)}
            workspaceInviteCode={workspace?.inviteCode || null}
            onCopyMemberCode={handleCopyMemberCode}
            onInviteMember={handleShareMemberInvite}
            onOpenAddMember={(id) => {
              setDefaultMemberHasAccount(false);
              setEditingMemberId(id || null);
              setShowMemberModal(true);
            }}
            onOpenUsersPage={() => setActiveTab('المستخدمون')}
            onShowToast={showToast}
          />
        );
      case 'المستخدمون':
        return (
          <UsersPage
            members={members}
            activeUserId={activeUser.id}
            cloudConnected={Boolean(workspace)}
            onOpenAddMember={() => {
              setDefaultMemberHasAccount(false);
              setEditingMemberId(null);
              setShowMemberModal(true);
            }}
            onEditMember={(id) => {
              setDefaultMemberHasAccount(false);
              setEditingMemberId(id);
              setShowMemberModal(true);
            }}
            onDeleteMember={(id) => void handleDeleteMember(id)}
            onOpenCloudSync={() => setShowCloudSyncModal(true)}
          />
        );
      case 'الاقارب':
        return (
          <RelativesPage
            relatives={relatives}
            onAddRelative={handleAddRelative}
            onUpdateRelative={handleUpdateRelative}
            onDeleteRelative={handleDeleteRelative}
            onLogContact={handleLogContact}
            onScheduleBirthdayInCalendar={handleScheduleBirthdayInCalendar}
            onShowToast={showToast}
          />
        );
      case 'الروزنامة':
        return (
          <CalendarPage
            events={events}
            members={members}
            memories={memories}
            onOpenAddEvent={(dateStr) => {
              setEventPresetDate(dateStr);
              setEventPresetType('event');
              setShowEventModal(true);
            }}
            onDeleteEvent={handleDeleteEvent}
          />
        );
      case 'الصحة':
        return (
          <HealthPage
            events={events}
            members={members}
            growthRecords={growthRecords}
            vaccines={vaccines}
            onOpenAddEvent={(preset) => {
              setEventPresetType(preset || 'health');
              setShowEventModal(true);
            }}
            onDeleteEvent={handleDeleteEvent}
            onAddGrowthRecord={handleAddGrowthRecord}
            onDeleteGrowthRecord={handleDeleteGrowthRecord}
            onToggleVaccine={handleToggleVaccine}
            onScheduleVaccineInCalendar={handleScheduleVaccineInCalendar}
          />
        );
      case 'المصروف':
        return (
          <ExpensePage
            expenses={expenses}
            wallets={wallets}
            monthlyBudgetCap={monthlyBudgetCap}
            onUpdateBudgetCap={handleUpdateBudgetCap}
            onAddWallet={handleAddWallet}
            onUpdateWallet={handleUpdateWallet}
            onDeleteWallet={handleDeleteWallet}
            onTransferBetweenWallets={handleTransferBetweenWallets}
            onMoveWalletTransactions={handleMoveWalletTransactions}
            onQuickWalletBalanceAction={handleQuickWalletBalanceAction}
            onOpenAddExpense={(preset) => {
              setEditingExpense(null);
              setExpensePreset(preset || null);
              setShowExpenseModal(true);
            }}
            onOpenManageCategories={() => setShowCategoryManager(true)}
            onEditExpense={(item) => {
              setEditingExpense(item);
              setShowExpenseModal(true);
            }}
            onDeleteExpense={handleDeleteExpense}
          />
        );
      case 'المطبخ':
        return (
          <KitchenPage
            shopping={activeShopping}
            activeUser={activeUser}
            members={members}
            users={users}
            onToggleShopping={handleToggleShopping}
            onAddShopping={handleAddShopping}
            onUpdateShopping={handleUpdateShopping}
            onDeleteShopping={handleDeleteShopping}
            onClearDoneShopping={handleClearDoneShopping}
          />
        );
      case 'الفواتير':
        return (
          <BillsPage
            bills={bills}
            onSaveBill={handleSaveBill}
            onToggleBillPaid={handleToggleBillPaid}
            onDeleteBill={handleDeleteBill}
            onBackToHomeAffairs={() => setActiveTab('أمور_البيت')}
          />
        );
      case 'الطبخات':
        return (
          <RecipesPage
            recipes={recipes}
            weeklyMealPlan={weeklyMealPlan}
            onSetDayMeal={handleSetDayMeal}
            onToggleDayCooked={handleToggleDayCooked}
            onClearDayMeal={handleClearDayMeal}
            onClearAllWeek={handleClearAllWeek}
            onAutoFillWeek={handleAutoFillWeek}
            onAddWeekMissingToShopping={handleAddWeekMissingToShopping}
            onOpenAddRecipe={handleOpenAddRecipe}
            onEditRecipe={handleOpenEditRecipe}
            onViewRecipe={(rec) => setViewingRecipe(rec)}
            onToggleIngredientAvailable={handleToggleRecipeIngredient}
            onUpdateIngredientQuantity={handleUpdateRecipeIngredientQuantity}
            onAddIngredientsToShopping={handleAddRecipeIngredientsToShopping}
            onAddSuggestedRecipe={handleAddSuggestedRecipe}
            onSaveSyrianToMine={handleSaveSyrianToMine}
            onEditSyrianRecipe={handleEditSyrianRecipe}
            onAddSyrianToShopping={handleAddSyrianToShopping}
            onUpdateRecipePhoto={handleUpdateRecipePhoto}
          />
        );
      case 'محفوظات':
        return (
          <SavedPage
            savedItems={savedItems}
            members={members}
            onOpenAddSaved={() => setShowSavedModal(true)}
            onViewSaved={(item) => setViewingSaved(item)}
            onShowToast={showToast}
          />
        );
      case 'التعليم':
        return (
          <EducationPage
            members={members}
            records={educationRecords}
            savedInstitutions={savedInstitutions}
            onSaveRecord={handleSaveEducationRecord}
            onDeleteRecord={handleDeleteEducationRecord}
            onDeleteSavedInstitution={handleDeleteSavedInstitution}
            onOpenAddMember={() => {
              setEditingMemberId(null);
              setShowMemberModal(true);
            }}
            onBackToHomeAffairs={() => setActiveTab('أمور_البيت')}
          />
        );
      case 'إسلاميات':
        return (
          <IslamicPage
            wirds={wirds}
            subTab={islamicSubTab}
            onChangeSubTab={setIslamicSubTab}
            onToggleWird={handleToggleWird}
            onAddWird={handleAddWird}
            onDeleteWird={handleDeleteWird}
            onClearDoneWird={handleClearDoneWird}
            onShowToast={showToast}
          />
        );
      case 'ألعابنا':
        return <GamesPage />;
      case 'الأقسام':
        return (
          <HubPage
            onNavigateTab={(tab) => setActiveTab(tab)}
            onOpenAddMemory={() => setShowMemoryModal(true)}
            onOpenAddMember={() => {
              setEditingMemberId(null);
              setShowMemberModal(true);
            }}
            onOpenAddEvent={() => setShowEventModal(true)}
            onShowToast={showToast}
          />
        );
      case 'هندسة_فلاتر':
        return (
          <CleanArchitecturePage
            events={events}
            shopping={activeShopping}
            onRestoreBackupSuccess={handleRestoreBackupSuccess}
            onShowToast={showToast}
          />
        );
      default:
        return null;
    }
  };

  const unreadMyNotifications = notifications.filter(
    (n) => !n.read && isNotificationForUser(n, activeUser.name)
  );
  const bannerNotification =
    liveMentionBanner || (!dismissedUnreadBanner ? unreadMyNotifications[0] || null : null);

  const appContent = (
    <div className="mx-auto min-h-screen w-full max-w-[1440px] p-1.5 sm:p-3 md:p-4">
      <div className="flex gap-4">
        {/* Desktop Sidebar (hidden on small screen) */}
        <Sidebar
          activeTab={activeTab}
          islamicSubTab={islamicSubTab}
          onSelectTab={handleNavigateSection}
          onSelectIslamicSubTab={(sub) => {
            setActiveTab('إسلاميات');
            setIslamicSubTab(sub);
            if (typeof window !== 'undefined') {
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }
          }}
          onOpenAddMemory={() => setShowMemoryModal(true)}
        />

        {/* Main Content Area */}
        <main className="flex-1 min-w-0 pb-22 sm:pb-26">
          <TopBar
            activeUser={activeUser}
            authEmail={authUser?.email || null}
            workspaceName={workspace?.name || null}
            cloudConnected={Boolean(workspace)}
            onEditMyProfile={handleEditMyProfile}
            onOpenFamilyPage={() => setActiveTab('العيلة')}
            onOpenSettings={() => setShowSettingsModal(true)}
            onOpenCloudSync={() => setShowCloudSyncModal(true)}
            onSignOutCloud={authUser ? handleSignOutCloud : undefined}
            notificationCount={
              unreadMyNotifications.length +
              events.filter((e) => e.date === getLocalISODate()).length
            }
            onOpenNotifications={() => setShowNotificationsModal(true)}
          />

          {/* Live / Unread Mention Notification Banner ("في حدا ذكرك 🔔" — visible on app open!) */}
          {bannerNotification && (
            <div
              onClick={() => handleOpenNotification(bannerNotification)}
              className="mb-4 cursor-pointer flex items-center justify-between gap-3 rounded-2xl border-3 border-white bg-gradient-to-l from-[#fff3cf] via-[#fffaf0] to-[#e0efff] px-4 py-3 shadow-[0_6px_18px_rgba(31,111,224,0.16)] animate-fade-in hover:brightness-[0.99] transition"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1f6fe0] text-white shadow-xs">
                  <BellRing className="h-5 w-5 animate-bounce" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs font-black text-[#1553b8]">
                    <span>
                      🔔 {bannerNotification.fromUser} ذكرك في{' '}
                      {bannerNotification.sourceType === 'shopping'
                        ? 'قائمة التسوق'
                        : bannerNotification.sourceType === 'memory'
                        ? 'ذكرى'
                        : bannerNotification.sourceType === 'event'
                        ? 'موعد'
                        : bannerNotification.sourceType === 'recipe'
                        ? 'طبخة'
                        : bannerNotification.sourceType === 'saved'
                        ? 'محفوظة'
                        : 'المحادثة'}{' '}
                      (@{bannerNotification.targetMember})!
                    </span>
                    {unreadMyNotifications.length > 1 && (
                      <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-black text-white">
                        +{unreadMyNotifications.length - 1} إشعارات أخرى
                      </span>
                    )}
                  </div>
                  <div className="truncate text-xs font-bold text-slate-600 mt-0.5">
                    «{bannerNotification.sourceTitle}» — اضغط هنا للعرض ←
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {unreadMyNotifications.length > 1 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowNotificationsModal(true);
                    }}
                    className="hidden sm:inline-flex rounded-xl border border-blue-200 bg-white px-2.5 py-1 text-[11px] font-black text-[#1553b8] hover:bg-blue-50"
                  >
                    عرض الكل
                  </button>
                )}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setLiveMentionBanner(null);
                    setDismissedUnreadBanner(true);
                  }}
                  className="p-1 text-slate-400 hover:text-slate-700"
                  aria-label="إغلاق التنبيه"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          <div key={activeTab === 'إسلاميات' ? 'إسلاميات' : `${activeTab}-${sectionResetKey}`}>
            {renderCurrentPage()}
          </div>
        </main>
      </div>

      {/* Floating Action Button (FAB) for Family Chat */}
      {activeTab !== 'محادثة' && (
        <button
          onClick={() => handleNavigateSection('محادثة')}
          aria-label="محادثة العيلة"
          title="محادثة العيلة"
          className="safe-fab-bottom fixed left-4 sm:left-6 z-40 flex h-12 w-12 sm:h-13 sm:w-13 items-center justify-center rounded-full border-2 border-white bg-[#1f6fe0] text-white shadow-lg transition hover:bg-[#1553b8] active:scale-95"
        >
          <MessageCircle className="h-6 w-6 stroke-[2.2]" />
        </button>
      )}

      {/* Floating Bottom Nav */}
      <MobileBottomNav
        activeTab={activeTab}
        onSelectTab={handleNavigateSection}
        onOpenQuickAdd={() => setShowQuickAddModal(true)}
        onOpenSettings={() => setShowSettingsModal(true)}
      />

      {/* Settings Modal */}
      <SettingsModal
        isOpen={showSettingsModal}
        onClose={() => setShowSettingsModal(false)}
        monthlyBudgetCap={monthlyBudgetCap}
        onUpdateBudgetCap={handleUpdateBudgetCap}
        onRestoreBackupSuccess={handleRestoreBackupSuccess}
        onNavigateTab={(tab) => setActiveTab(tab)}
        onOpenCloudSync={() => setShowCloudSyncModal(true)}
        cloudWorkspaceName={workspace?.name || null}
        pendingSyncCount={pendingSyncCount}
        onFlushSyncQueueNow={flushSyncQueue}
        onShowToast={showToast}
      />

      {/* Real-Time Family Cloud Sync Modal */}
      <FamilySyncModal
        isOpen={showCloudSyncModal}
        onClose={() => {
          setShowCloudSyncModal(false);
          setInviteTargetMemberId(null);
        }}
        authUser={authUser}
        authLoading={authLoading}
        workspace={workspace}
        syncing={cloudSyncing}
        lastSyncedLabel={lastSyncedLabel}
        activeMember={members.find((m) => m.id === activeUser.id) || null}
        accountMembers={members.filter(isMemberAppUser)}
        unclaimedMembers={
          authUser &&
          workspace &&
          !members.some((m) => m.linkedUid === authUser.uid && isMemberAppUser(m))
            ? members.filter((m) => isMemberAppUser(m) && !m.linkedUid)
            : []
        }
        activeUserId={activeUser.id}
        inviteTargetMember={members.find((m) => m.id === inviteTargetMemberId) || null}
        onClaimMemberProfile={handleClaimMemberProfile}
        onCopyMemberCode={handleCopyMemberCode}
        onShareMemberInvite={handleShareMemberInvite}
        onSignInGoogle={handleSignInGoogle}
        onSignOut={handleSignOutCloud}
        onCreateWorkspace={handleCreateFamilyWorkspace}
        onJoinWorkspace={handleJoinFamilyWorkspace}
        onRotateInviteCode={handleRotateInviteCode}
        onLeaveWorkspace={handleLeaveFamilyWorkspace}
        onRenameWorkspace={handleRenameFamilyWorkspace}
        onForceSyncNow={handleForceSyncNow}
        onShowToast={showToast}
      />

      {/* Notifications & @Mentions Center Modal */}
      <NotificationsModal
        isOpen={showNotificationsModal}
        onClose={() => setShowNotificationsModal(false)}
        activeUser={activeUser}
        notifications={notifications}
        todayEvents={events.filter((e) => e.date === getLocalISODate())}
        onOpenNotification={handleOpenNotification}
        onMarkAllRead={handleMarkAllNotificationsRead}
        onDeleteNotification={handleDeleteNotification}
        onClearAllNotifications={handleClearAllNotifications}
        onGoToCalendar={() => setActiveTab('الروزنامة')}
      />

      {/* Interactive Modals */}
      <Modals
        members={members}
        users={users}
        editingMemberId={editingMemberId}
        showMemberModal={showMemberModal}
        defaultMemberHasAccount={defaultMemberHasAccount}
        onCloseMemberModal={() => {
          setShowMemberModal(false);
          setDefaultMemberHasAccount(false);
        }}
        onSaveMember={handleSaveMember}
        onDeleteMember={handleDeleteMember}
        showMemoryModal={showMemoryModal}
        editingMemory={editingMemory}
        onCloseMemoryModal={() => {
          setShowMemoryModal(false);
          setEditingMemory(null);
        }}
        onSaveMemory={handleSaveMemory}
        customMemoryTypes={customMemoryTypes}
        onAddCustomMemoryType={handleAddCustomMemoryType}
        viewingMemory={viewingMemory}
        onCloseViewMemory={() => setViewingMemory(null)}
        onEditMemory={(mem) => {
          setEditingMemory(mem);
          setShowMemoryModal(true);
        }}
        onDeleteMemory={handleDeleteMemory}
        showEventModal={showEventModal}
        eventPresetType={eventPresetType}
        eventPresetDate={eventPresetDate}
        onCloseEventModal={() => setShowEventModal(false)}
        onSaveEvent={handleSaveEvent}
        showRecipeModal={showRecipeModal}
        editingRecipe={editingRecipe}
        onCloseRecipeModal={() => {
          setShowRecipeModal(false);
          setEditingRecipe(null);
        }}
        onSaveRecipe={handleSaveRecipe}
        onEditRecipe={handleOpenEditRecipe}
        onToggleRecipeIngredient={handleToggleRecipeIngredient}
        onUpdateRecipeIngredientQuantity={handleUpdateRecipeIngredientQuantity}
        onSetAllRecipeIngredients={handleSetAllRecipeIngredients}
        onUpdateRecipePhoto={handleUpdateRecipePhoto}
        viewingRecipe={viewingRecipe}
        onCloseViewRecipe={() => setViewingRecipe(null)}
        onDeleteRecipe={handleDeleteRecipe}
        onAddRecipeIngredientsToShopping={handleAddRecipeIngredientsToShopping}
        showQuickShoppingModal={showQuickShoppingModal}
        onCloseQuickShoppingModal={() => setShowQuickShoppingModal(false)}
        onQuickAddShopping={(data) =>
          handleAddShopping({
            name: data.name,
            category: data.category,
            quantity: data.quantity,
            quantityValue: data.quantityValue,
            quantityUnit: data.quantityUnit,
            addedBy: activeUser.name,
            addedByAvatar: activeUser.avatar,
            taggedMembers: data.taggedMembers
          })
        }
        showSavedModal={showSavedModal}
        onCloseSavedModal={() => setShowSavedModal(false)}
        onSaveSaved={handleSaveSaved}
        viewingSaved={viewingSaved}
        onCloseViewSaved={() => setViewingSaved(null)}
        onDeleteSaved={handleDeleteSaved}
        showAddUserModal={showAddUserModal}
        onCloseAddUserModal={() => setShowAddUserModal(false)}
        onSaveUser={handleSaveUser}
        showQuickAddModal={showQuickAddModal}
        onCloseQuickAddModal={() => setShowQuickAddModal(false)}
        onTriggerQuickOption={handleTriggerQuickOption}
      />

      {/* Full-Featured Financial Transaction Modal (Wallets, 3-Tab Categories, Debts, Calculator Keypad) */}
      <AddTransactionModal
        isOpen={showExpenseModal}
        onClose={() => {
          setShowExpenseModal(false);
          setEditingExpense(null);
          setExpensePreset(null);
        }}
        editingTransaction={editingExpense}
        presetOptions={expensePreset}
        wallets={wallets}
        expenses={expenses}
        customCategories={customExpenseCategories}
        members={members}
        relatives={relatives}
        onAddWallet={handleAddWallet}
        onAddCustomCategory={handleAddCustomExpenseCategory}
        onUpdateCategory={handleUpdateExpenseCategory}
        onSaveTransaction={handleSaveExpense}
      />

      <CategoryManagerModal
        isOpen={showCategoryManager}
        onClose={() => setShowCategoryManager(false)}
        customCategories={customExpenseCategories}
        onAddCustomCategory={handleAddCustomExpenseCategory}
        onUpdateCategory={handleUpdateExpenseCategory}
        onDeleteCustomCategory={handleDeleteCustomExpenseCategory}
      />

      {/* Global Gentle Delete Confirmation Dialog */}
      <ConfirmDialogHost />

      {/* Offline Connectivity Indicator */}
      <OfflineIndicator />

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-20 sm:bottom-8 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-2xl bg-[#243044] px-5 py-3 text-xs sm:text-sm font-black text-white shadow-2xl animate-fade-in border-2 border-white/40">
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );

  return appContent;
}
