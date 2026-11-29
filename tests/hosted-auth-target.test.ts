import { afterEach, describe, expect, it } from "bun:test";

import { getPublicConfig } from "../lib/supabase/public-config";

const hostedUrl = "https://fgyazpomcyvbfkuytgkr.supabase.co";

describe("hosted auth target", () => {
  const previous = {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    key: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    nodeEnv: process.env.NODE_ENV,
    appUrl: process.env.APP_URL,
    vercel: process.env.VERCEL,
  };

  afterEach(() => {
    restore("NEXT_PUBLIC_SUPABASE_URL", previous.url);
    restore("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", previous.key);
    restore("NODE_ENV", previous.nodeEnv);
    restore("APP_URL", previous.appUrl);
    restore("VERCEL", previous.vercel);
  });

  it("refuses the hosted project outside production and on a local production run", () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = hostedUrl;
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";
    writeEnv("NODE_ENV", "test");
    writeEnv("VERCEL", undefined);
    expect(() => getPublicConfig()).toThrow(/fgyazpomcyvbfkuytgkr/);

    writeEnv("NODE_ENV", "production");
    writeEnv("APP_URL", "http://127.0.0.1:3210");
    expect(() => getPublicConfig()).toThrow(/local run/);
  });

  it("allows the hosted project on Vercel and local URLs in tests", () => {
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";

    writeEnv("NODE_ENV", "production");
    writeEnv("VERCEL", "1");
    writeEnv("APP_URL", "https://airport-coordinator.vercel.app");
    process.env.NEXT_PUBLIC_SUPABASE_URL = hostedUrl;
    expect(getPublicConfig().url).toBe(hostedUrl);

    writeEnv("NODE_ENV", "test");
    writeEnv("VERCEL", undefined);
    process.env.NEXT_PUBLIC_SUPABASE_URL = "http://127.0.0.1:54321";
    expect(getPublicConfig().url).toBe("http://127.0.0.1:54321");

    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://ci.example.supabase.co";
    expect(getPublicConfig().url).toBe("https://ci.example.supabase.co");
  });
});

function restore(name: EnvName, value: string | undefined) {
  writeEnv(name, value);
}

type EnvName =
  | "NEXT_PUBLIC_SUPABASE_URL"
  | "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"
  | "NODE_ENV"
  | "APP_URL"
  | "VERCEL";

function writeEnv(name: EnvName, value: string | undefined) {
  const env = process.env as Record<string, string | undefined>;
  if (value === undefined) {
    delete env[name];
    return;
  }
  env[name] = value;
}
