import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Download, RefreshCw, WifiOff, X } from 'lucide-react';

interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}
interface PwaContextValue {
  canInstall: boolean;
  installed: boolean;
  isIOS: boolean;
  install: () => Promise<void>;
}
const PwaContext = createContext<PwaContextValue>({ canInstall: false, installed: false, isIOS: false, install: async () => {} });

function standalone() {
  return window.matchMedia('(display-mode: standalone)').matches || Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
}
function iosDevice() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

export function PwaProvider({ children }: { children: React.ReactNode }) {
  const [installEvent, setInstallEvent] = useState<InstallEvent | null>(null);
  const [installed, setInstalled] = useState(standalone);
  const [online, setOnline] = useState(navigator.onLine);
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [applyUpdate, setApplyUpdate] = useState(false);
  const reloadRequested = useRef(false);
  const isIOS = iosDevice();

  useEffect(() => {
    const capture = (event: Event) => { event.preventDefault(); setInstallEvent(event as InstallEvent); };
    const installedHandler = () => { setInstalled(true); setInstallEvent(null); };
    const syncOnline = () => setOnline(navigator.onLine);
    window.addEventListener('beforeinstallprompt', capture);
    window.addEventListener('appinstalled', installedHandler);
    window.addEventListener('online', syncOnline);
    window.addEventListener('offline', syncOnline);
    return () => {
      window.removeEventListener('beforeinstallprompt', capture);
      window.removeEventListener('appinstalled', installedHandler);
      window.removeEventListener('online', syncOnline);
      window.removeEventListener('offline', syncOnline);
    };
  }, []);

  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator) || !window.isSecureContext) return;
    let disposed = false;
    let lastCheck = 0;
    let registration: ServiceWorkerRegistration | undefined;
    const controllerChanged = () => { if (reloadRequested.current) window.location.reload(); };
    const check = () => {
      if (!document.hidden && navigator.onLine && registration && Date.now() - lastCheck > 60_000) {
        lastCheck = Date.now();
        void registration.update().catch(() => {});
      }
    };
    navigator.serviceWorker.addEventListener('controllerchange', controllerChanged);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('online', check);
    void navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).then((reg) => {
      if (disposed) return;
      registration = reg;
      if (reg.waiting && navigator.serviceWorker.controller) setWaiting(reg.waiting);
      reg.addEventListener('updatefound', onUpdateFound);
      function onUpdateFound() {
        const worker = reg.installing;
        worker?.addEventListener('statechange', () => {
          if (!disposed && worker.state === 'installed' && navigator.serviceWorker.controller) {
            setWaiting(reg.waiting || worker);
            setDismissed(false);
          }
        });
      }
      if (reg.installing) onUpdateFound();
      removeUpdateListener = () => reg.removeEventListener('updatefound', onUpdateFound);
    }).catch(() => { /* The website remains usable if registration is unavailable. */ });
    let removeUpdateListener = () => {};
    return () => {
      disposed = true;
      removeUpdateListener();
      navigator.serviceWorker.removeEventListener('controllerchange', controllerChanged);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('online', check);
    };
  }, []);

  const install = async () => {
    if (!installEvent) return;
    try {
      await installEvent.prompt();
      await installEvent.userChoice;
    } finally { setInstallEvent(null); }
  };
  const update = () => {
    if (!waiting) return;
    reloadRequested.current = true;
    setApplyUpdate(true);
    waiting.postMessage({ type: 'ACTIVATE_UPDATE' });
  };

  return <PwaContext.Provider value={{ canInstall: Boolean(installEvent), installed, isIOS, install }}>
    <div className={`pwa-frame ${!online || (waiting && !dismissed) ? 'has-notice' : ''}`}>
    {!online && <div role="status" className="flex items-center justify-center gap-2 border-b border-brand-800 bg-brand-900 px-4 py-2 text-sm font-medium text-white"><WifiOff size={16} /> Offline. Changes may not be saved until you reconnect.</div>}
    {waiting && !dismissed && <div role="status" className="flex flex-wrap items-center justify-center gap-3 border-b border-brand-200 bg-brand-100 px-4 py-2.5 text-sm text-brand-950">
      <RefreshCw size={16} /><span>A new version is ready. Save your work before reloading.</span>
      <button type="button" onClick={update} disabled={applyUpdate} className="rounded-lg bg-brand-800 px-3 py-1.5 font-semibold text-white transition-colors hover:bg-brand-900 disabled:opacity-60">{applyUpdate ? 'Updating…' : 'Reload to update'}</button>
      <button type="button" onClick={() => setDismissed(true)} aria-label="Dismiss update notice" className="rounded-lg p-1.5 hover:bg-brand-200 transition-colors"><X size={16} /></button>
    </div>}
    <div className="pwa-content">{children}</div>
    </div>
  </PwaContext.Provider>;
}

export function PwaInstallButton() {
  const { canInstall, installed, isIOS, install } = useContext(PwaContext);
  const [help, setHelp] = useState(false);
  if (installed || !import.meta.env.PROD) return null;
  return <div className="space-y-2">
    <button type="button" onClick={() => canInstall ? void install().catch(() => setHelp(true)) : setHelp(!help)}
      className="inline-flex items-center gap-2 rounded-xl border border-brand-300 bg-brand-50 px-4 py-2.5 text-sm font-semibold text-brand-900 transition-colors hover:bg-brand-100">
      <Download size={16} /> Install Campus Connect
    </button>
    {help && <p role="status" className="max-w-md text-sm text-slate-700">{isIOS
      ? 'Open this page in Safari, tap Share, then Add to Home Screen.'
      : 'Use your browser menu and choose Install app or Add to Home Screen if available.'}</p>}
  </div>;
}
