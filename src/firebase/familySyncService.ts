import {
  GoogleAuthProvider,
  User,
  onAuthStateChanged,
  signInWithCredential,
  signInWithPopup,
  signOut
} from 'firebase/auth';
import { Capacitor } from '@capacitor/core';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import {
  doc,
  getDoc,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  Unsubscribe
} from 'firebase/firestore';
import { auth, db, googleProvider } from './firebase';
import { OperationType, handleFirestoreError } from './firestoreErrors';
import { FamilyDomainId, FamilyWorkspaceInfo, ShoppingItem } from '../types';

export const FAMILY_DOMAIN_IDS: FamilyDomainId[] = [
  'shopping_kitchen',
  'finance',
  'family_home',
  'calendar_health',
  'memories_feed',
  'activity'
];

const INVITE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_DISPLAY_NAME = 80;
const MAX_FAMILY_NAME = 80;
const MAX_DATA_URL_BYTES = 120000;

export function generateInviteCode(length = 8): string {
  let code = '';
  const bytes = new Uint8Array(length);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
    for (let i = 0; i < length; i++) {
      code += INVITE_ALPHABET[bytes[i] % INVITE_ALPHABET.length];
    }
  } else {
    for (let i = 0; i < length; i++) {
      code += INVITE_ALPHABET[Math.floor(Math.random() * INVITE_ALPHABET.length)];
    }
  }
  return code;
}

export function normalizeInviteCode(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 12);
}

function clampString(val: string, maxLen: number, fallback = 'العائلة'): string {
  const trimmed = (val || '').trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, maxLen);
}

/**
 * Recursively strips `undefined` values (unsupported by Firestore) and omits
 * oversized inline base64 media strings so every domain document stays compact
 * and well below Firestore's 1MB document limit. Uses native Maps and Lists only.
 */
export function sanitizePayloadForFirestore(value: unknown): unknown {
  if (value === null || value === undefined) return null;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') {
    return Number.isNaN(value) || !Number.isFinite(value) ? 0 : value;
  }
  if (typeof value === 'string') {
    if (value.startsWith('data:')) {
      return value.length > MAX_DATA_URL_BYTES ? '' : value;
    }
    return value.length > 50000 ? value.slice(0, 50000) : value;
  }
  if (Array.isArray(value)) {
    const cleaned: unknown[] = [];
    const limit = Math.min(value.length, 400);
    for (let i = 0; i < limit; i++) {
      const item = value[i];
      if (item !== undefined) {
        cleaned.push(sanitizePayloadForFirestore(item));
      }
    }
    return cleaned;
  }
  if (typeof value === 'object') {
    const result: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v === undefined) continue;
      if (
        (k === 'photo' || k === 'audioData') &&
        typeof v === 'string' &&
        v.length > MAX_DATA_URL_BYTES
      ) {
        continue;
      }
      const cleanVal = sanitizePayloadForFirestore(v);
      if (cleanVal !== undefined) {
        result[k] = cleanVal;
      }
    }
    return result;
  }
  return null;
}

const DOMAIN_ARRAY_BOOLEAN_FIELDS: Partial<Record<FamilyDomainId, Record<string, readonly string[]>>> = {
  shopping_kitchen: {
    shopping: ['done', 'isDeleted']
  },
  finance: {
    expenses: ['isRecurring']
  },
  family_home: {
    members: ['hasAccount'],
    users: ['isCurrent']
  },
  calendar_health: {
    events: ['completed'],
    vaccines: ['completed'],
    wirds: ['done']
  },
  activity: {
    notifications: ['read'],
    chatMessages: ['isPinned']
  }
};

function normalizeItemBooleans(item: unknown, fields: readonly string[]): unknown {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return item;
  const src = item as Record<string, unknown>;
  let changed = false;
  for (const field of fields) {
    if (src[field] === 0 || src[field] === 1) {
      changed = true;
      break;
    }
  }
  if (!changed) return item;
  const copy: Record<string, unknown> = { ...src };
  for (const field of fields) {
    if (copy[field] === 1) copy[field] = true;
    else if (copy[field] === 0) copy[field] = false;
  }
  return copy;
}

