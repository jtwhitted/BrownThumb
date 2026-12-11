import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

// Not in TypeScript's DOM types yet: Chrome on Android fires this when the site can be installed.
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const HIDDEN_KEY = 'brownthumb-install-hidden';

export type InstallHelp = 'ios-safari' | 'ios-other-browser' | 'ios-in-app' | 'android-menu';

function environment() {
  const ua = navigator.userAgent;
  const iPadOnDesktopMode = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  const ios = /iPhone|iPad|iPod/.test(ua) || iPadOnDesktopMode;
  const android = /Android/.test(ua);
  const standalone =
    (window.matchMedia?.('(display-mode: standalone)').matches ?? false) ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  // Apps like Instagram or Facebook open links in their own browser, which can't add to the Home Screen.
  const inApp = /FBAN|FBAV|Instagram|Line\/|MicroMessenger|Snapchat|Twitter|GSA\/|; wv\)/.test(ua);
  const iosOtherBrowser = ios && /CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  return { ios, android, standalone, inApp, iosOtherBrowser };
}

function wasHidden(): boolean {
  try {
    return window.localStorage.getItem(HIDDEN_KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * Lets the home screen offer "Add to Home Screen" on phones, only when it can help: in a mobile
 * browser, not already installed, and not turned off by the person.
 */
export function useInstall() {
  const [, rerender] = useState(0);
  const deferred = useRef<BeforeInstallPromptEvent | null>(null);
  const [hidden, setHidden] = useState(() => Platform.OS !== 'web' || wasHidden());

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onPrompt = (e: Event) => {
      e.preventDefault(); // keep the browser's own mini-banner away; our link replaces it
      deferred.current = e as BeforeInstallPromptEvent;
      rerender((n) => n + 1);
    };
    const onInstalled = () => {
      deferred.current = null;
      setHidden(true);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const env = Platform.OS === 'web' ? environment() : null;
  const visible = !!env && !hidden && !env.standalone && (env.ios || env.android);

  /** Which instructions to show if the browser can't install the app by itself. */
  const help: InstallHelp | null = !env
    ? null
    : env.ios
      ? env.inApp
        ? 'ios-in-app'
        : env.iosOtherBrowser
          ? 'ios-other-browser'
          : 'ios-safari'
      : 'android-menu';

  /** Returns true if the browser's own install dialog was used; false means show instructions. */
  const install = useCallback(async (): Promise<boolean> => {
    const prompt = deferred.current;
    if (!prompt) return false;
    deferred.current = null;
    await prompt.prompt();
    const { outcome } = await prompt.userChoice;
    if (outcome === 'accepted') setHidden(true);
    return true;
  }, []);

  const hideForever = useCallback(() => {
    try {
      window.localStorage.setItem(HIDDEN_KEY, '1');
    } catch {
      // Private browsing: it simply comes back next visit.
    }
    setHidden(true);
  }, []);

  return { visible, help, install, hideForever };
}
