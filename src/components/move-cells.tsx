"use client";

import { cn } from "cn";
import { blockTone, hitTone, type Tone } from "@/lib/frames";
import { propertiesText } from "@/lib/labels";
import type { Move } from "@/lib/types";
import { useLanguage } from "./language";

const TONE: Record<Tone, string> = {
  plus: "font-semibold text-adv-plus",
  even: "",
  minus: "font-semibold text-adv-minus",
  none: "",
};

/** 正數加上 "+" 號，方便分辨有利與不利 */
const signed = (s: string) => s.replace(/(^|[^\d.-])(\d+)/g, (_, pre, n) => `${pre}${n === "0" ? "" : "+"}${n}`);

export function HitValue({ move }: { move: Move }) {
  const t = useLanguage().t.table;
  if (move.onHit === "D") return <span title={t.knockdownHint}>{t.knockdown}</span>;
  return <span className={TONE[hitTone(move.hitMin)]}>{signed(move.onHit)}</span>;
}

export function BlockValue({ move }: { move: Move }) {
  return <span className={TONE[blockTone(move.blockMin)]}>{signed(move.onBlock)}</span>;
}

export function PropertyValue({ move }: { move: Move }) {
  const { locale } = useLanguage();
  const mix = /Mid(?!-air)|Low|Throw/.test(move.properties);
  return <span className={cn(mix && "font-semibold")}>{propertiesText(move.properties, locale)}</span>;
}

/** 說明取自官網幀數表的圖例；explain = 在代號旁邊直接寫出意思 */
export function CancelValue({ move, explain }: { move: Move; explain?: boolean }) {
  const { t } = useLanguage();
  if (!move.cancel) return null;
  const level = move.cancel.match(/C|SA\d?/)?.[0];
  const hint = (level ? t.cancelHints[level] : "") + (move.cancel.includes("*") ? t.cancelHints[level ? "+*" : "*"] : "");
  const badge = (
    <span title={hint} className="rounded-sm bg-secondary px-1.5 py-0.5 text-xs font-semibold">
      {move.cancel}
    </span>
  );
  if (!explain) return badge;
  return (
    <span>
      {badge} <span className="ml-1 text-sm">{hint}</span>
    </span>
  );
}
