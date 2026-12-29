/** Treści e-maili. Nie ma w nich zadań ani żadnych danych poza tym, co potrzebne do decyzji. */
export interface Letter { to: string; subject: string; text: string }
/** Wysyłka: dostawcę wybiera konfiguracja, więc da się go zmienić bez wdrożenia (SAFE-20). */
export type Send = (letter: Letter) => Promise<void>;

const foot = "\n\nTo wiadomość automatyczna z Todo.";
const where = (name: string, country: string) => `Urządzenie: ${name}\nKraj: ${country}`;
export const letters = {
  code: (to: string, code: string, name: string, country: string): Letter => ({ to, subject: `${code} to Twój kod do Todo`, text: `Kod logowania: ${code}\n\nJest ważny 10 minut i działa raz. Nie podawaj go nikomu, my też o niego nie zapytamy.\n\n${where(name, country)}\n\nJeśli to nie Ty, zignoruj tę wiadomość.${foot}` }),
  device: (to: string, name: string, country: string, login: string): Letter => ({ to, subject: "Nowe urządzenie na koncie Todo", text: `Ktoś zalogował się na nowym urządzeniu.\n\n${where(name, country)}\n\nJeśli to nie Ty, wyloguj wszystkie urządzenia: Ustawienia, Urządzenia. Zaloguj się na ${login}${foot}` }),
  change: (to: string, what: string, login: string): Letter => ({ to, subject: "Zmiana zabezpieczeń konta Todo", text: `${what}\n\nJeśli to nie Ty, zaloguj się na ${login} i wyloguj wszystkie urządzenia: Ustawienia, Urządzenia.${foot}` }),
  reset: (to: string, hours: number, login: string): Letter => ({ to, subject: "Ktoś odzyskuje konto Todo", text: `Dostęp bez drugiego składnika będzie możliwy za ${hours} godz.\n\nJeśli to Ty, nic nie rób. Jeśli nie, zatrzymaj to na dowolnym zalogowanym urządzeniu: Ustawienia, Zabezpieczenia. Logowanie: ${login}${foot}` }),
  newEmail: (to: string, code: string): Letter => ({ to, subject: `${code} to kod zmiany adresu w Todo`, text: `Kod: ${code}\n\nWpisz go w Todo, żeby używać tego adresu do logowania. Jest ważny 10 minut.${foot}` }),
  oldEmail: (to: string, link: string): Letter => ({ to, subject: "Zmieniono adres e-mail konta Todo", text: `Ten adres nie służy już do logowania do Todo.\n\nJeśli to nie Ty, cofnij zmianę w ciągu 7 dni: ${link}${foot}` }),
};
