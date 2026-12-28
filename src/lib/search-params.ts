import {
  BLOCK_FILTERS,
  PROPERTY_FILTERS,
  SECTIONS,
  SORT_KEYS,
  type MoveFilter,
} from "./types";

/** 搜尋條件 <-> 網址參數；不認識的值當作沒有設定 */
export function toParams(f: MoveFilter) {
  const p = new URLSearchParams();
  if (f.q.trim()) p.set("q", f.q.trim());
  if (f.modern && f.q.trim()) p.set("mode", "modern"); // 模式只影響指令的搜尋
  if (f.character) p.set("character", f.character);
  f.sections.forEach((s) => p.append("section", s));
  if (f.property) p.set("property", f.property);
  if (f.block) p.set("block", f.block);
  if (f.cancel) p.set("cancel", "1");
  if (f.modernMissing) p.set("modernMissing", "1");
  if (f.startupMax !== null) p.set("startupMax", String(f.startupMax));
  if (f.sort) {
    p.set("sort", f.sort.key);
    p.set("dir", f.sort.dir);
  }
  return p;
}

const oneOf = <T extends string>(v: string | null, allowed: readonly T[]) => allowed.find((x) => x === v) ?? null;

export function fromParams(p: URLSearchParams): MoveFilter {
  const startup = Number(p.get("startupMax"));
  const key = oneOf(p.get("sort"), SORT_KEYS);
  return {
    q: (p.get("q") ?? "").slice(0, 100),
    modern: p.get("mode") === "modern",
    character: p.get("character") || null,
    sections: p.getAll("section").filter((s) => oneOf(s, SECTIONS)),
    property: oneOf(p.get("property"), PROPERTY_FILTERS),
    block: oneOf(p.get("block"), BLOCK_FILTERS),
    cancel: p.get("cancel") === "1",
    modernMissing: p.get("modernMissing") === "1",
    startupMax: Number.isInteger(startup) && startup > 0 ? startup : null,
    sort: key ? { key, dir: oneOf(p.get("dir"), ["asc", "desc"]) ?? "asc" } : null,
  };
}
