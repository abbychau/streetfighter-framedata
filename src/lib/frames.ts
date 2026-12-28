import type { Move } from "./types";

export type Phase = "startup" | "active" | "gap" | "recovery" | "airborne";
export type Segment = { phase: Phase; frames: number };

/** 判定幀 "10-14, 20-23" / "11,14-until landing" -> [[10,14],[20,23]]；null = 直到著地 */
function windows(s: string): [number, number | null][] {
  const out: [number, number | null][] = [];
  for (const m of s.replace(/\[[^\]]*\]/g, "").matchAll(/(\d+)\s*-+\s*(\d+|until landing)|(\d+)/g)) {
    if (m[3]) out.push([+m[3], +m[3]]);
    else out.push([+m[1], m[2] === "until landing" ? null : +m[2]]);
  }
  return out;
}

const OPEN_FRAMES = 8; // 「直到著地」沒有固定長度，以一小段淺色代表

/**
 * 把官網的文字欄位轉換為幀數條。發生 N 代表第 N 幀出現判定，因此前面有 N-1 幀。
 * 資料不足時回傳空陣列。
 */
export function frameSegments(m: Pick<Move, "startupNum" | "active" | "activeDetail" | "recovery">) {
  const segs: Segment[] = [];
  let at = 0;
  let open = false;
  const push = (phase: Phase, frames: number) => {
    if (frames > 0) {
      segs.push({ phase, frames });
      at += frames;
    }
  };

  const wins = windows(m.activeDetail ?? m.active);
  if (wins.length) {
    for (const [from, to] of wins) {
      push(at === 0 ? "startup" : "gap", from - 1 - at);
      if (to === null) {
        push("airborne", OPEN_FRAMES);
        open = true;
      } else push("active", to - at);
    }
  } else if (m.startupNum) {
    push("startup", m.startupNum - 1);
  }

  const total = m.recovery.match(/(\d+) total frames/);
  if (total) push("recovery", +total[1] - at);
  else {
    // "21+12 frame(s) after landing" 須相加；"74*107" 只取第一個
    const rec = m.recovery.match(/\d+(?:\+\d+)*/)?.[0];
    if (rec) push("recovery", rec.split("+").reduce((a, b) => a + +b, 0));
  }
  return { segments: segs, total: at, open };
}

export type Tone = "plus" | "even" | "minus" | "none";

/** 被擋後：單發最快的普通技為 4F，所以 -3 安全、-4 起可以確反。Zangief 的 3F 普通技是連打取消版，不能單獨使出，不影響這條界線 */
export function blockTone(min: number | null): Tone {
  if (min === null) return "none";
  return min > 0 ? "plus" : min >= -3 ? "even" : "minus";
}
export function hitTone(min: number | null): Tone {
  if (min === null) return "none";
  return min > 0 ? "plus" : min === 0 ? "even" : "minus";
}
