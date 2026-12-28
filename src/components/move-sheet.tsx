"use client";

import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { activeText, fullName, moveName, recoveryText, scalingText } from "@/lib/labels";
import type { Move } from "@/lib/types";
import { MoveCommand } from "./command-notation";
import { FrameMeter, PhaseLegend } from "./frame-meter";
import { useLanguage } from "./language";
import { BlockValue, CancelValue, HitValue, PropertyValue } from "./move-cells";

function Group({ title, rows }: { title: string; rows: [string, ReactNode][] }) {
  return (
    <section>
      <h3 className="mb-1 text-sm font-semibold">{title}</h3>
      <dl className="divide-y border-y text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-6 py-1.5">
            <dt className="shrink-0 text-muted-foreground">{label}</dt>
            <dd className="text-right whitespace-pre-line tabular-nums">{value || "—"}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function MoveSheet({
  move,
  modern,
  open,
  onClose,
  showCharacter,
}: {
  move: Move | null;
  modern: boolean;
  open: boolean;
  onClose: () => void;
  showCharacter?: boolean;
}) {
  const { locale, t } = useLanguage();
  const character = move && fullName({ name: move.characterName, nameZh: move.characterNameZh }, locale);
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full gap-0 overflow-y-auto sm:max-w-md">
        {move && (
          <>
            <SheetHeader className="pr-12">
              <SheetTitle className="font-heading text-2xl leading-tight font-bold">
                {moveName(move, locale)}
              </SheetTitle>
              <SheetDescription>
                {showCharacter ? (
                  <Link className="underline underline-offset-2" href={`/characters/${move.characterSlug}`}>
                    {character}
                  </Link>
                ) : (
                  character
                )}{" "}
                {t.sections[move.section]}
              </SheetDescription>
              <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 text-xs">
                {[modern, !modern].map((m) => (
                  <Fragment key={String(m)}>
                    <dt className="text-muted-foreground">{m ? t.sheet.modern : t.sheet.classic}</dt>
                    <dd className="flex flex-wrap items-center gap-x-4 gap-y-1">
                      <MoveCommand move={move} modern={m} numpad={false} />
                      {(!m || move.modern) && <MoveCommand move={move} modern={m} numpad />}
                    </dd>
                  </Fragment>
                ))}
              </dl>
              {move.modern && move.modern.simple && (
                <p className="text-xs text-muted-foreground">
                  {move.modern.simpleDamage === null
                    ? t.sheet.simple
                    : move.modern.simpleDamage === move.damageNum
                      ? t.sheet.simpleFull
                      : t.sheet.simpleDamage(move.modern.simpleDamage)}
                </p>
              )}
            </SheetHeader>
            <div className="space-y-6 px-4 pb-8">
              <div className="space-y-3">
                <PhaseLegend />
                <FrameMeter move={move} />
              </div>
              <Group
                title={t.sheet.frames}
                rows={[
                  [t.table.startup, move.startup],
                  [t.table.active, activeText(move.active, locale)],
                  ...(move.activeDetail ? [[t.sheet.hits, activeText(move.activeDetail, locale)] as [string, ReactNode]] : []),
                  [t.table.recovery, recoveryText(move.recovery, locale)],
                  [t.table.hit, move.onHit && <HitValue key="h" move={move} />],
                  [t.table.block, move.onBlock && <BlockValue key="b" move={move} />],
                ]}
              />
              <Group
                title={t.table.damage}
                rows={[
                  [t.table.damage, move.damage],
                  [t.table.scaling, scalingText(move.scaling, locale)],
                  [t.filter.cancel, move.cancel && <CancelValue key="c" move={move} explain />],
                  [t.table.property, move.properties && <PropertyValue key="p" move={move} />],
                ]}
              />
              <Group
                title={t.sheet.gauges}
                rows={[
                  [t.sheet.driveGainHit, move.driveGainHit],
                  [t.sheet.driveLoseBlock, move.driveLoseBlock],
                  [t.sheet.driveLosePunish, move.driveLosePunish],
                  [t.table.saGain, move.saGain],
                ]}
              />
              {move.notes && (
                <section>
                  <h3 className="mb-1 text-sm font-semibold">{t.table.notes}</h3>
                  <ul className="list-disc space-y-1.5 pl-4 text-sm">
                    {(locale === "zh" ? move.notesZh : move.notes).split("\n").map((n, i) => (
                      <li key={i}>{n}</li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
