import { useState } from "react";
import { Bell, BellOff, BellRing, Send } from "lucide-react";
import { toast } from "sonner";
import {
  enableBrowserNotifications,
  getNotificationPermission,
  getNotificationsEnabled,
  isNotificationSupported,
  sendBrowserNotification,
  setNotificationsEnabled,
} from "@/lib/notifications";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";

export function BrowserNotificationControls({ compact = false }: { compact?: boolean }) {
  const supported = isNotificationSupported();
  const [perm, setPerm] = useState(getNotificationPermission);
  const [enabled, setEnabled] = useState(getNotificationsEnabled);

  async function handleEnable() {
    const result = await enableBrowserNotifications();
    setPerm(result);
    setEnabled(result === "granted");
    if (result === "granted") {
      toast.success("Browser reminders enabled.");
    } else if (result === "denied") {
      toast.error("Notifications are blocked in your browser settings.");
    }
  }

  function handleDisable() {
    setNotificationsEnabled(false);
    setEnabled(false);
    toast.success("Browser reminders turned off.");
  }

  function handleTest() {
    const ok = sendBrowserNotification(
      "HomeCare Companion — Test Nudge",
      "Your browser reminders are working! You'll get a gentle nudge when a task is due."
    );
    if (ok) {
      toast.success("Test notification sent.");
    } else {
      toast.error("Enable browser reminders first to test.");
    }
  }

  if (!supported) {
    return (
      <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
        Browser notifications are not supported in this browser. In-app nudges remain active on your Dashboard and Reminders pages.
      </div>
    );
  }

  return (
    <div
      className={`flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between ${
        compact ? "" : "card-shadow"
      }`}
    >
      <div className="flex items-start gap-3 sm:items-center">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#e7f0fb] text-[#1d4478]">
          {enabled ? <BellRing className="h-4 w-4" /> : <Bell className="h-4 w-4" />}
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="font-display text-sm font-semibold text-[#0b1f3a]">Browser reminder nudges</span>
            {perm === "denied" ? (
              <Badge variant="red">Blocked in browser</Badge>
            ) : enabled ? (
              <Badge variant="green">Enabled</Badge>
            ) : (
              <Badge variant="neutral">Off</Badge>
            )}
          </div>
          <p className="text-xs text-slate-500">
            {perm === "denied"
              ? "Allow notifications for this site in your browser settings to enable desktop/mobile alerts."
              : "Opt-in alert once per day when you open the app with overdue or due-today reminders."}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {enabled ? (
          <>
            <Button size="sm" variant="secondary" onClick={handleTest}>
              <Send className="h-3.5 w-3.5" /> Send test notification
            </Button>
            <Button size="sm" variant="outline" onClick={handleDisable}>
              <BellOff className="h-3.5 w-3.5" /> Turn off
            </Button>
          </>
        ) : (
          <Button size="sm" onClick={handleEnable} disabled={perm === "denied"}>
            <BellRing className="h-3.5 w-3.5" /> Enable browser reminders
          </Button>
        )}
      </div>
    </div>
  );
}
