"use client";

import { cn } from "cn";
import {
  CheckIcon,
  CircleHelpIcon,
  CopyIcon,
  LinkIcon,
  SlidersHorizontalIcon,
  SparklesIcon,
  StarIcon,
  Trash2Icon,
  Undo2Icon,
  XIcon,
} from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Toggle } from "@/components/ui/toggle";
import { burnsOut, DRIVE_RUSH_BONUS, noSlack, type ComboEngine, type ComboTotals, type HitState, type Step } from "@/lib/combo";
import { DEFAULT_SETTINGS, type ComboSettings } from "@/lib/combo-link";
import type { Dict } from "@/lib/i18n";
import { inputText, moveName } from "@/lib/labels";
import type { Control } from "@/lib/modern";
import { usePersisted } from "@/lib/use-persisted";
import { ComboHelp } from "./combo-help";
import { CommandNotation } from "./command-notation";
import { useLanguage } from "./language";

/** 接法的名稱；餘 0 幀的目押只寫「>」 */
export const routeLabel = (s: Step, t: Dict) => (noSlack(s) ? ">" : t.combo.routes[s.kind!]);

export type Combo = { steps: Step[]; totals: ComboTotals };

type Saved = { code: string; text: string; damage: number; modern: boolean };

function readSaved(text: string | null): Saved[] {
  try {
    const list: unknown = JSON.parse(text ?? "[]");
    return Array.isArray(list) ? list.filter((x) => typeof x?.code === "string" && typeof x?.text === "string") : [];
  } catch {
    return [];
  }
}

