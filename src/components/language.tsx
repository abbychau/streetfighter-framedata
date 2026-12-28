"use client";

import { createContext, useContext, useEffect, type ReactNode } from "react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { DEFAULT_LOCALE, DICT, HTML_LANG, LOCALE_KEY, LOCALE_NAME, LOCALES, parseLocale, type Locale } from "@/lib/i18n";
import { usePersisted } from "@/lib/use-persisted";

const LocaleContext = createContext<Locale>(DEFAULT_LOCALE);

/** 頁面預先以預設語言產生，載入後才換成使用者選擇的語言；不按瀏覽器語言猜測 */
export function LanguageProvider({ children }: { children: ReactNode }) {
  const locale = parseLocale(usePersisted(LOCALE_KEY)[0]);
  useEffect(() => {
    document.documentElement.lang = HTML_LANG[locale];
  }, [locale]);
  return <LocaleContext value={locale}>{children}</LocaleContext>;
}

/** 目前語言的介面文字 */
export function useLanguage() {
  const locale = useContext(LocaleContext);
  return { locale, t: DICT[locale] };
}

/** 頁面標題；使用元件而不是 Next.js 的 metadata，才可以隨語言改變 */
export function PageTitle({ page }: { page?: string }) {
  const { site } = useLanguage().t;
  return (
    <>
      <title>{page ? site.title(page) : site.name}</title>
      <meta name="description" content={site.description} />
    </>
  );
}

export function LanguageSwitch() {
  const { locale, t } = useLanguage();
  const [, setLocale] = usePersisted(LOCALE_KEY);
  return (
    <ToggleGroup
      size="sm"
      variant="outline"
      spacing={0}
      aria-label={t.header.language}
      value={[locale]}
      onValueChange={(v) => {
        if (v.length) setLocale(v[0] as Locale);
      }}
    >
      {LOCALES.map((l) => (
        <ToggleGroupItem key={l} value={l} lang={HTML_LANG[l]} aria-label={LOCALE_NAME[l]} title={LOCALE_NAME[l]}>
          {{ zh: "中", en: "EN" }[l]}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
