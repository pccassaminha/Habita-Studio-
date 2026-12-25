export type PwaPlatform = 'android' | 'ios' | 'desktop' | 'desconhecido';
export type PwaEventType =
  | 'installed'
  | 'standalone_open'
  | 'manual_install_confirm'
  | 'notifications_enabled'
  | 'notifications_disabled';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  prompt(): Promise<void>;
}

export interface PwaSnapshot {
  platform: PwaPlatform;
  isStandalone: boolean;
  isInstalled: boolean;
  canPromptInstall: boolean;
  updateReady: boolean;
  isOffline: boolean;
  notificationsSupported: boolean;
  notificationPermission: NotificationPermission | 'unsupported';
  notificationsEnabled: boolean;
  swRegistered: boolean;
}

export interface PwaSyncPayload {
  installed?: boolean;
  platform?: PwaPlatform;
  notificationsEnabled?: boolean;
  eventType?: PwaEventType;
}

const STORAGE_INSTALLED_KEY = 'habita_pwa_installed_v1';
const STORAGE_NOTIF_KEY = 'habita_pwa_notifications_v1';

export function detectPwaPlatform(): PwaPlatform {
  if (typeof navigator === 'undefined') return 'desconhecido';
  const ua = navigator.userAgent || '';
  const platform = (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform || '';
  if (/android/i.test(ua) || /android/i.test(platform)) return 'android';
  const isIOS =
    /iPad|iPhone|iPod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (isIOS) return 'ios';
  if (/Windows|Macintosh|Linux|CrOS/i.test(ua) || /Win|Mac|Linux/i.test(platform)) return 'desktop';
  return 'desconhecido';
}

export function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  const mq = window.matchMedia?.('(display-mode: standalone)')?.matches;
  const mqMinimal = window.matchMedia?.('(display-mode: minimal-ui)')?.matches;
  const navStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return Boolean(mq || mqMinimal || navStandalone);
}

