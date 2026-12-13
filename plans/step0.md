# wte (where-to-eat) — Project Context: Culinary Travel & "Hype vs. Reality" Itinerary App

## 0. Decisions & Open Questions
*Updated 2026-12-13 after planning discussions. Where anything below conflicts with this section, this section wins.*

### Decisions
* **Name: wte (where-to-eat).**
* **Discovery first.** People who already know the exact place go to Instagram or Google Maps directly. People open wte to decide *where* to eat, so the core flow is a search box for what they feel like ("japanese food"), not looking up a known place. Sharing posts into the app is secondary.
* **Solo builder.** Scope is sized for one person.
* **Native apps, Android first.** Android (Kotlin + Jetpack Compose) is built first; iOS (Swift + SwiftUI) is ported from it.
* **No marketing until iOS is ready.** The public launch waits until both apps are out. Android testing before then is private (closed testing).
* **The API spec is the source of truth.** The backend's API is described in an OpenAPI spec in this repo, and both apps' API client code is generated from it rather than hand-written or AI-translated.
* **Backend: AWS, serverless, TypeScript.** Infrastructure in AWS CDK, code on AWS Lambda, both in TypeScript. **DynamoDB** is the database (single table, pay per request) — chosen over Postgres for $0 idle cost and no servers, VPC or connections to manage.
* **Test city: Sydney, Australia.** Curated posts start there, and AWS runs in `ap-southeast-2` (Sydney).
* **Google data is never stored; search cost is managed by searching smarter.** Google's terms forbid pre-fetching or caching Places content (only `place_id` forever, coordinates for 30 days), and every result shows Google's rating, so every list is one live Google search (~3.5¢ for up to 20 places). wte cuts the *number* of searches instead: smart search interprets what people type (saved per phrase), vague or non-food searches don't call Google, narrowing filters apply in the app, and nothing is re-fetched needlessly. See [0.0.2.md](0.0.2.md). An own catalog from open data (Overture) is on hold until it has a job — see [later-catalog.md](later-catalog.md).
* **Neutral rankings — Google's rating only.** Results are ranked by Google Maps data only (Google rating, adjusted for review count). No paid placement or restaurant-paid ranking, ever. wte's own signals (👍/👎, social posts, verdicts) are shown as extra information but **never change the order**. Affiliate links (reservations, "Order on…") may exist but never affect order. This is the trust promise DoorDash can't copy (see section 6, Positioning vs. DoorDash).
* **wte's own ratings.** 👍/👎 from wte users is collected from 0.0.2 and shown next to Google's rating. It's free to store and it's the "reality" data the verdict needs — but it doesn't affect ranking.
* **No scraping, no content extraction.** The app never scrapes or downloads social posts, and never uses AI to pull captions, audio or frames out of them. Meta's terms forbid automated scraping, and the creator's content stays the creator's.
* **Credit goes to the creator.** A shared post is stored as a credited source: platform, link, post ID / shortcode, creator handle, and the place it's about. People watch it on the creator's platform or through an official embed.
* **The user identifies the place.** After sharing a post, the user picks the restaurant with a Google Places search. The match (post → `place_id`) is saved, so anyone who shares the same post later skips this step.
* **Verdicts judge the restaurant, never the creator.** Creator handles only ever appear positively ("Found via @creator").

### Open Questions
* **Verdict badge names:** Keep the current names (applied to the restaurant only), or rename them so they don't read as "the influencer was wrong"? `SKIP_THE_HYPE` is the main concern.
* **Google Places terms:** Places returns at most 5 reviews per place. Google's Places API policies say "Don't create content based on Google Maps Content", reviews can't be stored, displayed reviews need author credit and a link to Google Maps, and Google's AI summaries must be shown as-is. An LLM verdict built from Google reviews likely conflicts with this; get it checked before building on it. **Safer design:** base verdicts on our own data (post-meal 👍/👎, dish reports, saves) and show Google ratings and reviews unchanged, with attribution.
* **Edge over Google Maps:** Typing "japanese food" into Google Maps already gives nearby places with ratings. wte's answer has to be the social posts on each result, the palate filters, and soon the verdict. Until a city has real posts linked to its places, wte is close to a Google Maps search with extra links.
* **Where social posts come from at scale:** Discovery users search; they rarely share posts in. Hand-curation (Sydney) doesn't scale. Options: creators add their own posts to places (they get credit and traffic — pulls the creator program forward), users share posts in (secondary), YouTube Data API search (official, quota-limited), and platform search links as the fallback.
* **Place matching speed (lower priority now that sharing is secondary):** Competitors find places in a post automatically (see section 6). Stay fully manual, or also suggest places from captions fetched through official APIs (TikTok oEmbed, YouTube Data API), which the user confirms? Either way: save the link instantly and match later, reuse matches across users, and allow adding several places from one post.
* **"Must-Eat" vote label:** Collides with TikTok's "Must Eat" restaurant guide (Oct 2026). Rename it.
* **Pricing:** A free tier of 10 spots per trip is much stingier than competitors', and US$30–35/yr Pro is at the low end of the market (see section 6). Revisit before building the paywall.
* **Meal slot rule:** How a place gets assigned to `breakfast`, `lunch`, etc. when it fits several slots.
* **Creator program timing:** Consider moving creator-authored guides and must-order lists earlier than Phase 3.

