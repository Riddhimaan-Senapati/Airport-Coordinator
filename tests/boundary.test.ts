import { join } from "node:path";

import { Glob } from "bun";
import { describe, expect, it, mock, vi } from "bun:test";

import { signupErrorMessage, signupFieldError } from "../lib/signup";

void mock.module("server-only", () => ({}));
void mock.module("../app/trips/actions", () => ({ deleteTrip: vi.fn() }));

const { confirmTripCancellation } = await import("../app/trips/cancel-trip-button");

describe("trip cancellation confirmation", () => {
  it("prompts and prevents submission when the traveler declines", () => {
    const preventDefault = vi.fn();
    const confirm = vi.fn(() => false);

    confirmTripCancellation({ preventDefault }, confirm);

    expect(confirm).toHaveBeenCalledWith("Cancel this trip and remove its matches?");
    expect(preventDefault).toHaveBeenCalledOnce();
  });

  it("allows submission when the traveler accepts", () => {
    const preventDefault = vi.fn();

    confirmTripCancellation({ preventDefault }, () => true);

    expect(preventDefault).not.toHaveBeenCalled();
  });
});

describe("signup fields", () => {
  const validPassword = {
    name: "Ada Lovelace",
    password: "correct-horse",
    confirmPassword: "correct-horse",
  };

  it.each([
    "probe1842@gmail.com",
    "testuser@gmail.com",
    "probe1842@mailinator.com",
    "someone@example.com",
    "someone@yahoo.com",
    "student@sub.umass.edu",
    "student@fakeumass.edu",
  ])("rejects %s before signup", (email) => {
    expect(signupFieldError({ ...validPassword, email })).toBe(
      "Use a valid @umass.edu email address.",
    );
  });

  it("accepts a UMass address", () => {
    expect(signupFieldError({ ...validPassword, email: "  Student@UMASS.EDU " })).toBeNull();
  });

  it("reports a password mismatch before the email check", () => {
    expect(
      signupFieldError({
        ...validPassword,
        confirmPassword: "other-horsexx",
        email: "probe1842@gmail.com",
      }),
    ).toBe("Passwords do not match.");
  });

  it.each([".user@umass.edu", "user,name@umass.edu", "user..name@umass.edu"])(
    "rejects malformed UMass address %s",
    (email) => {
      expect(signupFieldError({ ...validPassword, email })).toBe(
        "Use a valid @umass.edu email address.",
      );
    },
  );
});

describe("signup rejection message", () => {
  it("surfaces the database UMass domain message", () => {
    expect(signupErrorMessage({ message: "Use an @umass.edu email address." })).toBe(
      "Use an @umass.edu email address.",
    );
  });

  it("falls back when the rejection carries no message", () => {
    const fallback = "Could not create the account. Check the details or try again later.";

    expect(signupErrorMessage({ message: "" })).toBe(fallback);
    expect(signupErrorMessage(null)).toBe(fallback);
  });
});

describe("browser auth client", () => {
  it("stays out of client modules", async () => {
    expect(await Bun.file("lib/supabase/client.ts").exists()).toBe(false);

    const banned = ["lib/supabase/client", "@supabase/ssr", "@supabase/supabase-js"];
    const files = (await sourceFiles("app")).concat(await sourceFiles("lib"));
    const offenders: string[] = [];
    for (const file of files) {
      const source = await Bun.file(file).text();
      if (!isClientModule(source)) continue;
      for (const specifier of banned) {
        if (source.includes(specifier)) offenders.push(`${file} imports ${specifier}`);
      }
    }

    expect(offenders).toEqual([]);
  });
});

async function sourceFiles(dir: string) {
  const glob = new Glob("**/*.{ts,tsx}");
  const files: string[] = [];
  for await (const file of glob.scan({ cwd: dir, onlyFiles: true })) files.push(join(dir, file));
  return files;
}

function isClientModule(source: string) {
  return source.startsWith('"use client"') || source.startsWith("'use client'");
}
