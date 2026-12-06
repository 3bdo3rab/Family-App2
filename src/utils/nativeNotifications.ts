import { Capacitor } from '@capacitor/core';
import { LocalNotifications, LocalNotificationSchema } from '@capacitor/local-notifications';
import { ChildEducationRecord } from '../types';
import { NotificationSettings, Storage } from '../data/storage';

const CHANNEL_ID = 'family_alerts';
const BUS_NOTIF_ID_MIN = 900000;
const BUS_NOTIF_ID_MAX = 909999;

export interface BusAlertToneOption {
  id: string;
  label: string;
  androidSound?: string;
  webAudioPath?: string;
}

export const BUS_ALERT_TONES: BusAlertToneOption[] = [
  { id: 'default', label: 'نغمة النظام الافتراضية 🔔' },
  {
    id: 'bus_chime_bell',
    label: 'جرس المدرسة الكلاسيكي 🛎️',
    androidSound: 'bus_chime_bell.wav',
    webAudioPath: '/sounds/bus_chime_bell.wav'
  },
  {
    id: 'bus_chime_soft',
    label: 'نغمة صباحية هادئة 🌤️',
    androidSound: 'bus_chime_soft.wav',
    webAudioPath: '/sounds/bus_chime_soft.wav'
  },
  {
    id: 'bus_chime_alert',
    label: 'تنبيه سريع واضح 🚌',
    androidSound: 'bus_chime_alert.wav',
    webAudioPath: '/sounds/bus_chime_alert.wav'
  },
  { id: 'silent', label: 'صامت (اهتزاز فقط) 📳' }
];

function getBusChannelId(soundId: string): string {
  const valid = BUS_ALERT_TONES.some((t) => t.id === soundId) ? soundId : 'default';
  return `family_bus_${valid}`;
}

async function ensureBusChannel(soundId: string): Promise<string> {
  const channelId = getBusChannelId(soundId);
  if (Capacitor.getPlatform() !== 'android') return channelId;
  const tone = BUS_ALERT_TONES.find((t) => t.id === soundId) || BUS_ALERT_TONES[0];
  try {
    await LocalNotifications.createChannel({
      id: channelId,
      name: `تنبيه الأوتوكار (${tone.label})`,
      description: 'تنبيهات قبل موعد ذهاب وعودة الأوتوكار',
      importance: tone.id === 'silent' ? 3 : 4,
      visibility: 1,
      vibration: true,
      ...(tone.androidSound ? { sound: tone.androidSound } : {})
    });
  } catch (err) {
    console.warn('Failed to create bus channel:', err);
  }
  return channelId;
}

export function previewBusTone(soundId: string): void {
  const tone = BUS_ALERT_TONES.find((t) => t.id === soundId);
  if (tone?.webAudioPath) {
    try {
      const audio = new Audio(tone.webAudioPath);
      audio.volume = 0.85;
      void audio.play();
      return;
    } catch {
      // fallback below
    }
  }
  if (soundId === 'silent') return;
  try {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(0.25, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
  } catch {
    // ignore
  }
}

let initialized = false;
let permissionGranted = false;

export async function initNativeNotifications(): Promise<void> {
  if (!Capacitor.isNativePlatform() || initialized) return;
  initialized = true;

  try {
    const status = await LocalNotifications.checkPermissions();
    if (status.display === 'granted') {
      permissionGranted = true;
    } else {
      const req = await LocalNotifications.requestPermissions();
      permissionGranted = req.display === 'granted';
    }

    if (Capacitor.getPlatform() === 'android') {
      await LocalNotifications.createChannel({
        id: CHANNEL_ID,
        name: 'إشعارات العيلة والمحادثة',
        description: 'تنبيهات الرسائل الجديدة والإشارات ومواعيد الأوتوكار',
        importance: 4,
        visibility: 1,
        vibration: true
      });
    }
  } catch (err) {
    console.warn('Failed to initialize native notifications:', err);
  }
}

async function ensurePermission(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  if (!initialized) {
    await initNativeNotifications();
  }
  if (!permissionGranted) {
    const req = await LocalNotifications.requestPermissions();
    permissionGranted = req.display === 'granted';
  }
  return permissionGranted;
}

export async function sendNativeNotification(
  title: string,
  body: string,
  bypassSetting = false
): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  if (!bypassSetting && !Storage.getNotificationSettings().notificationsEnabled) {
    return;
  }

  try {
    if (!(await ensurePermission())) return;

    const notifId = Math.floor((Date.now() % 2000000000) + Math.random() * 1000);
    await LocalNotifications.schedule({
      notifications: [
        {
          id: notifId,
          title,
          body,
          channelId: CHANNEL_ID,
          smallIcon: 'ic_launcher'
        }
      ]
    });
  } catch (err) {
    console.warn('Failed to schedule native notification:', err);
  }
}