---

## 1. Core Problem & Value Proposition
Travelers researching where to eat in unfamiliar cities face fragmented workflows across **Instagram/TikTok** (high visual hype, tourist traps) and **Google Maps** (wall of generic reviews, manual route planning).

* **Product Hook:** *"Come for the tool, stay for the network"* — Tell wte what you feel like ("japanese food") and it shows places nearby with their real ratings and the social posts about them, filtered for your palate. From there it checks the hype against reality, credits the creators who found each spot, and turns your picks into a geographically routed, stomach-paced meal itinerary you can plan with friends.
* **Key Differentiator vs. Competitors (Plotline, Wanderlog, Rhyme, DocentPro, Beli, Google Maps Ask Maps — see section 6):** Existing social-to-map apps extract pins without verifying quality. This app acts as a **"BS-Filter for Food Travel"** by checking socially hyped spots against real-world reviews and traveler feedback, surfacing dish-level *Must-Order / Skip* items, and slotting meals based on opening hours, queue times, and neighborhood clustering.

---

## 2. Core Product Pillars & Features

### A. Discovery Search (core flow)
* **"What do you feel like?":** The user types a craving — a cuisine ("japanese food"), a dish ("ramen"), a meal ("brunch") — or taps a suggestion chip. wte lists places nearby (or in a searched area) with their Google rating and the social posts about them.
* **Palate Profile:** User preference chips covering dietary rules (Halal, No Pork, Kid-Friendly, Vegetarian), dining vibes (street food, specialty coffee, casual, fine dining), spice tolerance, and dealbreakers (e.g., max queue tolerance). Applied to every search.
* **Hype and reality side by side:** Each result shows what people are posting (credited creator posts) next to how the place actually rates, so the user judges the hype at a glance. Verdicts (section D) build on this.

### B. Sharing Posts In (secondary)
* **Mobile Share Sheet:** Share Instagram, TikTok or YouTube Shorts links, or Google Maps links, directly into the app. Social posts are stored as credited sources only — no scraping, screenshots or OCR.
* **Place Confirmation:** The app asks "Which place is this?" with Google Places autocomplete. The first confirmed match for a post is reused for every later sharer, building a crowd-confirmed post → place index.
* **Secondary because** people who already know the exact place go to Instagram or Google Maps directly. Sharing in is mainly a way to grow the post → place index.

### C. Creator Credit & Embeds
* **Principle:** The app points people to the creator's post; it doesn't repurpose it. Every saved spot found through a post shows who found it.
* **Per surface:**
  * **Spot lists & itineraries:** A credit line ("📍 via @creator on Instagram") plus a **"Watch on [platform]"** button that opens the post in the creator's app. That's a guaranteed view for the creator, needs no platform approval, and avoids loading many web views in a scrolling list.
  * **Verdict detail page:** One official embed of the post, loaded only when the user taps to play.
  * **Public web guides:** The platforms' standard embed codes.
* **Embed options:**

  | Platform | How to embed | Do embedded plays count as views? |
  |---|---|---|
  | Instagram / Facebook | Meta oEmbed API (needs a Meta developer app and app review) or the post's embed code | Not clearly documented — don't promise creators it does |
  | TikTok | oEmbed (no login needed) or TikTok's embed player | Not clearly documented — check current docs |
  | YouTube Shorts | Standard YouTube embed player | Yes, if the viewer starts the play |

* **Resilience:** Posts get deleted or go private, which breaks embeds. Verdict cards must work fully without the embed.
* **Privacy:** Embeds load the platforms' tracking scripts, so public web pages may need a cookie consent banner for EU visitors.
* **Creator traffic:** Log every "Watch on [platform]" tap per creator. This becomes the pitch for creator partnerships ("we sent 3,000 people to your posts last month").

