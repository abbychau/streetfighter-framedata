import { juggleOf, type JuggleData } from "./juggle";
import { inputOf, lastButtons, segments, type Control, type MoveInput } from "./modern";
import type { CommandInput, Move } from "./types";

/**
 * 連招引擎：只用官方幀數表推算地面連段，不依賴 React 或伺服器。
 *
 * 記號：硬直差 = 命中幀；受創幀 = 命中後對手不能行動的幀數。
 * - 目押：下一招發生 <= 命中幀
 * - 取消：下一招發生 <= 受創幀（命中後立即取消）
 * - 目押的按鍵與上一招的派生技相同時，出來的是派生技，因此不算目押
 *   （M 之後按 AUTO+M 等同按 M；AUTO+M 之後按 M 則不會變成派生技，除非官網寫明，例如 Sagat 的 AUTO+M > H）
 * - 距離：目押每次命中都會推開對手，累計後超出下一招的攻擊距離就接不上；Drive Rush 會重新貼身
 * 官方沒有公佈浮空（juggle）數據，所以倒地後只接受取消欄位和派生技明文容許的招式，
 * 以及 juggle.ts 收錄、有實戰連段可以核對的崩倒和回彈追擊。
 */

export type RouteKind = "link" | "cancel" | "rapid" | "drc" | "follow" | "manual";
export type HitState = "normal" | "counter" | "punish";

export type Step = {
  move: Move;
  /** 起始招式沒有連接方式 */
  kind: RouteKind | null;
  /** 由 Drive Rush 使出，命中幀 +4 */
  boosted: boolean;
  /** 剩餘的寬裕幀數；null = 無法計算 */
  spare: number | null;
  /** false = 官方數據不足以確認，需要實測 */
  sure: boolean;
  /** 未確認的原因是攻擊距離可能不夠 */
  far: boolean;
  /** 已用掉電刃煉氣的儲存；官網寫明最多只能持有 1 個 */
  spent: boolean;
  /** 命中後與對手的估計距離；0 = 貼身 */
  gap: number;
  drive: number;
  sa: number;
  /** 架勢類動作（沒有傷害）沿用上一招的受創幀 */
  stun: number | null;
  /** 對手已被打上空中或倒地，之後的命中幀不再適用 */
  air: boolean;
  /** 正在進行已收錄的回彈追擊 */
  juggle: boolean;
};

export type ComboOptions = {
  hit: HitState;
  /** 以 Parry Drive Rush 起手（1 格） */
  rush: boolean;
  /** 體力 25% 以下，可用 CA */
  ca: boolean;
  /** 包含需要特殊狀態（電刃、酒級等）的招式 */
  state: boolean;
  /** 起始招式的發生上限，用於確反；null = 不限 */
  startupMax: number | null;
  /** 不放幀：目押只用餘 0 幀的（可以預輸入），不用需要放幀的 */
  noDelay: boolean;
};

export type ComboTotals = { damage: number; drive: number; sa: number; hits: number[] };

const HIT_BONUS: Record<HitState, number> = { normal: 0, counter: 2, punish: 4 };
export const DRIVE_RUSH_BONUS = 4;
const DRC_FRAMES = 9; // 取消後第 10 幀起可以出招
const DRC_COST = 3;
const OD_COST = 2;

/** 只要 Drive 還有剩，不論多少都可以用任何 Drive 招式；不足的部分不用補，用完便進入 Burnout */
export const canSpend = (used: number, cost: number, have: number) => cost === 0 || used < have;
/** 用完所有 Drive */
export const burnsOut = (used: number, have: number) => used > 0 && used >= have;
/** 官網沒有跳躍攻擊的命中幀；以社群實測的最低值估算 */
const JUMP_HIT = { light: 4, other: 8 };
/** 現代模式的一鍵必殺（SP 鍵）傷害，官網註明為 80% */
const SHORTCUT_PERCENT = 80;
/** 倒地後以超必殺取消時，太慢的版本（如蓄力）接不上 */
const LAUNCH_CANCEL_MAX = 20;

/**
 * 距離估算。攻擊距離與輕攻擊的推開距離來自 SuperCombo Wiki；中、重攻擊沒有數據，按以下結果反推：
 * - 隆 Drive Rush HP, MP 之後，LP（1.01）和 LK（1.30）都接不上（遊戲內實測；MP 的目標連段第二段也是 LK，容易看錯）
 * - 隆 HP 之後 4HP（0.88）、Guile MP, MP 之後 2MP（1.22）接得上（實戰連段）
 * - 隆 6HP, MP > DRC 2MP, 2HP > DRC 6HK, MP 每一段都接得上（遊戲內實測）
 * - 個別招式會向前移動，推開較少，例如隆 6HP, 2MP 之後 LK 接得上；有實戰佐證的寫在數據檔的 adjust
 */
const PUSH = { light: 0.35, medium: 0.53, heavy: 0.73 };
/** 貼身時雙方身體已佔的距離 */
const BODY = 0.1;
/** 差距在這個範圍內不能肯定 */
const REACH_MARGIN = 0.04;

// ---------------------------------------------------------------- 招式資料解讀

