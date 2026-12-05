# Airport Buddy

Airport Buddy helps UMass students find other travelers whose airport waiting windows overlap. The app supports active airports worldwide and keeps contact details private until both travelers consent.

The stack is Next.js 16 on the Bun 1.4 runtime, Supabase Auth, Postgres, Row Level Security, database functions, and a Supabase Edge Function.

## Run the app locally

Install Bun 1.4 and Docker Desktop. Then run:

```powershell
bun install
bun run supabase:start
```

Copy the environment template:

```powershell
Copy-Item .env.example .env.local
```

Run `bunx supabase status`. Copy the local API URL, publishable key, and service-role key into these `.env.local` fields:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable-key>
SUPABASE_SERVICE_ROLE_KEY=<service-role-key>
```

Keep `APP_URL=http://localhost:3000`. Replace `MATCH_NOTIFICATION_WORKER_SECRET` with a long random value. The local app does not need a working Resend key unless you exercise the match-notification worker.

Apply the schema and load airports:

```powershell
bun run db:reset
bun run data:airports:import
bun run dev
```

Open these local services:

- App: `http://localhost:3000`
- Supabase Studio: `http://127.0.0.1:54323`
- Mailpit: `http://127.0.0.1:54324`

Mailpit receives local Supabase Auth messages, including signup confirmations and password-reset links. Match notifications use the Resend API and are not Auth mail.

Stop the local stack with `bun run supabase:stop`.

## Auth email

Sign up and reset passwords against the local API at `http://127.0.0.1:54321`. Open Mailpit at `http://127.0.0.1:54324` and read the confirmation link there.

`getPublicConfig` throws when `NEXT_PUBLIC_SUPABASE_URL` is `https://fgyazpomcyvbfkuytgkr.supabase.co` and this process is not Vercel with an `https://` `APP_URL`. `bun test`, `bun run dev`, and a local `bun start` stop before they call that project. A Vercel production deploy can use the hosted URL.

Signup calls `signupFieldError` on the server before `signUp`. The address must be a real `@umass.edu` mailbox. Addresses at `gmail.com`, `yahoo.com`, `mailinator.com`, and `example.com` never reach Supabase. Do not `POST` to the hosted `/auth/v1/signup` from a script. That request skips the app and sends a real confirmation email.

The migration defines `public.restrict_signup_to_umass`. `bunx supabase db push` does not attach the hook. In the dashboard for project `fgyazpomcyvbfkuytgkr`, do these steps by hand.

1. Open **Authentication**, then **Hooks**. Set **Before user created** to the Postgres function `public.restrict_signup_to_umass`.
2. Open **Authentication**, then **Emails**, then **SMTP Settings**. Configure custom SMTP. Verify SPF, DKIM, and DMARC for the sender domain. The built-in Auth mailer is the service that reported the bounce rate.
3. Open **Authentication**, then **Bot and Abuse Protection**. Enable CAPTCHA so a script that has the publishable key cannot finish signup.
4. Open **Authentication**, then **URL Configuration**. Set **Site URL** to the production origin. Add `https://<app-origin>/auth/callback` and `http://localhost:3000/auth/callback` to the redirect allow list. Keep the confirm-signup template on `{{ .ConfirmationURL }}`.
5. Open **Authentication**, then **Users**. Delete the probe accounts from 28 Nov 2026. This app does not delete users.

`GET /auth/v1/verify` returns `Invalid email verification type` when `type` is not `signup`, `invite`, `magiclink`, `recovery`, `email_change`, or `email`. This app does not call that endpoint. The email template builds the confirm link. Leave the template on `{{ .ConfirmationURL }}`. If you replace it, send `token_hash` to `/auth/callback` with `type=signup`. Do not append a path to `{{ .ConfirmationURL }}`. That can change `type`. The callback exchanges a PKCE `code`. It also accepts `token_hash` for the types above. Signup sets `emailRedirectTo` to `/auth/callback?next=/trips`. Current Auth escapes `redirect_to` when the URL contains `=`, so `type` stays `signup`.

