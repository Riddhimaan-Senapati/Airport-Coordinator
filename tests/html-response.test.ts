import { describe, expect, it } from "bun:test";

import { htmlResponse } from "../lib/html-response";

describe("htmlResponse", () => {
  it("returns the document uncompressed", async () => {
    const html = "<p>Airport Buddy</p>";
    const response = htmlResponse(html);

    expect(response.headers.get("content-encoding")).toBeNull();
    expect(response.headers.get("content-type")).toBe("text/html; charset=utf-8");
    expect(await response.text()).toBe(html);
  });
});
