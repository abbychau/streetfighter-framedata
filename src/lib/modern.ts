import type { CommandInput, Move } from "./types";

/** 使用者的操作模式；shortcut 為現代模式下只用不需搓招的按法 */
export type Control = { modern: boolean; shortcut: boolean };

export type MoveInput = CommandInput & {
  /** 使用 SP 鍵 */
  simple: boolean;
  /** 使用 SP 鍵時，單獨使出的傷害；null = 一般的 80% */
  simpleDamage: number | null;
  /** 現代模式只可在連打中使出 */
  chain: boolean;
};

const DIRECTION = /^key-(?!plus$|or$|all$)/;
const isButton = (t: string) => /^(modern_|icon_|key-all)/.test(t);

/** 以「>」分開的每一段 */
export function segments(command: string[]) {
  const out: string[][] = [[]];
  for (const t of command) {
    if (t === "arrow_3") out.push([]);
    else out.at(-1)!.push(t);
  }
  return out;
}

/** 最後要按鈕的一段；發動後再按方向選擇落點（SP > 4）不計算在內 */
export const lastButtons = (command: string[]) => segments(command).findLast((s) => s.some(isButton)) ?? segments(command).at(-1)!;

/** 只按一個方向（或不用方向）就能使出，沒有必要用傷害較低的 SP 鍵 */
function easy(input: CommandInput) {
  const last = lastButtons(input.command);
  const dirs = last.slice(0, Math.max(0, last.findIndex(isButton))).filter((t, i, a) => DIRECTION.test(t) && a[i - 1] !== "key-or");
  return dirs.length <= 1 && !dirs.some((t) => /-[lrd]c$|circle/.test(t)); // 蓄力和轉圈也是搓招
}

/** 連段不寫可有可無的落點選擇 */
const PLACEMENT = " > 4/5/6";
const plain = (x: CommandInput): CommandInput =>
  x.numpad.endsWith(PLACEMENT) ? { command: x.command.slice(0, x.command.lastIndexOf("arrow_3")), numpad: x.numpad.slice(0, -PLACEMENT.length) } : x;

/** 在指定模式下使用的指令；null = 該模式不能使出，或沒有資料 */
export function inputOf(m: Move, c: Control): MoveInput | null {
  if (!c.modern) return { command: m.command, numpad: m.numpad, simple: false, simpleDamage: null, chain: false };
  if (!m.modern) return null;
  const { simple, motion, chain, simpleDamage } = m.modern;
  // 多段招式由 SP 鍵起手時，之後的段數也受傷害補正影響，不能因為最後一下不用搓招就當作 100%
  const reduced = !!simple && simple.command.includes("arrow_3") && simpleDamage !== m.damageNum;
  const button = motion && (!c.shortcut || (easy(motion) && !reduced)) ? motion : null;
  const input = button ?? simple;
  return input && { ...plain(input), simple: !button, simpleDamage: button ? null : simpleDamage, chain };
}
