import { PaperAirplaneIcon } from "@heroicons/react/24/outline";
import Link from "next/link";

import { signIn } from "../actions";

type SigninPageProps = {
  searchParams: Promise<{ error?: string | string[]; reset?: string | string[] }>;
};

export default async function SigninPage({ searchParams }: SigninPageProps) {
  const { error, reset } = await searchParams;
  const notice =
    reset === "success" ? "Password updated. Sign in with your new password." : undefined;
  const signinError =
    error === "callback"
      ? "This authentication link is invalid or has expired."
      : error === "credentials"
        ? "Invalid email or password, or the email has not been verified."
        : undefined;

  return (
    <main className="page-shell">
      <section className="panel mx-auto max-w-md space-y-6">
        <div className="text-center">
          <PaperAirplaneIcon className="mx-auto mb-3 size-12" aria-hidden="true" />
          <h1 className="text-3xl font-bold">Sign in</h1>
          <p className="mt-2 text-muted-foreground">Welcome back.</p>
        </div>
        <form action={signIn} className="space-y-4">
          {notice ? (
            <output className="block rounded-md bg-green-50 p-3 text-sm text-green-800">
              {notice}
            </output>
          ) : null}
          {signinError ? (
            <p className="rounded-md bg-red-50 p-3 text-sm text-red-700" role="alert">
              {signinError}
            </p>
          ) : null}
          <label className="block space-y-2">
            <span className="text-sm font-medium">UMass email</span>
            <input className="field" name="email" type="email" autoComplete="email" required />
          </label>
          <label className="block space-y-2">
            <span className="text-sm font-medium">Password</span>
            <input
              className="field"
              name="password"
              type="password"
              autoComplete="current-password"
              maxLength={128}
              required
            />
          </label>
          <button className="button-primary w-full" type="submit">
            Sign in
          </button>
        </form>
        <p className="text-center text-sm">
          <Link className="text-link" href="/auth/forgot-password">
            Forgot your password?
          </Link>
        </p>
        <p className="text-center text-sm text-muted-foreground">
          Need an account?{" "}
          <Link className="text-link" href="/auth/signup">
            Sign up
          </Link>
        </p>
      </section>
    </main>
  );
}
