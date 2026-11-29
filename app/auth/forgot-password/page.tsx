import { KeyIcon } from "@heroicons/react/24/outline";
import Link from "next/link";

import { requestPasswordReset } from "../actions";

type ForgotPasswordPageProps = {
  searchParams: Promise<{ error?: string | string[]; sent?: string | string[] }>;
};

export default async function ForgotPasswordPage({ searchParams }: ForgotPasswordPageProps) {
  const params = await searchParams;
  const sent = Array.isArray(params.sent) ? params.sent[0] : params.sent;
  const error = Array.isArray(params.error) ? params.error[0] : params.error;
  const errorMessage =
    error === "email"
      ? "Use a valid @umass.edu email address."
      : error === "send"
        ? "Could not send a reset link. Try again."
        : undefined;

  return (
    <main className="page-shell">
      <section className="panel mx-auto max-w-md space-y-6">
        <div className="text-center">
          <KeyIcon className="mx-auto mb-3 size-12" aria-hidden="true" />
          <h1 className="text-3xl font-bold">Reset your password</h1>
          <p className="mt-2 text-muted-foreground">
            Enter your UMass email and we will send you a reset link.
          </p>
        </div>
        {sent === "1" ? (
          <output className="block rounded-md bg-green-50 p-3 text-sm text-green-800">
            If an account exists for that email, we sent a password reset link.
          </output>
        ) : (
          <form action={requestPasswordReset} className="space-y-4">
            {errorMessage ? (
              <p className="rounded-md bg-red-50 p-3 text-sm text-red-700" role="alert">
                {errorMessage}
              </p>
            ) : null}
            <label className="block space-y-2">
              <span className="text-sm font-medium">UMass email</span>
              <input className="field" name="email" type="email" autoComplete="email" required />
            </label>
            <button className="button-primary w-full" type="submit">
              Send reset link
            </button>
          </form>
        )}
        <p className="text-center text-sm">
          <Link className="text-link" href="/auth/signin">
            Back to sign in
          </Link>
        </p>
      </section>
    </main>
  );
}
