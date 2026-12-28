import conditions from "../../data/command-text.zh-hant.json";
import type { Locale } from "./i18n";
import type { Move } from "./types";

/** 中文介面同時顯示英文名，例如 "RYU 隆"；英文介面只用英文 */
export const fullName = (c: { name: string; nameZh: string | null }, locale: Locale) =>
  locale === "zh" && c.nameZh ? `${c.name} ${c.nameZh}` : c.name;

export const moveName = (m: Move, locale: Locale) => (locale === "zh" ? m.nameZh : m.name);

const replaceAll = (s: string, pairs: [RegExp, string][]) =>
  pairs.reduce((acc, [re, to]) => acc.replace(re, to), s);

const RECOVERY: Record<Locale, [RegExp, string][]> = {
  zh: [
    [/(\*?\d+) total frames/, "全體 $1"],
    [/(\d+) (?:frame\(s\) after landing|frames of recovery upon landing)/, "著地 $1"],
  ],
  en: [
    [/(\*?\d+) total frames/, "$1 total"],
    [/(\d+) (?:frame\(s\) after landing|frames of recovery upon landing)/, "$1 on landing"],
  ],
};
export const recoveryText = (s: string, locale: Locale) => replaceAll(s, RECOVERY[locale]);

export const activeText = (s: string, locale: Locale) => (locale === "zh" ? s.replace(/until landing/g, "著地") : s);

export const propertiesText = (s: string, locale: Locale) =>
  replaceAll(s, [
    ...(locale === "zh"
      ? ([
          [/Mid-air Projectile/g, "空中飛行道具"],
          [/Projectile/g, "飛行道具"],
          [/High/g, "上段"],
          [/Mid/g, "中段"],
          [/Low/g, "下段"],
          [/Throw/g, "投"],
        ] as [RegExp, string][])
      : []),
    [/, /g, "→"],
  ]);

export const scalingText = (s: string, locale: Locale) =>
  locale === "en"
    ? s
    : replaceAll(s, [
        [/Starter scaling/g, "始動補正"],
        [/Combo scaling/g, "連段補正"],
        [/^(\*?)Immediate scaling/gm, "$1即時補正"],
        [/Multiplier scaling/g, "乘算補正"],
      ]);

const COMMAND_TEXT: Record<string, string> = conditions;
/** 指令中的一段條件，例如 "(During Sprint)"；可以是連續多個，也可以是被「／」拆開的一半 */
const CONDITION = /\([A-Za-z0-9][^()]*(?:\([^()]*\)[^()]*)?\)/g;
const conditionZh = (s: string) => COMMAND_TEXT[s] ?? s;

export const commandText = (s: string, locale: Locale) =>
  locale === "zh"
    ? (COMMAND_TEXT[s] ?? s.replace(CONDITION, (x) => `${conditionZh(x)} `).replace(/ *Hold/, " 按住").trim())
    : s === "自動" ? "Auto" : s.replace(/^\(([^()]*(?:\([^()]*\))?)\)$/, "$1");

/** 數字指令和連段文字；數據檔案與連招引擎以中文記錄「任意攻擊鍵」和「自動」 */
export const inputText = (s: string, locale: Locale) =>
  locale === "zh"
    ? (COMMAND_TEXT[s] ?? s
        .replace(CONDITION, (x) => {
          const [first, second] = x.split(" / ");
          return `（${second ? `${conditionZh(first)}／${conditionZh(second)}` : conditionZh(x)}）`;
        })
        .replace(/）\s+/g, "）")
        .replaceAll("Hold", "按住")
        .replace("Block Direction", conditions["Block Direction"]))
    : s.replaceAll("攻", "ATK").replaceAll("自動", "Auto");
