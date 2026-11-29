import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

describe("public.css", () => {
  it("matches the stylesheet compiled from the public documents", () => {
    const committed = readFileSync("public/public.css");
    execFileSync("node", ["scripts/public-css.mjs"], { stdio: "pipe" });
    expect(readFileSync("public/public.css").equals(committed)).toBe(true);
  });
});
