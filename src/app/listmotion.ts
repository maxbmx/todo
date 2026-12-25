import { tick } from "svelte";
import { motion } from "./motion";

/**
 * GEN-14: ruch przy dodaniu i zniknięciu zadania. Nowe pojawia się płynnie, znikające gaśnie w miejscu,
 * a wszystko obok (zadania, nagłówki sekcji, przyciski „Dodaj…” – atrybut data-flip) dojeżdża na nowe miejsce.
 * Wywołują to tylko akcje w aplikacji – nie wczytanie, zmiana listy ani zmiana pliku z zewnątrz.
 */
const ROWS = "main [data-tid]";
const keyOf = (el: HTMLElement) => el.dataset.tid ?? el.dataset.flip ?? "";
const visible = (r: DOMRect) => r.height > 0 && r.bottom > 0 && r.top < window.innerHeight;

/** Zmiana widoku: gasnące kopie z poprzedniego znikają od razu. */
export const stopLeaving = (): void => {
  if (typeof document !== "undefined") document.querySelectorAll("[data-leaving]").forEach((e) => e.remove());
};

export function withMotion(change: () => void): void {
  const { ms, ease } = typeof document === "undefined" || !document.querySelector("main") ? { ms: 0, ease: "" } : motion();
  if (!ms) return change();
  const all = () => [...document.querySelectorAll<HTMLElement>(`${ROWS}, main [data-flip]`)];
  const before = new Map(all().map((el) => [keyOf(el), { el, r: el.getBoundingClientRect(), row: !!el.dataset.tid }]));
  // Bez kopii znika wykonane, które już zgasło (S-05), i przeciągane, które leży pod kursorem (S-07).
  const ghosts = new Map([...before].filter(([, b]) => b.row && visible(b.r) && !b.el.classList.contains("fading") && b.el.dataset.dragged !== "true").map(([k, b]) => [k, b.el.cloneNode(true) as HTMLElement]));
  change();
  void tick().then(() => {
    const now = new Set<string>();
    for (const el of all()) {
      const k = keyOf(el);
      now.add(k);
      const b = before.get(k);
      const a = el.getBoundingClientRect();
      if (!visible(a) && !(b && visible(b.r))) continue;
      if (!b) {
        if (el.dataset.tid) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms, easing: ease });
        continue;
      }
      const dx = b.r.left - a.left;
      const dy = b.r.top - a.top;
      if (b.r.height && (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5)) el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { duration: ms, easing: ease });
    }
    for (const [k, ghost] of ghosts) {
      if (now.has(k)) continue;
      const b = before.get(k)!;
      // Kopia nie jest zadaniem: bez identyfikatorów, ról i zdarzeń, w tym samym miejscu na ekranie.
      ghost.removeAttribute("data-tid");
      for (const a of ["role", "tabindex", "aria-label"]) ghost.removeAttribute(a);
      ghost.setAttribute("aria-hidden", "true");
      ghost.inert = true;
      ghost.classList.add("leaving");
      ghost.classList.remove("sel");
      Object.assign(ghost.style, { position: "fixed", left: `${b.r.left}px`, top: `${b.r.top}px`, width: `${b.r.width}px`, margin: "0", pointerEvents: "none" });
      // Obok oryginału, żeby zachować style wiersza albo karty.
      const host = document.createElement("div");
      host.className = b.el.parentElement?.className ?? "";
      host.setAttribute("data-leaving", "");
      host.append(ghost);
      document.querySelector("main")?.append(host);
      const done = () => host.remove();
      ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, easing: ease, fill: "forwards" }).finished.then(done, done);
    }
  });
}
