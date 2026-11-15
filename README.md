# LinguaQuest (MVP)

A language-learning app where each language is an explorable RPG world map. Learners clear Duolingo/LingoDeer-style lessons at topic nodes, prove mastery in end-of-topic quizzes, and earn exclusive cosmetics for their chibi avatar. A community Plaza lets learners make and share quizzes on topics the course doesn't cover.

> **Status:** working base product for testing the vision. Spec: [`CLAUDE.md`](CLAUDE.md) · Build checklist: [`PLAN.md`](PLAN.md) · Design: [`ARCHITECTURE.md`](ARCHITECTURE.md)

## Quick start

Requires Node 22+ (a portable copy was installed at `~/.local/opt/node` on this machine; add it to `PATH`).

```bash
npm install
cp .env.example .env        # defaults work as-is for local dev
npm run setup               # prisma generate + create SQLite DB + seed
npm run dev                 # http://localhost:3000
```

On the sign-in page, use a **demo account** button (Learner, Admin, Mia, Under-13), or enter any email. Without a mail provider the magic link is shown on screen. There is no onboarding: new accounts land on the map in Spanish and can switch language from the header.

## What's in the box

| Tab / area | Features |
|---|---|
| World map | A 3D top-down town per language, made of themed locations. Spanish is **Costa Serena**: plaza, market, seaside restaurant, station, beach, farm, office, clinic, park, theatre. Japanese is **Yamazato Village**: shrine, dojo, shopping street, food stalls, garden, lookout, station. Topics live where you'd use them, and every topic is open (free roam). Right-drag to pan, scroll or pinch to zoom, click a place for its topics. A **Directory** book (bottom-left) searches and filters topics by level and flies the camera to them. The Training Grounds is a building in town. |
| Lessons | 10 exercise types: tap pairs, word bank, type translation, missing word, tap what you hear, picture select, speak (Web Speech API), character drills, write, summarize. Instant ✅/❌ + correct answer, “Help me!” word bank, Learning Tips with charts, Knowledge Cards, TTS audio with captions, XP and streaks |
| 🏆 Mastery Quiz | 15–20 production-heavy items, no hints, 3 lives; <70% not passed, 70–89% Cleared, ≥90% Mastered → exclusive cosmetic and title (granted once, best score kept), unlock animation |
| 🏋️ Training Grounds | SRS review (Fading → Reinforcing → Mastered), flashcards, Knowledge Cards, 5-Min Quiz, weak words, targeted drills from your common mistakes, quiz history |
| 🧸 Avatar | 2D chibi (based on the 3D reference) with skin/hair/eyes/body, 31 cosmetics in 6 slots (head, face, body, hand, back, aura), titles, “Your common mistakes”, profile/privacy, data export, account deletion |
| 💬 Tutor | Streaming chat scoped to your language and level; sees recent mistakes and the current Learning Tips; hand-off from Writing Coach issues |
| 🔤 Translate | Translation + romanization, TTS, save to flashcards |
| 🏛️ Plaza | Browse/play/rate/report community quizzes, quiz builder with AI answer and moderation check (flag → suggested fix → publish), player cards, weekly league |
| 🛡️ Admin | Moderation queue (reports, AI-flagged items, leniently graded answers), content editor with native-review status, cosmetic manager, user management, audit log |

### AI behaviour (per the spec's AI help rule)
- The **Answer Judge** grades silently: normalization → exact/reference match → LLM (strict JSON, cached), and if the API fails it counts the answer correct and flags it for review.
- **Nothing AI-generated appears without a tap.** “Explain this” and “Get feedback” are the only routes, and the E2E suite asserts no AI request is made beforehand.
- The **Writing Coach** marks errors at exact character offsets in 4 colour-coded categories (grammar, sequencing, spelling/accents, word choice). Tapping an error opens a card with the fix, the reason, a “Learn more” link to the Learning Tip and “Ask the Tutor”. There is also a your-text vs corrected toggle and a summary content check. Mistakes are logged into “Your common mistakes”.

**With no `LLM_API_KEY`** every AI feature runs on a small, conservative **offline rule engine**: Spanish agreement, gender, adjective order, accents, `yo` conjugation and age with *tener*; Japanese particle errors; a dictionary-based translator; and a scripted tutor. This is what the tests use. **With a key** the app calls Claude (`claude-opus-5-5` by default, `LLM_MODEL` to override) through the official Anthropic SDK, with structured outputs and server-side refusal fallbacks enabled.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server on :3000 |
| `npm run typecheck` / `npm run lint` | TypeScript / ESLint (with jsx-a11y) |
| `npm test` | Vitest unit + DB integration tests (66 tests, uses `prisma/test.db`) |
| `npm run e2e` | Production build + Playwright E2E (12 journeys, uses `prisma/e2e.db`) |
| `npm run build` | Production build |
| `npm run db:seed` | Re-seed the dev DB |
| `npm run feedback:fixtures` | Writing Coach regression check on ~50 labelled sentences per language (offline, or against the LLM when a key is set) |
| `npx tsx scripts/import-{kaikki,tatoeba,kelly}.ts …` | Turn dataset dumps into candidate vocabulary/sentences/levels for editorial review |

## MVP decisions vs the full spec
- **SQLite instead of PostgreSQL** (no Postgres on this machine). The schema is portable: change the provider in `prisma/schema.prisma` and set `DATABASE_URL`.
- **Custom signed-cookie auth with email magic links** instead of Auth.js. `src/lib/auth` is the single place to swap in Auth.js (Google OAuth + email provider).
- The **world map is 3D** (react-three-fiber, low-poly procedural buildings), but the **chibi avatar is still 2D SVG**. Cosmetics already use the six slots, so a 3D version can attach GLB assets to the same attachment points (`Cosmetic.assetUrl` is reserved for this).
- **Browser Web Speech API** for TTS/STT; no STT/TTS keys needed.
- **Launch content is written in-house** (18 Spanish topics; 12 Japanese topics plus a hiragana Script Dojo), every item marked `PENDING_NATIVE_REVIEW`. The Kaikki/Tatoeba/KELLY import scripts parse the real formats (tested on fixtures), but full dumps were not imported.

## Known gaps / next steps
1. 3D avatar (react-three-fiber + GLB cosmetics) and illustrated map art.
2. Postgres + Auth.js (Google OAuth, email provider) + S3 assets; deploy.
3. Native-speaker review of all course content and a sample of Writing Coach feedback (admin → Content tracks review status; a language can only be marked ready once every item is reviewed).
4. Larger courses from the dataset imports (spec target: about 8 topics per region).
5. League promotion/demotion between tiers, push notifications, recorded native audio.
6. Lighthouse mobile performance and accessibility audits in CI.
7. The offline Writing Coach only covers the rule-based patterns in `data/feedback-fixtures` (items marked `llmOnly` need the LLM). Run `npm run feedback:fixtures` with a key to measure the real model.

## Credits
Course formats are inspired by Duolingo and LingoDeer, used as design references only; no content, art, mascots or names were copied. Dataset licences and attribution are listed on the in-app Credits page and in `data/content/index.ts`.
