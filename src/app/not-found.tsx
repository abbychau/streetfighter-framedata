"use client";

import Link from "next/link";
import { PageTitle, useLanguage } from "@/components/language";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  const t = useLanguage().t.notFound;
  return (
    <main className="px-5 py-24 text-center">
      <PageTitle page={t.title} />
      <h1 className="mb-4 font-heading text-3xl font-bold">{t.title}</h1>
      <Button nativeButton={false} render={<Link href="/" />}>
        {t.action}
      </Button>
    </main>
  );
}
