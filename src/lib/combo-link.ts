import { canSpend, type ComboEngine, type ComboOptions, type RouteKind, type Step } from "./combo";
import type { Control } from "./modern";
import type { Move } from "./types";

/**
 * 把連段寫成短字串，用於網址（分享、重新整理後保留）和收藏。
 * 格式：設定~招式序號+接法，例如 "p.6.3.0.0.mk~8-24c-51c"
 * 設定的第 5 欄以前是目押難度，現在固定為 0；讀取舊連結時略過
 */

export type ComboSettings = ComboOptions & {
  driveMax: number;
  saMax: number;
  /** 顯示官方數據未能確認的接法 */
  unsure: boolean;
};

export const DEFAULT_SETTINGS: ComboSettings = {
  hit: "normal",
  rush: false,
  ca: false,
  state: false,
  startupMax: null,
  noDelay: false,
  unsure: false,
  driveMax: 6,
  saMax: 3,
};

const KIND: Record<RouteKind, string> = { link: "l", cancel: "c", rapid: "r", drc: "d", follow: "f", manual: "m" };
const HIT = { n: "normal", c: "counter", p: "punish" } as const;

export type SharedCombo = { settings: ComboSettings; control: Control; steps: { index: number; kind: RouteKind | null }[] };

export function encodeCombo(moves: Move[], steps: Step[], s: ComboSettings, c: Control) {
  const flags = [
    [s.rush, "r"], [s.ca, "a"], [s.state, "s"], [s.unsure, "u"], [c.modern, "m"], [c.shortcut, "k"], [s.noDelay, "d"],
  ].flatMap(([on, letter]) => (on ? [letter] : []));
  const head = [s.hit[0], s.driveMax, s.saMax, s.startupMax ?? 0, 0, flags.join("")].join(".");
  return `${head}~${steps.map((x) => moves.findIndex((m) => m.id === x.move.id) + (x.kind ? KIND[x.kind] : "")).join("-")}`;
}

export function decodeCombo(text: string): SharedCombo | null {
  const m = text.match(/^([ncp])\.([0-6])\.([0-3])\.(\d{1,2})\.\d\.([rasumkd]*)~(\d+(?:-\d+[lcrdfm]){0,30})$/);
  if (!m) return null;
  const on = (letter: string) => m[5].includes(letter);
  return {
    settings: {
      hit: HIT[m[1] as keyof typeof HIT],
      driveMax: +m[2],
      saMax: +m[3],
      startupMax: +m[4] || null,
      noDelay: on("d"),
      rush: on("r"),
      ca: on("a"),
      state: on("s"),
      unsure: on("u"),
    },
    control: { modern: on("m"), shortcut: on("k") },
    steps: m[6].split("-").map((x) => ({
      index: parseInt(x),
      kind: (Object.entries(KIND).find(([, letter]) => letter === x.at(-1))?.[0] as RouteKind | undefined) ?? null,
    })),
  };
}

/** 逐招重新核對，保留在目前條件下仍然成立的部分 */
export function replay(
  engine: ComboEngine,
  list: { move: Move | undefined; kind: RouteKind | null }[],
  s: ComboSettings,
): Step[] {
  const first = list[0]?.move;
  if (!first || !engine.canStart(first, s)) return [];
  const out = [engine.start(first, s)];
  for (const { move, kind } of list.slice(1)) {
    const next = engine.routes(out[out.length - 1], s, true).find((r) => r.move.id === move?.id && r.kind === kind && (r.sure || s.unsure));
    if (!next) break;
    out.push(next);
  }
  let drive = 0;
  let sa = 0;
  const end = out.findIndex((step, n) => {
    const ok = canSpend(drive, step.drive, s.driveMax) && sa + step.sa <= s.saMax;
    drive += step.drive;
    sa += step.sa;
    return n > 0 && !ok;
  });
  return end < 0 ? out : out.slice(0, end);
}

/** localStorage 內的設定可能是舊版本或損壞的，只接受型別相符的欄位 */
export function readSettings(text: string | null): ComboSettings {
  const out: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  try {
    const saved = JSON.parse(text ?? "{}") as Record<string, unknown>;
    for (const [k, v] of Object.entries(DEFAULT_SETTINGS))
      if (typeof saved?.[k] === typeof v || (k === "startupMax" && typeof saved?.[k] === "number")) out[k] = saved[k];
    if (!Object.values(HIT).includes(out.hit as never)) out.hit = DEFAULT_SETTINGS.hit;
  } catch {
    // 損壞的設定當作沒有設定
  }
  return out as ComboSettings;
}
