import { beforeEach, describe, expect, it, mock, vi } from "bun:test";

const mocks = {
  createClient: vi.fn(),
  getIdentity: vi.fn(),
  headers: vi.fn(),
  resetPasswordForEmail: vi.fn(),
  signInWithPassword: vi.fn(),
  signOut: vi.fn(),
  signUp: vi.fn(),
  updateUser: vi.fn(),
};

void mock.module("server-only", () => ({}));
void mock.module("next/headers", () => ({
  cookies: vi.fn(),
  headers: mocks.headers,
}));
void mock.module("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));
void mock.module("../lib/supabase/server", () => ({
  createClient: mocks.createClient,
  getIdentity: mocks.getIdentity,
}));

const { requestPasswordReset, signIn, signOut, signUp, updatePassword } =
  await import("../app/auth/actions");

const origin = "https://airport.example";

beforeEach(() => {
  mocks.createClient.mockReset();
  mocks.getIdentity.mockReset();
  mocks.headers.mockReset();
  mocks.resetPasswordForEmail.mockReset();
  mocks.signInWithPassword.mockReset();
  mocks.signOut.mockReset();
  mocks.signUp.mockReset();
  mocks.updateUser.mockReset();
  mocks.createClient.mockResolvedValue({
    auth: {
      resetPasswordForEmail: mocks.resetPasswordForEmail,
      signInWithPassword: mocks.signInWithPassword,
      signOut: mocks.signOut,
      signUp: mocks.signUp,
      updateUser: mocks.updateUser,
    },
  });
  mocks.headers.mockResolvedValue(new Headers({ origin }));
  mocks.getIdentity.mockResolvedValue(null);
});

function form(fields: Record<string, string>) {
  const formData = new FormData();
  for (const [name, value] of Object.entries(fields)) formData.set(name, value);
  return formData;
}

const signupFields = {
  confirmPassword: "correct-horse",
  email: "  Student@UMASS.EDU ",
  name: "Ada Lovelace",
  password: "correct-horse",
};

describe("sign in", () => {
  it.each([
    "probe1842@gmail.com",
    "student@sub.umass.edu",
    "not-an-email",
    "student@umass.edu,second@umass.edu",
  ])("rejects %s before calling Supabase", async (email) => {
    await expect(signIn(form({ email, password: "secret" }))).rejects.toThrow(
      "NEXT_REDIRECT:/auth/signin?error=email",
    );
    expect(mocks.createClient).not.toHaveBeenCalled();
    expect(mocks.signInWithPassword).not.toHaveBeenCalled();
  });

  it("sends a normalized UMass address and opens the trip list", async () => {
    mocks.signInWithPassword.mockResolvedValue({ error: null });

    await expect(signIn(form({ email: signupFields.email, password: " secret " }))).rejects.toThrow(
      "NEXT_REDIRECT:/trips",
    );
    expect(mocks.signInWithPassword).toHaveBeenCalledWith({
      email: "student@umass.edu",
      password: " secret ",
    });
  });

  it("shows the credential failure", async () => {
    mocks.signInWithPassword.mockResolvedValue({ error: { message: "Invalid login credentials" } });

    await expect(
      signIn(form({ email: "student@umass.edu", password: "wrong-password" })),
    ).rejects.toThrow("NEXT_REDIRECT:/auth/signin?error=credentials");
  });

  it("leaves a configuration refusal visible", async () => {
    mocks.createClient.mockRejectedValue(
      new Error("Refusing hosted Supabase project from a local run."),
    );

    await expect(
      signIn(form({ email: "student@umass.edu", password: "correct-horse" })),
    ).rejects.toThrow(/Refusing hosted Supabase project/);
  });

  it("shows a retry message when sign-in throws", async () => {
    mocks.signInWithPassword.mockRejectedValue(new Error("network"));

    await expect(
      signIn(form({ email: "student@umass.edu", password: "correct-horse" })),
    ).rejects.toThrow("NEXT_REDIRECT:/auth/signin?error=unavailable");
  });
});

describe("sign up", () => {
  it("rejects a password mismatch before the auth call", async () => {
    await expect(
      signUp(form({ ...signupFields, confirmPassword: "other-horsexx", email: "a@gmail.com" })),
    ).rejects.toThrow("NEXT_REDIRECT:/auth/signup?error=mismatch");
    expect(mocks.signUp).not.toHaveBeenCalled();
  });

  it("rejects a missing name or a password outside 12 to 128 characters", async () => {
    await expect(signUp(form({ ...signupFields, name: "   " }))).rejects.toThrow(
      "NEXT_REDIRECT:/auth/signup?error=details",
    );
    await expect(
      signUp(form({ ...signupFields, password: "short", confirmPassword: "short" })),
    ).rejects.toThrow("NEXT_REDIRECT:/auth/signup?error=details");
    expect(mocks.signUp).not.toHaveBeenCalled();
  });

  it("rejects a non-UMass address before the auth call", async () => {
    await expect(signUp(form({ ...signupFields, email: "probe1842@gmail.com" }))).rejects.toThrow(
      "NEXT_REDIRECT:/auth/signup?error=email",
    );
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it("sends the verification link back to this site", async () => {
    mocks.signUp.mockResolvedValue({ error: null });

    await expect(signUp(form(signupFields))).rejects.toThrow("NEXT_REDIRECT:/auth/signup?sent=1");
    expect(mocks.signUp).toHaveBeenCalledWith({
      email: "student@umass.edu",
      password: "correct-horse",
      options: {
        data: { name: "Ada Lovelace" },
        emailRedirectTo: `${origin}/auth/callback?next=/trips`,
      },
    });
  });

  it("surfaces the auth provider message", async () => {
    const message = "Use an @umass.edu email address.";
    mocks.signUp.mockResolvedValue({ error: { message } });

    await expect(signUp(form(signupFields))).rejects.toThrow(
      `NEXT_REDIRECT:/auth/signup?message=${encodeURIComponent(message)}`,
    );
  });

  it("uses the fallback when the provider message is blank", async () => {
    const fallback = "Could not create the account. Check the details or try again later.";
    mocks.signUp.mockResolvedValue({ error: { message: "  " } });

    await expect(signUp(form(signupFields))).rejects.toThrow(
      `NEXT_REDIRECT:/auth/signup?message=${encodeURIComponent(fallback)}`,
    );
  });

  it("shows a retry message when signup throws", async () => {
    mocks.signUp.mockRejectedValue(new Error("down"));

    await expect(signUp(form(signupFields))).rejects.toThrow(
      `NEXT_REDIRECT:/auth/signup?message=${encodeURIComponent("Could not create the account. Try again later.")}`,
    );
  });
});

describe("password reset request", () => {
  it("rejects a non-UMass address before the auth call", async () => {
    await expect(requestPasswordReset(form({ email: "someone@example.com" }))).rejects.toThrow(
      "NEXT_REDIRECT:/auth/forgot-password?error=email",
    );
    expect(mocks.resetPasswordForEmail).not.toHaveBeenCalled();
  });

  it("confirms the request even when the address is unknown", async () => {
    mocks.resetPasswordForEmail.mockResolvedValue({ error: { message: "User not found" } });

    await expect(requestPasswordReset(form({ email: "student@umass.edu" }))).rejects.toThrow(
      "NEXT_REDIRECT:/auth/forgot-password?sent=1",
    );
    expect(mocks.resetPasswordForEmail).toHaveBeenCalledWith("student@umass.edu", {
      redirectTo: `${origin}/auth/callback?next=/auth/reset-password`,
    });
  });

  it("builds the redirect from the forwarded host when origin is absent", async () => {
    mocks.headers.mockResolvedValue(
      new Headers({ "x-forwarded-host": "airport.example", "x-forwarded-proto": "https" }),
    );
    mocks.resetPasswordForEmail.mockResolvedValue({ error: null });

    await expect(requestPasswordReset(form({ email: "student@umass.edu" }))).rejects.toThrow(
      "NEXT_REDIRECT:/auth/forgot-password?sent=1",
    );
    expect(mocks.resetPasswordForEmail).toHaveBeenCalledWith("student@umass.edu", {
      redirectTo: "https://airport.example/auth/callback?next=/auth/reset-password",
    });
  });

  it("shows a retry message when the reset request throws", async () => {
    mocks.resetPasswordForEmail.mockRejectedValue(new Error("down"));

    await expect(requestPasswordReset(form({ email: "student@umass.edu" }))).rejects.toThrow(
      "NEXT_REDIRECT:/auth/forgot-password?error=send",
    );
  });
});

describe("password update", () => {
  it("rejects a mismatch before the auth call", async () => {
    await expect(
      updatePassword(form({ password: "correct-horse", confirmPassword: "other-horsexx" })),
    ).rejects.toThrow("NEXT_REDIRECT:/auth/reset-password?error=mismatch");
    expect(mocks.updateUser).not.toHaveBeenCalled();
  });

  it.each(["short", "x".repeat(129)])("rejects password length %s", async (password) => {
    await expect(updatePassword(form({ password, confirmPassword: password }))).rejects.toThrow(
      "NEXT_REDIRECT:/auth/reset-password?error=length",
    );
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it("requires a session before changing the password", async () => {
    await expect(
      updatePassword(form({ password: "correct-horse", confirmPassword: "correct-horse" })),
    ).rejects.toThrow("NEXT_REDIRECT:/auth/reset-password?error=invalid");
    expect(mocks.updateUser).not.toHaveBeenCalled();
  });

  it("keeps the session when the password update is rejected", async () => {
    mocks.getIdentity.mockResolvedValue({ email: "student@umass.edu", id: "user-id" });
    mocks.updateUser.mockResolvedValue({ error: { message: "expired" } });

    await expect(
      updatePassword(form({ password: "correct-horse", confirmPassword: "correct-horse" })),
    ).rejects.toThrow("NEXT_REDIRECT:/auth/reset-password?error=invalid");
    expect(mocks.signOut).not.toHaveBeenCalled();
  });

  it("signs out and returns to sign-in after a new password is saved", async () => {
    mocks.getIdentity.mockResolvedValue({ email: "student@umass.edu", id: "user-id" });
    mocks.updateUser.mockResolvedValue({ error: null });
    mocks.signOut.mockResolvedValue({ error: null });

    await expect(
      updatePassword(form({ password: "correct-horse", confirmPassword: "correct-horse" })),
    ).rejects.toThrow("NEXT_REDIRECT:/auth/signin?reset=success");
    expect(mocks.updateUser).toHaveBeenCalledWith({ password: "correct-horse" });
    expect(mocks.signOut).toHaveBeenCalledOnce();
    expect(mocks.updateUser.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.signOut.mock.invocationCallOrder[0],
    );
  });

  it("shows a retry message when the update throws", async () => {
    mocks.getIdentity.mockResolvedValue({ email: "student@umass.edu", id: "user-id" });
    mocks.updateUser.mockRejectedValue(new Error("down"));

    await expect(
      updatePassword(form({ password: "correct-horse", confirmPassword: "correct-horse" })),
    ).rejects.toThrow("NEXT_REDIRECT:/auth/reset-password?error=unavailable");
  });
});

describe("sign out", () => {
  it("returns home", async () => {
    mocks.signOut.mockResolvedValue({ error: null });

    await expect(signOut()).rejects.toThrow("NEXT_REDIRECT:/");
    expect(mocks.signOut).toHaveBeenCalledOnce();
  });
});
