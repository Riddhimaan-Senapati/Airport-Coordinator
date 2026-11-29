"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { getTextField } from "../../lib/form-data";
import { signupErrorMessage, signupFieldError } from "../../lib/signup";
import { createClient, getIdentity } from "../../lib/supabase/server";
import { UMASS_EMAIL_ERROR } from "../../lib/umass-email";
import { emailSchema } from "../../lib/validation";

async function requestOrigin() {
  const headerStore = await headers();
  const origin = headerStore.get("origin");
  if (origin) return origin;
  const forwardedHost = firstHeader(headerStore.get("x-forwarded-host"));
  const host = forwardedHost || firstHeader(headerStore.get("host"));
  const proto = firstHeader(headerStore.get("x-forwarded-proto")) || "http";
  return host ? `${proto}://${host}` : "http://localhost:3000";
}

function firstHeader(value: string | null) {
  return value?.split(",")[0]?.trim() ?? "";
}

function readUmassEmail(formData: FormData) {
  const parsed = emailSchema.safeParse(getTextField(formData, "email"));
  return parsed.success ? parsed.data : null;
}

export async function signIn(formData: FormData) {
  const email = readUmassEmail(formData);
  if (!email) redirect("/auth/signin?error=email");

  const result = await passwordSignIn(email, getTextField(formData, "password"));
  if (result === "invalid") redirect("/auth/signin?error=credentials");
  if (result === "failed") redirect("/auth/signin?error=unavailable");
  redirect("/trips");
}

async function passwordSignIn(email: string, password: string) {
  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return error ? "invalid" : "ok";
  } catch {
    return "failed";
  }
}

export async function signUp(formData: FormData) {
  const name = getTextField(formData, "name").trim();
  const emailField = getTextField(formData, "email");
  const password = getTextField(formData, "password");
  const confirmPassword = getTextField(formData, "confirmPassword");
  const fieldError = signupFieldError({
    name,
    email: emailField,
    password,
    confirmPassword,
  });
  if (fieldError === "Passwords do not match.") redirect("/auth/signup?error=mismatch");
  if (fieldError === UMASS_EMAIL_ERROR) redirect("/auth/signup?error=email");
  if (fieldError) redirect("/auth/signup?error=details");

  const email = readUmassEmail(formData);
  if (!email) redirect("/auth/signup?error=email");

  const result = await registerAccount({ email, name, password });
  if (result.status === "error") {
    redirect(`/auth/signup?message=${encodeURIComponent(result.message)}`);
  }
  redirect("/auth/signup?sent=1");
}

async function registerAccount(input: { email: string; name: string; password: string }) {
  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signUp({
      email: input.email,
      password: input.password,
      options: {
        data: { name: input.name },
        emailRedirectTo: `${await requestOrigin()}/auth/callback?next=/trips`,
      },
    });
    if (error) return { status: "error" as const, message: signupErrorMessage(error) };
    return { status: "ok" as const };
  } catch {
    return {
      status: "error" as const,
      message: "Could not create the account. Try again later.",
    };
  }
}

export async function requestPasswordReset(formData: FormData) {
  const email = readUmassEmail(formData);
  if (!email) redirect("/auth/forgot-password?error=email");

  try {
    const supabase = await createClient();
    await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${await requestOrigin()}/auth/callback?next=/auth/reset-password`,
    });
  } catch {
    redirect("/auth/forgot-password?error=send");
  }
  redirect("/auth/forgot-password?sent=1");
}

export async function updatePassword(formData: FormData) {
  const password = getTextField(formData, "password");
  const confirmPassword = getTextField(formData, "confirmPassword");
  if (password !== confirmPassword) redirect("/auth/reset-password?error=mismatch");
  if (password.length < 12 || password.length > 128) redirect("/auth/reset-password?error=length");

  const result = await replacePassword(password);
  if (result === "invalid") redirect("/auth/reset-password?error=invalid");
  if (result === "failed") redirect("/auth/reset-password?error=unavailable");
  redirect("/auth/signin?reset=success");
}

async function replacePassword(password: string) {
  try {
    const supabase = await createClient();
    const identity = await getIdentity(supabase);
    if (!identity) return "invalid";
    const { error } = await supabase.auth.updateUser({ password });
    if (error) return "invalid";
    await supabase.auth.signOut();
    return "ok";
  } catch {
    return "failed";
  }
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
