// Browser Notification API helpers. Everything is guarded: sandboxed iframes,
// iOS Safari outside an installed PWA, or denied permission all fail quietly.

export const notificationsSupported = () => typeof window !== 'undefined' && 'Notification' in window;

export async function requestNotifications() {
  if (!notificationsSupported()) return false;
  try {
    if (Notification.permission === 'granted') return true;
    if (Notification.permission === 'denied') return false;
    return (await Notification.requestPermission()) === 'granted';
  } catch {
    return false;
  }
}

/** Show a system notification (only when permitted). Prefers the service worker so it works in installed PWAs. */
export async function notify(title, body, icon) {
  if (!notificationsSupported() || Notification.permission !== 'granted') return false;
  try {
    const reg = await navigator.serviceWorker?.getRegistration?.();
    if (reg) {
      await reg.showNotification(title, { body, icon, badge: icon, tag: title });
      return true;
    }
    new Notification(title, { body, icon, tag: title });
    return true;
  } catch {
    return false;
  }
}