/**
 * Normalizes legacy 0/1 values back to false/true for known boolean fields
 * when reading incoming domain snapshots from Firestore, leaving numeric fields untouched.
 */
export function normalizeIncomingDomainPayload(
  domainId: FamilyDomainId,
  payload: Record<string, unknown>
): Record<string, unknown> {
  if (!payload || typeof payload !== 'object') return payload;
  const fieldMap = DOMAIN_ARRAY_BOOLEAN_FIELDS[domainId];
  let next: Record<string, unknown> | null = null;

  if (fieldMap) {
    for (const [arrayKey, boolFields] of Object.entries(fieldMap)) {
      const list = payload[arrayKey];
      if (!Array.isArray(list)) continue;
      const normalizedList = list.map((entry) => normalizeItemBooleans(entry, boolFields));
      if (!next) next = { ...payload };
      next[arrayKey] = normalizedList;
    }
  }

  if (
    domainId === 'shopping_kitchen' &&
    payload.weeklyMealPlan &&
    typeof payload.weeklyMealPlan === 'object' &&
    !Array.isArray(payload.weeklyMealPlan)
  ) {
    const plan = payload.weeklyMealPlan as Record<string, unknown>;
    const normalizedPlan: Record<string, unknown> = {};
    let planChanged = false;
    for (const [dayKey, entry] of Object.entries(plan)) {
      const normalizedEntry = normalizeItemBooleans(entry, ['cooked']);
      if (normalizedEntry !== entry) planChanged = true;
      normalizedPlan[dayKey] = normalizedEntry;
    }
    if (planChanged) {
      if (!next) next = { ...payload };
      next.weeklyMealPlan = normalizedPlan;
    }
  }

  return next ?? payload;
}

export function subscribeAuth(cb: (user: User | null) => void): Unsubscribe {
  return onAuthStateChanged(auth, cb);
}

export async function signInFamilyWithGoogle(): Promise<User> {
  if (Capacitor.isNativePlatform()) {
    const result = await FirebaseAuthentication.signInWithGoogle();
    const idToken = result.credential?.idToken;
    if (!idToken) {
      throw new Error('GOOGLE_NATIVE_NO_ID_TOKEN');
    }
    const credential = GoogleAuthProvider.credential(idToken);
    const userCred = await signInWithCredential(auth, credential);
    return userCred.user;
  }
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutFamily(): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    await FirebaseAuthentication.signOut().catch(() => {});
  }
  await signOut(auth);
}

export async function renameFamilyWorkspace(
  _user: User,
  familyId: string,
  newNameRaw: string
): Promise<string> {
  const cleanName = clampString(newNameRaw, MAX_FAMILY_NAME, 'بيت العيلة');
  const familyRef = doc(db, 'families', familyId);
  const path = `families/${familyId}`;
  try {
    await updateDoc(familyRef, {
      name: cleanName,
      updatedAt: serverTimestamp()
    });
    return cleanName;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export interface UserAccountRecord {
  uid: string;
  email: string;
  displayName: string;
  familyId: string;
}

export async function ensureUserAccount(user: User): Promise<UserAccountRecord> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        uid: String(data.uid || user.uid),
        email: String(data.email || user.email || 'family@example.com'),
        displayName: String(data.displayName || user.displayName || 'عضو العيلة'),
        familyId: String(data.familyId || '')
      };
    }

    const displayName = clampString(
      user.displayName || user.email?.split('@')[0] || 'عضو العيلة',
      MAX_DISPLAY_NAME,
      'عضو العيلة'
    );
    const email = clampString(user.email || 'family@example.com', 200, 'family@example.com');

    await setDoc(ref, {
      uid: user.uid,
      email,
      displayName,
      familyId: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    return { uid: user.uid, email, displayName, familyId: '' };
  } catch (error) {
    const errCode =
      error && typeof error === 'object' && 'code' in error
        ? String((error as { code: unknown }).code)
        : '';
    const errMsg = error instanceof Error ? error.message : String(error);
    const enriched = new Error(errCode ? `[${errCode}] ${errMsg}` : errMsg);
    if (errCode) {
      (enriched as Error & { code?: string }).code = errCode;
    }
    throw enriched;
  }
}