function Setting({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: [string, string][];
  onChange: (v: string) => void;
}) {
  const items = options.map(([v, l]) => ({ value: v, label: l }));
  return (
    <Select items={items} value={value} onValueChange={(v) => v !== null && onChange(v)}>
      <SelectTrigger size="sm" aria-label={label} className="shrink-0">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {items.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

const range = (n: number, label: (i: number) => string) =>
  Array.from({ length: n + 1 }, (_, i): [string, string] => [String(n - i), label(n - i)]);

function CopyButton({ value, icon, children }: { value: () => string; icon: ReactNode; children: string }) {
  const { t } = useLanguage();
  const [copied, setCopied] = useState("");
  const done = copied !== "" && copied === value();
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={() => {
        const text = value();
        navigator.clipboard.writeText(text).then(() => setCopied(text), () => setCopied(""));
      }}
    >
      {done ? <CheckIcon /> : icon}
      {done ? t.combo.copied : children}
    </Button>
  );
}

/** 自動搜尋結果與收藏共用的列 */
const ROW =
  "grid w-full grid-cols-[3.5rem_1fr] items-baseline gap-x-3 px-3 py-1.5 text-left text-sm tabular-nums hover:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 aria-pressed:bg-accent sm:grid-cols-[3.5rem_16rem_1fr] sm:px-5";

function Panel({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const { t } = useLanguage();
  return (
    <div className="border-t">
      <div className="flex items-center justify-between gap-3 px-3 pt-2 sm:px-5">
        <h2 className="text-sm font-semibold">{title}</h2>
        <Button variant="ghost" size="icon-sm" aria-label={t.combo.close(title)} onClick={onClose}>
          <XIcon />
        </Button>
      </div>
      {children}
    </div>
  );
}

/** 目前的條件隱藏了部分接法或更高傷害的連段；按下後改用建議的條件 */
export type Hint = { text: string; action: string; settings?: Partial<ComboSettings>; control?: Partial<Control> };

function Hints({ hints, onApply }: { hints: Hint[]; onApply: (h: Hint) => void }) {
  if (!hints.length) return null;
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1 px-3 pb-2 text-xs sm:px-5">
      {hints.map((h) => (
        <li key={h.action} className="flex items-center gap-2">
          <span className="text-muted-foreground">{h.text}</span>
          <Button variant="outline" size="xs" onClick={() => onApply(h)}>
            {h.action}
          </Button>
        </li>
      ))}
    </ul>
  );
}

export function ComboBar({
  slug,
  name,
  engine,
  combo,
  code,
  settings,
  control,
  onSettings,
  numpad,
  onTruncate,
  onClear,
  results,
  routeHints,
  resultHints,
  onSearch,
  onCloseResults,
  onLoad,
  onLoadCode,
}: {
  slug: string;
  /** 目前角色的名稱，例如「RYU 隆」 */
  name: string;
  engine: ComboEngine;
  combo: Combo;
  /** 連段的短字串，用於分享與收藏 */
  code: string | null;
  settings: ComboSettings;
  control: Control;
  onSettings: (patch: Partial<ComboSettings>, control?: Partial<Control>) => void;
  numpad: boolean;
  /** 只保留首 n 招 */
  onTruncate: (n: number) => void;
  onClear: () => void;
  results: Combo[] | null;
  routeHints: Hint[];
  resultHints: Hint[];
  onSearch: () => void;
  onCloseResults: () => void;
  onLoad: (steps: Step[]) => void;
  onLoadCode: (code: string) => void;
}) {
  const { locale, t: dict } = useLanguage();
  const t = dict.combo;
  const [more, setMore] = useState(false);
  const [help, setHelp] = useState(false);
  const [showSaved, setShowSaved] = useState(false);
  const [savedText, writeSaved] = usePersisted(`combos:${slug}`);
  const saved = useMemo(() => readSaved(savedText), [savedText]);

  const { steps, totals } = combo;
  const text = engine.notation(steps, settings);
  /** 用完時只顯示實際擁有的格數，並註明 Burnout */
  const driveUse = (used: number) => [Math.min(used, settings.driveMax), burnsOut(used, settings.driveMax)] as const;
  const isSaved = saved.some((x) => x.code === code);
  const setSaved = (list: Saved[]) => writeSaved(JSON.stringify(list));

  const toggles = (["rush", "ca", "state", "unsure"] as const).map((key) => {
    const [label, hint] = t.toggles[key];
    return { key, label, hint };
  });
  const changed =
    toggles.filter((x) => settings[x.key] !== DEFAULT_SETTINGS[x.key]).length;

  return (
    <section aria-label={t.title} className="border-y bg-card">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2 sm:px-5">
        {steps.length ? (
          <>
            <ol className="flex min-w-0 flex-1 basis-72 flex-wrap items-center gap-1.5">
              {steps.map((s, n) => (
                <li key={n} className="flex items-center gap-1.5">
                  {s.kind && (
                    <span className={cn("text-xs text-muted-foreground", !s.sure && "text-adv-minus")}>
                      {routeLabel(s, dict)}
                      {!s.sure && t.unsureMark}
                      {s.kind === "link" && !!s.spare && ` ${t.spare(s.spare)}`}
                    </span>
                  )}
                  <button
                    type="button"
                    title={t.stepTitle(
                      moveName(s.move, locale),
                      n === steps.length - 1,
                    )}
                    onClick={() => onTruncate(n + 1)}
                    className="flex items-center gap-2 rounded-md border bg-background px-2 py-1 text-xs hover:bg-accent focus-visible:outline-2"
                  >
                    {s.boosted && (
                      <span className="font-semibold text-adv-plus" title={t.boostHint(DRIVE_RUSH_BONUS)}>
                        {t.boost(DRIVE_RUSH_BONUS)}
                      </span>
                    )}
                    <CommandNotation move={engine.input(s)} numpad={numpad} />
                    {totals.hits[n] > 0 && <span className="font-semibold tabular-nums">{totals.hits[n]}</span>}
                  </button>
                </li>
              ))}
            </ol>
            <p className="flex flex-wrap items-baseline gap-x-3 text-sm tabular-nums" aria-live="polite">
              <span>
                {t.damage} <strong className="font-heading text-3xl leading-none">{totals.damage}</strong>
              </span>
              <span className="text-muted-foreground">{t.drive(...driveUse(totals.drive))}</span>
              <span className="text-muted-foreground">{t.sa(totals.sa)}</span>
            </p>
            <div className="flex flex-wrap gap-1.5">
              <Button variant="outline" size="sm" onClick={() => onTruncate(steps.length - 1)}>
                <Undo2Icon />
                {t.undo}
              </Button>
              <CopyButton value={() => inputText(text, locale)} icon={<CopyIcon />}>
                {t.copy}
              </CopyButton>
              <CopyButton value={() => `${window.location.origin}/characters/${slug}/?combo=${code}`} icon={<LinkIcon />}>
                {t.share}
              </CopyButton>
              <Button
                variant="outline"
                size="sm"
                aria-pressed={isSaved}
                onClick={() =>
                  setSaved(
                    isSaved
                      ? saved.filter((x) => x.code !== code)
                      : [{ code: code!, text, damage: totals.damage, modern: control.modern }, ...saved],
                  )
                }
              >
                <StarIcon className={cn(isSaved && "fill-current")} />
                {isSaved ? t.saved : t.save}
              </Button>
              <Button variant="outline" size="sm" onClick={onClear}>
                <XIcon />
                {t.clear}
              </Button>
            </div>
          </>
        ) : (
          <p className="text-sm">
            <strong>{t.title}</strong>
            <span className="ml-2 text-muted-foreground">{t.intro}</span>
          </p>
        )}
      </div>

      <Hints hints={routeHints} onApply={(h) => onSettings(h.settings ?? {}, h.control)} />

      <div className="flex items-center gap-2 overflow-x-auto px-3 pb-2 sm:px-5">
        <Button size="sm" onClick={onSearch}>
          <SparklesIcon />
          {steps.length ? t.findNext : t.find(name)}
        </Button>
        <Setting
          label={t.timing}
          value={String(settings.startupMax ?? 0)}
          options={[
            ["0", t.anyStart],
            ...[4, 5, 6, 7, 8, 9, 10, 12, 14, 16, 20].map((n): [string, string] => [String(n), t.punish(n)]),
          ]}
          // 確反必定是 Punish Counter，而且沒有時間先用 Drive Rush
          onChange={(v) => onSettings(+v ? { startupMax: +v, hit: "punish", rush: false } : { startupMax: null, hit: "normal" })}
        />
        <Setting
          label={t.hitState}
          value={settings.hit}
          options={Object.entries(t.hitStates)}
          onChange={(v) => onSettings({ hit: v as HitState })}
        />
        <Setting
          label={t.driveLimit}
          value={String(settings.driveMax)}
          options={range(6, t.driveMax)}
          onChange={(v) => onSettings({ driveMax: +v })}
        />
        <Setting
          label={t.saLimit}
          value={String(settings.saMax)}
          options={range(3, t.saMax)}
          onChange={(v) => onSettings({ saMax: +v })}
        />
        {control.modern && (
          <Setting
            label={t.specials}
            value={control.shortcut ? "simple" : "motion"}
            options={[
              ["simple", t.specialsSimple],
              ["motion", t.specialsMotion],
            ]}
            onChange={(v) => onSettings({}, { shortcut: v === "simple" })}
          />
        )}
        <Toggle
          size="sm"
          variant="outline"
          className="shrink-0"
          title={t.noDelayHint}
          pressed={settings.noDelay}
          onPressedChange={(v) => onSettings({ noDelay: v })}
        >
          {t.noDelay}
        </Toggle>
        <Toggle size="sm" variant="outline" className="shrink-0" aria-expanded={more} pressed={more} onPressedChange={setMore}>
          <SlidersHorizontalIcon />
          {t.more(changed)}
        </Toggle>
        {saved.length > 0 && (
          <Toggle size="sm" variant="outline" className="shrink-0" aria-expanded={showSaved} pressed={showSaved} onPressedChange={setShowSaved}>
            <StarIcon />
            {t.savedCount(saved.length)}
          </Toggle>
        )}
        <Button variant="ghost" size="sm" onClick={() => setHelp(true)}>
          <CircleHelpIcon />
          {t.help}
        </Button>
      </div>

      {more && (
        <div className="flex flex-wrap items-center gap-2 px-3 pb-2 sm:px-5">
          {toggles
            .filter((x) => x.key !== "state" || engine.hasState)
            .map(({ key, label, hint }) => (
              <Toggle
                key={key}
                size="sm"
                variant="outline"
                title={hint}
                pressed={settings[key]}
                onPressedChange={(v) => onSettings(key === "rush" && v ? { rush: true, startupMax: null } : { [key]: v })}
              >
                {label}
              </Toggle>
            ))}
        </div>
      )}

      {showSaved && saved.length > 0 && (
        <Panel title={t.savedTitle} onClose={() => setShowSaved(false)}>
          <ol className="max-h-56 overflow-y-auto py-1">
            {saved.map((x) => (
              <li key={x.code} className="flex items-center">
                <button type="button" aria-pressed={x.code === code} onClick={() => onLoadCode(x.code)} className={ROW}>
                  <strong>{x.damage}</strong>
                  <span className="text-muted-foreground">{x.modern ? dict.filter.modern : dict.filter.classic}</span>
                  <span className="col-span-full sm:col-span-1">{inputText(x.text, locale)}</span>
                </button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="mr-2"
                  aria-label={t.removeSaved(inputText(x.text, locale))}
                  onClick={() => setSaved(saved.filter((y) => y.code !== x.code))}
                >
                  <Trash2Icon />
                </Button>
              </li>
            ))}
          </ol>
        </Panel>
      )}

      {results && (
        <Panel title={t.resultsTitle} onClose={onCloseResults}>
          <Hints hints={resultHints} onApply={(h) => onSettings(h.settings ?? {}, h.control)} />
          {results.length ? (
            <ol className="max-h-56 overflow-y-auto py-1">
              {results.map((r) => {
                const line = engine.notation(r.steps, settings);
                return (
                  <li key={`${r.totals.drive}-${r.totals.sa}`}>
                    <button type="button" aria-pressed={line === text} onClick={() => onLoad(r.steps)} className={ROW}>
                      <strong>{r.totals.damage}</strong>
                      <span className="text-muted-foreground">
                        {t.cost(r.totals.sa, ...driveUse(r.totals.drive))}
                      </span>
                      <span className="col-span-full sm:col-span-1">{inputText(line, locale)}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className="px-3 py-2 text-sm sm:px-5">
              {steps.length ? t.noNext : t.noCombo}
            </p>
          )}
          <p className="px-3 pt-1 pb-2 text-xs text-muted-foreground sm:px-5">
            {t.resultsNote}
          </p>
        </Panel>
      )}

      <ComboHelp open={help} onClose={() => setHelp(false)} modern={control.modern} />
    </section>
  );
}
