/**
 * 官網沒有的崩倒和浮空追擊資料，按角色和官網英文招式名記錄。
 * 來源：SuperCombo Wiki 的 Ryu/Data 和 Ryu/Combos。只收錄有實戰連段可以核對的追擊；
 * 沒有列出的招式仍然當作未確認。
 */
export type JuggleData = {
  /** 命中站立的對手後崩倒：對手浮空前的有利幀，期間可以當作地面命中來目押 */
  crumple?: number;
  /** 從地面命中後令對手彈回來，可以用 links 的招式追擊 */
  bounce?: { links: string[] };
  /** 追擊命中後可以確認的取消；沒有這一欄時沿用一般的取消規則 */
  cancels?: string[];
  /** 追擊時只有部分段數命中的傷害 */
  damage?: number;
  /** 蓄力版超必殺也來得及命中 */
  chargedSuper?: string;
};

const DATA: Record<string, Record<string, JuggleData>> = {
  ryu: {
    "[Denjin Charge]OD Hashogeki": { crumple: 14, chargedSuper: "SA2 Shin Hashogeki（Lv3）" },
    // 牆壁回彈後約有 49 幀；貼近版邊時對手會飛過頭頂，追擊不到
    "OD High Blade Kick": {
      bounce: { links: ["Axe Kick", "Whirlwind Kick", "H Shoryuken"] },
      chargedSuper: "SA2 Shin Hashogeki（Lv3）",
    },
    // 只有第 2 段打中浮空的對手
    "Axe Kick": { damage: 400, cancels: ["H Shoryuken", "L High Blade Kick", "M High Blade Kick"] },
  },
};

export const juggleOf = (m: { characterSlug: string; name: string }): JuggleData => DATA[m.characterSlug]?.[m.name] ?? {};
