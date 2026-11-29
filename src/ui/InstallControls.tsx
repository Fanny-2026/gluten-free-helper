import { useEffect, useState } from 'react';
import { Workbox } from 'workbox-window';

interface InstallPrompt extends Event {
  prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function InstallControls() {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [installed, setInstalled] = useState(() => window.matchMedia?.('(display-mode: standalone)').matches === true
    || (navigator as Navigator & { standalone?: boolean }).standalone === true);
  const [help, setHelp] = useState(false);
  const [update, setUpdate] = useState<(() => void) | null>(null);

  useEffect(() => {
    const beforeInstall = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallPrompt);
    };
    const onInstalled = () => { setInstalled(true); setPrompt(null); setHelp(false); };
    window.addEventListener('beforeinstallprompt', beforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    const worker = import.meta.env.PROD && 'serviceWorker' in navigator
      ? new Workbox(`${import.meta.env.BASE_URL}sw.js`) : null;
    const offerUpdate = () => setUpdate(() => () => {
      navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true });
      worker?.messageSkipWaiting();
    });
    worker?.addEventListener('waiting', offerUpdate);
    void worker?.register({ immediate: true }).catch(() => { /* Online use remains available. */ });
    return () => {
      window.removeEventListener('beforeinstallprompt', beforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
      worker?.removeEventListener('waiting', offerUpdate);
    };
  }, []);

  async function install() {
    if (!prompt) { setHelp(!help); return; }
    setPrompt(null);
    try {
      if ((await prompt.prompt()).outcome === 'accepted') setInstalled(true);
    } catch {
      setHelp(true);
    }
  }

  return <>
    {!installed && <button type="button" className="button button-subtle install-button"
      aria-expanded={prompt ? undefined : help} onClick={() => void install()}>Установить</button>}
    {help && <div className="install-help">
      <p>На iPhone или iPad открой сайт в Safari, выбери «Поделиться» и «На экран „Домой“».</p>
      <p>На Android или компьютере открой меню браузера и выбери «Установить приложение» или «Добавить на главный экран», если этот пункт доступен.</p>
    </div>}
    {update && <button type="button" className="button button-secondary" onClick={update}>Обновить приложение</button>}
  </>;
}
