"use client";

import { ExternalLinkIcon, PlayIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { ComboVideo } from "@/lib/types";
import { useLanguage } from "./language";

/** 連段影片的連結；按鈕在角色名旁邊，按下後在側欄列出 */
export function ComboVideos({ videos, name }: { videos: ComboVideo[]; name: string }) {
  const { t: dict } = useLanguage();
  const t = dict.videos;
  const [open, setOpen] = useState(false);
  if (!videos.length) return null;
  const groups = (["classic", "both", "modern"] as const)
    .map((mode) => ({ title: t.modes[mode], list: videos.filter((v) => v.mode === mode) }))
    .filter((g) => g.list.length);

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <PlayIcon />
        {t.open(videos.length)}
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="w-full gap-0 overflow-y-auto sm:max-w-md">
          <SheetHeader className="pr-12">
            <SheetTitle className="font-heading text-2xl leading-tight font-bold">{t.title(name)}</SheetTitle>
            <SheetDescription>{t.note}</SheetDescription>
          </SheetHeader>
          <div className="space-y-6 px-4 pb-8">
            {groups.map((g) => (
              <section key={g.title}>
                <h3 className="mb-1 text-sm font-semibold">{g.title}</h3>
                <ul className="divide-y border-y">
                  {g.list.map((v) => (
                    <li key={v.id}>
                      <a
                        href={`https://www.youtube.com/watch?v=${v.id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="group flex gap-3 py-2.5 focus-visible:outline-2"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block leading-snug font-medium break-words underline-offset-2 group-hover:underline">{v.title}</span>
                          <span className="mt-1 block text-xs text-muted-foreground tabular-nums">
                            {[v.channel, t.languages[v.lang], v.length, v.date].join(" · ")}
                          </span>
                        </span>
                        <ExternalLinkIcon className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
