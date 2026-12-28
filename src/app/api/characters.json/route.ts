import { listCharacters } from "@/lib/queries";

export const dynamic = "force-static";

export function GET() {
  return Response.json({ characters: listCharacters() });
}
