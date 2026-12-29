import "server-only";
import json from "../../data/frames.json";
import videos from "../../data/combo-videos.json";
import type { Character, ComboVideo, Move } from "./types";

/** data/frames.json 由 scripts/build-data.mjs 產生 */
type Source = {
  scrapedAt: string;
  characters: (Omit<Character, "moveCount"> & { moves: Omit<Move, "characterSlug" | "characterName" | "characterNameZh">[] })[];
};

const source = json as unknown as Source;

const movesOf = new Map<string, Move[]>(
  source.characters.map((c) => [
    c.slug,
    c.moves.map((m) => ({ ...m, characterSlug: c.slug, characterName: c.name, characterNameZh: c.nameZh })),
  ]),
);
export const allMoves = [...movesOf.values()].flat();
const characters: Character[] = source.characters.map(({ moves, ...c }) => ({ ...c, moveCount: moves.length }));

export const getScrapedAt = () => new Date(source.scrapedAt);

export const listCharacters = (): Character[] => characters;

export const getCharacter = (slug: string): Character | null => characters.find((c) => c.slug === slug) ?? null;

export const getCharacterMoves = (slug: string): Move[] => movesOf.get(slug) ?? [];

export const getComboVideos = (slug: string): ComboVideo[] => (videos as unknown as Record<string, ComboVideo[]>)[slug] ?? [];
