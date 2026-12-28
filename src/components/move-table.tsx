"use client";

import { cn } from "cn";
import { ArrowDownIcon, ArrowUpIcon, ChevronsUpDownIcon } from "lucide-react";
import { Fragment, useState, type ReactNode } from "react";
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { activeText, fullName, moveName, recoveryText, scalingText } from "@/lib/labels";
import type { Move, Sort, SortKey } from "@/lib/types";
import { MoveCommand } from "./command-notation";
import { FrameBar } from "./frame-meter";
import { useLanguage } from "./language";
import { BlockValue, CancelValue, HitValue, PropertyValue } from "./move-cells";
import { MoveSheet } from "./move-sheet";

function SortHead({
  label,
  k,
  sort,
  onSort,
}: {
  label: string;
  k: SortKey;
  sort: Sort;
  onSort: (s: Sort) => void;
}) {
  const active = sort?.key === k;
  const firstDir = k === "startup" ? "asc" : "desc"; // 發生越小越好，其餘越大越好
  const next: Sort = !active
    ? { key: k, dir: firstDir }
    : sort.dir === firstDir
      ? { key: k, dir: firstDir === "asc" ? "desc" : "asc" }
      : null;
  const Icon = !active ? ChevronsUpDownIcon : sort.dir === "asc" ? ArrowUpIcon : ArrowDownIcon;
  return (
    <TableHead
      className="p-0 text-right"
      aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : undefined}
    >
      <button
        type="button"
        onClick={() => onSort(next)}
        className="inline-flex h-9 w-full items-center justify-end gap-1 px-2 hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2"
      >
        {label}
        <Icon className={cn("size-3", !active && "opacity-50")} />
      </button>
    </TableHead>
  );
}

