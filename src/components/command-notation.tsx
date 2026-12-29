"use client";

import { Fragment } from "react";
import { cn } from "cn";
import { commandText, inputText } from "@/lib/labels";
import type { CommandInput, Move } from "@/lib/types";
import { useLanguage } from "./language";

// 箭嘴向右為 0°，順時針
const ANGLE: Record<string, number> = {
  "key-r": 0, "key-dr": 45, "key-d": 90, "key-dl": 135, "key-l": 180, "key-ul": 225, "key-u": 270, "key-ur": 315,
  "key-rc": 0, "key-dc": 90, "key-lc": 180,
};
const BUTTON: Record<string, [string, string]> = {
  icon_punch_l: ["LP", "bg-sky-600"], icon_punch_m: ["MP", "bg-amber-600"], icon_punch_h: ["HP", "bg-rose-600"],
  icon_kick_l: ["LK", "bg-sky-600"], icon_kick_m: ["MK", "bg-amber-600"], icon_kick_h: ["HK", "bg-rose-600"],
  icon_punch: ["P", "bg-slate-600"], icon_kick: ["K", "bg-slate-600"],
  modern_l: ["L", "bg-sky-600"], modern_m: ["M", "bg-amber-600"], modern_h: ["H", "bg-rose-600"],
  modern_sp: ["SP", "bg-violet-600"], modern_auto: ["AUTO", "bg-emerald-700"],
  modern_dl: ["DI", "bg-slate-600"], modern_dp: ["DP", "bg-slate-600"], "key-all": ["攻", "bg-slate-600"],
};

/** 需要按住蓄力的方向以黃底顯示，例如 [4]6 的 4、[2]8 的 2 */
function Arrow({ token }: { token: string }) {
  const charge = /-(l|d|r)c$/.test(token);
  return (
    <svg
      viewBox="0 0 16 16"
      className={cn("size-4 shrink-0", charge && "rounded-xs bg-yellow-400 text-black")}
      style={{ transform: `rotate(${ANGLE[token]}deg)` }}
    >
      <path d="M2 6.2h6V2.6L14.2 8 8 13.4V9.8H2z" fill="currentColor" />
    </svg>
  );
}

function Token({ token, prev }: { token: string; prev?: string }) {
  const { locale } = useLanguage();
  if (token in ANGLE) return <Arrow token={token} />;
  if (token in BUTTON) {
    const [label, color] = BUTTON[token];
    return (
      <span
        className={cn(
          "inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] leading-none font-semibold text-white",
          color,
        )}
      >
        {inputText(label, locale)}
      </span>
    );
  }
  if (token === "key-plus") return <span className="text-muted-foreground">+</span>;
  if (token === "key-or") return <span className="text-muted-foreground">/</span>;
  if (token === "arrow_3") return <span className="text-muted-foreground">›</span>;
  if (token === "key-nutral") return <span className="text-xs font-semibold">N</span>;
  if (token === "key-circle")
    return (
      <svg viewBox="0 0 16 16" className="size-4 shrink-0">
        <path d="M8 2.5A5.5 5.5 0 1 0 13.5 8" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M7.5 0 12 2.6 7.5 5.4z" fill="currentColor" />
      </svg>
    );
  const text = token.slice(2);
  if (prev && prev in BUTTON && /^[LMH]$/.test(text)) return null; // 按鈕本身已標明強度
  return <span className="text-xs text-muted-foreground">{commandText(text, locale)}</span>;
}

export function CommandNotation({ move, numpad }: { move: CommandInput; numpad: boolean }) {
  const { locale } = useLanguage();
  if (!move.command.length) return null;
  const text = inputText(move.numpad, locale);
  if (numpad) return <span className="text-xs text-muted-foreground tabular-nums">{text}</span>;
  // 同時按下的現代模式按鍵之間補上加號；略過按鍵後的文字標示（t:L 等）
  const before = (i: number) => move.command.slice(0, i).findLast((t) => !/^t:[LMH]$/.test(t)) ?? "";
  return (
    <span role="img" aria-label={text} className="flex flex-wrap items-center gap-0.5">
      {move.command.map((t, i) => (
        <Fragment key={i}>
          {/^modern_/.test(t) && /^modern_/.test(before(i)) && <Token token="key-plus" prev={move.command[i - 1]} />}
          <Token token={t} prev={move.command[i - 1]} />
        </Fragment>
      ))}
    </span>
  );
}

const isCondition = (t: string) => /^t:\s*[（(]/.test(t);

/** 依操作模式顯示招式的指令；現代模式會同時列出一鍵必殺與搓招 */
export function MoveCommand({ move, modern, numpad }: { move: Move; modern: boolean; numpad: boolean }) {
  const t = useLanguage().t.command;
  if (!modern) return <CommandNotation move={move} numpad={numpad} />;
  if (!move.modern)
    return <span className="text-xs text-muted-foreground">{move.modern === false ? t.none : t.unknown}</span>;
  const { simple, motion, chain } = move.modern;
  const inputs = [simple, motion].filter((x) => x !== null);
  // 條件（例如「跳躍中」）只在第一個指令顯示
  const second = inputs[1] && {
    command: inputs[1].command.filter((t) => !isCondition(t)),
    numpad: inputs[1].numpad.replace(/^(\([^()]*(?:\([^()]*\))?[^()]*\)\s*|j\.)+/, ""),
  };
  return (
    <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
      <CommandNotation move={inputs[0]} numpad={numpad} />
      {second && (
        <>
          <span className="text-xs text-muted-foreground">{t.or}</span>
          <CommandNotation move={second} numpad={numpad} />
        </>
      )}
      {chain && <span className="text-xs text-muted-foreground">{t.chainOnly}</span>}
    </span>
  );
}
