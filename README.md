# Welcome to React Router!

A modern, production-ready template for building full-stack React applications using React Router.

## Features

- 🚀 Server-side rendering
- ⚡️ Hot Module Replacement (HMR)
- 📦 Asset bundling and optimization
- 🔄 Data loading and mutations
- 🔒 TypeScript by default
- 🎉 TailwindCSS for styling
- 📖 [React Router docs](https://reactrouter.com/)

## Getting Started

### Installation

Install the dependencies:

```bash
npm install
```

### Development

Start the development server with HMR:

```bash
npm run dev
```

Your application will be available at `http://localhost:5173`.

## API documentation

Open [Swagger UI at `/api/docs`](http://localhost:5173/api/docs) or download
the OpenAPI 3.1 document at `/api/docs/openapi.json`. `npm run dev` and
`npm run build` both generate and validate the spec from the ArkType API
contracts. Cloudflare Workers serves the spec and Swagger assets from the same
deployment as the app.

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
paths don't match the auth, résumé, and jobs API routes registered in `app/routes.ts`.

The deployed UI is read-only. Local "Try it out" is enabled when `.dev.vars`
sets `EMAIL_PROVIDER=console`; run `npm run db:migrate:local` before exercising
the auth flow locally.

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
logos. It only targets local D1. The baseline has no verified posting date,
pay period, or vacancy status; collection dates are not displayed as posting
dates. Verify the individual postings before publishing the dataset.
Apply the catalog migration to the target D1 database before releasing the routes
there; the workbook import itself is local-only.

Run `npm run test:seed:jobs` to test the importer without the original workbook
or a Wrangler database.

The baseline PNGs live in `public/company-logos/`. D1 stores a nullable object
key such as `company-logos/cmp_004_bni.png`; the API returns the corresponding
same-origin `logoUrl`. For an R2 cutover, copy the files to R2 under those same
keys, then serve `/company-logos/*` from a Worker with the bundled assets as a
fallback until the copy is verified. No D1 rewrite or client changes are needed.
Future authenticated uploads can use new versioned keys and update D1 only once
the upload succeeds.

## Previewing the Production Build

Preview the production build locally:

```bash
npm run preview
```

## Building for Production

Create a production build:

```bash
npm run build
```

## Deployment

Deployment is done using the Wrangler CLI.

To build and deploy directly to production:

```sh
npm run deploy
```

To deploy a preview URL:

```sh
npx wrangler versions upload
```

You can then promote a version to production after verification or roll it out progressively.

```sh
npx wrangler versions deploy
```

## CI/CD

The GitHub Actions workflow in `.github/workflows/ci.yml` runs three stages:

1. **Validate** — installs dependencies, then runs typecheck, ESLint, and a
   Prettier formatting check.
2. **Test & Build** — runs the Vitest suite with coverage and creates a
   production build, which is uploaded as a workflow artifact.
3. **Deploy** — pull requests from this repository get a Cloudflare preview
   version and a sticky comment with its URL. Pushes to `main` deploy to
   production through the `production` GitHub Environment.

### Required repository setup

Add these secrets under **Settings → Secrets and variables → Actions**:

| Secret                  | Description                                                                                                                                    |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `CLOUDFLARE_ACCOUNT_ID` | Your Cloudflare account ID.                                                                                                                    |
| `CLOUDFLARE_API_TOKEN`  | API token with **Workers Scripts: Edit** and **Account Settings: Read** permissions (add **Workers Routes: Edit** if you use a custom domain). |

Then create two environments under **Settings → Environments**:

- `preview` — used by preview deployments. No protection rules are required.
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

Use `npm run format` to apply Prettier fixes and `npm run test:watch` while
developing tests.

## Styling

This template comes with [Tailwind CSS](https://tailwindcss.com/) already configured for a simple default starting experience. You can use whatever CSS framework you prefer.

---

Built with ❤️ using React Router.
