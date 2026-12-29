"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Toggle } from "@/components/ui/toggle";
import { canSpend, createEngine, noSlack, type RouteKind, type Step } from "@/lib/combo";
import { decodeCombo, encodeCombo, readSettings, replay, type ComboSettings } from "@/lib/combo-link";
import { EMPTY_FILTER, filterMoves } from "@/lib/filter";
import { fullName, moveName } from "@/lib/labels";
import type { Control } from "@/lib/modern";
import type { Move } from "@/lib/types";
import { usePersisted, usePersistedFlag } from "@/lib/use-persisted";
import { ComboBar, routeLabel, type Hint } from "./combo-bar";
import { useLanguage } from "./language";
import { MoveFilters, useDisplayOptions } from "./move-filters";
import { MoveTable } from "./move-table";

/** 使用者選擇的招式次序；實際連段會按目前的條件重新核對 */
type Plan = { move: Move; kind: RouteKind | null }[];
const planOf = (steps: Step[]): Plan => steps.map(({ move, kind }) => ({ move, kind }));

/** 網址帶有連段時由該連段開始 */
export function CharacterMovesFromUrl({ moves }: { moves: Move[] }) {
  return <CharacterMoves moves={moves} initialCombo={useSearchParams().get("combo")} />;
}

export function CharacterMoves({ moves, initialCombo }: { moves: Move[]; initialCombo: string | null }) {
  const { locale, t } = useLanguage();
  const [filter, setFilter] = useState(EMPTY_FILTER);
  const [byDamage, setByDamage] = useState(false);
  const display = useDisplayOptions();
  const [savedSettings, saveSettings] = usePersisted("combo-settings");
  const [shortcut, setShortcut] = usePersistedFlag("combo-shortcut", true);
  /** 連招生成器預設隱藏；網址帶有連段時直接顯示，不改動使用者的設定 */
  const [savedOpen, saveOpen] = usePersistedFlag("combo-open");
  const [linked, setLinked] = useState(!!initialCombo);
  const open = linked || savedOpen;
  const toggle = (v: boolean) => {
    setLinked(false);
    saveOpen(v);
  };

  // 由分享連結開啟時先沿用連結的條件，使用者改動條件後才寫入自己的設定
  const [shared, setShared] = useState(() => (initialCombo ? decodeCombo(initialCombo) : null));
  const [plan, setPlan] = useState<Plan>(() =>
    (shared?.steps ?? []).flatMap(({ index, kind }) => (moves[index] ? [{ move: moves[index], kind }] : [])),
  );
  /** 自動搜尋的起點；載入結果後仍以原本的起點計算，方便逐個比較 */
  const [search, setSearch] = useState<Plan | null>(null);

  const settings = useMemo(() => shared?.settings ?? readSettings(savedSettings), [shared, savedSettings]);
  const modern = shared?.control.modern ?? display.modern;
  const useShortcut = shared?.control.shortcut ?? shortcut;
  const control = useMemo<Control>(() => ({ modern, shortcut: useShortcut }), [modern, useShortcut]);

  const commit = (s: Partial<ComboSettings>, c: Partial<Control> = {}) => {
    saveSettings(JSON.stringify({ ...settings, ...s }));
    display.setModern(c.modern ?? modern);
    setShortcut(c.shortcut ?? useShortcut);
    setShared(null);
  };

  const engine = useMemo(() => createEngine(moves, control), [moves, control]);
  const steps = useMemo(() => replay(engine, plan, settings), [engine, plan, settings]);
  const totals = useMemo(() => engine.totals(steps, settings), [engine, steps, settings]);
  const code = open && steps.length ? encodeCombo(moves, steps, settings, control) : null;

  // 把連段放在網址：重新整理後仍然保留，也可以直接分享
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("combo") === code) return;
    if (code) url.searchParams.set("combo", code);
    else url.searchParams.delete("combo");
    window.history.replaceState(null, "", url);
  }, [code]);

  /** 招式 id -> 可用的接法，附帶加上這招後增加的傷害 */
  const routes = useMemo(() => {
    const last = steps.at(-1);
    if (!open || !last) return null;
    const map = new Map<number, { step: Step; added: number }[]>();
    for (const step of engine.routes(last, settings, settings.unsure)) {
      if (!step.sure && !settings.unsure) continue;
      if (!canSpend(totals.drive, step.drive, settings.driveMax) || totals.sa + step.sa > settings.saMax) continue;
      const added = engine.totals([...steps, step], settings).damage - totals.damage;
      map.set(step.move.id, [...(map.get(step.move.id) ?? []), { step, added }]);
    }
    for (const list of map.values()) list.sort((a, b) => a.step.drive - b.step.drive); // 不耗氣的接法排在前面
    return map;
  }, [open, engine, steps, settings, totals]);

  const results = useMemo(
    () =>
      open && search
        ? engine.best(replay(engine, search, settings), settings, { drive: settings.driveMax, sa: settings.saMax })
        : null,
    [open, engine, search, settings],
  );

  /** 不用搓招的設定會排除必須搓招的招式，用來找出被隱藏的部分 */
  const motion = useMemo(
    () => (modern && useShortcut ? createEngine(moves, { modern: true, shortcut: false }) : null),
    [moves, modern, useShortcut],
  );

  /** 目前的條件隱藏了哪些接法 */
  const routeHints = useMemo<Hint[]>(() => {
    const last = steps.at(-1);
    if (!last || !routes) return [];
    const usable = (r: Step) =>
      (r.sure || settings.unsure) && canSpend(totals.drive, r.drive, settings.driveMax) && totals.sa + r.sa <= settings.saMax;
    const loose = { ...settings, noDelay: false };
    const out: Hint[] = [];
    const delayed = settings.noDelay
      ? engine.routes(last, loose, settings.unsure).filter((r) => usable(r) && !routes.get(r.move.id)?.some((x) => x.step.kind === r.kind)).length
      : 0;
    if (delayed) out.push({ text: t.combo.hiddenDelay(delayed), action: t.combo.offNoDelay, settings: { noDelay: false } });
    const byMotion = motion?.has(last.move)
      ? new Set(motion.routes(last, settings, false).filter((r) => usable(r) && !engine.has(r.move)).map((r) => r.move.id)).size
      : 0;
    if (byMotion) out.push({ text: t.combo.hiddenMotion(byMotion), action: t.combo.useMotion, control: { shortcut: false } });
    return out;
  }, [engine, motion, steps, routes, settings, totals, t]);

  /** 改變條件後可以得出更高傷害時，告訴使用者 */
  const resultHints = useMemo<Hint[]>(() => {
    if (!search || !results) return [];
    const top = (e: typeof engine, s: ComboSettings) => {
      const from = replay(e, search, s);
      if (from.length < search.length) return 0;
      return e.best(from, s, { drive: s.driveMax, sa: s.saMax })[0]?.totals.damage ?? 0;
    };
    const loose = { ...settings, noDelay: false };
    const list: (Hint & { damage: number })[] = [];
    const add = (names: string[], damage: number, patch: Pick<Hint, "settings" | "control">) => {
      if (damage > Math.max(results[0]?.totals.damage ?? 0, ...(names.length > 1 ? list.map((x) => x.damage) : [])))
        list.push({ text: t.combo.higher(damage), action: names.join(t.combo.and), damage, ...patch });
    };
    if (settings.noDelay) add([t.combo.offNoDelay], top(engine, loose), { settings: { noDelay: false } });
    if (motion) add([t.combo.useMotion], top(motion, settings), { control: { shortcut: false } });
    if (settings.noDelay && motion)
      add([t.combo.offNoDelay, t.combo.useMotion], top(motion, loose), { settings: { noDelay: false }, control: { shortcut: false } });
    return list;
  }, [engine, motion, search, results, settings, t]);

  const shown = useMemo(() => {
    const pool = routes
      ? moves.filter((m) => routes.has(m.id))
      : open && settings.startupMax !== null
        ? moves.filter((m) => engine.canStart(m, settings))
        : moves;
    const list = filterMoves(pool, { ...filter, modern });
    if (!routes || !byDamage || filter.sort) return list;
    const most = (m: Move) => Math.max(...routes.get(m.id)!.map((r) => r.added));
    return list.sort((a, b) => most(b) - most(a));
  }, [moves, routes, filter, modern, engine, settings, byDamage, open]);

  const edit = (next: Step[]) => {
    setPlan(planOf(next));
    setSearch(null);
  };

  const action = (m: Move) => {
    if (!routes)
      return engine.canStart(m, settings) ? (
        <Button variant="outline" size="xs" aria-label={t.combo.startWith(moveName(m, locale))} onClick={() => edit([engine.start(m, settings)])}>
          {t.combo.start}
        </Button>
      ) : null;
    return (
      <div className="flex flex-col items-start gap-1">
        {routes.get(m.id)?.map(({ step, added }) => (
          <span key={step.kind} className="flex items-center gap-2">
            <Button
              variant="outline"
              size="xs"
              aria-label={noSlack(step) ? `> ${moveName(m, locale)}` : t.combo.connect(routeLabel(step, t), moveName(m, locale))}
              onClick={() => edit([...steps, step])}
            >
              {routeLabel(step, t)}
            </Button>
            <span className="text-xs">
              {added > 0 && <strong className="mr-1.5">+{added}</strong>}
              <span className={step.sure ? "text-muted-foreground" : "text-adv-minus"}>
                {!step.sure ? (step.far ? t.combo.far : t.combo.unsure) : step.spare !== null ? t.combo.spare(step.spare) : ""}
              </span>
            </span>
          </span>
        ))}
      </div>
    );
  };

  const filtered = JSON.stringify({ ...filter, sort: null }) !== JSON.stringify(EMPTY_FILTER);
  const first = moves[0];

  return (
    <>
      <div className="px-3 pb-3 sm:px-5">
        <MoveFilters
          filter={filter}
          onChange={(p) => setFilter((f) => ({ ...f, ...p }))}
          display={{ ...display, modern, setModern: (v) => commit({}, { modern: v }) }}
          placeholder={modern && !filter.modernMissing ? t.filter.placeholderModern : t.filter.placeholderClassic}
          tools={
            <Toggle size="sm" variant="outline" pressed={open} onPressedChange={toggle}>
              {t.combo.title}
            </Toggle>
          }
        />
      </div>
      {open && (
        <ComboBar
          slug={first.characterSlug}
          name={fullName({ name: first.characterName, nameZh: first.characterNameZh }, locale)}
          engine={engine}
          combo={{ steps, totals }}
          code={code}
          settings={settings}
          control={control}
          onSettings={commit}
          numpad={display.numpad}
          onTruncate={(n) => edit(steps.slice(0, n))}
          onClear={() => edit([])}
          results={results}
          routeHints={routeHints}
          resultHints={resultHints}
          onSearch={() => setSearch(planOf(steps))}
          onCloseResults={() => setSearch(null)}
          onLoad={(s) => setPlan(planOf(s))}
          onLoadCode={(text) => {
            const combo = decodeCombo(text);
            if (!combo) return;
            setShared(combo);
            setPlan(combo.steps.flatMap(({ index, kind }) => (moves[index] ? [{ move: moves[index], kind }] : [])));
            setSearch(null);
          }}
        />
      )}
      {shown.length ? (
        <MoveTable
          className="min-h-96 flex-1"
          moves={shown}
          sort={filter.sort}
          onSort={(sort) => setFilter((f) => ({ ...f, sort }))}
          numpad={display.numpad}
          gauges={display.gauges}
          modern={modern && !filter.modernMissing} // 這些招式只有經典指令
          action={
            open
              ? {
                  label: routes ? t.combo.columnRoute : t.combo.columnStart,
                  render: action,
                  sort: routes
                    ? {
                        active: byDamage && !filter.sort,
                        onToggle: () => {
                          setByDamage(!byDamage || !!filter.sort);
                          setFilter((f) => ({ ...f, sort: null }));
                        },
                      }
                    : undefined,
                }
              : undefined
          }
        />
      ) : (
        <div className="px-5 py-16 text-center">
          <p className="mb-3">
            {routes && !routes.size
              ? steps.at(-1)!.air
                ? t.combo.launched
                : t.combo.noRoute
              : t.filter.none}
          </p>
          <div className="flex justify-center gap-2">
            {filtered && (
              <Button variant="outline" size="sm" onClick={() => setFilter(EMPTY_FILTER)}>
                {t.filter.clear}
              </Button>
            )}
            {routes && !settings.unsure && (
              <Button variant="outline" size="sm" onClick={() => commit({ unsure: true })}>
                {t.combo.showUnsure}
              </Button>
            )}
          </div>
        </div>
      )}
    </>
  );
}
