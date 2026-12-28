"use client";

import type { ReactNode } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CommandNotation } from "./command-notation";
import { useLanguage } from "./language";

const key = (token: string) => <CommandNotation move={{ command: [token], numpad: "" }} numpad={false} />;

function Terms({ title, rows }: { title: string; rows: [ReactNode, string][] }) {
  return (
    <section>
      <h3 className="mb-1 font-semibold">{title}</h3>
      <dl className="grid grid-cols-[5.5rem_1fr] gap-x-3 gap-y-1.5">
        {rows.map(([term, text], i) => (
          <div key={i} className="contents">
            <dt className="font-medium">{term}</dt>
            <dd className="text-muted-foreground">{text}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function ComboHelp({ open, onClose, modern }: { open: boolean; onClose: () => void; modern: boolean }) {
  const t = useLanguage().t.help;
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto text-sm sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t.title}</DialogTitle>
          <DialogDescription>{t.description}</DialogDescription>
        </DialogHeader>
        <Terms title={t.routesTitle} rows={t.routes} />
        <Terms title={t.conditionsTitle} rows={t.conditions} />
        {modern && <Terms title={t.modernTitle} rows={t.modern.map(([token, text]) => [key(token), text])} />}
      </DialogContent>
    </Dialog>
  );
}
