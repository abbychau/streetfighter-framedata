import { CharacterList } from "@/components/character-list";
import { getScrapedAt, listCharacters } from "@/lib/queries";

export default function Home() {
  // 在建置時算好日期文字，避免瀏覽器的格式與預先產生的頁面不同
  const date = (tag: string) => getScrapedAt().toLocaleDateString(tag, { dateStyle: "long", timeZone: "Asia/Hong_Kong" });
  return <CharacterList characters={listCharacters()} date={{ zh: date("zh-HK"), en: date("en-GB") }} />;
}
