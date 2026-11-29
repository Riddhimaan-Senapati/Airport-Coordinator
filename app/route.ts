import { homeDocument } from "@/lib/public-documents";
import { stylesheetHrefs } from "@/lib/stylesheet-href";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function GET() {
  return new Response(homeDocument(stylesheetHrefs()), {
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}
