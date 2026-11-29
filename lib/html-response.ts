import { gzipSync } from "node:zlib";

export function htmlResponse(html: string, request: Request) {
  const headers = {
    "content-type": "text/html; charset=utf-8",
    vary: "accept-encoding",
  };
  const accept = request.headers.get("accept-encoding") ?? "";
  if (!accept.includes("gzip")) return new Response(html, { headers });

  return new Response(gzipSync(Buffer.from(html)), {
    headers: { ...headers, "content-encoding": "gzip" },
  });
}
