"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { EMPTY_FILTER, filterMoves } from "@/lib/filter";
import { fullName } from "@/lib/labels";
import { fromParams, toParams } from "@/lib/search-params";
import { PAGE_SIZE, type Move, type MoveFilter } from "@/lib/types";
import { useLanguage } from "./language";
import { FilterSelect, MoveFilters, useDisplayOptions } from "./move-filters";
import { MoveTable } from "./move-table";

/** 全部招式只下載一次；失敗後可以再試 */
let download: Promise<Move[]> | null = null;
const loadMoves = () =>
  (download ??= fetch("/api/moves.json")
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json() as Promise<{ moves: Move[] }>;
    })
    .then((x) => x.moves)
    .catch((e) => {
      download = null;
      throw e;
    }));

type Props = {
  /** 沒有任何條件時的結果，在招式下載完成前顯示 */
  first: { total: number; moves: Move[] };
  characters: { slug: string; name: string; nameZh: string | null }[];
};

export function SearchFromUrl(props: Props) {
  const params = useSearchParams().toString();
  // 搜尋條件改變時會更新網址；只有由連結或上一頁而來的改變才重新開始
  const [own, setOwn] = useState(params);
  const [seen, setSeen] = useState(params);
  const [start, setStart] = useState(params);
  if (params !== seen) {
    setSeen(params);
    if (params !== own) setStart(params);
  }
  return <MoveSearch key={start} initialFilter={fromParams(new URLSearchParams(start))} onUrl={setOwn} {...props} />;
}

export function MoveSearch({
  initialFilter,
  first,
  characters,
  onUrl,
}: Props & { initialFilter: MoveFilter; onUrl?: (params: string) => void }) {
  const { locale, t } = useLanguage();
  const [filter, setFilter] = useState(initialFilter);
  const [all, setAll] = useState<Move[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [shown, setShown] = useState({ query: "", count: PAGE_SIZE });
  const display = useDisplayOptions();

  const query = toParams({ ...filter, modern: display.modern }).toString();
  const count = shown.query === query ? shown.count : PAGE_SIZE;

  useEffect(() => {
    let live = true;
    loadMoves().then(
      (moves) => live && setAll(moves),
      (e: Error) => live && setError(e.message),
    );
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (!onUrl || window.location.search === (query && `?${query}`)) return;
      onUrl(query);
      window.history.replaceState(null, "", query ? `/search/?${query}` : "/search/");
    }, 200);
    return () => clearTimeout(timer);
  }, [query, onUrl]);

  const found = useMemo(() => all && filterMoves(all, { ...filter, modern: display.modern }), [all, filter, display.modern]);
  const result = found ? { total: found.length, moves: found.slice(0, count) } : query ? null : first;

  return (
    <>
      <div className="space-y-3 border-b px-3 pb-3 sm:px-5">
        <MoveFilters
          filter={filter}
          onChange={(p) => setFilter((f) => ({ ...f, ...p }))}
          display={display}
          placeholder={t.search.placeholder}
        >
          <FilterSelect
            label={t.filter.character}
            value={filter.character}
            onChange={(character) => setFilter((f) => ({ ...f, character }))}
            options={characters.map((c) => ({ value: c.slug, label: fullName(c, locale) }))}
          />
          <FilterSelect
            label={t.filter.startup}
            value={filter.startupMax === null ? null : String(filter.startupMax)}
            onChange={(v) => setFilter((f) => ({ ...f, startupMax: v === null ? null : Number(v) }))}
            options={[4, 5, 6, 8, 10, 15, 20].map((n) => ({ value: String(n), label: t.filter.startupMax(n) }))}
          />
        </MoveFilters>
        <p className="text-sm text-muted-foreground tabular-nums" aria-live="polite">
          {!all && error ? t.search.failed(error) : result ? t.search.total(result.total) : t.search.loading}
        </p>
      </div>
      {!result ? null : result.moves.length ? (
        <div className="min-h-96 flex-1 overflow-auto">
          <MoveTable
            className="overflow-visible"
            moves={result.moves}
            sort={filter.sort}
            onSort={(sort) => setFilter((f) => ({ ...f, sort }))}
            numpad={display.numpad}
            gauges={display.gauges}
            modern={display.modern && !filter.modernMissing}
            showCharacter
          />
          {result.moves.length < result.total && (
            <div className="sticky left-0 flex justify-center p-4">
              <Button variant="outline" onClick={() => setShown({ query, count: count + PAGE_SIZE })} disabled={!found}>
                {t.search.more(result.total - result.moves.length)}
              </Button>
            </div>
          )}
        </div>
      ) : (
        <div className="px-5 py-16 text-center">
          <p className="mb-3">{t.filter.none}</p>
          <Button variant="outline" size="sm" onClick={() => setFilter(EMPTY_FILTER)}>
            {t.filter.clear}
          </Button>
        </div>
      )}
    </>
  );
}
