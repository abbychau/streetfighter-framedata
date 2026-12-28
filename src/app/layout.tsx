import { Barlow, Barlow_Condensed } from "next/font/google";
import { LanguageProvider } from "@/components/language";
import { SiteHeader } from "@/components/site-header";
import { DEFAULT_LOCALE, HTML_LANG } from "@/lib/i18n";
import { listCharacters } from "@/lib/queries";
import "./globals.css";

const body = Barlow({ variable: "--font-barlow", weight: ["400", "500", "600"], subsets: ["latin"] });
const display = Barlow_Condensed({
  variable: "--font-barlow-condensed",
  weight: ["600", "700"],
  subsets: ["latin"],
});

// 在畫面出現前設定深淺色，避免閃爍
const themeScript = `try{var t=localStorage.getItem("theme");if(t?t==="dark":matchMedia("(prefers-color-scheme: dark)").matches)document.documentElement.classList.add("dark")}catch{}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  const characters = listCharacters().map(({ slug, name, nameZh, moveCount }) => ({ slug, name, nameZh, moveCount }));
  return (
    <html
      lang={HTML_LANG[DEFAULT_LOCALE]}
      className={`${body.variable} ${display.variable} antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex min-h-dvh flex-col">
        <LanguageProvider>
          <SiteHeader characters={characters} />
          {children}
        </LanguageProvider>
      </body>
    </html>
  );
}
