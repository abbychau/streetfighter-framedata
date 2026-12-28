import { allMoves } from "@/lib/queries";

export const dynamic = "force-static";

/** 全部角色的招式；搜尋頁載入一次後在瀏覽器內篩選 */
export function GET() {
  return Response.json({ moves: allMoves });
}