### D. "Hype vs. Reality" Verdict Engine
* **Stage 1 (Source Linking):** Store the post reference and creator credit; attach the user-confirmed Google `place_id`.
* **Stage 2 (Ground Truth):** Fetch hours, coordinates, rating and recent reviews from Google Places (max 5 reviews per place — see Open Questions).
* **Stage 3 (Verdict):** LLM synthesizes reviews and community signals into a structured verdict card **about the restaurant**:
  * **Verdict Badge:** `WORTH_THE_HYPE` | `HIDDEN_GEM` | `SKIP_THE_HYPE` | `ORDER_THIS_INSTEAD` *(names under review — see Open Questions)*.
  * **Hype signals:** Credited creator posts linking to the place, plus how many app users saved it.
  * **Reality:** What recent Google reviews say, later joined by post-meal Reality Check results.
  * **Dish Intelligence:** `must_order` vs. `skip_dishes`, built from reviews and travelers' post-meal reports — not from creators' posts.
  * **Logistics Guardrails:** Queue warnings, cash-only flags, sell-out times, closed days.

### E. Smart Culinary Itinerary Router
* **Deterministic + AI Hybrid:**
  1. **Hard Constraints (Code):** Filter out closed days; map places to meal slots (`breakfast`, `coffee_snack`, `lunch`, `dinner`, `dessert`).
  2. **Geographic Clustering (Code):** Cluster spots by neighborhood/Haversine distance per trip day to eliminate zigzagging.
  3. **Pacing & Polish (LLM):** Prevent back-to-back heavy meals and generate walking transitions.
* **Phase 1 scope:** Steps 1–2 only (group spots by day, slot them by opening hours). Step 3 comes later.

### F. Social & Viral Loops ("Come for the Tool, Stay for the Network")
* **Multiplayer Trip Squads:** Magic-link trip invites where companions drop Reels and vote (**Must-Eat** *(to be renamed — see Open Questions)*, **Maybe**, **Veto**), with automatic conflict resolution for group dietary/palate differences.
* **Shareable Verdict Cards:** 1-tap export of Instagram Story / WhatsApp image cards with app branding and deep links. Cards credit the creator positively ("Found via @creator") and link to the original post; a creator's handle never appears next to a negative verdict.
* **Forkable City Guides:** Public web previews (`app.com/u/user/city`) allowing friends or food creators to publish vetted itineraries that others can clone and auto-adjust to their own dates and hotel location.
* **Palate Twin Match %:** Taste compatibility scores between friends based on overlapping ratings and preferences.

---

## 3. Data Moat & Defensibility
To prevent easy replication by weekend AI clones, the architecture prioritizes capturing proprietary data that public APIs lack:
1. **Post-to-Place Index & Outcome Attribution:** User-confirmed links from posts (`instagram_shortcode` etc.) and creator handles to `place_id`, joined with post-visit user verdicts. Creator-level accuracy stays internal, or is shared privately with the creator as feedback — never shown publicly.
2. **3-Second Post-Meal Reality Check:** Push notification 90 minutes after a scheduled meal slot (*"Worth the hype? 👍 / 👎 + tap best dish ordered"*) — zero typing required. Also feeds Dish Intelligence.
3. **Longitudinal Palate Vectors:** Cross-trip and home-city weekend taste memory.
4. **Creator Traffic Data:** Outbound "Watch on [platform]" taps per creator, the basis for creator partnerships.

---

## 4. Technical Architecture & Cost Guardrails
* **Async Pipeline:** The API accepts a share instantly; a background job resolves the place and builds the verdict, then pushes the result to the client.
* **Caching (within Google Maps Platform terms):**
  * **Google data is fetched live, never stored.** One Text Search per list; the detail sheet reuses the list's data instead of calling Place Details.
  * **wte's own outputs are stored:** saved search interpretations (per phrase, shared by all users), wte ratings, posts.
  * **Own catalog (later):** Per-city catalog from Overture Maps Places — on hold, see [later-catalog.md](later-catalog.md).
  * Deduplicate incoming social links by platform + post ID (`instagram_shortcode`).
  * Store `place_id` indefinitely. Store other Places data only within Google's limits (generally up to 30 days for coordinates; review text not stored).
  * Cache our own verdict outputs so popular restaurants are synthesized once across all users — once confirmed this is allowed (see Open Questions).
