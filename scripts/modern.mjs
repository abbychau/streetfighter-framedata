// 把官網幀數表 MODERN 分頁的指令配對到經典模式的招式。
// 官網把兩種輸入寫在同一格：「SP 鍵的按法 ( 搓招的按法 )」，傷害也一樣：「560(700)」。

const DIRECTION = /^key-(?!plus$|or$|all$|barrage$)/;
const BUTTON = /^(?:modern_|icon_|key-all$)/;

/** 官網漏列或只寫文字說明的招式。使用另一招的按法，或直接寫明 */
const EXCEPTIONS = [
  // 幀數表沒有列出，官網指令表（COMMAND LIST）寫明是跳躍中 M > M
  ["deejay", /^Party in the Air$/, { command: ["modern_m", "arrow_3", "modern_m"] }],
  // 飛行道具部分沒有獨立列出
  ["deejay", /^OD Air Slasher \(projectile\)$/, { same: /^OD Air Slasher/ }],
  // 幀數表寫成 AUTO+H > AUTO+H，指令表寫明第二下起不用 AUTO
  ["arjun", /^Loose Cannon$/, { command: ["modern_auto", "key-plus", "modern_h", "arrow_3", "modern_h"] }],
  ["arjun", /^Suppression$/, { command: ["modern_auto", "key-plus", "modern_h", "arrow_3", "modern_h", "arrow_3", "modern_h"] }],
  ["arjun", /^Hot Pursuit$/, { command: ["modern_auto", "key-plus", "modern_h", "arrow_3", "modern_h", "arrow_3", "key-r", "key-plus", "modern_h"] }],
  // 幀數表多寫了 AUTO（與 OD 版相同），指令表是 2+SP
  ["jp", /^L Stribog$/, { command: ["key-dl", "key-plus", "modern_sp"] }],
  ["jp", /^M Stribog$/, { command: ["key-d", "key-plus", "modern_sp"] }],
  ["jp", /^H Stribog$/, { command: ["key-dr", "key-plus", "modern_sp"] }],
  // 「按住按鈕並受到攻擊」，按法與蓄力版相同
  ["marisa", /^SA1 Javelin of Marisa\(Physical counter version\)$/, { same: /^SA1 Javelin of Marisa\(Charged\)$/ }],
];

/** 幀數表寫成 AUTO+M > M，但指令表沒有列為目標連段：這是輔助連段的第二下，要一直按住 AUTO */
const ASSIST = {
  guile: ["Recoil Cannon", "Double Shot"],
  marisa: ["Medium Two Hitter"],
  cammy: ["Swing Combination"],
  ed: ["Body Blow Combination"],
  elena: ["Hind Kick(2)"],
};

