"use client";

import { MoonIcon, SearchIcon, SunIcon, UsersIcon, XIcon } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { LanguageSwitch, useLanguage } from "./language";

type Item = { slug: string; name: string; nameZh: string | null; moveCount: number };

export function SiteHeader({ characters }: { characters: Item[] }) {
  const { slug } = useParams<{ slug?: string }>();
  const current = useRef<HTMLAnchorElement>(null);
  const { locale, t } = useLanguage();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "k" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <header className="flex h-12 shrink-0 items-center gap-1 border-b bg-card px-3 sm:px-5">
      <Link href="/" aria-label={t.site.name} className="mr-1 font-heading text-xl font-bold whitespace-nowrap sm:mr-4">
        <span className="sm:hidden">SF6</span>
        <span className="hidden sm:inline">{t.site.name}</span>
      </Link>
      <Button variant="ghost" size="sm" nativeButton={false} aria-label={t.header.search} render={<Link href="/search" />}>
        <SearchIcon />
        <span className="hidden sm:inline">{t.header.search}</span>
      </Button>
      <div className="ml-auto flex items-center gap-1">
        <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
          <UsersIcon />
          {t.header.pick}
          <kbd className="hidden font-sans text-xs text-muted-foreground sm:inline">Ctrl K</kbd>
        </Button>
        <LanguageSwitch />
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t.header.theme}
          onClick={() => {
            const dark = document.documentElement.classList.toggle("dark");
            localStorage.setItem("theme", dark ? "dark" : "light");
          }}
        >
          <SunIcon className="hidden dark:block" />
          <MoonIcon className="dark:hidden" />
        </Button>
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          showCloseButton={false}
          initialFocus={current}
          className="max-h-[calc(100dvh-2rem)] grid-rows-[auto_minmax(0,1fr)] p-3 sm:max-w-3xl sm:p-4"
        >
          <div className="flex items-center justify-between">
            <DialogTitle className="text-xl font-bold">{t.header.pick}</DialogTitle>
            <DialogClose render={<Button variant="ghost" size="icon-sm" aria-label={t.header.closePick} />}>
              <XIcon />
            </DialogClose>
          </div>
          <ul className="grid grid-cols-4 gap-px overflow-y-auto border bg-border">
            {characters.map((c) => (
              <li key={c.slug} className="bg-card">
                <Link
                  href={`/characters/${c.slug}`}
                  ref={c.slug === slug ? current : undefined}
                  aria-current={c.slug === slug ? "page" : undefined}
                  onClick={() => setOpen(false)}
                  className="flex h-full min-h-12 flex-col justify-center gap-1 px-2 py-2 hover:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground sm:px-3"
                >
                  <span className="font-heading text-base leading-none font-bold sm:text-xl">{c.name}</span>
                  {locale === "zh" && c.nameZh && <span className="text-xs leading-none">{c.nameZh}</span>}
                  {!c.moveCount && <span className="text-xs leading-none text-muted-foreground">{t.header.noData}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>
    </header>
  );
}
