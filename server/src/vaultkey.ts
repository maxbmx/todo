/**
 * Szyfrowanie danych w spoczynku (SAFE-02): treść szyfruje klucz konta, a klucz konta – klucz główny spoza bazy.
 * MASTER_KEY to jeden albo kilka kluczy po przecinku: pierwszy szyfruje, pozostałe tylko odczytują, więc klucz da się wymienić bez przerwy.
 */
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { Buffer } from "node:buffer";

const keys = (master: string): Buffer[] => master.split(",").map((k) => Buffer.from(k.trim(), "base64url")).filter((k) => k.length === 32);

function lock(key: Buffer, plain: Buffer, owner: string): Buffer {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key, iv);
  c.setAAD(Buffer.from(owner));
  return Buffer.concat([iv, c.update(plain), c.final(), c.getAuthTag()]);
}
function unlock(key: Buffer, data: Buffer, owner: string): Buffer {
  const d = createDecipheriv("aes-256-gcm", key, data.subarray(0, 12));
  d.setAAD(Buffer.from(owner));
  d.setAuthTag(data.subarray(-16));
  return Buffer.concat([d.update(data.subarray(12, -16)), d.final()]);
}

export class AccountKey {
  private constructor(private key: Buffer, readonly wrapped: Uint8Array, readonly renewed: boolean) {}
  static create(master: string): AccountKey {
    const key = randomBytes(32);
    return new AccountKey(key, lock(first(master), key, "account-key"), true);
  }
  /** `renewed`: klucz był pod starym kluczem głównym i trzeba zapisać go ponownie. */
  static open(master: string, wrapped: Uint8Array): AccountKey {
    for (const [i, m] of keys(master).entries()) {
      try {
        const key = unlock(m, Buffer.from(wrapped), "account-key");
        return i ? new AccountKey(key, lock(first(master), key, "account-key"), true) : new AccountKey(key, wrapped, false);
      } catch { /* następny klucz */ }
    }
    throw new Error("klucz główny nie pasuje do konta");
  }
  /** `where` wiąże szyfrogram z miejscem w bazie, więc wiersza nie da się podstawić gdzie indziej. */
  seal = (text: string, where: string): Uint8Array => lock(this.key, Buffer.from(text), where);
  open = (data: ArrayBuffer | Uint8Array, where: string): string => unlock(this.key, Buffer.from(data as Uint8Array), where).toString("utf8");
}
function first(master: string): Buffer {
  const k = keys(master)[0];
  if (!k) throw new Error("brak klucza głównego");
  return k;
}
