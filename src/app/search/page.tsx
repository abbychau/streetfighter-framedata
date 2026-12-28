import { Suspense } from "react";
import { MoveSearch, SearchFromUrl } from "@/components/move-search";
import { SearchHeading } from "@/components/search-heading";
import { EMPTY_FILTER } from "@/lib/filter";
import { allMoves, listCharacters } from "@/lib/queries";
import { PAGE_SIZE } from "@/lib/types";

export default function SearchPage() {
  const props = {
    first: { total: allMoves.length, moves: allMoves.slice(0, PAGE_SIZE) },
    characters: listCharacters().filter((c) => c.moveCount > 0).map(({ slug, name, nameZh }) => ({ slug, name, nameZh })),
  };
  return (
    <main className="flex h-[calc(100dvh-3rem)] flex-col">
      <SearchHeading />
      {/* 網址的參數在瀏覽器才知道；預先產生的頁面先顯示沒有條件的結果 */}
      <Suspense fallback={<MoveSearch initialFilter={EMPTY_FILTER} {...props} />}>
        <SearchFromUrl {...props} />
      </Suspense>
    </main>
  );
}
