// 招式名和備註的中文。引擎和配對一律使用英文原文，這裡的結果只供顯示和搜尋。
//   data/move-names.zh-hant.json  招式名對照（common、tags、各角色）
//   data/notes.zh-hant.json       備註句式對照；數字寫成 #、招式名寫成 @
//                                 譯文以 #、@ 依次代入，次序不同時用 {1}、{@1}
import { readFileSync } from "node:fs";
import path from "node:path";

const read = (f) => JSON.parse(readFileSync(path.resolve(import.meta.dirname, "../data", f), "utf8"));
const NAMES = read("move-names.zh-hant.json");
const NOTES = read("notes.zh-hant.json");

const STRENGTH = { L: "輕", M: "中", H: "重" };
const NORMAL = {
  Standing: "站姿", Crouching: "蹲姿", Jumping: "跳躍", "Neutral Jumping": "垂直跳",
  Light: "輕", Medium: "中", Heavy: "重", Punch: "拳", Kick: "腳",
};
const TAG = /\[[^\]]*\]|\((?:[^()]|\([^()]*\))*\)|（[^）]*）/g;

/** 中文與英文、數字之間留一個空格 */
const spacing = (s) =>
  s
    .replace(/(\p{Script=Han}) +(?=\p{Script=Han})/gu, "$1")
    .replace(/(\p{Script=Han})(?=[A-Za-z0-9])/gu, "$1 ")
    .replace(/([A-Za-z0-9%])(?=\p{Script=Han})/gu, "$1 ")
    .replace(/ +/g, " ")
    .trim();

export const missing = { names: new Set(), notes: new Set() };

function tagZh(slug, tag) {
  if (NAMES.tags[tag]) return NAMES.tags[tag];
  const n = tag.match(/^[(（](Lv)?(\d+)[)）]$/);
  if (n) return n[1] ? `（Lv${n[2]}）` : `（${n[2]}）`;
  missing.names.add(`${slug} 標記 ${tag}`);
  return tag;
}

function baseZh(slug, text) {
  const own = NAMES.characters[slug] ?? {};
  const known = own[text] ?? NAMES.common[text];
  if (known) return known;
  const normal = text.match(/^(Standing|Crouching|Neutral Jumping|Jumping) (Light|Medium|Heavy) (Punch|Kick)$/);
  if (normal) return normal.slice(1).map((w) => NORMAL[w]).join("");
  // "Drive Impact: Shingeki"、"Standing Light Punch: …"、"L Hadoken"、"SA1 Shinku Hadoken"
  const titled = text.match(/^((?:Drive|Standing|Crouching|Jumping) [^:]+): (.+)$/);
  if (titled) return `${baseZh(slug, titled[1])}・${baseZh(slug, titled[2])}`;
  const lead = text.match(/^(SA\d|CA|OD|[LMH]) (.+)$/);
  if (lead) return `${STRENGTH[lead[1]] ?? `${lead[1]} `}${baseZh(slug, lead[2])}`;
  missing.names.add(`${slug} ${text}`);
  return text;
}

export function nameZh(slug, name) {
  const tags = [];
  const text = name.replace(TAG, (t, at) => {
    const front = !name.slice(0, at).replace(TAG, "").trim();
    tags.push([front, tagZh(slug, t)]);
    return " ";
  });
  const clean = text.replace(/\s+/g, " ").replace(/ :/, ":").trim();
  const pick = (front) => tags.filter((t) => t[0] === front).map((t) => t[1]).join("");
  return spacing(pick(true) + baseZh(slug, clean) + pick(false));
}

const matchers = new Map();
/** 找出備註中提到的招式名；較長的名稱優先 */
function matcher(slug) {
  if (!matchers.has(slug)) {
    const names = [...Object.keys(NAMES.characters[slug] ?? {}), ...Object.keys(NAMES.common)].sort((a, b) => b.length - a.length);
    const escaped = names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    matchers.set(slug, new RegExp(`(?<![A-Za-z])(?:${escaped.join("|")})(?![A-Za-z])`, "g"));
  }
  return matchers.get(slug);
}

function lineZh(slug, line) {
  const names = [];
  const numbers = [];
  const key = line
    .replace(matcher(slug), (n) => (names.push(n), "@"))
    .replace(/\d+/g, (n) => (numbers.push(n), "#"));
  const zh = NOTES[key];
  if (zh === undefined) {
    missing.notes.add(`${slug} ${line}`);
    return line;
  }
  // Drive Parry 等系統用語與網站其他地方一致，保留英文
  const own = NAMES.characters[slug] ?? {};
  const name = (n) => own[n] ?? n;
  let i = 0;
  let j = 0;
  return spacing(
    zh
      .replace(/\{(\d)\}/g, (_, n) => numbers[n - 1])
      .replace(/#/g, () => numbers[i++])
      .replace(/\{@(\d)\}/g, (_, n) => name(names[n - 1]))
      .replace(/@/g, () => name(names[j++])),
  );
}

export const notesZh = (slug, notes) => notes.split("\n").map((l) => (l.trim() ? lineZh(slug, l.trim()) : l)).join("\n");
