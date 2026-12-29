import { Suspense } from "react";
import { notFound } from "next/navigation";
import { CharacterHeader, NoMoves } from "@/components/character-header";
import { CharacterMoves, CharacterMovesFromUrl } from "@/components/character-moves";
import { getCharacterMoves, getComboVideos, listCharacters } from "@/lib/queries";

export const dynamicParams = false;

export const generateStaticParams = () => listCharacters().map(({ slug }) => ({ slug }));

export default async function CharacterPage(props: PageProps<"/characters/[slug]">) {
  const { slug } = await props.params;
  const all = listCharacters();
  const i = all.findIndex((c) => c.slug === slug);
  if (i < 0) notFound();
  const moves = getCharacterMoves(slug);

  return (
    <main className="flex h-[calc(100dvh-3rem)] flex-col">
      <CharacterHeader
        character={all[i]}
        videos={getComboVideos(slug)}
        prev={all[(i - 1 + all.length) % all.length]}
        next={all[(i + 1) % all.length]}
      />
      {moves.length ? (
        // 分享連結的連段在網址參數內，瀏覽器才知道；預先產生的頁面先顯示招式表
        <Suspense key={slug} fallback={<CharacterMoves moves={moves} initialCombo={null} />}>
          <CharacterMovesFromUrl moves={moves} />
        </Suspense>
      ) : (
        <NoMoves character={all[i]} />
      )}
    </main>
  );
}
