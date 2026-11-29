import { htmlResponse } from "@/lib/html-response";
import { homeDocument } from "@/lib/public-documents";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const stylesheets = ["/public.css"];

export function GET(request: Request) {
  return htmlResponse(homeDocument(stylesheets), request);
}
