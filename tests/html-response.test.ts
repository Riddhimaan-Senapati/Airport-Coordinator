import { describe, expect, it } from "bun:test";

import { htmlResponse } from "../lib/html-response";

describe("htmlResponse", () => {
  it("gzips the document when the client accepts gzip", async () => {
    const html = "<p>Airport Buddy</p>";
    const response = htmlResponse(
      html,
      new Request("http://127.0.0.1/", { headers: { "accept-encoding": "gzip, deflate, br" } }),
    );

    expect(response.headers.get("content-encoding")).toBe("gzip");
    const bytes = new Uint8Array(await response.arrayBuffer());
    expect(new TextDecoder().decode(Bun.gunzipSync(bytes))).toBe(html);
  });

  it("leaves the document raw when gzip is not accepted", async () => {
    const html = "<p>Sign in</p>";
    const response = htmlResponse(html, new Request("http://127.0.0.1/"));

    expect(response.headers.get("content-encoding")).toBeNull();
    expect(await response.text()).toBe(html);
  });
});
