# Employment Star

Workspace monorepo for the Employment Star job platform on Cloudflare Workers + D1 + R2.

## Repository layout

```
apps/
  web/          Seeker/public app (React Router + Cloudflare Vite plugin) -> www.example.com
  employer/     Employer demo app (separate Worker, login, and cookie)   -> employer.example.com
packages/
  db/           Shared Drizzle schema, repositories, and the only migration history
docs/           Glossary source used by apps/web
```

Both Workers bind the **same D1 database** (`employment-star`) and the **same
R2 bucket** (`employment-star`, binding `COMPANY_LOGOS`), but only
`packages/db` generates or applies migrations. `apps/employer` is a demo of the
employer side: separate employer accounts (`employer_users`), separate sessions
(`employer_sessions`) and cookie (`__es_employer_session`), posting jobs into the
shared `jobs` table and uploading company icons into shared R2, where the seeker
app's jobs API immediately serves them.

## Local development

Requires Node >= 22.22 (see `.nvmrc`) and npm workspaces.

```bash
npm install
npm run db:migrate:local   # applies packages/db/migrations to the shared local D1 state
npm run dev                # starts both Workers: web :5173, employer :5174
```

- `npm run dev:web` starts only the seeker app on `http://localhost:5173`.
- `npm run dev:employer` starts only the employer app on `http://localhost:5174`.
- Both dev servers use `persistState: { path: "../../.wrangler/state" }`, so the
  shared local D1 database and R2 bucket live under `.wrangler/state` at the
  repo root. Stop both servers before running migrations; concurrent writes are
  serialized by SQLite and can occasionally return `SQLITE_BUSY`.
- The employer page is at `http://localhost:5174/` and its health check is
  `GET /api/health`. Demo sign-in accepts any email without email verification.

### Employer demo flow

1. Open `http://localhost:5174/` and sign in with any email.
2. Post a job (choose an existing company or create a new demo company). You can
   attach an optional company icon (PNG, JPG, WebP, or AVIF, max 2 MB), or use
   the separate "Upload a company icon" form.
3. Open `http://localhost:5173/en/jobs` (or `GET /api/jobs`) - the new job is in
   the shared catalog. Uploaded icons are served at `/company-logos/...` on both
   Workers from the shared local R2 state.
4. Open `http://localhost:5174/id/positions` (or `/en/positions`) to write a
   position with the full form, publish a draft, take a live position down, copy
   one, or restore one to draft. Publishing costs 1 of 10 placeholder quota.
   Drafts never appear on the seeker site, and a position stops accepting
   applications after its deadline.
5. Apply for the job on the seeker site, then open
   `http://localhost:5174/id/resumes` (or `/en/resumes`) to filter CVs, unlock
   the contact details with points, mark a candidate unsuitable, and send an
   interview invitation. The invitation arrives in the seeker's messages and is
   listed at `/id/interviews`.

The CV and interview pages return 404 outside the local dev server
(`APPLICANTS_ENABLED` in `apps/employer/app/lib/constants.ts`). Employer login
has no OTP yet, so anyone could otherwise read real résumés in a preview.

## Database and migrations

The schema lives in `packages/db/src/schema.ts`; migrations live in
`packages/db/migrations/`. Never generate migrations inside an app.

```bash
npm run db:generate        # drizzle-kit generate in packages/db
npm run db:migrate:local   # local D1 at root .wrangler/state
npm run db:migrate:remote  # remote D1 (production) via packages/db/wrangler.jsonc
```

For two Workers sharing a database, deploy migrations once before deploying
either Worker, and keep migrations backward compatible (expand/contract) so a
rolling deploy of either app never sees a schema it does not understand.

## API documentation (seeker app)

