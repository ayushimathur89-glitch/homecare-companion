const ENABLED_KEY = "hc_browser_nudges_enabled";
const LAST_NUDGE_KEY = "hc_last_nudge_date";

export type NotificationStatus = NotificationPermission | "unsupported";

export function isNotificationSupported(): boolean {
  return typeof window !== "undefined" && "Notification" in window;
}

export function getNotificationPermission(): NotificationStatus {
  if (!isNotificationSupported()) return "unsupported";
  return Notification.permission;
}

export function getNotificationsEnabled(): boolean {
  if (!isNotificationSupported()) return false;
  return Notification.permission === "granted" && localStorage.getItem(ENABLED_KEY) !== "false";
}

export function setNotificationsEnabled(enabled: boolean): void {
  localStorage.setItem(ENABLED_KEY, enabled ? "true" : "false");
}

export async function enableBrowserNotifications(): Promise<NotificationStatus> {
  if (!isNotificationSupported()) return "unsupported";
  const perm = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
  if (perm === "granted") {
    setNotificationsEnabled(true);
  }
  return perm;
}

export function sendBrowserNotification(title: string, body: string, pathOnClick = "/app/reminders"): boolean {
  if (!isNotificationSupported() || Notification.permission !== "granted") return false;
  const n = new Notification(title, { body });
  n.onclick = () => {
    window.focus();
    window.location.assign(pathOnClick);
    n.close();
  };
  return true;
}

export function maybeNotifyDueReminders(overdueCount: number, dueTodayCount: number, firstTitle?: string): void {
  if (!getNotificationsEnabled()) return;
  const total = overdueCount + dueTodayCount;
  if (total === 0) return;

  const today = new Date().toISOString().slice(0, 10);
  if (localStorage.getItem(LAST_NUDGE_KEY) === today) return;

  const parts: string[] = [];
  if (overdueCount > 0) parts.push(`${overdueCount} overdue`);
  if (dueTodayCount > 0) parts.push(`${dueTodayCount} due today`);
  const detail = firstTitle ? ` Starting with: ${firstTitle}` : "";

  const sent = sendBrowserNotification(
    "HomeCare Companion — Maintenance Nudge",
    `You have ${parts.join(" and ")} reminder${total > 1 ? "s" : ""}.${detail}`
  );
  if (sent) {
    localStorage.setItem(LAST_NUDGE_KEY, today);
  }
}
