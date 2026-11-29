"use client";

import { useState, useTransition } from "react";

import { getTextField } from "../../../lib/form-data";
import { createClient } from "../../../lib/supabase/client";
import { HostedAuthTargetError } from "../../../lib/supabase/public-config";
import { parseUmassEmail, UMASS_EMAIL_ERROR } from "../../../lib/umass-email";

type SignupError = { message?: string } | null;

export function signupErrorMessage(error: SignupError): string {
  const message = error?.message?.trim();
  return message ? message : "Could not create the account. Check the details or try again later.";
}

export function signupFieldError(fields: {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
}): string | null {
  if (!parseUmassEmail(fields.email)) {
    return UMASS_EMAIL_ERROR;
  }

  if (fields.password !== fields.confirmPassword) {
    return "Passwords do not match.";
  }

  if (fields.password.length < 12 || fields.password.length > 128 || !fields.name) {
    return "Enter your name and a password between 12 and 128 characters.";
  }

  return null;
}

export function SignupForm() {
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);
  const [pending, startTransition] = useTransition();

  function submit(formData: FormData) {
    setMessage("");
    setSuccess(false);

    const password = getTextField(formData, "password");
    const confirmPassword = getTextField(formData, "confirmPassword");
    const name = getTextField(formData, "name").trim();
    const email = getTextField(formData, "email").trim().toLowerCase();

    const fieldError = signupFieldError({ name, email, password, confirmPassword });
    if (fieldError) {
      setMessage(fieldError);
      return;
    }

    startTransition(async () => {
      try {
        const supabase = createClient();
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { name },
            emailRedirectTo: `${window.location.origin}/auth/callback?next=/trips`,
          },
        });

        if (error) {
          setMessage(signupErrorMessage(error));
          return;
        }

        setSuccess(true);
        setMessage("Check your UMass inbox to verify your email, then sign in.");
      } catch (error) {
        setMessage(
          error instanceof HostedAuthTargetError
            ? error.message
            : "Could not create the account. Try again later.",
        );
      }
    });
  }

  return (
    <form action={submit} className="space-y-4">
      {message ? (
        <p
          className={`rounded-md p-3 text-sm ${success ? "bg-green-50 text-green-800" : "bg-red-50 text-red-700"}`}
          role={success ? "status" : "alert"}
        >
          {message}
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
      <button className="button-primary w-full" type="submit" disabled={pending}>
        {pending ? "Creating account..." : "Create account"}
      </button>
    </form>
  );
}
