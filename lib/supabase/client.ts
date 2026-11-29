"use client";

import { createBrowserClient } from "@supabase/ssr";

import type { Database } from "../database.types";
import { getPublicConfig } from "./public-config";

export function createClient() {
  const { publishableKey, url } = getPublicConfig();
  return createBrowserClient<Database>(url, publishableKey);
}
