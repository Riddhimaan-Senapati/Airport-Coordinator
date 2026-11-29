"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { getTextField } from "../../lib/form-data";
import { signupErrorMessage, signupFieldError } from "../../lib/signup";
import { createClient } from "../../lib/supabase/server";
import { UMASS_EMAIL_ERROR } from "../../lib/umass-email";

async function requestOrigin() {
  const headerStore = await headers();
  const origin = headerStore.get("origin");
  if (origin) return origin;
  const host = headerStore.get("x-forwarded-host") ?? headerStore.get("host");
  const proto = headerStore.get("x-forwarded-proto") ?? "http";
  return host ? `${proto}://${host}` : "http://localhost:3000";
}

export async function signIn(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: getTextField(formData, "email"),
    password: getTextField(formData, "password"),
  });
  if (error) redirect("/auth/signin?error=credentials");
  redirect("/trips");
}

export async function signUp(formData: FormData) {
  const name = getTextField(formData, "name").trim();
  const email = getTextField(formData, "email").trim().toLowerCase();
  const password = getTextField(formData, "password");
  const confirmPassword = getTextField(formData, "confirmPassword");
  const fieldError = signupFieldError({ name, email, password, confirmPassword });
  if (fieldError === UMASS_EMAIL_ERROR) redirect("/auth/signup?error=email");
  if (fieldError === "Passwords do not match.") redirect("/auth/signup?error=mismatch");
  if (fieldError) redirect("/auth/signup?error=details");

  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { name },
      emailRedirectTo: `${await requestOrigin()}/auth/callback?next=/trips`,
    },
  });
  if (error) {
    const code =
      signupErrorMessage(error) === "Use an @umass.edu email address." ? "domain" : "unavailable";
    redirect(`/auth/signup?error=${code}`);
  }
  redirect("/auth/signup?sent=1");
}

export async function requestPasswordReset(formData: FormData) {
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(getTextField(formData, "email"), {
    redirectTo: `${await requestOrigin()}/auth/callback?next=/auth/reset-password`,
  });
  redirect("/auth/forgot-password?sent=1");
}

export async function updatePassword(formData: FormData) {
  const password = getTextField(formData, "password");
  const confirmPassword = getTextField(formData, "confirmPassword");
  if (password !== confirmPassword) redirect("/auth/reset-password?error=mismatch");
  if (password.length < 12 || password.length > 128) redirect("/auth/reset-password?error=length");

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) redirect("/auth/reset-password?error=invalid");
  await supabase.auth.signOut();
  redirect("/auth/signin?reset=success");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
