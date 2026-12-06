'use client';

import { useEffect, useRef, useState } from 'react';

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };
const DISMISSED_KEY = 'luls-pwa-install-dismissed-until';

export function PwaInstallPrompt() {
  const [installEvent, setInstallEvent] = useState<InstallEvent | null>(null);
  const [visible, setVisible] = useState(false);
  const [manual, setManual] = useState(false);
  const installEventRef = useRef<InstallEvent | null>(null);
  useEffect(() => {
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    const dismissedUntil = Number(window.localStorage.getItem(DISMISSED_KEY) || 0);
    const onBeforeInstall = (event: Event) => { event.preventDefault(); const installable = event as InstallEvent; installEventRef.current = installable; setInstallEvent(installable); if (dismissedUntil <= Date.now()) setVisible(true); };
    const onOpenInstall = () => { const installable = installEventRef.current; if (installable) { void install(installable); } else { setManual(true); setVisible(true); } };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('luls:open-install', onOpenInstall);
    const timer = undefined;
    return () => { window.removeEventListener('beforeinstallprompt', onBeforeInstall); window.removeEventListener('luls:open-install', onOpenInstall); if (timer) window.clearTimeout(timer); };
  }, []);
  function dismiss() { setVisible(false); window.localStorage.setItem(DISMISSED_KEY, String(Date.now() + 7 * 86400000)); }
  async function install(installable = installEvent) { if (!installable) { setManual(true); setVisible(true); return; } await installable.prompt(); const choice = await installable.userChoice; installEventRef.current = null; setInstallEvent(null); if (choice.outcome === 'accepted') setVisible(false); else dismiss(); }
  if (!visible) return null;
  return <div className="pwa-install-prompt" role="dialog" aria-labelledby="pwa-install-title"><button className="pwa-close" type="button" onClick={dismiss} aria-label="Close install prompt">×</button><div className="pwa-icon"><img src="/icons/icon-192.png" alt="LULS app icon" /></div><div className="pwa-copy"><div className="eyebrow">Android app</div><h2 id="pwa-install-title">Install the LULS app</h2><p>Keep registration, events, research, and your scholar account one tap away.</p>{manual && <small>To add LULS to your Android home screen, tap the browser menu <strong>⋮</strong>, then choose <strong>Install app</strong> or <strong>Add to Home screen</strong>.</small>}</div><div className="pwa-actions"><button className="button gold" type="button" onClick={() => void install()}>{installEvent ? 'Install app ↗' : 'View install steps'}</button><button className="pwa-later" type="button" onClick={dismiss}>Close</button></div></div>;
}
