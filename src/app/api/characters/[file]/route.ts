import { getCharacter, getCharacterMoves, listCharacters } from "@/lib/queries";

export const dynamic = "force-static";
export const dynamicParams = false;

export const generateStaticParams = () => listCharacters().map(({ slug }) => ({ file: `${slug}.json` }));

export async function GET(_req: Request, ctx: RouteContext<"/api/characters/[file]">) {
  const slug = (await ctx.params).file.replace(/\.json$/, "");
  return Response.json({ character: getCharacter(slug), moves: getCharacterMoves(slug) });
}
