import { describe, expect, it } from "vitest";
import { tasksIn, toggleTask } from "../src/core/document";
import { mergeText } from "../src/core/merge";
import { todayView } from "../src/core/views";

describe("wydajność", () => {
  const lines = ["# Duża lista"];
  for (let i = 0; i < 5000; i++) lines.push(`- [ ] Zadanie numer ${i} #tag ⏫ 📅 2026-12-${String((i % 28) + 1).padStart(2, "0")}`);
  const content = lines.join("\n") + "\n";

  it("5000 zadań: parsowanie, widok Dziś i odhaczenie w ułamku sekundy", () => {
    const t0 = performance.now();
    const refs = tasksIn({ path: "todo/duza.md", content });
    todayView(refs, "2026-12-15");
    toggleTask(content, refs[2500]!, "2026-12-16");
    expect(refs.length).toBe(5000);
    expect(performance.now() - t0).toBeLessThan(500);
  });

  it("scalanie dużych plików", () => {
    const local = content.replace("Zadanie numer 10 ", "Zadanie numer 10 zmienione ");
    const remote = content.replace("Zadanie numer 4000 ", "Zadanie numer 4000 zdalne ");
    const t0 = performance.now();
    const out = mergeText(content, local, remote);
    expect(out.content).toContain("numer 10 zmienione");
    expect(out.content).toContain("numer 4000 zdalne");
    expect(performance.now() - t0).toBeLessThan(1000);
  });
});
