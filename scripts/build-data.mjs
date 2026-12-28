// data/raw/*.json + data/*.zh-hant.json -> data/frames.json（網站直接讀取的檔案，結構見 src/lib/types.ts）
// 可重複執行，每次都會重新產生整個檔案。
import { readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { modernInputs } from "./modern.mjs";
import { missing, nameZh, notesZh } from "./zh.mjs";

const root = path.resolve(import.meta.dirname, "..");
const raw = JSON.parse(readFileSync(path.join(root, "data/raw/frame-data.json"), "utf8"));

// 官網的 frame data 沒有中文角色名，因此另外維護；重新抽取數據不會影響這個檔案
const namesZh = JSON.parse(readFileSync(path.join(root, "data/character-names.zh-hant.json"), "utf8"));

// 官網 MODERN 分頁的指令和傷害；其餘數據與經典模式相同
const modernRaw = JSON.parse(readFileSync(path.join(root, "data/raw/frame-data-modern.json"), "utf8"));
// 攻擊距離與命中推開距離（官網沒有）；鍵為數字指令
const { characters: reach, adjust: pushAdjust } = JSON.parse(readFileSync(path.join(root, "data/raw/attack-range.supercombo.json"), "utf8"));

const DIRECTIONS = {
  "key-d": "2", "key-dr": "3", "key-r": "6", "key-l": "4", "key-dl": "1",
  "key-u": "8", "key-ul": "7", "key-ur": "9", "key-nutral": "5", "key-circle": "360",
  "key-lc": "[4]", "key-dc": "[2]", "key-rc": "[6]",
};
const BUTTONS = {
  icon_punch_l: "LP", icon_punch_m: "MP", icon_punch_h: "HP", icon_punch: "P",
  icon_kick_l: "LK", icon_kick_m: "MK", icon_kick_h: "HK", icon_kick: "K",
  modern_l: "L", modern_m: "M", modern_h: "H", modern_sp: "SP", modern_auto: "AUTO", modern_dl: "DI", modern_dp: "DP", "key-all": "攻",
};

/** 圖示 token -> 數字鍵盤記法，例如 236HP、[4]6P、j.HK */
function numpad(tokens) {
  let out = "";
  let prevButton = false;
  for (const [i, t] of tokens.entries()) {
    if (t in DIRECTIONS) out += DIRECTIONS[t];
    else if (t in BUTTONS) out += (/^modern_[lmh]$|^modern_sp$/.test(tokens[i - 1]) ? "+" : "") + BUTTONS[t];
    else if (t === "key-plus") out += tokens[i - 1] === "modern_auto" ? "+" : "";
    else if (t === "arrow_3") out += " > ";
    else if (t === "key-or") out += "/";
    else if (t.startsWith("t:")) {
      const s = t.slice(2);
      // 官網在按鈕圖示後面會再寫一次 L / M / H
      if (!(prevButton && /^[LMH]$/.test(s))) {
        out += s === "(During a jump)" ? "j." : ` ${s} `;
      }
    } else throw new Error(`Unknown command token: ${t}`);
    prevButton = t in BUTTONS;
  }
  return out.replace(/\s+/g, " ").replace(/\( /g, "(").replace(/ \)/g, ")").trim();
}

/** 字串內最小的數字；"D"、"" 等沒有數字的值為 null */
function lowest(s) {
  const n = (s.match(/-?\d+/g) ?? []).map(Number);
  return n.length ? Math.min(...n) : null;
}
/** "5" -> 5；"8+4" -> 12；"15*" -> 15 */
function sum(s) {
  const n = (s.match(/\d+/g) ?? []).map(Number);
  return n.length ? n.reduce((a, b) => a + b, 0) : null;
}
const first = (s) => (s.match(/\d+/) ? Number(s.match(/\d+/)[0]) : null);
/** 官網把逐段屬性直接相連（"MidHigh"），拆開為 "Mid, High" */
const properties = (s) => s.replace(/(High|Mid|Low)(?=High|Mid|Low)/g, "$1, ");

// 原文欄位依官網保留文字；*Num / *Min 是供排序和篩選用的數值
let id = 0;
const characters = raw.characters.map((c) => {
  if (!(c.slug in namesZh)) console.warn(`${c.slug}：data/character-names.zh-hant.json 未有中文名`);
  const modernMoves = modernInputs(c.slug, c.moves, modernRaw.characters.find((x) => x.slug === c.slug)?.moves);
  const input = (command) => command && { command, numpad: numpad(command) };

  const moves = c.moves.map((m, mi) => {
    // false = 現代模式沒有此招，null = 官網沒有資料
    const modern = modernMoves[mi];
    const inputs = modern && { simple: input(modern.simple), motion: input(modern.motion), chain: modern.chain, simpleDamage: modern.simpleDamage };
    const classic = numpad(m.command);
    // 距離只適用於地面普通技
    const range = /^(Normal|Unique)/.test(m.section) ? reach[c.slug]?.[classic] : undefined;
    const adjusted = /^(Normal|Unique)/.test(m.section) ? pushAdjust[c.slug]?.[classic] : undefined;
    return {
      id: ++id,
      reach: range?.[0] ?? null,
      push: adjusted ?? range?.[1] ?? null,
      section: m.section,
      name: m.name,
      nameZh: nameZh(c.slug, m.name),
      command: m.command,
      numpad: classic,
      modern: inputs,
      modernNumpad: inputs ? [inputs.simple?.numpad, inputs.motion?.numpad].filter(Boolean).join(" ") : "",
      startup: m.startup,
      startupNum: sum(m.startup),
      active: m.active,
      activeDetail: m.details?.active ?? null,
      recovery: m.recovery,
      onHit: m.onHit,
      hitMin: lowest(m.onHit),
      onBlock: m.onBlock,
      blockMin: lowest(m.onBlock),
      cancel: m.cancel,
      damage: m.damage,
      damageNum: first(m.damage),
      scaling: m.scaling,
      driveGainHit: m.driveGainHit,
      driveLoseBlock: m.driveLoseBlock,
      driveLosePunish: m.driveLosePunish,
      saGain: m.saGain,
      properties: properties(m.properties),
      notes: m.notes,
      notesZh: notesZh(c.slug, m.notes),
    };
  });
  return {
    slug: c.slug,
    name: (c.name || c.slug).toUpperCase(),
    nameZh: namesZh[c.slug] ?? null, // 沒有中文名的角色（JP）為 null
    vitality: c.vitality,
    sourceUrl: c.sourceUrl,
    moves,
  };
});

// 每招一行，更新數據後容易比較差異；先寫入暫存檔，避免網站讀到未完成的內容
const lines = characters.map(({ moves, ...c }) => {
  const head = JSON.stringify(c).slice(0, -1);
  return `${head},"moves":[${moves.map((m) => `\n${JSON.stringify(m)}`).join(",")}\n]}`;
});
const file = path.join(root, "data/frames.json");
writeFileSync(`${file}.tmp`, `{"scrapedAt":${JSON.stringify(raw.scrapedAt)},"characters":[\n${lines.join(",\n")}\n]}\n`);
renameSync(`${file}.tmp`, file);

for (const [kind, list] of [["招式名", missing.names], ["備註", missing.notes]])
  if (list.size) console.warn(`沒有中文的${kind}（${list.size}）：\n  ${[...list].join("\n  ")}`);
const all = characters.flatMap((c) => c.moves);
console.log(`現代模式：${all.filter((m) => m.modern).length} 招有指令，${all.filter((m) => m.modern === false).length} 招不能使用`);
console.log(`data/frames.json: ${characters.length} characters, ${all.length} moves (scraped ${raw.scrapedAt})`);
