export type CommandInput = { command: string[]; numpad: string };

/** 現代模式的指令 */
export type ModernInput = {
  /** SP 鍵，傷害一般為 80% */
  simple: CommandInput | null;
  /** 普通按鍵或搓招，傷害 100% */
  motion: CommandInput | null;
  /** 只可在連打中使出 */
  chain: boolean;
  /** 官網寫明的 SP 鍵傷害；null = 一般的 80% */
  simpleDamage: number | null;
};

export type Move = {
  id: number;
  section: string;
  name: string;
  /** 沒有中文名時與 name 相同 */
  nameZh: string;
  command: string[];
  numpad: string;
  /** false = 現代模式沒有這一招；null = 沒有資料 */
  modern: ModernInput | false | null;
  modernNumpad: string;
  startup: string;
  startupNum: number | null;
  active: string;
  activeDetail: string | null;
  recovery: string;
  onHit: string;
  hitMin: number | null;
  onBlock: string;
  blockMin: number | null;
  cancel: string;
  damage: string;
  damageNum: number | null;
  scaling: string;
  driveGainHit: string;
  driveLoseBlock: string;
  driveLosePunish: string;
  saGain: string;
  properties: string;
  notes: string;
  notesZh: string;
  /** 攻擊距離與命中推開距離（SuperCombo Wiki）；null = 沒有資料 */
  reach: number | null;
  push: number | null;
  characterSlug: string;
  characterName: string;
  characterNameZh: string | null;
};

export type Character = {
  slug: string;
  name: string;
  nameZh: string | null;
  vitality: number | null;
  sourceUrl: string;
  moveCount: number;
};

export type VideoLanguage = "zh" | "en" | "ja";

/** YouTube 連段影片（data/combo-videos.json） */
export type ComboVideo = {
  id: string;
  title: string;
  channel: string;
  lang: VideoLanguage;
  /** 影片示範的操作模式 */
  mode: "classic" | "modern" | "both";
  length: string;
  /** 發佈日期 YYYY-MM-DD */
  date: string;
};

export const SORT_KEYS = ["startup", "hit", "block", "damage"] as const;
export type SortKey = (typeof SORT_KEYS)[number];
export type Sort = { key: SortKey; dir: "asc" | "desc" } | null;

export const BLOCK_FILTERS = ["plus", "safe", "unsafe"] as const;
export type BlockFilter = (typeof BLOCK_FILTERS)[number];

export const PROPERTY_FILTERS = ["High", "Mid", "Low", "Throw", "Projectile"] as const;
export type PropertyFilter = (typeof PROPERTY_FILTERS)[number];

export const SECTIONS = [
  "Normal Moves",
  "Unique Attacks",
  "Special Moves",
  "Super Arts",
  "Throws",
  "Common Moves",
] as const;

export type MoveFilter = {
  q: string;
  /** 以現代模式的指令搜尋 */
  modern: boolean;
  character: string | null;
  sections: string[];
  property: PropertyFilter | null;
  block: BlockFilter | null;
  cancel: boolean;
  /** 只列出現代模式沒有的招式 */
  modernMissing: boolean;
  startupMax: number | null;
  sort: Sort;
};

/** 搜尋頁每次顯示的招式數目 */
export const PAGE_SIZE = 100;