## Manage the database

`bun run db:reset` destroys the local database, reapplies every migration in `supabase/migrations`, and leaves the airport table empty. Import the airport catalog again after each reset.

Run the database and application checks with:

```powershell
bun run db:test
bun run check
```

When the schema changes, regenerate `lib/database.types.ts` from the same Supabase instance before changing application callers.

## Refresh the airport catalog

The catalog comes from the public-domain OurAirports dataset. Download and import it in one bounded-memory pass:

```powershell
bun run data:airports:import
```

The command streams the country list into a small code-to-name map, then streams airport rows through normalization in 1,000-row batches. It derives an IANA timezone from each airport's coordinates and never writes an intermediate catalog file. Every batch lands in one immutable generation. After every batch succeeds, one database transaction changes the active-generation pointer. Searches continue using the prior complete generation until that change. The importer then removes unreferenced rows from older generations in bounded batches.

Pass `--airports`, `--countries`, `--batch-size`, `--prune-batch-size`, `--attempts`, or `--retry-delay-ms` to override the defaults.

## Architecture

- Supabase Auth owns accounts, email confirmation, sessions, and password recovery. A Before User Created hook calls `public.restrict_signup_to_umass` so client-side validation cannot bypass the `@umass.edu` rule.
- Row Level Security lets users read only their own trip and matches in which they participate. The notification outbox is unavailable to browser clients.
- Transactional Postgres functions save trips, recalculate matches, record consent, and enqueue notifications. The transaction prevents a match from existing without its notification work.
- `pg_trgm` indexes power fuzzy airport search in Postgres. The browser receives at most ten results and never downloads the full catalog.
- The notification Edge Function claims leased outbox rows, sends mail through Resend, and records success or retry state. Each request uses the outbox ID as its Resend idempotency key, so a retry cannot send the same message twice. Schedule the worker outside request handling so failed messages remain recoverable.

Arrival times and waiting-window boundaries use Postgres `timestamptz` values. The server stores UTC instants. The browser formats those instants in the end user's local timezone.

## Deploy to production

Create a Supabase project and a separate hosting environment for the Next.js app. Do not reuse local keys or the local database.

1. Authenticate and link the repository:

   ```powershell
   bunx supabase login
   bunx supabase link --project-ref <project-ref>
   ```

2. Apply the committed schema:

   ```powershell
   bunx supabase db push
   ```

3. Complete the Auth email checklist above. It sets the Site URL, the `/auth/callback` redirect, the Before User Created hook, custom SMTP, and CAPTCHA. Keep email confirmations enabled.

4. Set the production Next.js environment variables. Use the hosted project URL and publishable key. Keep the service-role key and worker secret server-only.

5. Import the current airport catalog with the production project URL and service-role key loaded in the shell:

   ```powershell
   bun run data:airports:import
   ```

6. Store the Edge Function secrets in Supabase and deploy the worker:

   ```powershell
   bunx supabase secrets set MATCH_NOTIFICATION_WORKER_SECRET=<secret> RESEND_API_KEY=<key> EMAIL_FROM=<sender> APP_URL=https://<app-domain>
   bunx supabase functions deploy process-match-notifications
   ```

7. Create a Supabase Cron job that sends a `POST` request to the deployed `process-match-notifications` function. Set its `Authorization` header to `Bearer <MATCH_NOTIFICATION_WORKER_SECRET>`. Run the job every minute and keep the secret out of migrations.

8. Run `bun run check` against production configuration in CI. Deploy the Next.js app only after the schema, airport import, Auth email, password recovery, and notification worker checks pass in staging. Production functions run on the Bun 1.4 runtime.

Enable Supabase backups and point-in-time recovery before accepting real users. Perform a restore test and record the rollback procedure for both the database migration and the web deployment.
