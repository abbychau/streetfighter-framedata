"use client";

import { MoonIcon, SearchIcon, SunIcon, UsersIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { LanguageSwitch, useLanguage } from "./language";

type Item = { slug: string; name: string; nameZh: string | null; moveCount: number };

export function SiteHeader({ characters }: { characters: Item[] }) {
  const router = useRouter();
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
      <CommandDialog open={open} onOpenChange={setOpen} title={t.header.pick} description={t.header.pickHint}>
        <Command>
          <CommandInput placeholder={t.header.pickPlaceholder} />
          <CommandList>
            <CommandEmpty>{t.header.pickEmpty}</CommandEmpty>
            {characters.map((c) => (
              <CommandItem
                key={c.slug}
                value={`${c.name} ${c.nameZh ?? ""} ${c.slug}`}
                onSelect={() => {
                  setOpen(false);
                  router.push(`/characters/${c.slug}`);
                }}
              >
                <span className="font-heading text-base font-semibold">{c.name}</span>
                {locale === "zh" && c.nameZh && <span>{c.nameZh}</span>}
                <span className="ml-auto text-xs text-muted-foreground tabular-nums">
                  {c.moveCount ? t.header.moves(c.moveCount) : t.header.noData}
                </span>
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </CommandDialog>
    </header>
  );
}
