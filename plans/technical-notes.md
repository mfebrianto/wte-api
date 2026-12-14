# wte — Technical Notes (learning guide)

*Created 2026-12-13. Companion to [step0.md](step0.md), [0.0.1.md](0.0.1.md) and [0.0.2.md](0.0.2.md).*

## Why this doc
wte is a business attempt **and** a skill-building project. If the business side doesn't work out, the skills stay. This doc covers:
* the rules for implementing by hand,
* the skills each part of wte teaches,
* the build order for 0.0.1 as a learning path,
* the format of each coding session.

---

## ⚠️ Implementation Rules — read before every coding session
1. **Turn OFF auto mode in Claude Code** before implementing. Use a mode where nothing is changed without your approval, and better still, ask Claude not to touch code files at all.
2. **Set up every repo by hand.** You run every command yourself: `git init`, `npm init`, `cdk init`, creating the Android Studio project.
3. **Claude gives code in chat; you copy-paste (or type) it yourself.** Claude doesn't create or edit source files.
4. **Every piece of code comes with an explanation:**
   * what it does,
   * why it's written this way (and what the alternatives were),
   * what would break without it,
   * gotchas,
   * the official docs to read.
5. **One small step at a time.** Run it and check it works before the next step.
6. **Claude may review what you wrote** and point out problems, but you make the fix.
7. **Commit by hand** with a message you write yourself.
8. **Exceptions only when you say so explicitly**, in that session (e.g. "just generate this boilerplate").

*(Claude has also saved this as a memory, so it will remind you at the start of implementation.)*

---

## Skills This Project Teaches

| Area | Technology | What you'll learn | First used in |
|---|---|---|---|
| Infrastructure as code | AWS CDK (TypeScript) | Apps, stacks, constructs; `synth` vs `deploy`; bootstrap; stack outputs; IAM grants | 0.0.1 |
| Serverless compute | AWS Lambda (Node.js, arm64) | Handlers, cold starts, timeouts, memory, environment variables, bundling with esbuild (`NodejsFunction`) | 0.0.1 |
| APIs | API Gateway (REST API) | Lambda proxy integration, stages, **API keys, usage plans**, throttling and quotas | 0.0.1 |
| API design | OpenAPI 3 | Contract-first design; generating TypeScript types and a Kotlin client from one spec | 0.0.1 |
| Database | DynamoDB | Single-table design (PK/SK), queries, **conditional writes** (daily cap), TTL, batch reads; transactions in 0.0.2 | 0.0.1 |
| Secrets & security | SSM Parameter Store, IAM | SecureString secrets, least privilege, key rotation, MFA, keeping secrets out of git and logs | 0.0.1 |
| External APIs | Google Places API (New) | Field masks and tiered billing, session tokens, timeouts and retries, **staying within API terms** | 0.0.1 |
| Algorithms | Plain TypeScript | Haversine distance, bounding box from a radius, Bayesian-average ranking | 0.0.1 |
| Testing | Unit tests, smoke tests | Testing pure logic without AWS/Google; checking a deployed API | 0.0.1 |
| Observability | CloudWatch | Logs, alarms, metric filters; Logs Insights queries in 0.0.2 | 0.0.1 |
| Android | Kotlin, Jetpack Compose, Material 3 | Composables and state, ViewModel, DataStore, location permissions, Fused Location Provider, intents, `BuildConfig` from `local.properties` | 0.0.1 |
| App delivery | Firebase App Distribution; Google Play Console | Installing test builds; Play testing tracks | 0.0.1 / 0.0.2 |
| AI integration | LLM with structured (JSON) output | Prompting for strict JSON, validating output, caching results, cost caps | 0.0.2 |
| DevOps | CI | Running tests and `cdk synth` on every push | 0.0.2 |
| Later | SQS, Swift/SwiftUI | Background jobs; porting an Android app to iOS | Later |

### Tool choices still open
Decide these at the step where they're first needed; Claude explains the options at that point.
* **Backend test framework:** Vitest or Jest.
* **TypeScript types from OpenAPI:** e.g. `openapi-typescript`.
* **Kotlin client from OpenAPI:** e.g. OpenAPI Generator, plus the HTTP client it targets (Retrofit/OkHttp or Ktor).
* **Android dependency injection:** Manual (simplest, best for learning) or Hilt.
* **Running TypeScript scripts locally:** e.g. `tsx`.

---

## Prerequisites (install by hand)
| Tool | Check it works |
|---|---|
| Node.js (current LTS supported by Lambda) + npm | `node -v`, `npm -v` |
| Git | `git --version` |
| AWS CLI v2 | `aws --version` |
| AWS CDK (via npx, no global install needed) | `npx cdk --version` |
| Android Studio (includes the JDK and Android SDK) | Opens, and an emulator or a phone with USB debugging connects |

