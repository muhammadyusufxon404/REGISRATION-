// Browser Native Notification (OS Pop-up) Service

export type BrowserNotificationStatus = 'supported' | 'unsupported' | 'granted' | 'denied' | 'default';

export function isBrowserNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getBrowserNotificationPermission(): NotificationPermission | 'unsupported' {
  if (!isBrowserNotificationSupported()) return 'unsupported';
  return Notification.permission;
}

export async function requestBrowserNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (!isBrowserNotificationSupported()) return 'unsupported';

  try {
    const permission = await Notification.requestPermission();
    return permission;
  } catch (e) {
    console.warn("Error requesting notification permission:", e);
    return Notification.permission;
  }
}

export function isBrowserNotificationEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  const stored = localStorage.getItem('magistr_browser_notifications_enabled');
  if (stored !== null) {
    return stored === 'true' && getBrowserNotificationPermission() === 'granted';
  }
  return getBrowserNotificationPermission() === 'granted';
}

export function setBrowserNotificationEnabled(enabled: boolean): void {
  if (typeof window !== 'undefined') {
    localStorage.setItem('magistr_browser_notifications_enabled', String(enabled));
  }
}

interface ShowNotificationOptions {
  title: string;
  body: string;
  tag?: string;
  icon?: string;
  onClick?: () => void;
}

/**
 * Display an OS-level pop-up notification via browser Notification API
 */
export function showBrowserNotification(options: ShowNotificationOptions): Notification | null {
  if (!isBrowserNotificationSupported()) return null;
  if (Notification.permission !== 'granted') return null;
  if (!isBrowserNotificationEnabled()) return null;

  try {
    const notif = new Notification(options.title, {
      body: options.body,
      tag: options.tag,
      icon: options.icon || '/favicon.ico',
      badge: '/favicon.ico',
      silent: true // Audio is handled via Web Audio synthesizer for consistency
    });

    notif.onclick = () => {
      try {
        window.focus();
      } catch (e) {}
      if (options.onClick) {
        options.onClick();
      }
      notif.close();
    };

    return notif;
  } catch (err) {
    console.warn("Could not show browser notification:", err);
    return null;
  }
}