export async function loadFamilyWorkspaceInfo(
  user: User,
  familyId: string
): Promise<FamilyWorkspaceInfo | null> {
  if (!familyId) return null;
  const famPath = `families/${familyId}`;
  const memPath = `families/${familyId}/members/${user.uid}`;
  try {
    const [famSnap, memSnap] = await Promise.all([
      getDoc(doc(db, 'families', familyId)),
      getDoc(doc(db, 'families', familyId, 'members', user.uid))
    ]);

    if (!famSnap.exists() || !memSnap.exists()) {
      return null;
    }

    const famData = famSnap.data();
    const memData = memSnap.data();

    return {
      familyId,
      name: String(famData.name || 'بيت العيلة'),
      ownerId: String(famData.ownerId || ''),
      inviteCode: String(famData.inviteCode || ''),
      role: memData.role === 'owner' ? 'owner' : 'member'
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `${famPath} | ${memPath}`);
  }
}

export async function createFamilyWorkspace(
  user: User,
  familyNameRaw: string,
  initialDomains: Record<FamilyDomainId, Record<string, unknown>>
): Promise<FamilyWorkspaceInfo> {
  const familyName = clampString(familyNameRaw, MAX_FAMILY_NAME, 'بيت العيلة');
  const displayName = clampString(
    user.displayName || user.email?.split('@')[0] || 'مؤسس العيلة',
    MAX_DISPLAY_NAME,
    'مؤسس العيلة'
  );
  const email = clampString(user.email || 'family@example.com', 200, 'family@example.com');

  const familyId = `fam_${Date.now().toString(36)}_${generateInviteCode(6).toLowerCase()}`;
  const inviteCode = generateInviteCode(8);

  const userRef = doc(db, 'users', user.uid);
  const familyRef = doc(db, 'families', familyId);
  const memberRef = doc(db, 'families', familyId, 'members', user.uid);
  const inviteRef = doc(db, 'familyInvites', inviteCode);

  try {
    const existingUserSnap = await getDoc(userRef);
    const batch = writeBatch(db);

    batch.set(familyRef, {
      familyId,
      name: familyName,
      ownerId: user.uid,
      inviteCode,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    batch.set(memberRef, {
      uid: user.uid,
      familyId,
      displayName,
      role: 'owner',
      inviteCodeUsed: '',
      joinedAt: serverTimestamp()
    });

    batch.set(inviteRef, {
      inviteCode,
      familyId,
      familyName,
      ownerId: user.uid,
      createdAt: serverTimestamp()
    });

    if (existingUserSnap.exists()) {
      batch.update(userRef, {
        familyId,
        displayName,
        updatedAt: serverTimestamp()
      });
    } else {
      batch.set(userRef, {
        uid: user.uid,
        email,
        displayName,
        familyId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    }

    await batch.commit();

    // Seed all 6 domain documents with the family's current local data
    const domainBatch = writeBatch(db);
    for (const domainId of FAMILY_DOMAIN_IDS) {
      const domainRef = doc(db, 'families', familyId, 'domains', domainId);
      const cleanPayload = sanitizePayloadForFirestore(
        initialDomains[domainId] || {}
      ) as Record<string, unknown>;
      domainBatch.set(domainRef, {
        domainId,
        familyId,
        payload: cleanPayload,
        updatedBy: user.uid,
        updatedByName: displayName,
        version: 1,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    }
    await domainBatch.commit();

    return {
      familyId,
      name: familyName,
      ownerId: user.uid,
      inviteCode,
      role: 'owner'
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `families/${familyId}`);
  }
}

export async function joinFamilyWorkspaceByCode(
  user: User,
  rawInviteCode: string
): Promise<FamilyWorkspaceInfo | { error: string }> {
  const code = normalizeInviteCode(rawInviteCode);
  if (code.length < 6) {
    return { error: 'يرجى إدخال كود دعوة صحيح (من 6 إلى 12 حرفاً أو رقماً).' };
  }

  const invitePath = `familyInvites/${code}`;
  let inviteSnap;
  try {
    inviteSnap = await getDoc(doc(db, 'familyInvites', code));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, invitePath);
  }

  if (!inviteSnap.exists()) {
    return { error: 'كود الدعوة غير موجود أو تم تغييره، تأكد من الكود وحاول مجدداً.' };
  }

  const inviteData = inviteSnap.data();
  const familyId = String(inviteData.familyId || '');
  if (!familyId) {
    return { error: 'بيانات الدعوة غير مكتملة.' };
  }

  const displayName = clampString(
    user.displayName || user.email?.split('@')[0] || 'عضو العيلة',
    MAX_DISPLAY_NAME,
    'عضو العيلة'
  );
  const email = clampString(user.email || 'family@example.com', 200, 'family@example.com');

  const userRef = doc(db, 'users', user.uid);
  const memberRef = doc(db, 'families', familyId, 'members', user.uid);

  try {
    const [existingUserSnap, existingMemberSnap] = await Promise.all([
      getDoc(userRef),
      getDoc(memberRef)
    ]);

    const batch = writeBatch(db);

    if (!existingMemberSnap.exists()) {
      batch.set(memberRef, {
        uid: user.uid,
        familyId,
        displayName,
        role: 'member',
        inviteCodeUsed: code,
        joinedAt: serverTimestamp()
      });
    }

    if (existingUserSnap.exists()) {
      batch.update(userRef, {
        familyId,
        displayName,
        updatedAt: serverTimestamp()
      });
    } else {
      batch.set(userRef, {
        uid: user.uid,
        email,
        displayName,
        familyId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    }

    await batch.commit();

    const workspace = await loadFamilyWorkspaceInfo(user, familyId);
    if (!workspace) {
      return { error: 'تعذر تحميل بيانات البيت العائلي بعد الانضمام.' };
    }
    return workspace;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `families/${familyId}/members/${user.uid}`);
  }
}

export async function rotateFamilyInviteCode(
  user: User,
  workspace: FamilyWorkspaceInfo
): Promise<FamilyWorkspaceInfo> {
  const nextCode = generateInviteCode(8);
  const familyRef = doc(db, 'families', workspace.familyId);
  const newInviteRef = doc(db, 'familyInvites', nextCode);
  const oldInviteRef = doc(db, 'familyInvites', workspace.inviteCode);

  try {
    const batch = writeBatch(db);
    batch.update(familyRef, {
      inviteCode: nextCode,
      updatedAt: serverTimestamp()
    });
    batch.set(newInviteRef, {
      inviteCode: nextCode,
      familyId: workspace.familyId,
      familyName: workspace.name,
      ownerId: user.uid,
      createdAt: serverTimestamp()
    });
    if (workspace.inviteCode && workspace.inviteCode !== nextCode) {
      batch.delete(oldInviteRef);
    }
    await batch.commit();
    return { ...workspace, inviteCode: nextCode };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `families/${workspace.familyId}`);
  }
}

export async function unlinkFromFamilyWorkspace(
  user: User,
  workspace: FamilyWorkspaceInfo
): Promise<void> {
  const userRef = doc(db, 'users', user.uid);
  const memberRef = doc(db, 'families', workspace.familyId, 'members', user.uid);
  try {
    const batch = writeBatch(db);
    batch.update(userRef, {
      familyId: '',
      updatedAt: serverTimestamp()
    });
    if (workspace.role !== 'owner') {
      batch.delete(memberRef);
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
  }
}

export function nextItemStamp(prev?: number): number {
  return Math.max(Date.now(), Number(prev || 0) + 1);
}

export function mergeShoppingLists(
  remoteList: ShoppingItem[],
  localList: ShoppingItem[],
  prefer: 'local' | 'remote' = 'local',
  deletedIds?: Set<string>
): ShoppingItem[] {
  const TOMBSTONE_TTL_MS = 30 * 24 * 60 * 60 * 1000;
  const now = Date.now();

  const normalizeItem = (item: ShoppingItem): ShoppingItem => {
    if (deletedIds?.has(item.id) && !item.isDeleted) {
      return { ...item, isDeleted: true, updatedAt: Math.max(Number(item.updatedAt || 0), now) };
    }
    return item;
  };

  const remoteMap = new Map<string, ShoppingItem>();
  remoteList.forEach((raw) => {
    if (raw && raw.id) {
      remoteMap.set(raw.id, normalizeItem(raw));
    }
  });

  const localMap = new Map<string, ShoppingItem>();
  localList.forEach((raw) => {
    if (raw && raw.id) {
      localMap.set(raw.id, normalizeItem(raw));
    }
  });

  const merged: ShoppingItem[] = [];
  const seen = new Set<string>();

  const pickWinner = (remoteItem: ShoppingItem, localItem: ShoppingItem): ShoppingItem => {
    const rTime = Number(remoteItem.updatedAt || 0);
    const lTime = Number(localItem.updatedAt || 0);
    if (lTime > rTime) return localItem;
    if (rTime > lTime) return remoteItem;
    if (localItem.isDeleted && !remoteItem.isDeleted) return localItem;
    if (remoteItem.isDeleted && !localItem.isDeleted) return remoteItem;
    return prefer === 'local' ? localItem : remoteItem;
  };

  const shouldKeep = (item: ShoppingItem): boolean => {
    if (!item.isDeleted) return true;
    const ts = Number(item.updatedAt || 0);
    // Keep soft-delete tombstones for 30 days so offline devices receive the deletion
    return ts === 0 || now - ts < TOMBSTONE_TTL_MS;
  };

  for (const rawLocal of localList) {
    if (!rawLocal?.id || seen.has(rawLocal.id)) continue;
    seen.add(rawLocal.id);
    const localItem = normalizeItem(rawLocal);
    const remoteItem = remoteMap.get(localItem.id);
    const winner = remoteItem ? pickWinner(remoteItem, localItem) : localItem;
    if (shouldKeep(winner)) {
      merged.push(winner);
    }
  }

  for (const rawRemote of remoteList) {
    if (!rawRemote?.id || seen.has(rawRemote.id)) continue;
    seen.add(rawRemote.id);
    const remoteItem = normalizeItem(rawRemote);
    if (!localMap.has(remoteItem.id) && shouldKeep(remoteItem)) {
      merged.push(remoteItem);
    }
  }

  return merged;
}

export async function pushFamilyDomain(
  familyId: string,
  domainId: FamilyDomainId,
  payload: Record<string, unknown>,
  user: User,
  displayName: string,
  nextVersion: number,
  deletedShoppingIds?: string[]
): Promise<void> {
  const path = `families/${familyId}/domains/${domainId}`;
  const ref = doc(db, 'families', familyId, 'domains', domainId);
  let cleanPayload = sanitizePayloadForFirestore(payload) as Record<string, unknown>;

  // Guard against Firestore's 1MB document limit; keep shopping_kitchen ultra-lightweight (<200KB)
  const sizeLimit = domainId === 'shopping_kitchen' ? 200000 : 850000;
  try {
    if (JSON.stringify(cleanPayload).length > sizeLimit) {
      const stripMedia = (val: unknown): unknown => {
        if (Array.isArray(val)) return val.map(stripMedia);
        if (val && typeof val === 'object') {
          const out: Record<string, unknown> = {};
          for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
            if (k === 'photo' || k === 'audioData') continue;
            out[k] = stripMedia(v);
          }
          return out;
        }
        return val;
      };
      cleanPayload = stripMedia(cleanPayload) as Record<string, unknown>;
    }
  } catch {
    // keep cleanPayload
  }
  const safeName = clampString(
    displayName || user.displayName || 'عضو العيلة',
    MAX_DISPLAY_NAME,
    'عضو العيلة'
  );
  const safeVersion = Math.max(1, Math.min(100000000, Math.floor(nextVersion)));
  const deletedSet = deletedShoppingIds && deletedShoppingIds.length > 0 ? new Set(deletedShoppingIds) : undefined;

  try {
    await runTransaction(db, async (tx) => {
      const existingSnap = await tx.get(ref);
      if (existingSnap.exists()) {
        const existingData = existingSnap.data() || {};
        const existingVersion =
          typeof existingData.version === 'number' ? existingData.version : 1;
        let payloadToWrite = cleanPayload;

        if (
          domainId === 'shopping_kitchen' &&
          existingData.payload &&
          typeof existingData.payload === 'object' &&
          Array.isArray((existingData.payload as Record<string, unknown>).shopping) &&
          Array.isArray(cleanPayload.shopping)
        ) {
          const normalizedRemote = normalizeIncomingDomainPayload(
            'shopping_kitchen',
            existingData.payload as Record<string, unknown>
          );
          const remoteShopping = normalizedRemote.shopping as ShoppingItem[];
          const localShopping = cleanPayload.shopping as ShoppingItem[];
          payloadToWrite = {
            ...cleanPayload,
            shopping: mergeShoppingLists(remoteShopping, localShopping, 'local', deletedSet)
          };
        }

        const mergedVersion = Math.min(
          100000000,
          Math.max(existingVersion + 1, safeVersion)
        );
        tx.update(ref, {
          payload: payloadToWrite,
          updatedBy: user.uid,
          updatedByName: safeName,
          version: mergedVersion,
          updatedAt: serverTimestamp()
        });
      } else {
        tx.set(ref, {
          domainId,
          familyId,
          payload: cleanPayload,
          updatedBy: user.uid,
          updatedByName: safeName,
          version: safeVersion,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      }
    });
  } catch (error) {
    const errCode =
      error && typeof error === 'object' && 'code' in error
        ? String((error as { code: unknown }).code)
        : '';
    const errMsg = error instanceof Error ? error.message : String(error);
    const enriched = new Error(errCode ? `[${errCode}] ${errMsg}` : errMsg);
    if (errCode) {
      (enriched as Error & { code?: string }).code = errCode;
    }
    throw enriched;
  }
}

export interface RemoteDomainSnapshot {
  domainId: FamilyDomainId;
  payload: Record<string, unknown>;
  updatedBy: string;
  updatedByName: string;
  version: number;
  hasPendingWrites: boolean;
  fromCache: boolean;
}

export function subscribeToFamilyDomains(
  familyId: string,
  onDomainSnapshot: (data: RemoteDomainSnapshot) => void,
  onError?: (err: Error) => void,
  onDomainReady?: (domainId: FamilyDomainId) => void
): Unsubscribe {
  const unsubscribers: Unsubscribe[] = [];

  for (const domainId of FAMILY_DOMAIN_IDS) {
    const path = `families/${familyId}/domains/${domainId}`;
    const ref = doc(db, 'families', familyId, 'domains', domainId);

    const unsub = onSnapshot(
      ref,
      (snap) => {
        if (!snap.exists()) {
          if (!snap.metadata.fromCache) {
            onDomainReady?.(domainId);
          }
          return;
        }
        const data = snap.data();
        if (!data || typeof data.payload !== 'object' || data.payload === null) {
          if (!snap.metadata.fromCache) {
            onDomainReady?.(domainId);
          }
          return;
        }
        onDomainSnapshot({
          domainId,
          payload: data.payload as Record<string, unknown>,
          updatedBy: String(data.updatedBy || ''),
          updatedByName: String(data.updatedByName || ''),
          version: typeof data.version === 'number' ? data.version : 1,
          hasPendingWrites: snap.metadata.hasPendingWrites,
          fromCache: snap.metadata.fromCache
        });
        if (!snap.metadata.fromCache) {
          onDomainReady?.(domainId);
        }
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.GET, path);
        } catch (wrapped) {
          if (onError && wrapped instanceof Error) {
            onError(wrapped);
          }
        }
      }
    );

    unsubscribers.push(unsub);
  }

  return () => {
    unsubscribers.forEach((u) => u());
  };
}
