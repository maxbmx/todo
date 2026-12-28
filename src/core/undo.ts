/** ⌘Z przy włączonej synchronizacji (SYNC-16): zmiana odwrotna, która omija wszystko, co ktoś zmienił później. */
import type { Files } from "./align";
import { deriveOps, type Op } from "./change";

export const inverseOps = (before: Files, after: Files): Op[] => deriveOps(after, before);
