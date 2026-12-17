/** Błędy synchronizacji wspólne dla wszystkich źródeł. */
export class ConflictError extends Error {}
/** Zły token, brak uprawnień albo brak repozytorium – wymaga działania użytkownika. */
export class AuthError extends Error {}
/** Chwilowy problem po stronie serwera (limit zapytań, 5xx) – ponowić później. */
export class TransientError extends Error {}
