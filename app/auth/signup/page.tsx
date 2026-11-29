import { PaperAirplaneIcon } from "@heroicons/react/24/outline";
import Link from "next/link";

import { signUp } from "../actions";

type SignUpPageProps = {
  searchParams: Promise<{
    error?: string | string[];
    message?: string | string[];
    sent?: string | string[];
  }>;
};

const signupMessages: Record<string, { text: string; success: boolean }> = {
  sent: {
    text: "Check your UMass inbox to verify your email, then sign in.",
    success: true,
  },
  email: { text: "Use a valid @umass.edu email address.", success: false },
  mismatch: { text: "Passwords do not match.", success: false },
  details: {
    text: "Enter your name and a password between 12 and 128 characters.",
    success: false,
  },
};

const providerMessages = new Set([
  "Use an @umass.edu email address.",
  "Could not create the account. Check the details or try again later.",
  "Could not create the account. Try again later.",
]);

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function SignUpPage({ searchParams }: SignUpPageProps) {
  const params = await searchParams;
  const error = firstParam(params.error);
  const sent = firstParam(params.sent);
  const detail = firstParam(params.message);
  const known = signupMessages[sent === "1" ? "sent" : (error ?? "")];
  const message =
    known ??
    (detail
      ? {
          text: providerMessages.has(detail)
            ? detail
            : "Could not create the account. Check the details or try again later.",
          success: false,
        }
      : undefined);

  return (
    <main className="page-shell">
      <section className="panel mx-auto max-w-md space-y-6">
        <div className="text-center">
          <PaperAirplaneIcon className="mx-auto mb-3 size-12" aria-hidden="true" />
          <h1 className="text-3xl font-bold">Create an account</h1>
          <p className="mt-2 text-muted-foreground">Use your UMass email address.</p>
        </div>
        <form action={signUp} className="space-y-4">
          {message ? (
            <p
              className={`rounded-md p-3 text-sm ${message.success ? "bg-green-50 text-green-800" : "bg-red-50 text-red-700"}`}
              role={message.success ? "status" : "alert"}
            >
              {message.text}
            </p>
          ) : null}
          <label className="block space-y-2">
            <span className="text-sm font-medium">Name</span>
            <input className="field" name="name" autoComplete="name" required />
          </label>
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
              autoComplete="new-password"
              minLength={12}
              maxLength={128}
              required
            />
          </label>
          <label className="block space-y-2">
            <span className="text-sm font-medium">Confirm password</span>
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
            Create account
          </button>
        </form>
        <p className="text-center text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link className="text-link" href="/auth/signin">
            Sign in
          </Link>
        </p>
      </section>
    </main>
  );
}
