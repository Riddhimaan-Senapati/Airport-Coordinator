const hostedAuthHost = "fgyazpomcyvbfkuytgkr.supabase.co";

export class HostedAuthTargetError extends Error {
  constructor(nodeEnv: string | undefined) {
    super(
      `Refusing hosted Supabase project ${hostedAuthHost} when NODE_ENV is ${nodeEnv ?? "unset"}. Use http://127.0.0.1:54321.`,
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

  if (process.env.NODE_ENV !== "production" && isHostedAuthTarget(url)) {
    throw new HostedAuthTargetError(process.env.NODE_ENV);
  }

  return { publishableKey, url };
}

function isHostedAuthTarget(url: string): boolean {
  try {
    return new URL(url).hostname === hostedAuthHost;
  } catch {
    return false;
  }
}