Open [Swagger UI at `/api/docs`](http://localhost:5173/api/docs) or download
the OpenAPI 3.1 document at `/api/docs/openapi.json`. `npm run dev` and
`npm run build` generate and validate the spec from the ArkType API contracts.

The Résumé group covers the online CV, its versions and the apply check; it
uses the same session cookie as Auth.

The Jobs group is public and read-only. `GET /api/jobs` returns a page of job
summaries (10 results by default), a total, and province/city and industry
facets. `GET /api/jobs/{jobId}` returns the posting, company, and related jobs.
The pages at `/:lang/jobs` and `/:lang/jobs/:jobId` read the same D1 catalog.
The Salary range dropdown (`salaryRange`) and Highest salary option
(`sort=highestListedSalary`) use listed IDR amounts for monthly or unspecified
pay periods, without treating unspecified amounts as monthly. Explicit numeric
bounds (`salaryMin`/`salaryMax`) and `sort=highestSalary` still compare only
confirmed monthly pay.

The Companies directory (`/:lang/companies`) and its company profiles read the
same D1 catalog. Listings with an unknown vacancy status are included without
being marked open; closed postings are omitted from company profiles and counts.

Run `npm run docs:watch` alongside the dev server to regenerate the spec when
contract files change, then reload the docs page. Generation fails if the spec's
paths don't match the auth, résumé, and jobs API routes registered in
`apps/web/app/routes.ts`.

The deployed UI is read-only. Local "Try it out" is enabled when
`apps/web/.dev.vars` sets `EMAIL_PROVIDER=console`; run
`npm run db:migrate:local` before exercising the auth flow locally.

To check the docs against a running dev server or Worker preview, run
`npm run docs:smoke -- http://localhost:5173` with the appropriate base URL.

## Seed jobs locally

With Python 3 available, run the migration and import the original workbook (it
is not checked in):

```bash
npm run db:migrate:local
npm run db:seed:jobs -- "/path/to/Data Baseline.xlsx" --dry-run
npm run db:seed:jobs -- "/path/to/Data Baseline.xlsx"
```

The import validates both sheets before it writes and inserts missing D1 rows by
workbook ID. It never replaces existing rows, including logo edits and cleared
logos. It only targets the shared local D1 state. The baseline has no verified
posting date, pay period, or vacancy status; collection dates are not displayed
as posting dates. Verify the individual postings before publishing the dataset.

Run `npm run test:seed:jobs` to test the importer without the original workbook
or a Wrangler database.

Company logos live in two places behind the same public path
`/company-logos/...`:

- Bundled baseline PNGs stay in `apps/web/public/company-logos/` and are served
  directly by static assets (static assets win before the Worker route runs).
- Employer uploads go to the R2 bucket `employment-star` (binding
  `COMPANY_LOGOS`) under `company-logos/employer/<uuid>.<ext>`. The employer app
  validates type (PNG/JPG/WebP/AVIF) and size (max 2 MB), writes the object, then
  stores the key in `companies.logo_key`; replacing an icon deletes the previous
  uploaded object. Both Workers expose a `company-logos/*` resource route that
  serves objects from R2, so the seeker app's API returns the same
  `logoUrl` (`/company-logos/employer/...`) and the browser fetches it from the
  web origin.

The `employment-star` R2 bucket must exist in the Cloudflare account before
deploying either Worker. In local development both Vite configs persist to the
same `.wrangler/state` directory, so an icon uploaded on the employer app is
immediately readable by the web app (and its `/api/jobs` response). No D1
migration or client change is needed because `companies.logo_key` already
stores storage-neutral object keys.

## Building and deployment

Each app is its own Cloudflare Worker with its own `wrangler.jsonc`:

| App             | Worker name                | Config                         | Build command                                |
| --------------- | -------------------------- | ------------------------------ | -------------------------------------------- |
| `apps/web`      | `employment-star`          | `apps/web/wrangler.jsonc`      | `npm run build -w @employment-star/web`      |
| `apps/employer` | `employment-star-employer` | `apps/employer/wrangler.jsonc` | `npm run build -w @employment-star/employer` |

Wrangler selects the app purely by the directory/config you run it in:

```bash
npm run build -w @employment-star/employer
cd apps/employer && npx wrangler deploy          # or: npx wrangler deploy --config apps/employer/wrangler.jsonc
```

Each config binds the same D1 `database_id` and the same R2 `bucket_name`
(`employment-star`), and points `migrations_dir` at `packages/db/migrations`.
Add a custom domain by adding `routes` to the relevant
`wrangler.jsonc`, e.g. `{ "pattern": "employer.example.com", "custom_domain": true }`.

Before the first deploy of the employer Worker, create it manually in Cloudflare
(one `wrangler deploy` from `apps/employer` or the dashboard), create the
`employment-star` R2 bucket, and set `SESSION_SECRET` as a secret on each Worker
(`wrangler secret put SESSION_SECRET`, >= 16 chars). Employer sessions use the
same env var name but a distinct cookie and session table.

The employer Worker is intentionally **not** part of the automatic production
deploy yet: demo sign-in has no email verification/OTP, so anyone could post to
the real catalog. Employer previews intentionally use the shared production D1
for now, so demo postings appear in the same catalog; this is an accepted risk
while the product is pre-production and the team is small. Deploy the employer
Worker manually from `apps/employer` if you need a demo environment.

To preview production builds locally, run `npm run preview` inside an app.
Set a `SESSION_SECRET` (>= 16 chars) for production deploys.

## CI/CD

The GitHub Actions workflow in `.github/workflows/ci.yml` runs:

1. **Validate** — typecheck, ESLint, and Prettier.
2. **Test & Build** — Vitest with coverage (web and employer), then both app
   builds uploaded as separate artifacts (`worker-build-web`,
   `worker-build-employer`).
3. **Apply D1 Migrations** — on `main`, applies `packages/db` migrations once
   before any Worker deploys.
4. **Preview Deploy** — PRs get a preview version per app and a sticky comment
   per app, plus an API docs smoke test for the web preview. Employer previews
   intentionally share the production D1 for now (accepted risk).
5. **Production Deploy** — on `main`, deploys the web Worker after migrations
   succeed. The employer Worker is gated until employer login has OTP
   verification.

Both Workers redirect plain HTTP to HTTPS (localhost is left alone). Bundled
static files are served before the Worker runs, so also turn on **Always Use
HTTPS** for the zone once a custom domain is in use.

### Daily database backup

`.github/workflows/backup.yml` runs every day at 01:17 Jakarta time. It exports
the production D1 database, restores the export into a temporary local D1 to
prove it works, then stores it in the private R2 bucket
`employment-star-backups` as `d1/<UTC time>.sql.gz` and reads it back. A failed
step fails the run. The backup covers D1 only, not the uploaded images in the
`employment-star` bucket.

One-time setup in the Cloudflare account:

```bash
npx wrangler r2 bucket create employment-star-backups
npx wrangler r2 bucket lifecycle add employment-star-backups expire-30-days d1/ --expire-days 30
```

Never enable public access on this bucket: the backups hold personal data. Start
a backup by hand from **Actions → Daily D1 backup → Run workflow**.

To restore, download a backup and import it into a **new** database, check it,
then point `database_id` in the three `wrangler.jsonc` files at it:

```bash
npx wrangler r2 object get employment-star-backups/d1/<file>.sql.gz --remote --file backup.sql.gz
gunzip backup.sql.gz
npx wrangler d1 create employment-star-restored
npx wrangler d1 execute employment-star-restored --remote --file backup.sql
```

### Required repository setup

Add these secrets under **Settings → Secrets and variables → Actions**:

| Secret                  | Description                                                                                                                                                                                                                                                |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CLOUDFLARE_ACCOUNT_ID` | Your Cloudflare account ID.                                                                                                                                                                                                                                |
| `CLOUDFLARE_API_TOKEN`  | API token with **Workers Scripts: Edit**, **D1: Edit** (required by the remote migration job and the backup), **Workers R2 Storage: Edit** (backup), and **Account Settings: Read** permissions (add **Workers Routes: Edit** if you use a custom domain). |

Create two environments under **Settings → Environments**:

- `preview` — used by preview deployments. No protection rules required.
- `production` — used by production deployments. Add required reviewers here if
  you want a manual approval before each production release.

Finally, protect the `main` branch under **Settings → Branches** and require the
`Validate` and `Test & Build` status checks before merging.

> Pull requests opened from forks do not receive repository secrets, so preview
> deployments are skipped for them.

### Local checks

Run the same checks locally before pushing:

```sh
npm run typecheck
npm run lint
npm run format:check
npm run test
npm run build
```

Use `npm run format` to apply Prettier fixes.

---

Built with ❤️ using React Router and Cloudflare Workers.