* **Stack:**
  * **Android (first):** Kotlin + Jetpack Compose. Share capture via an `ACTION_SEND` intent filter. Google Maps SDK for Android.
  * **iOS (ported from Android):** Swift + SwiftUI. Share capture via a native Share Extension, kept small (iOS gives extensions a tight memory limit), sharing data with the main app through an App Group. Google Maps SDK for iOS, not Apple's MapKit, because Google's terms don't allow showing Places data on a non-Google map.
  * **API clients:** Generated for both apps from the OpenAPI spec in this repo.
  * **Backend:** AWS CDK (TypeScript) defining:
    * API Gateway (REST API — for built-in API keys and per-key usage plans) + Lambda functions (TypeScript, Node.js, arm64). Every route except health requires an API key from 0.0.1; Play Integrity before the public launch.
    * DynamoDB single table, on-demand billing. Expiring caches (e.g. verdicts) use DynamoDB TTL.
    * SQS + Lambda for background jobs (the async pipeline), from when it's first needed.
    * Secrets (Google API key) in SSM Parameter Store.
    * Analytics events (e.g. link taps) to S3, queried with Athena — not stored in the main table.
    * Fast LLM (e.g., Gemini Flash) for review synthesis and itinerary text only. No multimodal extraction is needed.
* **DynamoDB data layout (draft):** Almost all data belongs to a place, a trip or a user and is fetched by ID, which suits DynamoDB.

  | Record | Partition key | Sort key |
  |---|---|---|
  | Post linked to a place | `PLACE#{place_id}` | `POST#{platform}#{post_id}` |
  | Place totals (saves, 👍/👎) | `PLACE#{place_id}` | `STATS` |
  | Vote on a place | `PLACE#{place_id}` | `VOTE#{install_or_user_id}` |
  | Saved search interpretation | `QUERY#{interpreter_version}#{phrase}` | `META` |
  | Catalog place ↔ Google place link (later) | `CATALOG#{catalog_id}` / `PLACE#{place_id}` | `LINK` / `CATALOG` |
  | Cached verdict (TTL) | `PLACE#{place_id}` | `VERDICT` |
  | Shared post (deduplication) | `POST#{platform}#{post_id}` | `META` |
  | Trip with members, spots, votes | `TRIP#{trip_id}` | `META`, `MEMBER#…`, `SPOT#…`, `VOTE#…` |
  | A user's trips | `USER#{user_id}` | `TRIP#{trip_id}` |
  | Post-meal checks | `USER#{user_id}` | `CHECK#{time}` |

  * **Totals** (saves, 👍/👎, best-dish tallies) are running counters updated on each write, since DynamoDB can't count on the fly.
  * **Ad-hoc analysis** (e.g. creator hype vs. outcome) runs on S3 exports with Athena.
  * **All database access lives in one code module**, so the layout can change without touching the rest of the code.
* **Keep the apps thin:** Place matching, verdicts and routing run on the server, so there's less app code to build twice.
* **Porting Android → iOS with AI:** Data models and screen logic convert reliably. Screens convert structurally but need polish to feel native on iOS. Platform features (share extension, push notifications, in-app purchases, widgets, background tasks, deep links) are rebuilt for iOS, using the Android version as the spec. Port one feature at a time, and have both apps pass the same test data (sample JSON responses and expected results).

---

## 5. Monetization & Phased Roadmap

### Pricing Model (Solving Travel App Seasonality)
*Under review: see Open Questions and the pricing comparison in section 6.*

* **Free Tier:** Up to 10 saved spots per trip, unlimited viewing/voting on shared trips, shareable Verdict Cards.
* **Single Trip Pass ($4.99 – $6.99 one-time):** Unlocks unlimited saves, full Hype vs. Reality verdicts, and multi-day auto-routing for one trip + squad.
* **Foodie Pro Annual ($29.99 – $34.99/yr):** Unlimited trips, offline city maps/itineraries, live camera Menu Decoder, and Palate Twin matching.
* **Future Channels:** Creator revenue share (70/30 split on paid Forkable City Guides) and table reservation affiliates (OpenTable/Resy/TableCheck).

