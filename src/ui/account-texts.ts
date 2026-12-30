/** Teksty logowania i konta w jednym miejscu. */
export const REASONS: Record<string, string> = {
  offline: "Nie ma połączenia z Todo. Sprawdź internet i spróbuj ponownie.",
  session: "Sesja wygasła. Zaloguj się ponownie.",
  flow: "To logowanie wygasło. Wróć do Todo i zacznij jeszcze raz.",
  human: "Nie udało się sprawdzić, że to nie robot. Odśwież stronę albo użyj klucza dostępu.",
  wait: "Za dużo prób. Spróbuj ponownie za godzinę albo użyj klucza dostępu.",
  tries: "Ten kod już nie działa. Wyślij nowy.",
  factor: "Ten kod się nie zgadza albo był już użyty.",
  key: "Nie udało się użyć klucza dostępu. Spróbuj ponownie albo wybierz inny sposób.",
  email: "Sprawdź adres e-mail.",
  "last-factor": "To Twój ostatni drugi składnik. Najpierw dodaj inny.",
  request: "Coś poszło nie tak. Spróbuj ponownie.",
};
const tries = (n: number) => (n === 1 ? "Została 1 próba." : n >= 2 && n <= 4 ? `Zostały ${n} próby.` : `Zostało ${n} prób.`);
/** Komunikat dla błędu z serwera albo z przeglądarki. */
export function reasonText(e: unknown): string {
  const { reason, left, name } = (e ?? {}) as { reason?: string; left?: number; name?: string };
  if (reason === "code") return left ? `Ten kod się nie zgadza. ${tries(left)}` : REASONS.tries!;
  if (name === "NotAllowedError" || name === "AbortError") return "Klucz dostępu nie został użyty.";
  if (name === "InvalidStateError") return "To urządzenie ma już klucz dostępu do tego konta.";
  return REASONS[reason ?? ""] ?? (name?.endsWith("Error") && !reason ? REASONS.key! : REASONS.request!);
}

export const changes = (n: number): string => (n === 1 ? "1 zmiana" : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? `${n} zmiany` : `${n} zmian`);
export const waiting = (n: number): string => `${changes(n)} ${n === 1 ? "czeka" : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? "czekają" : "czeka"} na wysłanie`;
const LIMITS: Record<string, string> = {
  "file-size": "Lista jest za duża (najwyżej 1 MB).",
  "file-count": "Za dużo list (najwyżej 1000).",
  "account-size": "Konto jest pełne (najwyżej 10 MB).",
  "change-size": "Za dużo zmian naraz. Podziel je na mniejsze.",
};
export const limitText = (reason: string): string => LIMITS[reason] ?? "Serwer nie przyjął tej zmiany.";

/** „przed chwilą”, „5 min temu”, „dziś 14:05”, „29 grudnia”. */
export function when(at: number, now = Date.now()): string {
  if (!at) return "jeszcze nie";
  const min = Math.floor((now - at) / 60_000);
  if (min < 1) return "przed chwilą";
  if (min < 60) return `${min} min temu`;
  const d = new Date(at);
  if (d.toDateString() === new Date(now).toDateString()) return `dziś ${d.toLocaleTimeString("pl", { hour: "2-digit", minute: "2-digit" })}`;
  return d.toLocaleDateString("pl", { day: "numeric", month: "long" });
}
export function country(code: string): string {
  try {
    return code ? (new Intl.DisplayNames("pl", { type: "region" }).of(code) ?? "") : "";
  } catch {
    return "";
  }
}
