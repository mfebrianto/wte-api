# wte-api

Backend for **wte (where-to-eat)**: type a craving ("japanese food"), get great places to eat nearby, ranked by Google rating only.

Built with AWS CDK (TypeScript): API Gateway (REST API with API keys) → Lambda (Node.js 26, arm64) → DynamoDB, with Google Places API (New) as the data source. Plans and decisions live in [`plans/`](plans/); start with [`plans/0.0.1.md`](plans/0.0.1.md).

## Requirements
- Node.js 26 (`nvm use` reads `.nvmrc`)
- AWS CLI v2, signed in with `aws login --profile wte-dev`

## Scripts
| Command | What it does |
|---|---|
| `npm ci` | Install the exact dependency versions from `package-lock.json` |
| `npm run typecheck` | Type-check everything with `tsc --noEmit` (no files are written) |

## Folder structure
```
wte-api/
  bin/                CDK app entry point
  lib/                CDK stacks
  src/                Lambda code (runs in AWS)
    handlers/         One file per API route
    core/             Pure logic: no AWS, no Google
    google/           Google Places API (New) client
    db/               All DynamoDB access
  scripts/            Scripts you run by hand
  data/               Seed data
  test/               Unit tests
  plans/              Product and technical plans
```

| Folder | What goes here | Rules |
|---|---|---|
| `bin/` | `app.ts`: creates the CDK app and says which stacks exist (e.g. dev). | No AWS resources here; only wiring stacks together. |
| `lib/` | `api-stack.ts`: the AWS resources (API Gateway, Lambdas, DynamoDB, SSM parameter access, alarms). `lib/` is CDK's naming convention. | Infrastructure only, no business logic. |
| `src/handlers/` | `health.ts`, `places-search.ts`, `areas-autocomplete.ts`: one file per route. | Keep them thin: parse and validate input → call `core`/`google`/`db` → return the response. Named export `handler`, always `async`. |
| `src/core/` | Ranking (Bayesian average), distance (Haversine), bounding box, filters, social link builders, query building. | Pure functions only: no network, no AWS SDK, no `process.env`. That keeps them fast and easy to unit test. |
| `src/google/` | The Places API (New) client: Text Search, Autocomplete, Place Details. Plain `fetch` with `X-Goog-Api-Key` and `X-Goog-FieldMask`. | The only code that talks to Google. Reads the key from SSM once per cold start. Never logs the key or headers. |
| `src/db/` | DynamoDB access: curated posts, area cache, daily Google cap counter. | Nothing outside this folder talks to DynamoDB. Only `place_id` and coordinates (≤30 days) from Google are ever stored. |
| `scripts/` | `find-place-id.ts`, `seed-social-links.ts`, `smoke-test.ts`. | Run by hand (with `--profile wte-dev` where AWS is needed); never deployed. |
| `data/` | `social_links_seed.csv`: curated posts for the test city. | No Google content (names, ratings) — only `place_id`s and post links. |
| `test/` | Unit tests for `src/core` (and other logic that needs no AWS or Google). | Fast, no network. |
| `plans/` | Version plans, decisions, the learning guide. | Docs only. |

## Files at the root
| File | Purpose |
|---|---|
| `package.json` | Project info, scripts and dependencies. `private: true` blocks accidental `npm publish`. |
| `package-lock.json` | Exact installed versions. Commit it. |
| `tsconfig.json` | TypeScript settings (TypeScript 7). Comments inside explain each option. |
| `.nvmrc` | Node version (26), matches the Lambda runtime `nodejs26.x`. |
| `.gitignore` | Keeps `node_modules/`, `cdk.out/`, `.env` and other local or secret files out of git. |

`.gitkeep` files are empty placeholders so git tracks folders before they have real files. Delete a folder's `.gitkeep` once the folder has a real file.

## Secrets
- The Google key lives only in SSM Parameter Store: `/wte/dev/google-places-api-key` (SecureString, `ap-southeast-2`).
- The wte API key is created by CDK and read with `aws apigateway get-api-key`; it goes in the Android app's `local.properties`, never in git.
- Never commit `.env` files or log request headers.
