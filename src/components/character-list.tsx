"use client";

import { SearchIcon } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Locale } from "@/lib/i18n";
import type { Character } from "@/lib/types";
import { PageTitle, useLanguage } from "./language";

export function CharacterList({ characters, date }: { characters: Character[]; date: Record<Locale, string> }) {
  const { locale, t: dict } = useLanguage();
  const t = dict.home;
  const total = characters.reduce((n, c) => n + c.moveCount, 0);

  return (
    <main className="mx-auto w-full max-w-7xl px-3 py-8 sm:px-5">
      <PageTitle />
      <div className="mb-8 flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
        <div>
          <h1 className="font-heading text-4xl leading-tight font-bold text-balance sm:text-5xl">{t.title}</h1>
          <p className="mt-2 text-muted-foreground tabular-nums">
            {t.summary(characters.filter((c) => c.moveCount).length, total, date[locale])}
          </p>
        </div>
        <form action="/search/" className="flex w-full gap-2 sm:w-96">
          <Input name="q" type="search" aria-label={dict.header.search} placeholder={t.searchPlaceholder} />
          <Button type="submit">
            <SearchIcon />
            {t.search}
          </Button>
        </form>
      </div>
      <ul className="grid grid-cols-2 gap-px border bg-border sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {characters.map((c) => (
          <li key={c.slug} className="bg-card">
            <Link
              href={`/characters/${c.slug}`}
              className="flex h-full flex-col gap-3 p-3 hover:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 sm:p-4"
            >
              <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                <span className="font-heading text-2xl leading-none font-bold sm:text-3xl">{c.name}</span>
                {locale === "zh" && c.nameZh && <span className="text-sm leading-none font-medium">{c.nameZh}</span>}
              </span>
              <span className="mt-auto text-xs text-muted-foreground tabular-nums">
                {c.moveCount ? t.card(c.vitality, c.moveCount) : t.cardEmpty}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
