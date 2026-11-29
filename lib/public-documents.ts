const paperAirplanePath =
  "M6 12 3.269 3.125A59.769 59.769 0 0 1 21.485 12 59.768 59.768 0 0 1 3.27 20.875L5.999 12Zm0 0h7.5";
const userGroupPath =
  "M18 18.72a9.094 9.094 0 0 0 3.741-.479 3 3 0 0 0-4.682-2.72m.94 3.198.001.031c0 .225-.012.447-.037.666A11.944 11.944 0 0 1 12 21c-2.17 0-4.207-.576-5.963-1.584A6.062 6.062 0 0 1 6 18.719m12 0a5.971 5.971 0 0 0-.941-3.197m0 0A5.995 5.995 0 0 0 12 12.75a5.995 5.995 0 0 0-5.058 2.772m0 0a3 3 0 0 0-4.681 2.72 8.986 8.986 0 0 0 3.74.477m.94-3.197a5.971 5.971 0 0 0-.94 3.197M15 6.75a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm6 3a2.25 2.25 0 1 1-4.5 0 2.25 2.25 0 0 1 4.5 0Zm-13.5 0a2.25 2.25 0 1 1-4.5 0 2.25 2.25 0 0 1 4.5 0Z";
const clockPath = "M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z";
const shieldCheckPath =
  "M9 12.75 11.25 15 15 9.75m-3-7.036A11.959 11.959 0 0 1 3.598 6 11.99 11.99 0 0 0 3 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285Z";

const benefits = [
  {
    title: "Match overlapping windows",
    description: "A match appears only when both travelers' airport waiting windows overlap.",
    path: userGroupPath,
  },
  {
    title: "Choose your window",
    description: "Set how long you can wait and only see arrivals inside that range.",
    path: clockPath,
  },
  {
    title: "Keep access restricted",
    description: "Email addresses stay private until both travelers agree to connect.",
    path: shieldCheckPath,
  },
] as const;

export function homeDocument(stylesheets: string[]) {
  const cards = benefits
    .map(
      ({ title, description, path }) =>
        `<article class="panel text-center">${icon("mx-auto mb-4 size-10", path)}<h2 class="text-xl font-semibold">${title}</h2><p class="mt-2 text-muted-foreground">${description}</p></article>`,
    )
    .join("");
  const body = `<main class="page-shell"><div class="mx-auto max-w-4xl space-y-12"><section class="space-y-6 text-center">${icon("mx-auto size-16", paperAirplanePath)}<h1 class="text-5xl font-bold tracking-tight">Airport Buddy</h1><p class="mx-auto max-w-2xl text-xl text-muted-foreground">Coordinate airport arrivals with other UMass students and share the ride to campus.</p><div class="flex justify-center gap-4"><a class="button-primary" href="/auth/signin">Sign in</a><a class="button-secondary" href="/auth/signup">Create account</a></div></section><section class="grid gap-6 md:grid-cols-3" aria-label="Benefits">${cards}</section><p class="text-center text-sm text-muted-foreground"><a class="text-link" href="/privacy">Read the privacy notice</a></p></div></main>`;
  return htmlDocument({
    title: "Airport Buddy",
    description: "Coordinate airport arrivals with other UMass students.",
    stylesheets,
    body,
  });
}

const signInErrors: Record<string, string> = {
  callback: "This authentication link is invalid or has expired.",
  credentials: "Invalid email or password, or the email has not been verified.",
  email: "Use a valid @umass.edu email address.",
  unavailable: "Could not sign in. Try again.",
};

export function signInDocument(stylesheets: string[], query: { error?: string; reset?: string }) {
  const notice =
    query.reset === "success" ? "Password updated. Sign in with your new password." : undefined;
  const signinError = signInErrors[query.error ?? ""];
  const noticeHtml = notice
    ? `<output class="block rounded-md bg-green-50 p-3 text-sm text-green-800">${notice}</output>`
    : "";
  const errorHtml = signinError
    ? `<p class="rounded-md bg-red-50 p-3 text-sm text-red-700" role="alert">${signinError}</p>`
    : "";
  const body = `<main class="page-shell"><section class="panel mx-auto max-w-md space-y-6"><div class="text-center">${icon("mx-auto mb-3 size-12", paperAirplanePath)}<h1 class="text-3xl font-bold">Sign in</h1><p class="mt-2 text-muted-foreground">Welcome back.</p></div><form action="/auth/signin" method="post" class="space-y-4">${noticeHtml}${errorHtml}<label class="block space-y-2"><span class="text-sm font-medium">UMass email</span><input class="field" name="email" type="email" autocomplete="email" required=""></label><label class="block space-y-2"><span class="text-sm font-medium">Password</span><input class="field" name="password" type="password" autocomplete="current-password" maxlength="128" required=""></label><button class="button-primary w-full" type="submit">Sign in</button></form><p class="text-center text-sm"><a class="text-link" href="/auth/forgot-password">Forgot your password?</a></p><p class="text-center text-sm text-muted-foreground">Need an account? <a class="text-link" href="/auth/signup">Sign up</a></p></section></main>`;
  return htmlDocument({
    title: "Airport Buddy",
    description: "Coordinate airport arrivals with other UMass students.",
    stylesheets,
    body,
  });
}

function icon(className: string, path: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" aria-hidden="true" data-slot="icon" class="${className}"><path stroke-linecap="round" stroke-linejoin="round" d="${path}"></path></svg>`;
}

function htmlDocument({
  title,
  description,
  stylesheets,
  body,
}: {
  title: string;
  description: string;
  stylesheets: string[];
  body: string;
}) {
  const links = stylesheets.map((href) => `<link rel="stylesheet" href="${href}"/>`).join("");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title><meta name="description" content="${description}"/>${links}</head><body>${body}</body></html>`;
}
