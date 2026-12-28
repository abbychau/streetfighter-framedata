"use client";

import { cn } from "cn";
import { frameSegments, type Phase } from "@/lib/frames";
import type { Move } from "@/lib/types";
import { useLanguage } from "./language";

const PHASE_CLASS: Record<Phase, string> = {
  startup: "bg-phase-startup",
  active: "bg-phase-active",
  gap: "bg-phase-active/30",
  recovery: "bg-phase-recovery",
  airborne: "bg-phase-active/60",
};

type MeterMove = Pick<Move, "startupNum" | "active" | "activeDetail" | "recovery">;

const SCALE = 3; // 每幀的闊度（px）
const MAX_WIDTH = 180;
const FADE = 20; // 超出闊度時右端淡出的部分，數字要避開
/** 容得下數字所需的闊度 */
const labelWidth = (n: number) => String(n).length * 7 + 3;

/**
 * 每段的幀數和要顯示的數字。
 * 數字依次為發生、持續、硬直，與表格欄位一致；發生 N 即前面有 N-1 幀，所以加 1。
 */
function labelled(move: MeterMove) {
  const { segments, total, open } = frameSegments(move);
  const bars = segments.map(({ phase, frames }) => {
    const value = phase === "startup" ? (move.startupNum ?? frames + 1) : frames;
    return { phase, frames, label: phase === "gap" || phase === "airborne" ? null : value };
  });
  // 段數不多時，太短的一段會加闊到放得下數字；多段技則只標示放得下的
  return { segments: bars, total, open, widen: segments.length <= 5 };
}

/**
 * 表格使用的橫條：每幀闊度固定，因此上下招式可直接比較長短。
 */
export function FrameBar({ move, className }: { move: MeterMove; className?: string }) {
  const { segments, total, widen } = labelled(move);
  if (!total) return null;
  const bars = segments.map(({ phase, frames, label }) => {
    const natural = frames * SCALE;
    return { phase, label, width: label !== null && widen ? Math.max(natural, labelWidth(label)) : natural };
  });
  const full = bars.reduce((a, b) => a + b.width, 0);
  return (
    <span
      aria-hidden
      className={cn("relative flex h-4 overflow-hidden text-[11px] leading-4 font-semibold text-white", className)}
      style={{ width: MAX_WIDTH }}
    >
      {bars.map((b, i) => {
        const start = bars.slice(0, i).reduce((a, x) => a + x.width, 0);
        const width = Math.max(0, Math.min(b.width, MAX_WIDTH - start));
        const hidden = full > MAX_WIDTH ? Math.max(0, start + width - (MAX_WIDTH - FADE)) : 0;
        return (
          <span key={i} className={cn("shrink-0 text-center", PHASE_CLASS[b.phase])} style={{ width, paddingRight: Math.min(hidden, width) }}>
            {b.label !== null && width - hidden >= labelWidth(b.label) && b.label}
          </span>
        );
      })}
      {full > MAX_WIDTH && (
        <span className="absolute inset-y-0 right-0 bg-linear-to-r from-transparent to-background" style={{ width: FADE }} />
      )}
    </span>
  );
}

const DETAIL_SCALE = 14; // 詳情橫條每幀的闊度（px），太長時縮至面板闊度
const DETAIL_WIDTH = 280; // 面板最窄時的大約闊度，用來判斷多段技的數字是否放得下

/** 詳情使用的橫條，數字與表格的橫條一致 */
export function FrameMeter({ move }: { move: MeterMove }) {
  const t = useLanguage().t.meter;
  const { segments, total, open, widen } = labelled(move);
  if (!total) return null;
  const scale = Math.min(DETAIL_SCALE, DETAIL_WIDTH / total);
  return (
    <div>
      <div
        aria-hidden
        className="flex h-6 max-w-full overflow-hidden text-sm leading-6 font-semibold text-white tabular-nums"
        style={{ width: total * DETAIL_SCALE }}
      >
        {segments.map(({ phase, frames, label }, i) => {
          const need = label === null ? 0 : String(label).length * 8 + 3;
          return (
            <span
              key={i}
              className={cn("text-center", PHASE_CLASS[phase])}
              style={{ flex: `${frames} 1 0px`, minWidth: widen ? need : 0 }}
            >
              {label !== null && (widen || frames * scale >= need) && label}
            </span>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-muted-foreground tabular-nums">
        {open ? t.open : t.total(total)}
      </p>
    </div>
  );
}

export function PhaseLegend({ className }: { className?: string }) {
  const { t } = useLanguage();
  return (
    <span className={cn("flex items-center gap-3 text-xs text-muted-foreground", className)}>
      {(["startup", "active", "recovery"] as const).map((p) => (
        <span key={p} className="flex items-center gap-1.5 whitespace-nowrap">
          <span className={cn("size-2.5", PHASE_CLASS[p])} />
          {t.table[p]}
        </span>
      ))}
    </span>
  );
}