/** 去掉條件文字和重複標示的強度，並把同一格的多種按法拆開 */
function alternatives(tokens) {
  // 條件可以被「／」圖示拆開，例如 "(During Lynx Song" key-or "Spinning Scythe)"
  const joined = [];
  for (let i = 0; i < tokens.length; i++) {
    if (/^t:\([^()]+$/.test(tokens[i]) && tokens[i + 1] === "key-or" && /^t:[^()]+\)$/.test(tokens[i + 2] ?? "")) {
      joined.push(`${tokens[i]} / ${tokens[(i += 2)].slice(2)}`);
    } else joined.push(tokens[i]);
  }
  const out = [{ main: [], motion: [] }];
  let inside = false;
  for (const [i, t] of joined.entries()) {
    const next = joined[i + 1] ?? "";
    if (t === "key-or" && /^t:\([^()]/.test(next)) out.push({ main: [], motion: [] }); // 「／(條件)」之後是另一種情況的按法
    else if (!t.startsWith("t:")) out.at(-1)[inside ? "motion" : "main"].push(t);
    else {
      const s = t
        .slice(2)
        .replace(/\((?=[^()\s])[^()]*(?:\([^()]*\)[^()]*)?\)/g, "") // 條件
        .replace(/^[LMHD](?![a-z])/, "");
      for (const x of s.match(/Hold|[()/]/g) ?? []) {
        if (x === "(") inside = true;
        else if (x === ")") inside = false;
        else if (x === "/") out.push({ main: [], motion: [] });
        else out.at(-1)[inside ? "motion" : "main"].push("t:Hold");
      }
    }
  }
  return out;
}

/** 統一寫法：不用方向時不寫「5+」，方向（或 AUTO）與按鈕之間一律有「+」 */
function tidy(tokens) {
  const s = ` ${tokens.join(" ")} `
    .replace(/(?<!key-or) key-nutral (?:key-or key-r )?key-plus (?=t:Hold |modern_|key-all )/g, " ")
    .replace(/ key-nutral key-or key-r (?=modern_)/g, " ") // 官網漏寫「+」
    .replace(/ (modern_[lm]) t:Hold (?=modern_)/g, " t:Hold $1 ")
    .replace(/ icon_throw /g, " modern_l modern_m ")
    .replace(/ arrow_3 modern_sp key-barrage /g, " ") // 連按 SP 的後續段數另有獨立的招式
    .trim();
  return s.split(" ").flatMap((t, i, a) => (i && (DIRECTION.test(a[i - 1]) || a[i - 1] === "modern_auto") && (BUTTON.test(t) || t === "t:Hold") ? ["key-plus", t] : [t]));
}

function read(tokens) {
  const inputs = alternatives(tokens)
    .flatMap((x) => [x.main, x.motion])
    .filter((x) => x.length)
    .map(tidy);
  return {
    simple: inputs.find((x) => x.includes("modern_sp")) ?? null,
    motion: inputs.find((x) => !x.includes("modern_sp")) ?? null,
  };
}

/** 共通招式各角色相同：HP+HK -> DI、MP+MK -> DP */
function common(command) {
  const out = command.filter((t) => !/^t:[LMH]$/.test(t));
  for (const [a, b, to] of [["icon_punch_h", "icon_kick_h", "modern_dl"], ["icon_punch_m", "icon_kick_m", "modern_dp"]]) {
    const i = out.indexOf(a);
    if (i >= 0 && out[i + 1] === b) out.splice(i, 2, to);
  }
  return out;
}

const first = (s) => (s.match(/\d+/) ? Number(s.match(/\d+/)[0]) : null);
const isSweep = (m) => m.section === "Normal Moves" && /Crouching Heavy (?:Punch|Kick)/.test(m.name);

/** SP 鍵之後再按方向選擇弱／中／強版，官網只列一次，寫在中版：「SP > 4 / 5 / 6」 */
const PLACEMENT = ["arrow_3", "key-l", "key-or", "key-nutral", "key-or", "key-r"];
const place = (tokens, dir) =>
  tokens && tokens.slice(-6).join() === PLACEMENT.join() ? [...tokens.slice(0, -6), ...(dir ? ["arrow_3", dir] : [])] : tokens;

/**
 * moves 為經典模式的招式，rows 為同一角色在 MODERN 分頁的招式。按 moves 的次序回傳：
 * - { simple, motion, chain, simpleDamage }：完整的圖示指令。simple 為 SP 鍵；chain 為只可在連打中使出；
 *   simpleDamage 為官網寫明的 SP 鍵傷害，只在不是 80% 時才有
 * - false：現代模式沒有這一招
 * - null：官網沒有這個角色的現代模式數據
 */
export function modernInputs(slug, moves, rows) {
  if (!rows?.length) return moves.map(() => null);
  const key = (m) => `${m.section}|${m.name}`;
  const queue = new Map();
  for (const r of rows) queue.set(key(r), [...(queue.get(key(r)) ?? []), r]);
  const found = moves.map((m) => queue.get(key(m))?.shift() ?? null);

  // 蹲姿重攻擊在現代模式是「下前+H」，官網改列為另一個名稱的特殊技
  const spare = [...queue.values()].flat();
  moves.forEach((m, i) => {
    if (found[i] || !isSweep(m)) return;
    const held = m.command.includes("t:Hold");
    const chained = m.name.startsWith("[Chain combo]");
    const at = spare.findIndex(
      (r) => r.command.includes("t:Hold") === held && r.name.startsWith("[Chain combo]") === chained && first(r.damage) === first(m.damage),
    );
    if (at >= 0) found[i] = spare.splice(at, 1)[0];
  });
  for (const r of spare) console.warn(`${slug}：現代模式的「${r.name}」配對不到經典模式的招式`);

  const finish = (m, r, damage) => {
    const start = m.command.findIndex((t) => DIRECTION.test(t) || BUTTON.test(t) || t === "t:Hold");
    const conditions = m.command.slice(0, start).map((t) => t.replace(/\)\s*Hold$/, ")"));
    let { simple, motion } = r;
    // 蓄力版：官網有時漏寫 SP 鍵也要按住
    if (m.command.includes("t:Hold") && simple && !simple.includes("t:Hold")) simple = simple.toSpliced(simple.indexOf("modern_sp"), 0, "t:Hold");
    // OD 版要按兩個攻擊鍵，官網有時只寫一個
    if (/^(?:\[.*\])?OD /.test(m.name) && /^icon_(punch|kick),icon_\1$/.test(m.command.slice(-2).join()) && motion?.at(-1) === "key-all" && motion.at(-2) === "key-plus")
      motion = [...motion, "key-all"];
    if (ASSIST[slug]?.includes(m.name)) motion = [...motion.slice(0, 3), "arrow_3", ...motion.slice(0, 3)];
    // 發動後再按方向選擇落點，兩種輸入都適用
    if (motion && simple && place(motion) !== motion && place(simple) === simple) simple = [...simple, ...PLACEMENT];
    const chain = m.section === "Normal Moves" && !m.command.includes("arrow_3") && !!motion?.includes("arrow_3");
    // 只在連打中出現的普通技只保留最後一下；必須由 AUTO 起手的保留全部
    if (chain && !motion.includes("modern_auto")) motion = motion.slice(motion.lastIndexOf("arrow_3") + 1);
    const full = first(m.damage);
    const given = simple && full ? first(damage) : null;
    return {
      simple: simple && [...conditions, ...simple],
      motion: motion && [...conditions, ...motion],
      chain,
      simpleDamage: given === null || Math.abs(given - full * 0.8) < 1 ? null : given,
    };
  };

  const strength = (m) => m.name.match(/(?:^|[\])] ?|OD |SA\d )([LMH]) /)?.[1];
  const result = moves.map((m, i) => {
    if (!m.command.some((t) => /^icon_/.test(t))) return found[i] ? { simple: null, motion: m.command, chain: false, simpleDamage: null } : false; // 只用方向或只有文字說明，兩種模式相同
    if (m.section === "Common Moves") return { simple: null, motion: common(m.command), chain: false, simpleDamage: null };
    const special = EXCEPTIONS.find(([s, re]) => s === slug && re.test(m.name))?.[2];
    if (special?.command) return finish(m, read(special.command), found[i]?.damage ?? "");
    const at = special ? moves.findIndex((x) => special.same.test(x.name)) : i;
    if (found[at]) {
      const r = read(found[at].command);
      if (!r.simple && !r.motion) throw new Error(`${slug} ${m.name}：看不懂的指令 ${found[at].command.join(" ")}`);
      const placed = strength(m) === "M";
      return finish(m, placed ? { simple: place(r.simple), motion: place(r.motion) } : r, (found[i] ?? found[at]).damage);
    }
    // 弱／強版：由中版按「4」或「6」得出
    const s = strength(m);
    const middle = s && s !== "M" && moves.findIndex((x) => x.section === m.section && x.name === m.name.replace(new RegExp(`(^|\\W)${s} `), "$1M "));
    const r = middle && found[middle] && read(found[middle].command);
    if (r && [r.simple, r.motion].some((x) => x && place(x) !== x)) {
      const dir = s === "L" ? "key-l" : "key-r";
      return finish(m, { simple: place(r.simple, dir), motion: place(r.motion, dir) }, "");
    }
    return false;
  });

  // JP 的三頭神特里格拉夫：弱／強版另列搓招，SP 鍵則同樣以方向選擇
  moves.forEach((m, i) => {
    const s = strength(m);
    if (!result[i] || result[i].simple || !s || s === "M") return;
    const middle = moves.findIndex((x) => x.section === m.section && x.name === m.name.replace(new RegExp(`(^|\\W)${s} `), "$1M "));
    const simple = found[middle] && read(found[middle].command).simple;
    if (simple && place(simple) !== simple) result[i] = finish(m, { simple: place(simple, s === "L" ? "key-l" : "key-r"), motion: read(found[i].command).motion }, "");
  });

  // Dee Jay 的 SA2：第 2 段起官網只列搓招，但第 1 段寫明可以用 SP 鍵起手
  if (slug === "deejay") {
    moves.forEach((m, i) => {
      const n = m.name.match(/^(SA2 (?:Lowkey|Marvelous|Headliner) Sunrise Festival) \((\d)\)$/);
      const start = n && result[moves.findIndex((x) => x.name === n[1])];
      if (!start?.simple || !result[i]) return;
      result[i].simple = n[1].includes("Lowkey")
        ? [...start.simple, ...Array(+n[2] - 1).fill(["arrow_3", "modern_sp"]).flat()]
        : [...start.simple, ...result[i].motion.slice(start.motion.length)];
    });
  }
  return result;
}
