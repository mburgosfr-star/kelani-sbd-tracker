import { StatusBar, Style } from "@capacitor/status-bar";
import { Capacitor } from "@capacitor/core";
import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App';
import { createProfileSyncService } from './profileSyncService';

const syncService = createProfileSyncService(
  import.meta.env.VITE_KELANI_SYNC_URL,
  import.meta.env.VITE_KELANI_SYNC_PUBLIC_KEY,
);

// Keep system bars readable. Capacitor reserves their actual space on Android,
// including enforced edge-to-edge on Android 15 and newer.
if (Capacitor.isNativePlatform()) {
  StatusBar.show().catch(() => {});
  StatusBar.setOverlaysWebView({ overlay: false }).catch(() => {});
  StatusBar.setBackgroundColor({ color: "#000000" }).catch(() => {});
  StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
}


const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <App syncService={syncService} />
  </React.StrictMode>
);

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.getRegistrations().then(registrations => {
      registrations.forEach(reg => reg.unregister());
    });
  });
}
