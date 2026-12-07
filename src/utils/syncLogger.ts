import { FamilyDomainId } from '../types';

export type SyncLogType = 'push_ok' | 'push_err' | 'remote_snap' | 'info';

export interface SyncLogEntry {
  id: number;
  time: string;
  type: SyncLogType;
  domainId: FamilyDomainId | 'system';
  summary: string;
}

const MAX_LOGS = 30;
let seq = 1;
let logs: SyncLogEntry[] = [];
const listeners = new Set<() => void>();

const DOMAIN_NAMES_AR: Record<FamilyDomainId | 'system', string> = {
  shopping_kitchen: 'قائمة التسوق والمطبخ',
  finance: 'المصروف والميزانية',
  family_home: 'أفراد العيلة',
  calendar_health: 'الروزنامة والصحة',
  memories_feed: 'الذكريات',
  activity: 'المحادثة والإشعارات',
  system: 'النظام'
};

export function getDomainLabelAr(domainId: FamilyDomainId | 'system'): string {
  return DOMAIN_NAMES_AR[domainId] || domainId;
}

export function addSyncLog(entry: Omit<SyncLogEntry, 'id' | 'time'>): void {
  const now = new Date();
  const time = now.toTimeString().slice(0, 8);
  const next: SyncLogEntry = {
    id: seq++,
    time,
    type: entry.type,
    domainId: entry.domainId,
    summary: entry.summary
  };
  logs = [next, ...logs].slice(0, MAX_LOGS);
  listeners.forEach((cb) => cb());
}

export function getSyncLogs(): SyncLogEntry[] {
  return logs;
}

export function clearSyncLogs(): void {
  logs = [];
  listeners.forEach((cb) => cb());
}

export function subscribeSyncLogs(cb: () => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function formatSyncLogsAsText(
  pendingCount: number,
  online: boolean
): string {
  const header = `الحالة: ${online ? 'متصل' : 'غير متصل'} | المعلّق في الصف: ${pendingCount}\n`;
  if (logs.length === 0) {
    return `${header}لا توجد أحداث مزامنة مسجلة بعد.`;
  }
  const lines = logs.map(
    (l) => `[${l.time}] [${l.domainId}] ${l.summary}`
  );
  return `${header}${lines.join('\n')}`;
}
