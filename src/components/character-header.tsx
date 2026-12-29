"use client";

import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { fullName } from "@/lib/labels";
import type { Character, ComboVideo } from "@/lib/types";
import { ComboVideos } from "./combo-videos";
import { PhaseLegend } from "./frame-meter";
import { PageTitle, useLanguage } from "./language";
import { Portrait } from "./portrait";

export function CharacterHeader({
  character,
  videos,
  prev,
  next,
}: {
  character: Character;
  videos: ComboVideo[];
  prev: Character;
  next: Character;
}) {
  const { locale, t: dict } = useLanguage();
  const t = dict.character;
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-1 px-3 py-3 sm:px-5">
      <PageTitle page={fullName(character, locale)} />
      <Portrait slug={character.slug} eager className="size-14 rounded-lg sm:size-16" />
      <h1 className="font-heading text-4xl leading-none font-bold sm:text-5xl">
        {character.name}
        {locale === "zh" && character.nameZh && <span className="ml-3 text-2xl sm:text-3xl">{character.nameZh}</span>}
      </h1>
      {character.moveCount > 0 && (
        <p className="text-sm text-muted-foreground tabular-nums">
          {t.summary(character.vitality, character.moveCount)}
          <a className="underline underline-offset-2" href={character.sourceUrl} target="_blank" rel="noreferrer">
            {t.source}
          </a>
        </p>
      )}
      <ComboVideos videos={videos} name={fullName(character, locale)} />
      <PhaseLegend className="hidden lg:flex" />
      <nav aria-label={t.neighbours} className="ml-auto flex gap-1">
        <Button variant="ghost" size="sm" nativeButton={false} render={<Link href={`/characters/${prev.slug}`} />}>
          <ChevronLeftIcon />
          {fullName(prev, locale)}
        </Button>
        <Button variant="ghost" size="sm" nativeButton={false} render={<Link href={`/characters/${next.slug}`} />}>
          {fullName(next, locale)}
          <ChevronRightIcon />
        </Button>
      </nav>
    </div>
  );
}

export function NoMoves({ character }: { character: Character }) {
  const { locale, t } = useLanguage();
  return <p className="border-t px-5 py-16 text-center">{t.character.empty(fullName(character, locale))}</p>;
}
