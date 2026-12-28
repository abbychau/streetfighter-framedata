import type { Move, MoveFilter, SortKey } from "./types";

export const EMPTY_FILTER: MoveFilter = {
  q: "",
  modern: false,
  character: null,
  sections: [],
  property: null,
  block: null,
  cancel: false,
  modernMissing: false,
  startupMax: null,
  sort: null,
};

const SORT_VALUE: Record<SortKey, (m: Move) => number | null> = {
  startup: (m) => m.startupNum,
  hit: (m) => m.hitMin,
  block: (m) => m.blockMin,
  damage: (m) => m.damageNum,
};

/** 角色頁和搜尋頁使用同一套條件，全部在瀏覽器內篩選 */
export function filterMoves(moves: Move[], f: MoveFilter): Move[] {
  const words = f.q.toLowerCase().split(/\s+/).filter(Boolean);
  const modern = f.modern && !f.modernMissing; // 現代模式沒有的招式只有經典指令
  const out = moves.filter((m) => {
    if (f.character && m.characterSlug !== f.character) return false;
    if (f.modernMissing && m.modern !== false) return false;
    const hay = `${m.characterName} ${m.characterNameZh ?? ""} ${m.name} ${m.nameZh} ${modern ? m.modernNumpad : m.numpad}`.toLowerCase();
    if (!words.every((w) => hay.includes(w))) return false;
    if (f.sections.length && !f.sections.includes(m.section)) return false;
    if (f.property && !m.properties.includes(f.property)) return false;
    if (f.cancel && !m.cancel) return false;
    if (f.startupMax !== null && (m.startupNum === null || m.startupNum > f.startupMax)) return false;
    if (f.block) {
      if (m.blockMin === null) return false;
      if (f.block === "plus" && m.blockMin <= 0) return false;
      if (f.block === "safe" && m.blockMin < -3) return false;
      if (f.block === "unsafe" && m.blockMin > -4) return false;
    }
    return true;
  });
  if (!f.sort) return out;
  const value = SORT_VALUE[f.sort.key];
  const sign = f.sort.dir === "asc" ? 1 : -1;
  return out.sort((a, b) => {
    const x = value(a);
    const y = value(b);
    if (x === null || y === null) return Number(x === null) - Number(y === null); // 沒有數值的排在最後
    return (x - y) * sign;
  });
}
