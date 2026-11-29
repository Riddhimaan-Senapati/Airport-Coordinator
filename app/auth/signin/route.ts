import { signIn } from "../actions";

import { signInDocument } from "@/lib/public-documents";
import { stylesheetHrefs } from "@/lib/stylesheet-href";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function GET(request: Request) {
  const url = new URL(request.url);
  const html = signInDocument(stylesheetHrefs(), {
    error: url.searchParams.get("error") ?? undefined,
    reset: url.searchParams.get("reset") ?? undefined,
  });
  return new Response(html, {
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

export async function POST(request: Request) {
  await signIn(await request.formData());
  return new Response(null, { status: 500 });
}
