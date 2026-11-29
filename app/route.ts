import { htmlResponse } from "@/lib/html-response";
import { homeDocument } from "@/lib/public-documents";
import { stylesheetHrefs } from "@/lib/stylesheet-href";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function GET(request: Request) {
  return htmlResponse(homeDocument(stylesheetHrefs()), request);
}