function parseHHMM(raw?: string): { hour: number; minute: number } | null {
  if (!raw || !/^\d{1,2}:\d{2}$/.test(raw.trim())) return null;
  const [hStr, mStr] = raw.trim().split(':');
  const hour = Number(hStr);
  const minute = Number(mStr);
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return null;
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return { hour, minute };
}

function subtractMinutes(hour: number, minute: number, delta: number): { hour: number; minute: number } {
  const total = (((hour * 60 + minute - delta) % 1440) + 1440) % 1440;
  return {
    hour: Math.floor(total / 60),
    minute: total % 60
  };
}

function getUpcomingExactDates(hour: number, minute: number, daysCount = 7): Date[] {
  const now = Date.now();
  const base = new Date();
  base.setHours(hour, minute, 0, 0);
  const startOffset = base.getTime() <= now ? 1 : 0;
  const dates: Date[] = [];
  for (let i = 0; i < daysCount; i++) {
    const d = new Date(base);
    d.setDate(base.getDate() + startOffset + i);
    dates.push(d);
  }
  return dates;
}

export async function sendTestBusNotification(soundId?: string): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    if (!(await ensurePermission())) return;
    const chosenSound = soundId || Storage.getNotificationSettings().busAlertSound || 'default';
    const channelId = await ensureBusChannel(chosenSound);
    const notifId = Math.floor((Date.now() % 2000000000) + Math.random() * 1000);
    await LocalNotifications.schedule({
      notifications: [
        {
          id: notifId,
          title: '🚌 تجربة تنبيه الأوتوكار',
          body: 'سيتم تنبيهكم قبل موعد الأوتوكار بدقة على هذه النغمة ✓',
          channelId,
          smallIcon: 'ic_launcher'
        }
      ]
    });
  } catch (err) {
    console.warn('Failed to send test bus notification:', err);
  }
}

export async function syncBusNotifications(
  records: ChildEducationRecord[],
  settings: NotificationSettings
): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;

  try {
    const pending = await LocalNotifications.getPending();
    const toCancel = pending.notifications.filter(
      (n) => n.id >= BUS_NOTIF_ID_MIN && n.id <= BUS_NOTIF_ID_MAX
    );
    if (toCancel.length > 0) {
      await LocalNotifications.cancel({ notifications: toCancel });
    }

    if (!settings.notificationsEnabled || !settings.busAlertEnabled) {
      return;
    }

    if (!(await ensurePermission())) return;

    const minsBefore = Math.max(1, settings.busAlertMinutesBefore || 5);
    const channelId = await ensureBusChannel(settings.busAlertSound || 'default');
    const toSchedule: LocalNotificationSchema[] = [];
    let nextId = BUS_NOTIF_ID_MIN;

    records.forEach((rec) => {
      const depart = parseHHMM(rec.busDepartTime);
      if (depart) {
        const alertTime = subtractMinutes(depart.hour, depart.minute, minsBefore);
        const upcoming = getUpcomingExactDates(alertTime.hour, alertTime.minute, 7);
        upcoming.forEach((atDate) => {
          if (nextId > BUS_NOTIF_ID_MAX) return;
          toSchedule.push({
            id: nextId++,
            title: `🚌 تنبيه الأوتوكار — ${rec.childName}`,
            body: `باقي ${minsBefore} دقائق على موعد ذهاب الأوتوكار (${rec.busDepartTime})`,
            channelId,
            smallIcon: 'ic_launcher',
            schedule: {
              at: atDate,
              allowWhileIdle: true
            }
          });
        });
      }

      const ret = parseHHMM(rec.busReturnTime);
      if (ret) {
        const alertTime = subtractMinutes(ret.hour, ret.minute, minsBefore);
        const upcoming = getUpcomingExactDates(alertTime.hour, alertTime.minute, 7);
        upcoming.forEach((atDate) => {
          if (nextId > BUS_NOTIF_ID_MAX) return;
          toSchedule.push({
            id: nextId++,
            title: `🚌 عودة الأوتوكار — ${rec.childName}`,
            body: `باقي ${minsBefore} دقائق على موعد عودة الأوتوكار (${rec.busReturnTime})`,
            channelId,
            smallIcon: 'ic_launcher',
            schedule: {
              at: atDate,
              allowWhileIdle: true
            }
          });
        });
      }
    });

    if (toSchedule.length > 0) {
      await LocalNotifications.schedule({ notifications: toSchedule });
    }
  } catch (err) {
    console.warn('Failed to sync bus notifications:', err);
  }
}