**Accounts:** AWS (sign-in through Google with 2-step verification; CLI via `aws login`, no access keys), Google Cloud (2-step verification on, billing linked), GitHub (or another git host), Firebase (for App Distribution).

**How wte's AWS access works (found during step 0):**
* The AWS account is part of an AWS Organization. wte lives in the member account "New Project"; IAM Identity Center sits in the "Identity Delegated Admin" account.
* Console access to New Project comes from the role `AccountFullAccessRole`, not from Identity Center permission sets. That's why `aws configure sso` said "No AWS accounts are available to you", and why an SCP blocks enabling a new Identity Center.
* The CLI uses **`aws login --profile wte-dev`** (CLI 2.32+). It turns the console sign-in into temporary credentials, refreshed every 15 min for up to 12 h. `~/.aws/config` holds only `login_session` + `region`; the cache is in `~/.aws/login/cache/`. Sign out with `aws logout --profile wte-dev`.
* **Watch out:** If CDK (or another tool) can't read a `login_session` profile, add a second profile that borrows its credentials:
  ```ini
  [profile wte-dev-process]
  credential_process = aws configure export-credentials --profile wte-dev --format process
  region = ap-southeast-2
  ```
* Docs: [Login with console credentials](https://docs.aws.amazon.com/cli/latest/userguide/cli-configure-sign-in.html).

---

## Learning Path for 0.0.1 (build order)
Each step is small and ends with something you can check. **Don't start a step until the previous one works.**

| # | Step | You'll learn | Check |
|---|---|---|---|
| 0 | **Accounts & safety:** AWS sign-in secured, CLI profile `wte-dev` via `aws login`. Google Cloud project, billing, Places API (New), restricted key, lower quotas, budget alert | Account security, temporary credentials, cloud billing | `aws sts get-caller-identity --profile wte-dev` shows an assumed role in the wte account, not root |
| 1 | **Repo by hand:** `git init`, `.gitignore`, `npm init`, TypeScript config, folder layout from 0.0.1.md | Node/TypeScript project structure | `npx tsc --noEmit` runs clean |
| 2 | **CDK skeleton:** app + empty stack, `cdk bootstrap`, first `cdk deploy` | CloudFormation, synth vs deploy, bootstrap | Empty stack visible in the CloudFormation console |
| 3 | **Health endpoint:** REST API + one Lambda for `GET /v1/health` | Lambda proxy integration: event in, response out | `curl` returns `200` |
| 4 | **API key + usage plan:** key, throttle, quota; protect routes; first smoke test | API Gateway keys and usage plans | Smoke test: health `200`, protected route without key `403` |
| 5 | **OpenAPI spec:** write `openapi.yaml` for search and autocomplete; generate TypeScript types | Contract-first API design | Types compile; spec passes a validator |
| 6 | **Pure logic + unit tests** (no AWS, no Google): Haversine, bounding box, ranking, food-type/closed filters, link builders, input validation | Pure functions, test-first habits | All unit tests pass |
| 7 | **Google client:** read the key from SSM (once per cold start), `fetch` with field mask, 5 s timeout, one retry, error mapping. First user: `scripts/find-place-id.ts` | External API integration, secrets at runtime | The script prints real `place_id`s for a Surry Hills restaurant |
| 8 | **DynamoDB:** table in CDK, the `src/db` module, daily cap (conditional update), area cache (TTL), curated posts; seed script | Single-table design, conditional writes, TTL | Seed loads; cap blocks after the limit in a test |
| 9 | **Search endpoint end to end:** validate → cap → Google → filter → rank → posts → response | Composing the pieces; error responses without internals | Smoke test + a real "japanese food" search in Surry Hills |
| 10 | **Area autocomplete:** endpoint, session tokens, Place Details for coordinates | Session-based billing | Picking "Newtown" returns Newtown places |
| 11 | **Alarms & budgets:** 403 spike, cap reached, 5xx, Lambda errors; AWS Budgets | Monitoring | Trigger the cap on purpose and see the alarm |
| 12 | **Android app:** new project in Android Studio by hand → screens → DataStore preferences → location permission → generated API client + key from `BuildConfig` → list and cards (closing times) → error messages → links and Google Maps intent | Compose, app architecture, permissions, API clients | Works on your own phone against the real API |
| 13 | **Family install:** Firebase App Distribution | Distributing test builds | Installed on family phones |
| 14 | **Prove it:** run the 10–15 family searches, tune `m`, `C` and the defaults, then 2–4 weeks of real use | Evaluating a product with real users | Success criteria in 0.0.1.md are met |

### Official docs to read (per area)
* **AWS CDK:** https://docs.aws.amazon.com/cdk/v2/guide/home.html
* **Lambda with Node.js:** https://docs.aws.amazon.com/lambda/latest/dg/lambda-nodejs.html
* **API Gateway usage plans and API keys:** https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-api-usage-plans.html
* **DynamoDB developer guide:** https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Introduction.html
* **SSM Parameter Store:** https://docs.aws.amazon.com/systems-manager/latest/userguide/systems-manager-parameter-store.html
* **OpenAPI specification:** https://spec.openapis.org/oas/latest.html
* **Google Places Text Search (New):** https://developers.google.com/maps/documentation/places/web-service/text-search
* **Google Places Autocomplete (New):** https://developers.google.com/maps/documentation/places/web-service/place-autocomplete
* **Google Places policies:** https://developers.google.com/maps/documentation/places/web-service/policies
* **Jetpack Compose:** https://developer.android.com/compose
* **DataStore:** https://developer.android.com/topic/libraries/architecture/datastore
* **Android location:** https://developer.android.com/training/location
* **Firebase App Distribution:** https://firebase.google.com/docs/app-distribution

*(Links checked against what Claude knows, not opened; if one has moved, search the doc title.)*

---

## Coding Session Template
Every implementation session follows this pattern:

1. **Reminder:** Auto mode is off. Which step from the learning path are we on?
2. **Concept first:** A short explanation of the idea behind the step, before any code.
3. **Code:** The file path, then the code block.
4. **Explanation:** Block by block (line by line for the important parts): what, why, alternatives, gotchas.
5. **You do it:** Paste or type the code, then run the command yourself.
6. **What you should see:** The expected output, and what it means if you see something else.
7. **Self-check:** 2–3 quick questions to confirm you understood (e.g. "Why does the daily cap use a conditional write instead of read-then-write?").
8. **Commit:** You write the message.

---

## Concepts Cheat Sheet
The key ideas from planning, in one line each. Details are in the linked plan sections.

| Concept | One-line explanation | Where |
|---|---|---|
| Field mask | Google bills each request at the most expensive field you ask for, so ask only for what the UI shows | 0.0.1 — How the Search Works |
| No caching Google data | Only `place_id` (forever) and coordinates (30 days) may be stored; ratings, names and hours are fetched live | 0.0.1 — Terms; 0.0.2 — Why |
| Session token | Groups autocomplete keystrokes and the final Place Details call into one billing session | 0.0.1 — Area autocomplete |
| Bayesian-average ranking | Blends a place's rating with a typical rating until it has enough reviews, so 5.0 from 3 reviews doesn't win | 0.0.1 — Ranking |
| Haversine | Distance between two lat/lng points on a sphere | 0.0.1 — Filtering |
| Bounding box | Text Search only accepts a rectangle, so a circle becomes a box, then exact distance is checked | 0.0.1 — How the Search Works |
| Single-table design | All record types in one DynamoDB table, told apart by PK/SK prefixes like `PLACE#` | step0 — section 4 |
| Conditional write | "Add 1 only if count < limit", done atomically by DynamoDB, with no race between read and write | 0.0.1 — Daily cap |
| TTL | DynamoDB deletes items automatically after a timestamp (area cache, counters) | 0.0.1 — DynamoDB items |
| API key vs usage plan | The key identifies the caller; the usage plan sets that key's throttle and daily quota | 0.0.1 — Security |
| Least privilege | Each Lambda gets only the permissions it needs | 0.0.1 — Security |
| Cold start | The first request to a new Lambda instance is slower, so load secrets once and reuse them | 0.0.1 — Infrastructure |
| Contract-first | Write the OpenAPI spec first; both backend types and the Android client come from it | step0 — Decisions |
| Temporary credentials | `aws login` / SSO hand out keys that expire in hours; permanent access keys never expire, so they're what leaks | technical-notes — Prerequisites |
| SSO region vs deploy region | Where you sign in (Identity Center's region, e.g. us-east-1) isn't where resources live (ap-southeast-2) | technical-notes — Prerequisites |
| Parameter Store vs Secrets Manager | Both store secrets encrypted; Parameter Store Standard is free, Secrets Manager costs per secret and adds auto-rotation (useful for databases, not a Google key). Find it under Systems Manager → Parameter Store, in the right region | 0.0.1 — Google setup |
| Parameter path | `/app/env/name` (e.g. `/wte/dev/...`) lets IAM grant access by prefix and keeps dev and prod secrets apart | 0.0.1 — Google setup |
| API restriction | A Google key limited to one API can't be used for others if leaked; a blocked call says `API_KEY_SERVICE_BLOCKED` | 0.0.1 — Google setup |
| Keeping secrets out of shell history | `read -s VAR` then `"$VAR"` in the command; history records the variable name, not the value | 0.0.1 — Google setup |
