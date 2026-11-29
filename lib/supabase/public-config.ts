const hostedAuthHost = "fgyazpomcyvbfkuytgkr.supabase.co";

export class HostedAuthTargetError extends Error {
  constructor() {
    super(
      `Refusing hosted Supabase project ${hostedAuthHost} from a local run. Use http://127.0.0.1:54321.`,
    );
    this.name = "HostedAuthTargetError";
  }
}

export function getPublicConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !publishableKey) {
    throw new Error("Supabase public environment variables are not configured.");
  }

  if (isHostedAuthTarget(url) && isLocalApp()) throw new HostedAuthTargetError();

  return { publishableKey, url };
}

function isHostedAuthTarget(url: string) {
  try {
    return new URL(url).hostname === hostedAuthHost;
  } catch {
    return false;
  }
}

function isLocalApp() {
  if (process.env.NODE_ENV !== "production") return true;
  if (process.env.VERCEL === "1") return false;
  const appUrl = process.env.APP_URL ?? "";
  return !appUrl.startsWith("https://");
}
