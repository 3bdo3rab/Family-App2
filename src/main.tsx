import { createRoot } from 'react-dom/client';
import { Capacitor } from '@capacitor/core';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';
import { Storage } from './data/storage.ts';
import { ErrorBoundary } from './components/common/ErrorBoundary.tsx';
import { initFamilyDb } from './db/familyDb.ts';

// Register PWA service worker only on web browsers (avoid conflicts inside Capacitor WebView)
if (!Capacitor.isNativePlatform()) {
  registerSW({ immediate: true });
} else if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then((registrations) => {
    registrations.forEach((registration) => {
      registration.unregister();
    });
  }).catch(() => {});
}

// Hydrate IndexedDB (and migrate any legacy localStorage data) before mounting React
void initFamilyDb().finally(() => {
  Storage.applyFontSize(Storage.getFontSize());

  createRoot(document.getElementById('root')!).render(
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  );
});

