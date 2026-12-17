import { isTauri } from "@tauri-apps/api/core";
import type { PlannedNotification } from "../core/reminders";
import { isMobile, type PlatformKind } from "./os";

/**
 * iOS/Android: powiadomienia planowane w systemie (działają przy zamkniętej aplikacji).
 * Desktop/web: timery w działającej aplikacji (system desktopowy nie planuje powiadomień z wtyczki).
 */
export class Notifier {
  private timers: ReturnType<typeof setTimeout>[] = [];

  constructor(private readonly platform: PlatformKind) {}

  async ensurePermission(): Promise<boolean> {
    if (!isTauri()) return "Notification" in window && (await Notification.requestPermission()) === "granted";
    const n = await import("@tauri-apps/plugin-notification");
    if (await n.isPermissionGranted()) return true;
    return (await n.requestPermission()) === "granted";
  }

  async replaceAll(planned: PlannedNotification[]): Promise<void> {
    this.timers.forEach(clearTimeout);
    this.timers = [];
    if (isTauri() && isMobile(this.platform)) return this.scheduleMobile(planned);
    for (const p of planned) {
      this.timers.push(setTimeout(() => void this.show(p), p.at.getTime() - Date.now()));
    }
  }

  private async scheduleMobile(planned: PlannedNotification[]): Promise<void> {
    const n = await import("@tauri-apps/plugin-notification");
    // Wszystkie zaplanowane powiadomienia należą do tej aplikacji – po restarcie też je czyścimy.
    await n.cancelAll();
    for (const p of planned) {
      n.sendNotification({ id: p.id, title: p.title, body: p.body, schedule: n.Schedule.at(p.at) });
    }
  }

  private async show(p: PlannedNotification): Promise<void> {
    if (isTauri()) {
      const n = await import("@tauri-apps/plugin-notification");
      n.sendNotification({ title: p.title, body: p.body });
    } else if ("Notification" in window && Notification.permission === "granted") {
      // iOS (aplikacja z ekranu początkowego) pokazuje powiadomienia tylko przez service worker.
      const reg = await navigator.serviceWorker?.getRegistration();
      if (reg) await reg.showNotification(p.title, { body: p.body, icon: "./icon-192.png" });
      else new Notification(p.title, { body: p.body });
    }
  }
}