function readBoolStorage(key: string): boolean {
  try {
    return window.localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function writeBoolStorage(key: string, value: boolean): void {
  try {
    if (value) window.localStorage.setItem(key, '1');
    else window.localStorage.removeItem(key);
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

class PwaManager {
  private listeners = new Set<(snap: PwaSnapshot) => void>();
  private syncHandler: ((payload: PwaSyncPayload) => void) | null = null;
  private deferredPrompt: BeforeInstallPromptEvent | null = null;
  private swRegistration: ServiceWorkerRegistration | null = null;
  private waitingWorker: ServiceWorker | null = null;
  private started = false;
  private refreshingForUpdate = false;
  private userRequestedUpdate = false;
  private serverInstalledFlag = false;
  private serverNotifFlag: boolean | null = null;

  private platform: PwaPlatform = 'desconhecido';
  private isStandalone = false;
  private localInstalled = false;
  private updateReady = false;
  private isOffline = false;
  private notificationsEnabled = false;
  private swRegistered = false;

  start(onSync?: (payload: PwaSyncPayload) => void): void {
    if (onSync) this.syncHandler = onSync;
    if (this.started || typeof window === 'undefined') return;
    this.started = true;

    this.platform = detectPwaPlatform();
    this.isStandalone = isStandaloneMode();
    this.localInstalled = readBoolStorage(STORAGE_INSTALLED_KEY);
    if (this.isStandalone) {
      this.localInstalled = true;
      writeBoolStorage(STORAGE_INSTALLED_KEY, true);
    }
    this.notificationsEnabled =
      readBoolStorage(STORAGE_NOTIF_KEY) && this.getNotificationPermission() === 'granted';
    this.isOffline = !navigator.onLine;

    window.addEventListener('beforeinstallprompt', (event) => {
      event.preventDefault();
      this.deferredPrompt = event as BeforeInstallPromptEvent;
      this.emit();
    });

    window.addEventListener('appinstalled', () => {
      this.deferredPrompt = null;
      this.localInstalled = true;
      writeBoolStorage(STORAGE_INSTALLED_KEY, true);
      this.emit();
      this.syncHandler?.({
        installed: true,
        platform: this.platform,
        eventType: 'installed',
      });
    });

    window.addEventListener('online', () => {
      this.isOffline = false;
      this.emit();
    });

    window.addEventListener('offline', () => {
      this.isOffline = true;
      this.emit();
    });

    const mql = window.matchMedia?.('(display-mode: standalone)');
    if (mql && typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', (e) => {
        this.isStandalone = e.matches;
        if (e.matches) {
          this.localInstalled = true;
          writeBoolStorage(STORAGE_INSTALLED_KEY, true);
          this.syncHandler?.({
            installed: true,
            platform: this.platform,
            eventType: 'standalone_open',
          });
        }
        this.emit();
      });
    }

    void this.registerServiceWorker();
    this.emit();
  }

  hydrateFromServer(params: {
    pwaInstalled?: boolean;
    pwaNotificationsEnabled?: boolean;
  }): void {
    this.serverInstalledFlag = Boolean(params.pwaInstalled);
    if (typeof params.pwaNotificationsEnabled === 'boolean') {
      this.serverNotifFlag = params.pwaNotificationsEnabled;
      const perm = this.getNotificationPermission();
      if (perm === 'granted') {
        this.notificationsEnabled = params.pwaNotificationsEnabled;
        writeBoolStorage(STORAGE_NOTIF_KEY, params.pwaNotificationsEnabled);
      } else if (perm === 'denied') {
        this.notificationsEnabled = false;
        writeBoolStorage(STORAGE_NOTIF_KEY, false);
      }
    }
    this.emit();
  }

  getSnapshot(): PwaSnapshot {
    const permission = this.getNotificationPermission();
    const effectiveNotif =
      permission === 'granted' && (this.notificationsEnabled || Boolean(this.serverNotifFlag));
    return {
      platform: this.platform,
      isStandalone: this.isStandalone,
      isInstalled: this.isStandalone || this.localInstalled || this.serverInstalledFlag,
      canPromptInstall: Boolean(this.deferredPrompt),
      updateReady: this.updateReady,
      isOffline: this.isOffline,
      notificationsSupported: typeof window !== 'undefined' && 'Notification' in window,
      notificationPermission: permission,
      notificationsEnabled: effectiveNotif,
      swRegistered: this.swRegistered,
    };
  }

  subscribe(listener: (snap: PwaSnapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    const snap = this.getSnapshot();
    for (const listener of this.listeners) {
      listener(snap);
    }
  }

  private getNotificationPermission(): NotificationPermission | 'unsupported' {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  }

  private async registerServiceWorker(): Promise<void> {
    if (!('serviceWorker' in navigator)) return;
    try {
      const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      this.swRegistration = reg;
      this.swRegistered = true;

      if (reg.waiting && navigator.serviceWorker.controller) {
        this.handleUpdateAvailable(reg.waiting);
      }

      reg.addEventListener('updatefound', () => {
        const nextWorker = reg.installing;
        if (!nextWorker) return;
        nextWorker.addEventListener('statechange', () => {
          if (nextWorker.state === 'installed' && navigator.serviceWorker.controller) {
            this.handleUpdateAvailable(nextWorker);
          }
        });
      });

      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!this.userRequestedUpdate || this.refreshingForUpdate) return;
        this.refreshingForUpdate = true;
        window.location.reload();
      });

      this.emit();
    } catch (error) {
      console.warn('Falha ao registrar Service Worker:', error);
    }
  }

  private handleUpdateAvailable(worker: ServiceWorker): void {
    this.waitingWorker = worker;
    this.updateReady = true;
    this.emit();
    void this.maybeShowUpdateNotification();
  }

  private async maybeShowUpdateNotification(): Promise<void> {
    const snap = this.getSnapshot();
    if (!snap.notificationsEnabled || snap.notificationPermission !== 'granted') return;
    try {
      if (this.swRegistration?.active) {
        this.swRegistration.active.postMessage({
          type: 'SHOW_UPDATE_NOTIFICATION',
          title: 'Nova atualização do Habita Studio',
          body: 'Uma nova versão está disponível. Toque para atualizar o aplicativo.',
        });
        return;
      }
      if ('Notification' in window) {
        new Notification('Nova atualização do Habita Studio', {
          body: 'Uma nova versão está disponível. Recarregue para atualizar.',
          icon: '/pwa-192x192.png',
        });
      }
    } catch {
      // Ignore notification errors on restricted environments
    }
  }

  async promptInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
    if (!this.deferredPrompt) return 'unavailable';
    try {
      await this.deferredPrompt.prompt();
      const choice = await this.deferredPrompt.userChoice;
      this.deferredPrompt = null;
      if (choice.outcome === 'accepted') {
        this.localInstalled = true;
        writeBoolStorage(STORAGE_INSTALLED_KEY, true);
        this.syncHandler?.({
          installed: true,
          platform: this.platform,
          eventType: 'installed',
        });
      }
      this.emit();
      return choice.outcome;
    } catch {
      return 'unavailable';
    }
  }

  markManualInstalled(): void {
    this.localInstalled = true;
    writeBoolStorage(STORAGE_INSTALLED_KEY, true);
    this.emit();
    this.syncHandler?.({
      installed: true,
      platform: this.platform,
      eventType: 'manual_install_confirm',
    });
  }

  applyUpdate(): void {
    this.userRequestedUpdate = true;
    if (this.waitingWorker) {
      this.waitingWorker.postMessage({ type: 'SKIP_WAITING' });
      return;
    }
    window.location.reload();
  }

  async checkForUpdate(): Promise<void> {
    try {
      await this.swRegistration?.update();
    } catch {
      // Ignore transient network errors
    }
  }

  async enableUpdateNotifications(): Promise<'granted' | 'denied' | 'unsupported'> {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'unsupported';
    }
    let permission: NotificationPermission = Notification.permission;
    if (permission === 'default') {
      permission = await Notification.requestPermission();
    }
    if (permission === 'granted') {
      this.notificationsEnabled = true;
      this.serverNotifFlag = true;
      writeBoolStorage(STORAGE_NOTIF_KEY, true);
      this.syncHandler?.({
        notificationsEnabled: true,
        platform: this.platform,
        eventType: 'notifications_enabled',
      });
      this.emit();
      return 'granted';
    }
    this.notificationsEnabled = false;
    this.serverNotifFlag = false;
    writeBoolStorage(STORAGE_NOTIF_KEY, false);
    this.emit();
    return 'denied';
  }

  disableUpdateNotifications(): void {
    this.notificationsEnabled = false;
    this.serverNotifFlag = false;
    writeBoolStorage(STORAGE_NOTIF_KEY, false);
    this.syncHandler?.({
      notificationsEnabled: false,
      platform: this.platform,
      eventType: 'notifications_disabled',
    });
    this.emit();
  }

  async showAdminAlertNotification(params: {
    title: string;
    body: string;
    tag: string;
    userId: number | string;
    onClick?: () => void;
  }): Promise<boolean> {
    if (typeof window === 'undefined' || !('Notification' in window)) return false;
    if (Notification.permission !== 'granted') return false;
    try {
      if (this.swRegistration?.active) {
        this.swRegistration.active.postMessage({
          type: 'SHOW_ADMIN_ALERT',
          title: params.title,
          body: params.body,
          tag: params.tag,
          userId: String(params.userId),
        });
        return true;
      }
      const n = new Notification(params.title, {
        body: params.body,
        icon: '/pwa-192x192.png',
        badge: '/pwa-192x192.png',
        tag: params.tag,
        requireInteraction: true,
      });
      n.onclick = () => {
        window.focus();
        params.onClick?.();
        n.close();
      };
      return true;
    } catch {
      return false;
    }
  }
}

export const pwaManager = new PwaManager();