### Execution Roadmap (weeks are rough)
* **Pre-Code Validation (Weekend):** Run a "Wizard of Oz" Reddit test (`r/JapanTravel`, `r/solotravel`) manually auditing travelers' Instagram/Maps lists (3–5 spots free, $5–$7 for full routed trip) to confirm willingness to pay. Also check whether people are happy to pick the place themselves after sharing a post. This is validation, not marketing — no app is promoted.
* **Phase 1 (Weeks 1–3 — Single-Player Tool, Android):** Delivered as small versions:
  * **0.0.1** ([0.0.1.md](0.0.1.md)): **Me and my family only.** "What do you feel like?" search with Google ratings and social links (live Google), backend + OpenAPI spec, API protected by an API key. Must prove it shows great places — the right ones for us — in real meal decisions.
  * **0.0.2** ([0.0.2.md](0.0.2.md)): Smart search (fewer wasted Google searches), Google's and wte's rating on every result, place detail sheet, wte 👍/👎 ratings, plus what's needed for testers beyond the family (per-tester API keys, feedback and crash reporting, link-tap events, Play internal testing, privacy policy, CI).
  * **Later, order to be decided:** Saving spots, share-sheet link capture with place matching, creator post submissions, own catalog ([later-catalog.md](later-catalog.md)), verdict card (pending the Google terms check), basic router (group by day + slot by opening hours).
  * Apply for Meta oEmbed app review early, since approval takes time.
  * **Google Play gotcha:** New *personal* Play Console accounts must run a closed test with at least 12 testers for 14 straight days before they can publish to production (organization accounts are exempt). Recruit testers early; check the current rule when creating the account.
