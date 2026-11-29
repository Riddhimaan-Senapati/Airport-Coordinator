import { afterEach, describe, expect, it } from "vitest";

import { getPublicConfig } from "../lib/supabase/public-config";

const hostedUrl = "https://fgyazpomcyvbfkuytgkr.supabase.co";

describe("hosted auth target", () => {
  const previous = {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    key: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    nodeEnv: process.env.NODE_ENV,
  };

  afterEach(() => {
    restore("NEXT_PUBLIC_SUPABASE_URL", previous.url);
    restore("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", previous.key);
    restore("NODE_ENV", previous.nodeEnv);
  });

  it("refuses the hosted project outside production", () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = hostedUrl;
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";
    writeEnv("NODE_ENV", "test");

    expect(() => getPublicConfig()).toThrow(/fgyazpomcyvbfkuytgkr/);
  });

  it("allows the hosted project in production and local URLs in tests", () => {
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";

    writeEnv("NODE_ENV", "production");
    process.env.NEXT_PUBLIC_SUPABASE_URL = hostedUrl;
    expect(getPublicConfig().url).toBe(hostedUrl);

    writeEnv("NODE_ENV", "test");
    process.env.NEXT_PUBLIC_SUPABASE_URL = "http://127.0.0.1:54321";
    expect(getPublicConfig().url).toBe("http://127.0.0.1:54321");

    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://ci.example.supabase.co";
    expect(getPublicConfig().url).toBe("https://ci.example.supabase.co");
  });
});

function restore(
  name: "NEXT_PUBLIC_SUPABASE_URL" | "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY" | "NODE_ENV",
  value: string | undefined,
) {
  writeEnv(name, value);
}

function writeEnv(
  name: "NEXT_PUBLIC_SUPABASE_URL" | "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY" | "NODE_ENV",
  value: string | undefined,
) {
  const env = process.env as Record<string, string | undefined>;
  if (value === undefined) {
    delete env[name];
    return;
  }

  env[name] = value;
}
