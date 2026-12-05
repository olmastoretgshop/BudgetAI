'use client';

/**
 * Everything the page asks Telegram for:
 *  • ready() + expand() at start, disableVerticalSwipes() where available, version checks before newer methods
 *  • Telegram's launch data in the URL hash is stripped after reading (otherwise screens get confused)
 *  • MainButton is ONE shared object: screens register, the top one is shown, it hides when nobody uses it
 *  • BackButton follows the app's own screen stack
 */
type Fn = () => void;

interface WebApp {
  initData: string;
  initDataUnsafe: { start_param?: string; user?: { id: number; first_name?: string; language_code?: string } };
  version: string;
  platform: string;
  colorScheme: 'light' | 'dark';
  themeParams: Record<string, string>;
  isVersionAtLeast(v: string): boolean;
  ready(): void;
  expand(): void;
  close(): void;
  disableVerticalSwipes?(): void;
  setHeaderColor?(c: string): void;
  setBackgroundColor?(c: string): void;
  setBottomBarColor?(c: string): void;
  onEvent(e: string, cb: Fn): void;
  offEvent(e: string, cb: Fn): void;
  openTelegramLink(url: string): void;
  openLink(url: string): void;
  showAlert?(msg: string): void;
  MainButton: {
    setText(t: string): void;
    show(): void;
    hide(): void;
    enable(): void;
    disable(): void;
    showProgress(leave?: boolean): void;
    hideProgress(): void;
    setParams(p: Record<string, unknown>): void;
    onClick(cb: Fn): void;
    offClick(cb: Fn): void;
  };
  BackButton: { show(): void; hide(): void; onClick(cb: Fn): void; offClick(cb: Fn): void };
  HapticFeedback?: {
    impactOccurred(s: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft'): void;
    notificationOccurred(t: 'error' | 'success' | 'warning'): void;
    selectionChanged(): void;
  };
  BiometricManager?: {
    isInited: boolean;
    isBiometricAvailable: boolean;
    init(cb?: Fn): void;
    requestAccess(p: { reason?: string }, cb?: (granted: boolean) => void): void;
    authenticate(p: { reason?: string }, cb?: (ok: boolean) => void): void;
    isAccessGranted: boolean;
  };
}

declare global {
  interface Window {
    Telegram?: { WebApp?: WebApp };
  }
}

export function webApp(): WebApp | null {
  if (typeof window === 'undefined') return null;
  const w = window.Telegram?.WebApp;
  return w && w.initData ? w : null;
}

export const at = (v: string) => Boolean(webApp()?.isVersionAtLeast?.(v));

let launchParam: string | null = null;

/** Called once at start. Returns the signed initData (empty outside Telegram) and the start parameter. */
export function initTelegram(): { initData: string; startParam: string | null } {
  const w = webApp();
  if (typeof window !== 'undefined') {
    const search = new URLSearchParams(window.location.search);
    launchParam = w?.initDataUnsafe?.start_param ?? search.get('startapp') ?? search.get('tgWebAppStartParam');
    // Strip Telegram's launch data from the address (hash and query), keep the page clean.
    if (window.location.hash.includes('tgWebApp') || search.has('startapp')) {
      try {
        window.history.replaceState(null, '', window.location.pathname);
      } catch {
        /* not important */
      }
    }
  }
  if (!w) return { initData: '', startParam: launchParam };
  try {
    w.ready();
    w.expand();
    if (at('7.7')) w.disableVerticalSwipes?.();
  } catch {
    /* older clients */
  }
  return { initData: w.initData, startParam: launchParam };
}

export function webAppUserId(): number | null {
  return webApp()?.initDataUnsafe?.user?.id ?? null;
}

export function telegramLang(): string | undefined {
  return webApp()?.initDataUnsafe?.user?.language_code;
}

export function telegramScheme(): 'light' | 'dark' | null {
  return webApp()?.colorScheme ?? null;
}

/** Paint Telegram's own header and background in our colours (6.1+), bottom bar too (7.10+). */
export function paintChrome(bg: string) {
  const w = webApp();
  if (!w) return;
  try {
    if (at('6.1')) {
      w.setHeaderColor?.(bg);
      w.setBackgroundColor?.(bg);
    }
    if (at('7.10')) w.setBottomBarColor?.(bg);
  } catch {
    /* ignore */
  }
}

export function onThemeChanged(cb: Fn): Fn {
  const w = webApp();
  if (!w) return () => {};
  w.onEvent('themeChanged', cb);
  return () => w.offEvent('themeChanged', cb);
}

export const haptic = {
  tap: () => webApp()?.HapticFeedback?.impactOccurred('light'),
  select: () => webApp()?.HapticFeedback?.selectionChanged(),
  success: () => webApp()?.HapticFeedback?.notificationOccurred('success'),
  error: () => webApp()?.HapticFeedback?.notificationOccurred('error'),
};

export function openTelegramLink(url: string) {
  const w = webApp();
  if (w && url.startsWith('https://t.me/')) w.openTelegramLink(url);
  else window.open(url, '_blank', 'noopener');
}

// ───────────────────────────── MainButton (shared) ─────────────────────────────

interface MainOwner {
  id: number;
  text: string;
  enabled: boolean;
  progress: boolean;
  onClick: Fn;
}
const owners: MainOwner[] = [];
let mainHandler: Fn | null = null;
let seq = 0;

function renderMain() {
  const w = webApp();
  if (!w) return;
  const top = owners[owners.length - 1];
  if (mainHandler) {
    w.MainButton.offClick(mainHandler);
    mainHandler = null;
  }
  if (!top) {
    w.MainButton.hideProgress();
    w.MainButton.hide();
    return;
  }
  w.MainButton.setText(top.text);
  if (top.enabled) w.MainButton.enable();
  else w.MainButton.disable();
  if (top.progress) w.MainButton.showProgress(false);
  else w.MainButton.hideProgress();
  mainHandler = () => top.onClick();
  w.MainButton.onClick(mainHandler);
  w.MainButton.show();
}

/** A screen claims the bottom button; the returned functions update or release it. */
export function claimMainButton(text: string, onClick: Fn) {
  const owner: MainOwner = { id: ++seq, text, enabled: true, progress: false, onClick };
  owners.push(owner);
  renderMain();
  return {
    update(p: Partial<Pick<MainOwner, 'text' | 'enabled' | 'progress' | 'onClick'>>) {
      Object.assign(owner, p);
      if (owners[owners.length - 1] === owner) renderMain();
    },
    release() {
      const i = owners.indexOf(owner);
      if (i >= 0) owners.splice(i, 1);
      renderMain();
    },
  };
}

/** After logout: make sure no main button lingers. */
export function releaseAllMainButtons() {
  owners.length = 0;
  renderMain();
}

export const hasMainButton = () => Boolean(webApp());

// ───────────────────────────── BackButton ─────────────────────────────

let backHandler: Fn | null = null;
export function setBackButton(onBack: Fn | null) {
  const w = webApp();
  if (!w) return;
  if (backHandler) w.BackButton.offClick(backHandler);
  backHandler = onBack;
  if (onBack) {
    w.BackButton.onClick(onBack);
    w.BackButton.show();
  } else w.BackButton.hide();
}

// ───────────────────────────── Biometric lock ─────────────────────────────

export function biometricAvailable(): Promise<boolean> {
  const w = webApp();
  const bm = w?.BiometricManager;
  if (!w || !bm || !at('7.2')) return Promise.resolve(false);
  return new Promise((resolve) => {
    const done = () => resolve(Boolean(bm.isBiometricAvailable));
    if (bm.isInited) done();
    else bm.init(done);
    setTimeout(() => resolve(false), 3000);
  });
}

export function biometricUnlock(reason: string): Promise<boolean> {
  const bm = webApp()?.BiometricManager;
  if (!bm) return Promise.resolve(false);
  return new Promise((resolve) => {
    const auth = () => bm.authenticate({ reason }, (ok) => resolve(Boolean(ok)));
    if (!bm.isAccessGranted) bm.requestAccess({ reason }, (granted) => (granted ? auth() : resolve(false)));
    else auth();
  });
}