export function MoveTable({
  moves,
  sort,
  onSort,
  numpad,
  gauges,
  modern,
  showCharacter = false,
  action,
  className,
}: {
  moves: Move[];
  sort: Sort;
  onSort: (s: Sort) => void;
  numpad: boolean;
  gauges: boolean;
  modern: boolean;
  showCharacter?: boolean;
  /** 招式名旁邊的操作欄，例如連招的「起手」 */
  action?: { label: string; render: (m: Move) => ReactNode; sort?: { active: boolean; onToggle: () => void } };
  className?: string;
}) {
  const { locale, t } = useLanguage();
  const [selected, setSelected] = useState<Move | null>(null);
  const [open, setOpen] = useState(false);
  const grouped = !sort && !showCharacter && !action?.sort?.active;
  const columns = (gauges ? 15 : 11) + (action ? 1 : 0);

  return (
    <div className={cn("overflow-auto", className)}>
      <table className="w-full border-separate border-spacing-0 text-sm tabular-nums [&_td]:border-b [&_th]:border-b">
        <TableHeader className="sticky top-0 z-20 bg-card text-xs [&_th]:h-9 [&_th]:text-muted-foreground">
          <TableRow className="hover:bg-transparent">
            <TableHead className="sticky left-0 z-10 bg-card pl-3 sm:pl-5">{t.table.move}</TableHead>
            {action && (
              <TableHead className={cn(action.sort && "p-0")} aria-sort={action.sort?.active ? "descending" : undefined}>
                {action.sort ? (
                  <button
                    type="button"
                    title={t.table.sortByAdded}
                    onClick={action.sort.onToggle}
                    className="inline-flex h-9 w-full items-center gap-1 px-2 hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2"
                  >
                    {action.label}
                    {action.sort.active ? <ArrowDownIcon className="size-3" /> : <ChevronsUpDownIcon className="size-3 opacity-50" />}
                  </button>
                ) : (
                  action.label
                )}
              </TableHead>
            )}
            <TableHead>{t.table.bar}</TableHead>
            <SortHead label={t.table.startup} k="startup" sort={sort} onSort={onSort} />
            <TableHead className="text-right">{t.table.active}</TableHead>
            <TableHead className="text-right">{t.table.recovery}</TableHead>
            <SortHead label={t.table.hit} k="hit" sort={sort} onSort={onSort} />
            <SortHead label={t.table.block} k="block" sort={sort} onSort={onSort} />
            <TableHead>{t.table.cancel}</TableHead>
            <SortHead label={t.table.damage} k="damage" sort={sort} onSort={onSort} />
            <TableHead>{t.table.property}</TableHead>
            {gauges && (
              <>
                <TableHead>{t.table.scaling}</TableHead>
                <TableHead className="text-right">{t.table.driveGain}</TableHead>
                <TableHead className="text-right">{t.table.driveBlock}</TableHead>
                <TableHead className="text-right">{t.table.saGain}</TableHead>
              </>
            )}
            <TableHead className="pr-5">{t.table.notes}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {moves.map((m, i) => (
            <Fragment key={m.id}>
              {grouped && m.section !== moves[i - 1]?.section && (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={columns} className="bg-muted p-0">
                    <h2 className="sticky left-0 inline-block px-3 py-1.5 font-semibold sm:px-5">
                      {t.sections[m.section]}
                    </h2>
                  </TableCell>
                </TableRow>
              )}
              <TableRow
                className="group cursor-pointer hover:bg-accent"
                onClick={() => {
                  setSelected(m);
                  setOpen(true);
                }}
              >
                <TableCell className="sticky left-0 z-10 w-64 max-w-44 min-w-44 bg-background py-1.5 pl-3 whitespace-normal group-hover:bg-accent sm:max-w-72 sm:min-w-64 sm:pl-5">
                  {showCharacter && (
                    <span className="block text-xs font-semibold text-muted-foreground">{fullName({ name: m.characterName, nameZh: m.characterNameZh }, locale)}</span>
                  )}
                  <button
                    type="button"
                    className="block cursor-pointer text-left leading-snug font-medium focus-visible:outline-2"
                  >
                    {moveName(m, locale)}
                  </button>
                  <MoveCommand move={m} modern={modern} numpad={numpad} />
                </TableCell>
                {action && (
                  <TableCell className="cursor-default" onClick={(e) => e.stopPropagation()}>
                    {action.render(m)}
                  </TableCell>
                )}
                <TableCell>
                  <FrameBar move={m} />
                </TableCell>
                <TableCell className="text-right font-semibold">{m.startup}</TableCell>
                <TableCell className="text-right">{activeText(m.active, locale)}</TableCell>
                <TableCell className="text-right">{recoveryText(m.recovery, locale)}</TableCell>
                <TableCell className="text-right">
                  <HitValue move={m} />
                </TableCell>
                <TableCell className="text-right">
                  <BlockValue move={m} />
                </TableCell>
                <TableCell>
                  <CancelValue move={m} />
                </TableCell>
                <TableCell className="text-right">{m.damage}</TableCell>
                <TableCell>
                  <PropertyValue move={m} />
                </TableCell>
                {gauges && (
                  <>
                    <TableCell className="text-xs whitespace-pre">{scalingText(m.scaling, locale)}</TableCell>
                    <TableCell className="text-right">{m.driveGainHit}</TableCell>
                    <TableCell className="text-right">{m.driveLoseBlock}</TableCell>
                    <TableCell className="text-right">{m.saGain}</TableCell>
                  </>
                )}
                <TableCell className="min-w-64 pr-5 text-xs whitespace-normal text-muted-foreground">
                  <span className="line-clamp-2">
                    {(locale === "zh" ? m.notesZh : m.notes).replaceAll("\n", " / ")}
                  </span>
                </TableCell>
              </TableRow>
            </Fragment>
          ))}
        </TableBody>
      </table>
      <MoveSheet move={selected} modern={modern} open={open} onClose={() => setOpen(false)} showCharacter={showCharacter} />
    </div>
  );
}