type Info = {
  move: Move;
  input: MoveInput;
  /** 去掉強度、OD 和狀態標記後的名稱 */
  base: string;
  od: boolean;
  superLevel: 0 | 1 | 2 | 3;
  ca: boolean;
  jump: boolean;
  near: boolean;
  state: boolean;
  rapidVersion: boolean;
  rapid: boolean;
  charge: boolean;
  throw: boolean;
  unusable: boolean;
  /** "(During X)" / "(After X)" 的 X */
  during: string[];
  /** 沒有指令（官網寫「-」或留空）：由前一段自動接續，或不是由玩家使出 */
  auto: boolean;
  /** 目標連段：上一段的指令 */
  parentKey: string | null;
  key: string;
  damage: number;
  launch: boolean;
  hitMin: number | null;
  hitMax: number | null;
  /** 命中幀換算為受創幀時要加上的幀數 */
  lag: number | null;
  startup: number | null;
  starter: number;
  combo: number;
  immediate: number;
  /** 即時補正只在必殺技取消時適用 */
  immediateFromSpecial: boolean;
  minScale: number;
  extra: JuggleData;
};

const baseName = (s: string) =>
  s
    .replace(/[（(\[][^\])）]*[\])）]/g, " ")
    .replace(/\b(OD|Overdrive|[LMH](?= )|SA\d|CA)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

const norm = (s: string) => s.toLowerCase().replace(/overdrive /g, "od ").replace(/[-\s]+/g, " ");

function sumRecovery(s: string) {
  const n = s.match(/\d+(?:\+\d+)*/)?.[0];
  return n ? n.split("+").reduce((a, b) => a + +b, 0) : null;
}

function lagOf(m: Move): number | null {
  if (m.startupNum === null) return null;
  const total = m.recovery.match(/(\d+) total frames/);
  if (total) return +total[1] - m.startupNum;
  const rec = sumRecovery(m.recovery);
  const wins = [...(m.activeDetail ?? m.active).matchAll(/(\d+)(?:\s*-\s*(\d+))?/g)];
  const last = wins.at(-1);
  if (rec === null || !last) return null;
  return +(last[2] ?? last[1]) - +last[1] + rec;
}

const percent = (s: string, kind: string) => {
  const m = s.match(new RegExp(`${kind} scaling (\\d+)%|(\\d+)% ${kind} scaling`, "i"));
  return m ? +(m[1] ?? m[2]) : 0;
};

function readMove(m: Move, input: MoveInput): Info {
  // 條件可以被「／」符號拆開，例如 "(During Prowler Stance" key-or "Low Rush)"
  const conds = m.command
    .filter((t) => t === "key-or" || (t.startsWith("t:") && !/^t:[LMH]$/.test(t)))
    .map((t) => (t === "key-or" ? " / " : t.slice(2)))
    .join(" ")
    .replace(/\s+/g, " ");
  const during = [...conds.matchAll(/\((?:During|After)(?: an?| the)? ([^()]*(?:\([^()]*\))?[^()]*)\)?/g)]
    .flatMap((x) => {
      const od = /^(OD|Overdrive) /.test(x[1]);
      return x[1].split(" / ").map((y, n) => (od && n ? `OD ${y.trim()}` : y.trim()));
    })
    .filter((x) => !/^(?:neutral |forward |neutral or forward )*jump$|^held|knockdown|Drive Parry|activation/i.test(x))
    .map((x) => x.replace(/ connects$/, ""));
  const cut = m.command.lastIndexOf("arrow_3");
  const bare = (c: string[]) => c.filter((t) => !/^t:\(/.test(t)).join(" ");
  const level = m.name.match(/\bSA([123])\b/)?.[1];
  const ca = /\bCA\b/.test(m.name) || conds.includes("25% vitality");
  const auto = m.command.every((t) => t === "t:-");
  const superLevel = (m.section !== "Super Arts" ? 0 : ca ? 3 : +(level ?? 0)) as Info["superLevel"];
  const jump = /jump/i.test(conds) || (m.section === "Normal Moves" && /\bJumping\b/i.test(m.name)) || m.numpad.startsWith("j.");
  const nums = [...m.onHit.matchAll(/-?\d+/g)].map((x) => +x[0]);
  const extra = juggleOf(m);
  const immediate = m.scaling.split("\n").find((l) => /immediate/i.test(l)) ?? "";

  return {
    move: m,
    input: auto ? { ...input, command: ["t:自動"], numpad: "自動" } : input,
    base: baseName(m.name),
    od: /\bOD\b|Overdrive/.test(m.name),
    superLevel,
    ca,
    jump,
    near: conds.includes("near opponent") || conds.includes("close to"),
    state:
      /^\[(?!Quick Dash)/.test(m.name) ||
      /Drink level|\d(?: or more)? Sun Crests?|at least \d|air current|is active|Activates/i.test(conds),
    rapidVersion: input.chain || /rapid cancel version/i.test(m.name),
    rapid: /can be rapid cancel/i.test(m.notes),
    charge: m.command.some((t) => /^key-(l|d|r)c$/.test(t)),
    throw: /Throw/.test(m.properties),
    unusable:
      /blocking or|knockdown recovery|Take an attack|back-turned|Block Direction|special-cancelable|Automatically|During a Drive Parry/i.test(
        conds,
      ) || /Failed version|counter version|self-detonation|\(Dud\)/i.test(m.name),
    during,
    auto,
    parentKey: cut > 0 ? bare(m.command.slice(0, cut)) : null,
    key: bare(m.command),
    damage: m.damageNum ?? 0,
    launch: m.onHit.trim() === "D" && extra.crumple === undefined,
    hitMin: extra.crumple !== undefined ? extra.crumple : jump && m.hitMin === null ? (/Light/.test(m.name) ? JUMP_HIT.light : JUMP_HIT.other) : m.hitMin,
    hitMax: extra.crumple !== undefined ? extra.crumple : nums.length ? Math.max(...nums) : m.hitMin,
    lag: lagOf(m),
    startup: m.startupNum,
    starter: percent(m.scaling, "Starter"),
    combo: percent(m.scaling, "Combo"),
    immediate: percent(immediate, "Immediate"),
    immediateFromSpecial: immediate.trim().startsWith("*") && superLevel === 3,
    minScale: superLevel ? 20 + superLevel * 10 : 0,
    extra,
  };
}

// ---------------------------------------------------------------- 按鍵衝突

/** 指令的最後一段：方向（可有多個選擇）與按鈕 */
function lastPress(command: string[]) {
  const seg = lastButtons(command).filter((t) => !t.startsWith("t:") && t !== "key-plus" && t !== "key-nutral");
  const at = seg.findIndex((t) => /^(?:icon_|modern_|key-all)/.test(t));
  const dirs = at < 0 ? seg : seg.slice(0, at);
  const all = at < 0 ? [] : seg.slice(at).filter((t) => t !== "key-or");
  // 按住 AUTO 再按 L／M／H，對派生技來說仍是同一個鍵；AUTO+SP 則是 OD 版，不可以略去
  const buttons = all.some((t) => /^modern_[lmh]$/.test(t)) ? all.filter((t) => t !== "modern_auto") : all;
  return {
    held: all.length > buttons.length,
    dirs: dirs.join(" ").split("key-or").map((d) => d.trim()),
    buttons: buttons.sort(),
  };
}

type Press = ReturnType<typeof lastPress>;

/** 只在 AUTO 起手的連打中出現的普通技（例如 AUTO+L > L）：上一招必須就是前一段的按法 */
function chainsFrom(prev: string[], next: string[]) {
  const [before, ...rest] = segments(next);
  if (!rest.length) return true;
  const press = (c: string[]) => JSON.stringify(lastPress(c));
  return rest.length === 1 && press(before) === press(prev);
}

/** 按鈕是否相同；P／K／攻等不分強度的指令會與任何強度衝突 */
function sameButtons(x: Press, y: Press) {
  const same = (p: string, q: string) => p === q || p === "key-all" || q === "key-all" || p.startsWith(`${q}_`) || q.startsWith(`${p}_`);
  return x.buttons.length > 0 && x.buttons.length === y.buttons.length && x.buttons.every((p, i) => same(p, y.buttons[i]));
}

/** 上一招有派生技 child 時，按 next 會否變成派生技；"maybe" = 只差前後方向，沒有資料可以確認 */
function clash(child: string[], next: string[]): "yes" | "maybe" | "no" {
  const x = lastPress(child);
  const y = lastPress(next);
  if (!sameButtons(x, y)) return "no";
  // 輔助連段（AUTO+M > AUTO+M）要一直按住 AUTO；下一招沒有 AUTO 就不會變成它的後續
  if (x.held && !y.held) return "no";
  if (x.dirs.some((d) => y.dirs.includes(d))) return "yes";
  return x.dirs.includes("") && y.dirs.every((d) => d === "key-l" || d === "key-r") ? "maybe" : "no";
}

// ---------------------------------------------------------------- 引擎

export type ComboEngine = ReturnType<typeof createEngine>;

export function createEngine(moves: Move[], control: Control) {
  // 該操作模式不能使出（或沒有資料）的招式完全不參與計算
  const infos = moves.flatMap((m) => {
    const input = inputOf(m, control);
    return input ? [readMove(m, input)] : [];
  });
  const byId = new Map(infos.map((i) => [i.move.id, i]));
  const info = (m: Move) => byId.get(m.id)!;

  const isCharged = (i: Info) => /\(Charged\)/i.test(i.move.name);
  /** 派生技 -> 上一段；目標連段看指令，"(During X)" 看名稱 */
  const parents = new Map<number, Set<number>>();
  for (const c of infos) {
    const set = new Set<number>();
    if (c.parentKey) {
      const same = infos.filter((p) => p !== c && p.jump === c.jump && !p.unusable);
      const exact = same.filter((p) => p.key === c.parentKey);
      // "214P > 6P" 適用於 214LP / 214MP / 214HP
      const any = (k: string) => k.replace(/icon_(punch|kick)_[lmh] t:[LMH]/g, "icon_$1");
      for (const p of exact.length ? exact : same.filter((p) => any(p.key) === c.parentKey)) set.add(p.move.id);
    }
    for (const d of c.during) {
      const wantOd = /\bOD\b|Overdrive/.test(d);
      const strength = d.match(/^([LMH]) /)?.[1];
      const full = norm(d);
      const direct = infos.filter((p) => p !== c && norm(p.move.name) === full);
      const loose = infos.filter(
        (p) => p !== c && p.base === baseName(d) && (!strength || p.move.name.includes(`${strength} `)),
      );
      const same = loose.filter((p) => p.od === wantOd);
      const found = direct.length ? direct : same.length ? same : loose;
      // 前一段有「蓄力版」時，蓄力版的派生只接蓄力版，例如 Cammy 的 Razor's Edge Slicer(Charged)
      const charged = infos.filter((p) => p !== c && isCharged(p) && found.some((f) => f.base === p.base));
      for (const p of isCharged(c) && charged.length ? charged : found) set.add(p.move.id);
    }
    if (c.auto) {
      // "L Alon(2)" 接在 "L Alon(1)" 之後
      const plain = (s: string) => s.replace(/^(?:\[[^\]]*\])+/, "").trim();
      const before = plain(c.move.name).replace(/\((\d+)\)$/, (_, n) => `(${n - 1})`);
      for (const p of infos) if (p !== c && plain(p.move.name) === before && before !== plain(c.move.name)) set.add(p.move.id);
      if (!set.size) c.unusable = true;
    }
    if (c.parentKey || c.during.length || c.auto) parents.set(c.move.id, set);
  }
  const children = new Map<number, Info[]>();
  for (const [child, ps] of parents)
    for (const p of ps) children.set(p, [...(children.get(p) ?? []), byId.get(child)!]);

  const isFollowUp = (i: Info) => parents.has(i.move.id);
  const isStance = (i: Info) => i.damage === 0 && children.has(i.move.id);
  const free = infos.filter((i) => !isFollowUp(i) && !i.unusable && i.move.section !== "Common Moves");
  const grounded = free.filter((i) => !i.jump && !i.throw && !i.near && i.startup !== null && i.damage > 0);
  const isNormal = (i: Info) => i.move.section === "Normal Moves" || i.move.section === "Unique Attacks";
  /** 普通技命中後推開的距離；跳躍攻擊落地後貼身，必殺技沒有數據，不計算 */
  const pushOf = (i: Info) => {
    if (!isNormal(i) || i.jump || i.damage === 0) return 0;
    if (i.move.push !== null) return i.move.push;
    const { buttons } = lastPress(i.move.command);
    if (buttons.some((t) => /_l$/.test(t))) return PUSH.light;
    return buttons.some((t) => /_h$/.test(t)) ? PUSH.heavy : PUSH.medium;
  };

  /** 備註指名可以取消的招式；only = 除此之外都不可以 */
  const named = new Map<number, { ids: Set<number>; only: boolean }>();
  for (const i of infos) {
    if (!i.move.cancel.includes("*")) continue;
    const ids = new Set<number>();
    let only = false;
    for (const line of i.move.notes.split("\n")) {
      if (!/cancel|transition/i.test(line) || /misses/.test(line)) continue;
      if (/only be cancel+ed (?:into|with|by)|only transition/i.test(line) && !/on hit\.?$|Super Art on hit/i.test(line)) only = true;
      if (/only be cancel+ed (?:into|with|by) (?!a Super|Super Art)/i.test(line)) only = true;
      // 先配對較長的名稱，避免 "Aerial Tatsumaki…" 同時配對到 "Tatsumaki…"
      let text = norm(line);
      const names = [...new Set(infos.filter((t) => t !== i && t.base.length > 3).map((t) => norm(t.base)))];
      for (const name of names.sort((x, y) => y.length - x.length)) {
        const at = text.indexOf(name);
        if (at < 0) continue;
        const before = text.slice(0, at);
        const side = text.slice(at + name.length).match(/^ ?\((\w+)\)/)?.[1];
        text = text.replaceAll(name, "|");
        for (const t of infos) {
          if (t === i || norm(t.base) !== name || isFollowUp(t)) continue;
          if (/boosted $/.test(before) && !t.move.name.startsWith("[Boosted]")) continue;
          if (/\bod $/.test(before) && !t.od) continue;
          if (side && !norm(t.move.name).includes(`(${side})`)) continue;
          ids.add(t.move.id);
        }
      }
    }
    named.set(i.move.id, { ids, only });
  }

  /** 備註寫明的派生時間，例如 "Can transition to X from frames 32 - 35" */
  function transitionFrame(parent: Info, child: Info): number | null {
    let generic: number | null = null;
    for (const line of parent.move.notes.split("\n")) {
      if (!/transition|branch|cancel/i.test(line)) continue;
      const text = norm(line);
      const at = text.indexOf(norm(child.base));
      const from = (s: string) => s.match(/(?:from|on|between) (?:the )?frames? (\d+)|from the (\d+)/);
      if (at >= 0) {
        const hit = from(text.slice(at));
        if (hit) return +(hit[1] ?? hit[2]);
      } else if (/branch|following|other|any follow/i.test(line)) {
        const all = [...text.matchAll(/(?:from|on|between) (?:the )?(?:frames? )?(\d+)/g)];
        if (all.length) generic = +all.at(-1)![1];
      }
    }
    return generic;
  }

  function canStart(m: Move, o: ComboOptions) {
    const i = byId.get(m.id);
    if (!i || (o.startupMax !== null && (i.startup === null || i.startup > o.startupMax || i.jump))) return false;
    if (i.damage <= 0 || i.unusable || i.rapidVersion || i.parentKey) return false;
    if (m.section === "Common Moves") return m.name.startsWith("Drive Impact");
    const ps = parents.get(m.id);
    return !ps || (ps.size > 0 && [...ps].every((p) => byId.get(p)!.damage === 0));
  }

  function start(m: Move, o: ComboOptions): Step {
    const i = info(m);
    const boosted = o.rush && isNormal(i) && !i.jump && !isFollowUp(i);
    const drive = m.section === "Common Moves" ? 1 : (i.od ? OD_COST : 0) + (boosted ? 1 : 0);
    return { move: m, kind: null, boosted, spare: null, sure: true, far: false, spent: isDenjin(m), gap: pushOf(i), drive, sa: i.superLevel, stun: null, air: i.launch, juggle: !!i.extra.bounce };
  }

  /** 命中後對手的有利幀與受創幀 */
  function advantage(step: Step, o: ComboOptions) {
    const i = info(step.move);
    const bonus = (step.boosted ? DRIVE_RUSH_BONUS : 0) + (step.kind === null && !i.superLevel ? HIT_BONUS[o.hit] : 0);
    const add = (n: number | null) => (n === null ? null : n + bonus);
    const min = add(i.hitMin);
    const max = add(i.hitMax);
    const stun = (n: number | null) => (n === null || i.lag === null ? null : n + i.lag);
    return { min, max, stunMin: stun(min), stunMax: stun(max) };
  }

  /** 從最後一招可以接的所有路線；manual = 附帶需要自行確認的浮空追擊 */
  function routes(last: Step, o: ComboOptions, manual = false): Step[] {
    const a = info(last.move);
    const launched = last.air;
    const out: Step[] = [];
    const allowed = (t: Info) => (o.ca || !t.ca) && (o.state || !t.state || a.state) && !(last.spent && isDenjin(t.move));
    const push = (t: Info, kind: RouteKind, spare: number | null, sure: boolean, extra: Partial<Step> = {}) => {
      out.push({
        move: t.move,
        kind,
        boosted: false,
        spare,
        sure,
        far: false,
        spent: last.spent || isDenjin(t.move),
        // 目押、連打和派生由目前的距離繼續推開；Drive Rush 會重新貼身
        gap: isNormal(t) && kind !== "drc" && a.damage > 0 ? Math.round((last.gap + pushOf(t)) * 1000) / 1000 : pushOf(t),
        drive: t.od ? OD_COST : 0,
        sa: t.superLevel,
        stun: null,
        air: launched || t.launch,
        juggle: launched ? last.juggle : !!t.extra.bounce,
        ...extra,
      });
    };
    /** need 幀內要命中；min/max 為對手不能行動的幀數 */
    const tryRoute = (t: Info, kind: RouteKind, need: number, min: number | null, max: number | null, extra?: Partial<Step>, sure = true) => {
      // 跳躍攻擊的命中幀是估算值，不能判斷要不要放幀
      if (kind === "link" && o.noDelay && !a.jump && need !== min) return;
      if (min !== null && need <= min) push(t, kind, min - need, sure, extra);
      else if (max !== null && need <= max) push(t, kind, null, false, extra);
    };

    const free0 = (parent: Info, t: Info): Partial<Step> => ({
      drive: t.od && !parent.od ? OD_COST : 0,
      sa: parent.superLevel ? 0 : t.superLevel,
    });

    // 架勢（例如 Quick Dash）：只可以接它的派生技，時間由上一招的受創幀計算
    if (a.damage === 0) {
      for (const t of children.get(a.move.id) ?? []) {
        if (t.damage <= 0 || t.startup === null || t.throw || t.unusable || !allowed(t)) continue;
        const from = transitionFrame(a, t);
        if (from === null || last.stun === null) push(t, "follow", null, false, free0(a, t));
        else tryRoute(t, "follow", from - 1 + t.startup, last.stun, last.stun, free0(a, t));
      }
      return out;
    }

    const adv = advantage(last, o);

    // 派生技與目標連段
    for (const t of children.get(a.move.id) ?? []) {
      if (t.damage <= 0 || t.unusable || !allowed(t)) continue;
      const cost = free0(a, t);
      if (t.auto) push(t, "follow", null, true, cost);
      else if (a.superLevel || launched) push(t, "follow", null, !!t.parentKey || launched || t.startup === null, cost);
      else if (t.startup === null) push(t, "follow", null, false, cost);
      else if (t.throw) push(t, "follow", null, false, cost);
      else if (t.parentKey) {
        if (adv.stunMin !== null && t.startup <= adv.stunMin) push(t, "follow", adv.stunMin - t.startup, true, cost);
        else push(t, "follow", null, false, cost);
      } else {
        const from = transitionFrame(a, t);
        if (from === null || adv.stunMin === null || a.startup === null) push(t, "follow", null, false, cost);
        else tryRoute(t, "follow", from - 1 + t.startup - a.startup, adv.stunMin, adv.stunMax, cost);
      }
    }

    // 取消
    const cancel = a.move.cancel;
    const rule = named.get(a.move.id);
    const special = /C/.test(cancel) && !rule?.only;
    const superFrom = rule?.only && !/SA/.test(cancel) ? 9 : /C/.test(cancel) ? 1 : /SA3/.test(cancel) ? 3 : /SA2/.test(cancel) ? 2 : /SA/.test(cancel) ? 1 : 9;
    for (const t of free) {
      const byName = rule?.ids.has(t.move.id) ?? false;
      const viaSuper = t.superLevel >= superFrom && t.superLevel > 0;
      const viaSpecial = special && (t.move.section === "Special Moves" || (isStance(t) && t.move.section === "Unique Attacks"));
      if (!viaSuper && !viaSpecial && !byName) continue;
      if (t.throw || t.near || t.rapidVersion || !allowed(t)) continue;
      if (t.jump !== a.jump && !byName) continue;
      if (isStance(t)) {
        // 倒地後的架勢派生屬於浮空追擊，不能計算
        push(t, "cancel", null, !launched && adv.stunMin !== null && !byName, { stun: launched ? null : adv.stunMin });
        continue;
      }
      if (t.startup === null || t.damage <= 0) continue;
      // 崩倒或回彈的時間足夠蓄力，但要自行控制放開按鈕的時機，所以不算「不放幀」
      if (a.extra.chargedSuper === t.move.name && (last.juggle || !launched)) {
        if (!o.noDelay) push(t, "cancel", null, true, { air: true });
        continue;
      }
      const chargeLost = t.charge && last.boosted; // 前衝後未必來得及重新蓄力
      if (launched) {
        const listed = last.juggle ? a.extra.cancels : undefined;
        if (t.superLevel ? t.startup <= LAUNCH_CANCEL_MAX : true)
          push(t, "cancel", null, (listed ? listed.includes(t.move.name) : t.superLevel > 0 || byName) && !chargeLost);
      } else if (adv.stunMin === null || a.jump) push(t, "cancel", null, false);
      else tryRoute(t, "cancel", t.startup, adv.stunMin, adv.stunMax, undefined, !chargeLost);
    }

    // 接着按的鍵如果與派生技（例如目標連段的下一段）相同，出來的會是派生技，不能當作目押或連打。
    // 現代模式按住 AUTO 連按同一個鍵則會變成輔助連段。
    const assist = (i: Info) => i.input.command.includes("modern_auto");
    const clashes = (t: Info) =>
      (children.get(a.move.id) ?? []).filter((c) => !c.unusable && allowed(c)).map((c) => clash(c.input.command, t.input.command));
    const taken = (t: Info) =>
      clashes(t).includes("yes") || (assist(a) && assist(t) && clash(a.input.command, t.input.command) === "yes");
    const clear = (t: Info) => a.jump || !clashes(t).includes("maybe");

    if (!launched) {
      // 連打取消：同名的連打取消版會取代一般版本
      if (a.rapid) {
        const targets = infos.filter(
          (t) => t.rapid && !t.jump && !t.unusable && allowed(t) && !isFollowUp(t) && (!t.input.chain || chainsFrom(a.input.command, t.input.command)),
        );
        // 現代模式同一個鍵在連打中會變成另一招，例如 Lily 的 L 是站姿輕腳，但 L > L 的第二下是站姿輕拳
        const press = (t: Info) => JSON.stringify(lastPress(t.input.command));
        for (const t of targets) {
          if (!t.rapidVersion && targets.some((v) => v.rapidVersion && v.key === t.key)) continue;
          if (!t.input.chain && targets.some((v) => v.input.chain && press(v) === press(t))) continue;
          if (t.startup !== null && !taken(t)) tryRoute(t, "rapid", t.startup, adv.stunMin, adv.stunMax, undefined, clear(t));
        }
      }
      // Drive Rush 取消：只限可以取消必殺技的地面普通技與特殊技
      if (special && isNormal(a) && !a.jump) {
        for (const t of grounded)
          if (isNormal(t) && !t.rapidVersion && allowed(t))
            tryRoute(t, "drc", DRC_FRAMES + t.startup!, adv.stunMin, adv.stunMax, { boosted: true, drive: DRC_COST });
      }
      // 目押：連打取消版不能單獨使出，所以不能目押
      for (const t of grounded) {
        if (t.rapidVersion || !allowed(t) || taken(t)) continue;
        // 正數 = 攻擊距離多出多少；沒有數據時不判斷
        const room = t.move.reach === null || last.gap === 0 ? 1 : t.move.reach - last.gap - BODY;
        if (room < -REACH_MARGIN) continue;
        const far = room < REACH_MARGIN;
        tryRoute(t, "link", t.startup!, adv.min, adv.max, { far }, clear(t) && !far && !(t.charge && last.boosted));
      }
    }

    // 回彈追擊：要等對手落到合適的高度才出招，所以不算「不放幀」
    if (last.juggle && a.extra.bounce && !o.noDelay)
      for (const t of free) if (a.extra.bounce.links.includes(t.move.name) && allowed(t)) push(t, "manual", null, true);

    // 同一招可能同時有目押與取消，兩者都保留；補上需要自行判斷的浮空追擊
    if (manual && launched) {
      const have = new Set(out.map((r) => r.move.id));
      for (const t of free)
        if (t.damage > 0 && !t.throw && !t.rapidVersion && !have.has(t.move.id) && allowed(t) && !taken(t)) {
          // 已確認的回彈追擊只是被「不放幀」隱藏，不應列為未確認
          if (last.juggle && a.extra.bounce?.links.includes(t.move.name)) continue;
          push(t, "manual", null, false);
        }
    }
    return out;
  }

  /** 逐招累計傷害。scale 為下一招的補正，rush 為連段途中用過 Drive Rush */
  type Scale = { next: number; rush: boolean };
  const SCALE0: Scale = { next: 100, rush: false };

  function applyHit(step: Step, prev: Step | null, s: Scale, o: ComboOptions): [number, Scale] {
    const i = info(step.move);
    const base = step.juggle && step.kind === "manual" ? (i.extra.damage ?? i.damage) : i.damage;
    const rush = s.rush || step.kind === "drc";
    if (i.damage === 0) return [0, { ...s, rush }];
    if (step.kind === null) {
      // 官網直接寫明 SP 鍵傷害的招式，例如 Zangief 的 SA1
      const given = i.input.simpleDamage;
      let damage = given ?? i.damage;
      if (o.hit !== "normal" && !i.superLevel) {
        const fixed = o.hit === "punish" && i.throw && step.move.notes.match(/(?:Deals|Damage set to|Does) (\d{3,5})/i);
        damage = fixed ? +fixed[1] : Math.floor(damage * 1.2);
      }
      if (i.input.simple && given === null) damage = Math.floor((damage * SHORTCUT_PERCENT) / 100);
      return [damage, { next: 100 - i.starter, rush }];
    }
    const fromSpecial = !!prev && info(prev.move).move.section === "Special Moves" && step.kind === "cancel";
    const immediate = i.immediate && (!i.immediateFromSpecial || fromSpecial) ? i.immediate : 0;
    let rate = Math.max(10, s.next - immediate);
    if (rush) rate = Math.floor((rate * 85) / 100);
    if (i.input.simple && i.input.simpleDamage !== i.damage) rate = (rate * SHORTCUT_PERCENT) / 100;
    rate = Math.max(rate, i.minScale); // 超必殺的最低保證傷害不受一鍵輸入影響
    const drop = (s.next === 100 ? 20 : 10) + Math.max(0, i.combo - 10);
    return [Math.floor((base * rate) / 100), { next: Math.max(10, s.next - drop), rush }];
  }

  function totals(steps: Step[], o: ComboOptions): ComboTotals {
    let s = SCALE0;
    const t: ComboTotals = { damage: 0, drive: 0, sa: 0, hits: [] };
    steps.forEach((step, n) => {
      const [d, next] = applyHit(step, steps[n - 1] ?? null, s, o);
      s = next;
      t.hits.push(d);
      t.damage += d;
      t.drive += step.drive;
      t.sa += step.sa;
    });
    return t;
  }

  /**
   * 自動找出每種氣槽花費下傷害最高的連段。
   * 推開距離是估算，所以另外限制同一段接近後最多 3 招普通技、同一招最多 2 次，
   * 同一必殺技最多 1 次，避免得出打不到的連段。
   */
  function best(prefix: Step[], o: ComboOptions, limit: { drive: number; sa: number }): { steps: Step[]; totals: ComboTotals }[] {
    type Node = {
      step: Step;
      prev: Node | null;
      scale: Scale;
      damage: number;
      drive: number;
      sa: number;
      run: number[]; // 上次接近後用過的普通技
    };
    const extend = (n: Node | null, step: Step): Node => {
      const [d, scale] = applyHit(step, n?.step ?? null, n?.scale ?? SCALE0, o);
      const i = info(step.move);
      const fresh = !n || step.kind === "drc";
      const run = isNormal(i) && !i.jump && i.damage > 0 ? [...(fresh ? [] : n.run), step.move.id] : fresh ? [] : n.run;
      return {
        step,
        prev: n,
        scale,
        damage: (n?.damage ?? 0) + d,
        drive: (n?.drive ?? 0) + step.drive,
        sa: (n?.sa ?? 0) + step.sa,
        run,
      };
    };

    let layer: Node[] = prefix.length
      ? [prefix.reduce<Node | null>((n, s) => extend(n, s), null)!]
      : infos
          .filter((i) => canStart(i.move, o) && !i.jump && !i.throw && (o.ca || !i.ca) && (o.state || !i.state) && i.move.section !== "Common Moves")
          .map((i) => extend(null, start(i.move, o)));
    const uses = (n: Node | null, id: number) => {
      for (; n; n = n.prev) if (n.step.move.id === id) return true;
      return false;
    };
    const within = (n: Node) => canSpend(n.drive - n.step.drive, n.step.drive, limit.drive) && n.sa <= limit.sa;
    /** 用完之後，欠多少都是同一個結果 */
    const usedDrive = (n: Node) => Math.min(n.drive, limit.drive);
    layer = layer.filter(within);

    const bestBy = new Map<string, Node>();
    const cache = new Map<string, Step[]>();
    const next = (s: Step) => {
      const k = `${s.move.id}|${s.boosted}|${s.kind === null}|${s.stun}|${s.air}|${s.gap}|${s.spent}|${s.juggle}`;
      let r = cache.get(k);
      if (!r) cache.set(k, (r = routes(s, o).filter((x) => x.sure)));
      return r;
    };
    const minLength = prefix.length ? prefix.length + 1 : 2;

    for (let depth = prefix.length || 1; layer.length && depth < 20; depth++) {
      for (const n of layer) {
        if (depth < minLength || info(n.step.move).damage === 0) continue;
        const k = `${usedDrive(n)}|${n.sa}`;
        const cur = bestBy.get(k);
        if (!cur || n.damage > cur.damage) bestBy.set(k, n);
      }
      const seen = new Map<string, Node>();
      for (const n of layer) {
        for (const step of next(n.step)) {
          const m = extend(n, step);
          if (!within(m)) continue;
          if (!isNormal(info(step.move)) && uses(n, step.move.id)) continue;
          if (m.run.length > 3 || (step.kind !== "follow" && m.run.filter((x) => x === step.move.id).length > 2)) continue;
          const k = [step.move.id, step.boosted, step.stun, step.gap, step.spent, usedDrive(m), m.sa, step.air, step.juggle, m.scale.next, m.scale.rush, m.run.join()].join("|");
          const old = seen.get(k);
          if (!old || m.damage > old.damage) seen.set(k, m);
        }
      }
      // run 令狀態數增加，只保留最有希望的部分以控制時間
      layer = [...seen.values()];
      if (layer.length > 20000) layer = layer.sort((a, b) => b.damage - a.damage).slice(0, 20000);
    }

    // 花費較多但傷害沒有提高的路線沒有意義
    const list = [...bestBy.values()].filter(
      (n) => ![...bestBy.values()].some((x) => x !== n && usedDrive(x) <= usedDrive(n) && x.sa <= n.sa && x.damage >= n.damage),
    );
    return list
      .sort((a, b) => b.damage - a.damage)
      .map((n) => {
        const steps: Step[] = [];
        for (let x: Node | null = n; x; x = x.prev) steps.unshift(x.step);
        return { steps, totals: totals(steps, o) };
      });
  }

  /** 可複製的文字記譜，例如 "MP, 2MP(1F) > 236HK"；(1F) = 目押餘 1 幀 */
  function notation(steps: Step[], o: ComboOptions) {
    const prefix = { normal: "", counter: "CH ", punish: "PC " }[o.hit];
    return steps.map((s) => (s.kind === null ? prefix + (s.boosted ? "PDR " : "") : noSlack(s) ? " > " : KIND_SIGN[s.kind]) + label(s) + (s.kind === "link" && s.spare ? `(${s.spare}F)` : "")).join("");
  }

  /** 單一招式的簡短指令；目標連段只顯示最後一段，派生技起手則連同架勢指令 */
  function label(s: Step) {
    const strip = (t: string) => t.replace(/\([^()]*(?:\([^()]*\))?[^()]*\)\s*/g, "").trim();
    const full = strip(info(s.move).input.numpad);
    if (s.kind === "follow" || s.kind === "rapid") return full.split(" > ").at(-1) || baseTitle(s.move.name);
    const parent = s.kind === null ? [...(parents.get(s.move.id) ?? [])][0] : undefined;
    return parent === undefined ? full : `${strip(byId.get(parent)!.input.numpad)} ~ ${full}`;
  }

  /** 連段中顯示的按法；目標連段的後續只顯示最後一段 */
  function input(s: Step): CommandInput & { simple: boolean } {
    const { command, numpad, simple } = info(s.move).input;
    const cut = s.kind === "follow" || s.kind === "rapid" ? command.lastIndexOf("arrow_3") + 1 : 0;
    return { command: command.slice(cut), numpad: cut ? numpad.split(" > ").at(-1)! : numpad, simple };
  }

  return { canStart, start, routes, totals, best, notation, input, has: (m: Move) => byId.has(m.id), hasState: infos.some((i) => i.state) };
}

/** 餘 0 幀的目押：可以預輸入，不用放幀，畫面和文字都以「>」表示 */
export const noSlack = (s: Step) => s.kind === "link" && s.spare === 0;

/** 需要電刃煉氣儲存的版本，使出後儲存用完 */
const isDenjin = (m: Move) => m.name.startsWith("[Denjin Charge]");
const baseTitle = (s: string) => s.replace(/^SA\d /, "");
const KIND_SIGN: Record<RouteKind, string> = {
  link: ", ",
  cancel: " > ",
  rapid: " ~ ",
  follow: " ~ ",
  drc: " > DRC ",
  manual: ", ",
};

