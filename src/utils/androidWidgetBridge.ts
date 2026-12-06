import { Capacitor, registerPlugin } from '@capacitor/core';
import { ShoppingItem } from '../types';

interface FamilyWidgetPlugin {
  updateWidgetData(options: {
    prayerText?: string;
    weatherText?: string;
    shoppingTitle?: string;
    shoppingItems?: string;
  }): Promise<void>;
}

const FamilyWidget = registerPlugin<FamilyWidgetPlugin>('FamilyWidget');

interface WidgetSnapshot {
  prayerText: string;
  weatherText: string;
  shoppingTitle: string;
  shoppingItems: string;
}

const SNAPSHOT_KEY = 'daftarelaila_widget_snapshot_v1';

function loadSnapshot(): WidgetSnapshot {
  try {
    const raw = localStorage.getItem(SNAPSHOT_KEY);
    if (raw) {
      return JSON.parse(raw) as WidgetSnapshot;
    }
  } catch {
    // ignore
  }
  return {
    prayerText: 'افتح التطبيق لتحديث المواقيت',
    weatherText: '🌤️ الطقس --°',
    shoppingTitle: '🛒 قائمة التسوق',
    shoppingItems: 'لا توجد أغراض مضافة'
  };
}

function pushSnapshot(partial: Partial<WidgetSnapshot>): void {
  const next: WidgetSnapshot = { ...loadSnapshot(), ...partial };
  try {
    localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') {
    return;
  }
  void FamilyWidget.updateWidgetData(next).catch(() => {});
}

export function updateWidgetPrayer(prayerText: string): void {
  if (!prayerText.trim()) return;
  pushSnapshot({ prayerText });
}

export function updateWidgetWeather(weatherText: string): void {
  if (!weatherText.trim()) return;
  pushSnapshot({ weatherText });
}

export function updateWidgetShopping(shopping: ShoppingItem[]): void {
  const pending = shopping.filter((item) => !item.done);
  const shoppingTitle =
    pending.length > 0 ? `🛒 التسوق (${pending.length})` : '🛒 قائمة التسوق';
  const shoppingItems =
    pending.length > 0
      ? pending
          .slice(0, 3)
          .map((item) => `• ${item.name}`)
          .join('\n')
      : 'القائمة مكتملة ✓';

  pushSnapshot({ shoppingTitle, shoppingItems });
}
