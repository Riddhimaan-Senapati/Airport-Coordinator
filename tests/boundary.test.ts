import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it, vi } from "vitest";

vi.mock("../app/trips/actions", () => ({ deleteTrip: vi.fn() }));

import { signupErrorMessage, signupFieldError } from "../lib/signup";
import { confirmTripCancellation } from "../app/trips/cancel-trip-button";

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
  it("stays out of client modules", () => {
    expect(existsSync("lib/supabase/client.ts")).toBe(false);

    const banned = ["lib/supabase/client", "@supabase/ssr", "@supabase/supabase-js"];
    const offenders = sourceFiles("app")
      .concat(sourceFiles("lib"))
      .filter((file) => isClientModule(readFileSync(file, "utf8")))
      .flatMap((file) =>
        banned
          .filter((specifier) => readFileSync(file, "utf8").includes(specifier))
          .map((specifier) => `${file} imports ${specifier}`),
      );

    expect(offenders).toEqual([]);
  });
});

function sourceFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return path.endsWith(".ts") || path.endsWith(".tsx") ? [path] : [];
  });
}

function isClientModule(source: string) {
  return source.startsWith('"use client"') || source.startsWith("'use client'");
}