* **iOS Port (Weeks 4–6):** Port Phase 1 to iOS. Both apps in private testing (Play closed testing + TestFlight).
* **Public Launch:** Marketing starts only once both apps are ready.
* **Phase 2 (Weeks 7–9 — Viral Sharing Loop, both platforms):** Multiplayer magic-link trip voting, exportable Story Verdict Cards, official post embeds, public web itinerary previews with "Clone Trip" CTA.
* **Phase 3 (Weeks 10–12 — Data Flywheel & Paywall):** 3-second post-meal Reality Check notifications, seeded creator guides in 3–5 top food cities (consider starting earlier), Trip Pass paywall.
* **Phase 4 (Weeks 13–15+ — Network Retention):** Palate Twin % scores, home-city weekend discovery mode (careful: closest to DoorDash's turf — see section 6, Positioning vs. DoorDash), post-trip scorecard recaps.

---

## 6. Competitive Landscape
*Researched 2026-12-12. Official sites, app store listings, company blogs and news articles were read directly (no web search tool was available). Figures marked **(P)** come from Plotline's own blog — a competitor — including its extraction benchmark. Items marked **[unverified]** couldn't be confirmed.*

### Direct competitors
| App | What it is | Getting social posts in | Itinerary | Groups | Creators | Price | Platforms |
|---|---|---|---|---|---|---|---|
| **Plotline** | Social saves → map → trip plan. Launched Mar 2026; claims 50K+ users | Share sheet from TikTok, Instagram, YouTube, Maps, screenshots; **finds places automatically** | Auto day plans from your hotel, paced to taste; not meal-slot based | Free live co-editing | Saves the creator's tip, links back | Free (daily save cap, 1 trip plan); US$49.99/yr or $9.99/mo | **iOS only** (Android waitlist) |
| **Wanderlog** | Leading general trip planner | Dec 2026: share Reels or paste a link → automatic itinerary | Route optimization (Pro); not food-specific | Co-editing, budgets, bill splitting | No credit; users publish guides | Pro annual only, ~US$39.99 typical (P) | iOS, Android, web |
| **DocentPro** | Was an AI tour guide; now an AI travel concierge built on social saves | Instagram, TikTok, YouTube, Facebook, Maps lists, screenshots | Chat-built day plans; flags closures | Invite to co-edit | Not stated | Free (booking commissions) | iOS, Android |
| **Beli** | Social restaurant ranking app (not a trip planner) | "Want to Try" saves from TikTok/Instagram [unverified] | None | Feed, leaderboards, friend **Match Score** | n/a | Free | iOS, Android |
| **Rhyme** (was Roamy) | Social saves → day-by-day trip | Instagram/TikTok, Maps lists, screenshots | Auto day plans that avoid zig-zagging | Co-planning; clone guides and friends' trips | Links back to source posts | ~US$29.99–49.99/yr (P) | **iOS only** (Android waitlist) |
| **Mindtrip** | AI travel agent | Videos, articles, photos, Maps pins | AI itinerary | Co-planners | Creator community | Free (booking revenue) | iOS, web |
| **Mapstr** | Personal place map (France) | Instagram/TikTok, Maps, CSV imports | None, by design | Collaborative maps | Influencer and publisher maps | Free up to 300 places; ~US$59.99/yr (P) | iOS, Android, web |
| **Stippl** | AI route and trip planner (Netherlands) | Paste a Reel, TikTok or blog | Daily routes with walking legs | Groups, cost splitting | Copyable creator trips | Free (2 AI trips); Pro | iOS, Android, web |
| **Biter** | Restaurant saver and rater (US cities) | Share from Instagram/TikTok/YouTube | None | Follow trusted people | Verified creator badges | Free; Biter+ | iOS, Android |

**Others:** Corner, Tabi, Albo, Stasht (place savers); Outernet (saved posts → to-do list, US$39.99/yr); Boop (copyable trips, **creators get half of affiliate commissions**); GeoTok (paid creator guides); Layla (pivoted to human travel advisors); Airial (looks pivoted to B2B [unverified]); Zest (ranks restaurants by card-spend data). DoorDash Zesty is covered under food delivery apps below.

### Platform incumbents
| Platform | What overlaps |
|---|---|
| **Google Maps — Ask Maps (Gemini)** | Launched Mar 2026. Day-by-day itineraries and questions over your saved lists (Nov 2026), "Know before you go" tips (dishes to order, reservations), weekly trending lists, food ordering and reservations (US). 200+ countries. Screenshot → saved list (iOS, US, English, 2025; Android [unverified]) |
| **Google Search AI Mode / Gemini** | Canvas trip planner (US), restaurant booking via OpenTable/Resy/Tock, itineraries exported to Maps lists |
| **Instagram Map + Meta Muse** | Map of location-tagged posts from friends and creators (US, Canada, India). Muse in DMs turns creators' travel content into itineraries (Nov 2026; US, CA, MX, JP, SG) |
| **TikTok** | Place pages with ratings, hours and price; Reviews tab; Nearby feed (UK, FR, IT, DE); TikTok GO booking with creator commissions (US); **"Must Eat" restaurant guide** built from 40M+ posts, with cuisine/price/rating filters and OpenTable booking (Oct 2026; NYC, LA, SF) |
| **Apple Maps** | Visited Places log (iOS 26); Local Lists and trending spots (iOS 27) |
| **Tripadvisor** | AI review summaries, quick itineraries |
| **ChatGPT apps** | Booking.com and Expedia; couldn't open TikTok/Instagram links in Plotline's test (P) |

### Food delivery apps (adjacent — DoorDash is one to watch)
Today they solve a different moment: **ordering in**, while wte is about **going out** (especially when traveling). But they answer the same first question — "what do you feel like?" — and DoorDash is moving into dine-out and social discovery.

| App | What overlaps |
|---|---|
| **DoorDash** (operates in Australia) | Bought **SevenRooms** (restaurant reservations and guest platform, US$1.2B, May 2025) and Deliveroo. Added a **creator program for short-form food videos**, AI features and **dine-in rewards** (Sep 2025). Piloting **Zesty**, an AI social restaurant-discovery app drawing on DoorDash, Google Maps and TikTok (Dec 2025, SF Bay Area and NYC) |
| **Uber Eats** (large in Australia) | Dine-in ordering since 2019; Uber is expanding beyond rides into travel (hotel booking, Apr 2026). No dine-out discovery product found [unverified] |
| **Grab** (Southeast Asia) | Bought restaurant reservation platform Chope (Jul 2024) — relevant if wte expands to Asian cities |

* **Where they're strong:** Real order and reorder data — arguably better "reality" data than reviews — plus huge restaurant and user bases.
* **Where they're weak for wte's job:** They only list restaurants on their platform (many great dine-in places don't deliver), their ratings measure delivery, not the dining experience, and they don't do trip itineraries, group decisions or hype checks.
* **Watch:** DoorDash combining creators' food videos, reservations and dine-in rewards is close to wte's discovery idea. If Zesty leaves its pilot cities, it moves up the threat list.
* **Possible partner:** An "Order on Uber Eats / DoorDash" link for places when the user stays in (home-city mode), if their affiliate programs allow it [unverified].

### Positioning vs. DoorDash
DoorDash moving into creator food videos, reservations and dine-out discovery **validates the area** — but it validates that discovery is worth a lot to a company that **earns from restaurants**. wte earns from **diners**, which still has to be proven (the Reddit test). Don't fight DoorDash where its size wins; play where its business model can't follow.

**Don't play here (DoorDash's turf):**
| Area | Why not | Instead |
|---|---|---|
| **Delivery, takeaway, ordering** | Their core business, logistics and scale | Link out ("Order on DoorDash / Uber Eats") |
| **Restaurant-side tools** — reservations systems, table management, guest CRM, POS, restaurant marketing | SevenRooms territory; needs a sales team and restaurant relationships | Reservations only through affiliate links (OpenTable, Resy, TableCheck); never build a booking system |
| **Paid placement / ads from restaurants** | Their revenue model, and it would break wte's neutrality | No paid rankings — ranked by Google's rating only (see Decisions) |
| **Paying creators to make content / hosting videos** | DoorDash's creator program and TikTok GO commissions outspend any startup | Credit and link to creators' own posts; send them traffic. Revenue share on guides stays small and later |
| **Dining rewards, cashback, loyalty programs** | Capital-intensive; DoorDash has dine-in rewards and DashPass | None for now |
| **Locals' everyday "what's for dinner tonight"** | Daily-habit territory where delivery competes with going out | Focus on travelers; treat home-city mode (Phase 4) carefully — weekend exploring at most |
| **Breadth and data race** — every city at once, order history | Their data and coverage can't be matched | Go city by city (Sydney first); build wte's own ratings and hype-vs-reality data |

**Play here (where their model can't follow):**
* **Neutral, honest verdicts:** DoorDash can't easily tell users "skip the hype" about a paying merchant, or rank a place that doesn't deliver above one that does.
* **Every place, not just partners:** Hole-in-the-wall spots, street food and places that don't deliver.
* **Travelers planning ahead:** Before and during trips, in cities they don't know.
* **Group decisions:** Trip squads, voting, dietary conflict resolution.
* **Food-first itinerary:** Meal slots, pacing, routing.

**Warning signs to re-check this positioning:**
* Zesty expands beyond SF and NYC — especially to Australia.
* DoorDash adds trip planning or itineraries.
* DoorDash shows dine-in ratings, or creator videos for restaurants that aren't on its platform.

**Upside:** DoorDash bought SevenRooms and Grab bought Chope — big players buy focused dining products with loyal users and unique data. wte's ratings and hype-vs-reality data are that kind of asset.

### Biggest threats
1. **Google Maps Ask Maps:** Owns the place data, the reviews and the Android default; free itineraries in 200+ countries. Lacks social-video intake and food-specific pacing.
2. **Plotline:** Closest feature match and growing fast. iOS-only today, so the Android-first window is real but may be short.
3. **TikTok:** The source of the hype is building the restaurant guide, the ratings and the booking — and pays creators.
4. **Meta (Muse + Instagram Map):** Creators' Reels → itineraries without leaving Instagram.
5. **Wanderlog and the other "posts → itinerary" apps** (Rhyme, DocentPro, Mindtrip); **Beli** for the palate/social piece.
6. **DoorDash (watch):** Creator food videos, reservations (SevenRooms) and dine-in rewards, plus the Zesty discovery pilot. Low overlap today; rises if Zesty expands.

### Where we still stand out
* **Hype vs. Reality verdict:** Nobody cross-checks social hype against reviews or post-visit data and gives a verdict. Closest: Biter Score, Zest's spend data, Google's tips.
* **Food-first itinerary:** Meal slots, pacing heavy meals, closed days, queue and cash-only warnings. Others route generically.
* **Group voting with dietary conflict resolution:** Not found anywhere.
* **Single trip pass:** Competitors are annual-only.
* **Android first:** Plotline, Rhyme and Outernet are iOS-only.

### Already done by others (not differentiators)
* **Palate Twin** ≈ Beli's Match Score.
* **Forkable guides:** Rhyme, Stippl, Boop.
* **Creator credit and link-back:** Plotline, Rhyme, Tabi, GeoTok.
* **Creator revenue share:** Boop, TikTok GO, GeoTok.
* **Trip co-editing:** Expected, and usually free.

### What this means for the plan
* **Don't compete on capture.** Compete on the verdict, the food-first itinerary and group decisions.
* **Place matching must be fast.** Competitors find places automatically at ~80–95% recall (P). See Open Questions.
* **Verdicts should rest on our own data**, given Google's "don't create content based on Google Maps Content" policy. See Open Questions.
* **Rename the "Must-Eat" vote** (TikTok's "Must Eat").
* **Revisit pricing:** Competitors' free tiers are far more generous; Pro prices run US$39.99–59.99.

### Sources (fetched Dec 2026)
* **Plotline:** App Store id6759443026 (v1.3.5, 2026-12-09); getplotline.app and /pricing; benchmark /blog/social-to-map-extraction-benchmark-2026 (2026-12-11, vendor test); competitor pricing posts /blog/wanderlog-pricing, /blog/plotline-vs-rhyme, /blog/mapstr-review, /blog/stasht-review
* **DocentPro:** docentpro.com; App Store id6474295519 (v1.6.4, 2026-12-04); Google Play com.docentpro.mobile
* **Wanderlog:** wanderlog.com; App Store id1476732439 (release notes 2026-12-11)
* **Beli:** beliapp.com; App Store id1478375386; en.wikipedia.org/wiki/Beli_(app)
* **Rhyme:** rhyme.travel; App Store id6748781672
* **Mindtrip:** mindtrip.ai; App Store id6503107567; TechCrunch 2024-07-31
* **Others:** layla.ai; mapstr.com; App Store id1668282277 (Corner); airial.travel and TechCrunch 2025-06-30; stippl.io; biterapp.com; TechCrunch: Outernet 2026-08-03, Boop 2025-11-18, Zest 2026-06-10, DoorDash Zesty 2025-12-16
* **Google:** blog.google — Ask Maps launch (2026-03-12), food ordering (2026-08-06), restaurant tips (2026-10-08), Ask Maps in Europe (2026-11-16), holiday travel itineraries and saved lists (2026-11-16), screenshot lists (2025-03-27), AI Mode Canvas (2025-11-17, 2026-01-14, 2026-04-17), hotel booking (2026-08-27)
* **Google Places policies:** developers.google.com/maps/documentation/places/web-service/policies
* **Meta:** TechCrunch — Instagram Map (2025-08-06, 2025-10-06), Muse in DMs (2026-11-24)
* **TikTok:** TechCrunch — Reviews tab (2025-04-15), Nearby feed (2025-12-04), TikTok GO (2026-05-12), Must Eat (2026-10-28)
* **Apple:** TechCrunch — iOS 26 Maps (2025-06-09), iOS 27 features (2026-06-20)
* **Tripadvisor:** App Store id284876795
* **ChatGPT apps:** openai.com/index/introducing-apps-in-chatgpt (2025-10-06)
* **Food delivery:** TechCrunch — DoorDash to buy Deliveroo and SevenRooms (2025-05-06), DoorDash creator program and dine-in rewards (2025-09-30), Uber Eats Dine-In (2019-07-02), Uber hotel booking (2026-04-29), Grab acquires Chope (2024-07-23). Checked from TechCrunch headlines on 2026-12-13, not full articles.

**Not verified:** Google screenshot lists on Android; Tripadvisor's current AI trip builder; Beli's TikTok/Instagram import; Mindtrip on Android; Corner's paid tiers; Airial's consumer status; Plotline/Rhyme funding; YouTube Shorts place features; Meta/TikTok embed API requirements.

---

## 7. Instructions for Gemini Code Assist
When assisting with this repository:
1. Prioritize **Phase 1 (Single-Player MVP)** first: share-sheet link capture, user-confirmed place matching via Google Places API, the post → place index, LLM structured JSON verdicts, caching by `place_id` / post ID within Google's terms, and deterministic geographic meal slotting.
2. Never scrape social platforms or extract content from posts. Store references (platform, URL, post ID, creator handle) and link or embed them through official methods only.
3. Enforce strict JSON schemas for all LLM outputs (`verdict_badge`, `google_reality`, `must_order`, `skip_dishes`, `logistics_warnings`, `meal_slot_type`). Source posts are referenced in a `source_posts` field (platform, url, post_id, creator_handle) filled in by code, not by the LLM.
4. Keep routing logic deterministic (opening hours, meal time windows, Haversine distance clustering) and reserve LLMs for review synthesis and human-readable transition notes.
5. Verdicts describe the restaurant. Never generate text that judges a creator.
6. The OpenAPI spec in this repo is the API contract. Update it with every API change; the Android and iOS client code is generated from it.
7. Backend is TypeScript on AWS Lambda with infrastructure in AWS CDK (TypeScript). The database is a single DynamoDB table; keep all DynamoDB access in one module, and follow the data layout in section 4.
8. **Learning mode for implementation:** The developer builds wte by hand to learn. Don't create or edit source files and don't run setup commands. Give code in chat as copy-paste blocks with the file path, and explain every block: what, why, alternatives, gotchas, what to check. Work one small step at a time. Follow the rules and learning path in [technical-notes.md](technical-notes.md). Only deviate when the developer explicitly asks in that session.
