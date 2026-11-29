import { describe, expect, it } from "bun:test";

import { homeDocument, signInDocument } from "../lib/public-documents";

const stylesheets = ["/styles.css"];

describe("public documents", () => {
  it("renders the home page without a script", () => {
    const html = homeDocument(stylesheets);

    expect(html).toContain("Airport Buddy");
    expect(html).toContain('href="/auth/signin"');
    expect(html).toContain('href="/auth/signup"');
    expect(html).toContain('href="/privacy"');
    expect(html).toContain('rel="stylesheet" href="/styles.css"');
    expect(html).not.toMatch(/<script/i);
  });

  it("renders the sign-in form as a document post", () => {
    const html = signInDocument(stylesheets, { error: "credentials", reset: "success" });

    expect(html).toContain("Sign in");
    expect(html).toContain("Invalid email or password, or the email has not been verified.");
    expect(signInDocument(stylesheets, { error: "email" })).toContain(
      "Use a valid @umass.edu email address.",
    );
    expect(signInDocument(stylesheets, { error: "unavailable" })).toContain(
      "Could not sign in. Try again.",
    );
    expect(html).toContain("Password updated. Sign in with your new password.");
    expect(html).toContain('action="/auth/signin"');
    expect(html).toContain('method="post"');
    expect(html).toContain('href="/auth/forgot-password"');
    expect(html).not.toMatch(/<script/i);
  });
});
