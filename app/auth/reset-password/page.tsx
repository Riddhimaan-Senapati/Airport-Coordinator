import { KeyIcon } from "@heroicons/react/24/outline";
import Link from "next/link";

import { getCurrentUser } from "../../../lib/supabase/server";
import { updatePassword } from "../actions";

type ResetPasswordPageProps = {
  searchParams: Promise<{ error?: string | string[] }>;
};

export default async function ResetPasswordPage({ searchParams }: ResetPasswordPageProps) {
  const [{ error }, user] = await Promise.all([searchParams, getCurrentUser()]);
  const resetError =
    error === "mismatch"
      ? "Passwords do not match."
      : error === "length"
        ? "Use a password between 12 and 128 characters."
        : error === "invalid"
          ? "This reset link is invalid or has expired. Request a new link."
          : error === "unavailable"
            ? "Could not reset your password. Try again."
            : undefined;

  return (
    <main className="page-shell">
      <section className="panel mx-auto max-w-md space-y-6">
        <div className="text-center">
          <KeyIcon className="mx-auto mb-3 size-12" aria-hidden="true" />
          <h1 className="text-3xl font-bold">Choose a new password</h1>
          <p className="mt-2 text-muted-foreground">Use at least 12 characters.</p>
        </div>
        {user ? (
          <form action={updatePassword} className="space-y-4">
            {resetError ? (
              <p className="rounded-md bg-red-50 p-3 text-sm text-red-700" role="alert">
                {resetError}
              </p>
            ) : null}
            <label className="block space-y-2">
              <span className="text-sm font-medium">New password</span>
              <input
                className="field"
                name="password"
                type="password"
                autoComplete="new-password"
                minLength={12}
                maxLength={128}
                required
              />
            </label>
            <label className="block space-y-2">
              <span className="text-sm font-medium">Confirm new password</span>
              <input
                className="field"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                minLength={12}
                maxLength={128}
                required
              />
            </label>
            <button className="button-primary w-full" type="submit">
              Update password
            </button>
          </form>
        ) : (
          <div className="space-y-4 text-center">
            <p className="rounded-md bg-red-50 p-3 text-sm text-red-700" role="alert">
              This reset link is invalid or has expired.
            </p>
            <Link className="button-primary inline-flex" href="/auth/forgot-password">
              Request a new link
            </Link>
          </div>
        )}
      </section>
    </main>
  );
}
