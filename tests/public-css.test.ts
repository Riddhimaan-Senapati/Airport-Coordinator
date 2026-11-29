import { describe, expect, it } from "bun:test";

describe("public.css", () => {
  it("matches the stylesheet compiled from the public documents", async () => {
    const committed = await Bun.file("public/public.css").bytes();
    const child = Bun.spawn(["bun", "scripts/public-css.mjs"], {
      stderr: "pipe",
      stdout: "pipe",
    });
    const code = await child.exited;
    const stderr = await new Response(child.stderr).text();
    expect(stderr).toBe("");
    expect(code).toBe(0);
    const generated = await Bun.file("public/public.css").bytes();
    expect(Buffer.from(generated).equals(Buffer.from(committed))).toBe(true);
  });
});
