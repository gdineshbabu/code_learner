import { buildSearchIndex } from "@/lib/search/build-index";

/** Static search index, generated at build time and fetched lazily by the search dialog. */
export async function GET() {
  return Response.json(buildSearchIndex());
}
