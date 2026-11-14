# LinguaQuest — MVP Build Plan

Source spec: `CLAUDE.md`. This file replaces the spec's `TASKS.md` and is the checklist `build-loop.sh` works through.
Each task has a **Verify** step that must pass before the box is ticked.

## MVP decisions (deviations from the full spec, chosen so the app runs on this machine today)

| Spec asks for | MVP does | Why / how to upgrade |
|---|---|---|
| PostgreSQL (`DATABASE_URL`) | Prisma + **SQLite** (`file:./dev.db`); enums stored as strings, arrays as JSON strings | No Postgres installed. Schema is portable: switch `provider` to `postgresql` and point `DATABASE_URL` at Neon/Supabase. |
| Auth.js (Google + email magic link) | Small signed-cookie session (`jose`) with an **email magic-link flow whose link is shown on screen in dev**; Google button appears only when `GOOGLE_CLIENT_ID` is set | No OAuth keys or mail provider yet. `src/lib/auth` is the single seam to swap in Auth.js. |
| LLM via `LLM_API_KEY` / `LLM_MODEL` | Claude via `@anthropic-ai/sdk` (default `claude-opus-5-5`) when the key is set; otherwise a deterministic **offline provider** (rule-based) | No key on this machine; also lets tests/E2E run without network. |
| STT / TTS keys | Browser Web Speech API (speechSynthesis / SpeechRecognition) | Spec's allowed fallback. |
| S3 assets, GLB models, react-three-fiber | **2D SVG chibi** (based on `3d model reference.jpeg`) with slot layers HEAD/FACE/BODY/HAND/BACK/AURA; cosmetics are SVG shapes; `Cosmetic.assetUrl` reserved for future GLB | Agreed with the user: 3D comes later. |
| Kaikki / Tatoeba / KELLY imports for full courses | Import scripts implemented and unit-tested against small fixture files; launch content is **in-house written** (flagged `reviewStatus: PENDING_NATIVE_REVIEW`) | Full dumps are many GB; native review is required before shipping anyway. |
| Lighthouse checks | Not in MVP | Run later in CI. |

Launch languages: **Spanish** (3 regions × 6 topics) and **Japanese** (3 regions × 4 topics + Script Dojo kana drills) = 30 topics → 30 exclusive cosmetics.

Tooling: Node 22 portable at `~/.local/opt/node` (prepend to `PATH`).

---

## Phase 1 — Project setup, schema, content & seed

- [ ] **1.1 Scaffold Next.js (App Router, TS, Tailwind, `src/`)** — Verify: `npm run build` succeeds.
- [ ] **1.2 Lint/format/typecheck scripts** (ESLint next config + jsx-a11y, Prettier, `tsc --noEmit`) — Verify: `npm run lint` and `npm run typecheck` exit 0.
- [ ] **1.3 Vitest configured** with a sample test — Verify: `npm test` passes.
- [ ] **1.4 Playwright configured** with a home-page smoke test — Verify: `npm run e2e` passes.
- [ ] **1.5 Prisma schema** for every model in the spec (accounts, course, progress, rewards, plaza, feedback, chat, translation, audit log) — Verify: `npx prisma validate` and `npx prisma db push` succeed.
- [ ] **1.6 Content format + in-house course data** (`data/content/{es,ja}.ts`: regions, topics, vocab, sentences, tips, knowledge cards, story text) with a zod schema — Verify: unit test validates both languages (30 topics, every item has source + license).
- [ ] **1.7 Import scripts** `scripts/import-kaikki.ts`, `import-tatoeba.ts`, `import-kelly.ts` parse the real file formats (JSONL / TSV / CSV) into the content format — Verify: unit tests against `data/fixtures/*`.
- [ ] **1.8 Exercise generator** builds every exercise type (TAP_PAIRS, WORD_BANK, TYPE_TRANSLATION, MISSING_WORD, LISTEN_TAP, PICTURE_SELECT, SPEAK, CHARACTER_DRILL, WRITE, SUMMARIZE) recognition → production — Verify: unit tests (all types present per topic, answers valid, distractors ≠ answer).
- [ ] **1.9 Seed script** (languages, regions, topics, lessons, exercises, tips, cards, ≥30 cosmetics, titles, demo users, sample Plaza quizzes, `data/SOURCES.md`) — Verify: `npm run db:seed` then a test asserting row counts.

## Phase 2 — Auth, onboarding, profile, avatar

- [ ] **2.1 Session library** (sign/verify cookie, magic-link tokens with expiry, `getCurrentUser`) — Verify: unit tests for token round-trip, expiry and tampering.
- [ ] **2.2 Sign-in page + route protection** (magic link shown in dev; demo-account quick login) — Verify: E2E signs in and reaches the app; unauthenticated user is redirected.
- [ ] **2.3 Onboarding** (pick language → placement test or start from zero → create chibi) — Verify: E2E completes onboarding and lands on the map.
- [ ] **2.4 2D chibi avatar component** with base options (body/skin/hair/eyes) and slot layers — Verify: unit render test; typecheck.
- [ ] **2.5 Profile** (display name, equipped title, privacy), **data export** (JSON) and **account deletion** — Verify: E2E edits profile, downloads export, deletes a throwaway account.

## Phase 3 — Core business logic & AI services

- [ ] **3.1 Answer Judge normalization + matching** (case, accents, punctuation, articles, alternates, word order) — Verify: unit tests.
- [ ] **3.2 AI provider seam** (`src/lib/ai`): Claude client + offline provider, JSON-schema helper, input-hash cache table — Verify: unit tests with a mocked client.
- [ ] **3.3 Judge LLM step** (strict JSON, cached, "unsure → correct + flagged" on API failure) — Verify: unit tests (LLM mocked).
- [ ] **3.4 Lesson engine** (start/submit/complete, XP events, daily streak) — Verify: unit tests for XP and streak rules.
- [ ] **3.5 Unlock rules** (region gates, topic order, fog of war) — Verify: unit tests.
- [ ] **3.6 Mastery Quiz** (15–20 production-heavy items, lives, tiers <70 / 70–89 / ≥90, best score kept, cosmetic + title granted once) — Verify: unit tests + DB integration test for idempotent grant.
- [ ] **3.7 SRS scheduler** (NEW / FADING / REINFORCING / MASTERED, ease, interval, due queue) — Verify: unit tests.
- [ ] **3.8 Writing Coach** (`src/lib/feedback`): schema validation, offset repair, drop no-op fixes, ≤8 issues, category → Learning Tip mapping, `MistakePattern` counting, "no errors" handling; ~50-sentence fixture set per language — Verify: unit tests (LLM mocked) + fixture runner against offline provider.
- [ ] **3.9 Tutor / Translate / Explain-this services** (scoped prompts, off-topic refusal, recent mistakes context) — Verify: unit tests with mocked provider.

## Phase 4 — UI

- [ ] **4.1 App shell**: 5-tab bottom nav, layout, PWA manifest, reduced-motion setting — Verify: build + E2E nav test.
- [ ] **4.2 World map**: themed SVG per language, pan/zoom, regions, node states (locked/available/cleared/mastered), fog of war, Training Grounds + Script Dojo buildings — Verify: E2E sees nodes and opens a topic.
- [ ] **4.3 Topic page**: Learning Tips, Knowledge Cards, lessons, Mastery Quiz entry — Verify: E2E.
- [ ] **4.4 Lesson player**: every exercise component, progress bar, instant ✅/❌ + correct answer, "Help me!", tips drawer, TTS audio + captions, completion screen with XP — Verify: E2E completes a lesson.
- [ ] **4.5 Mastery Quiz UI + result screen** (✅/❌ list, "Explain this" button per wrong answer, cosmetic unlock animation) — Verify: E2E passes a quiz at ≥90% and sees the unlock.
- [ ] **4.6 Quiz history** screen (correct answer only by default; AI only on tap) — Verify: E2E asserts no AI request before tapping.
- [ ] **4.7 Writing Coach UI** ("Get feedback", colour-coded underlines, issue card → Learn more / Ask the Tutor, your-text vs corrected toggle) — Verify: E2E on a SUMMARIZE exercise.
- [ ] **4.8 Training Grounds**: SRS review, Flashcards, Knowledge Cards, 5-Min Quiz, weak words; Script Dojo drills — Verify: E2E review session.
- [ ] **4.9 Avatar tab**: wardrobe/equip, titles, "Your common mistakes" panel with practice drills — Verify: E2E equips a cosmetic.
- [ ] **4.10 Tutor tab** (streaming chat) — Verify: E2E gets a reply (offline provider).
- [ ] **4.11 Translate tab** (TTS, save to flashcards) — Verify: E2E saves a flashcard.
- [ ] **4.12 States & a11y**: loading/empty/offline/error boundaries, labels, keyboard focus — Verify: lint (jsx-a11y) + E2E error page.

## Phase 5 — Plaza, leagues, admin

- [ ] **5.1 Plaza browse / play / rate / report** — Verify: E2E plays and rates a seeded quiz.
- [ ] **5.2 Quiz builder** with AI judge + moderation check on submit, inline flags, fix, publish — Verify: E2E wrong answer → flagged → fix → publish.
- [ ] **5.3 Public player cards** (avatar, cosmetics, titles; hidden when private or under 13) — Verify: E2E.
- [ ] **5.4 Content rating & age rules** (MATURE hidden by default, adults only; under-13 cannot publish or be public) — Verify: unit tests.
- [ ] **5.5 Weekly leagues** (bucket by week, XP leaderboard) — Verify: unit tests + E2E sees leaderboard.
- [ ] **5.6 Terms, community guidelines, Credits pages** — Verify: build.
- [ ] **5.7 Admin panel**: moderation queue (reports + AI flags), content editor, cosmetic manager, user management, audit log — Verify: E2E admin resolves a report.

## Phase 6 — Full verification

- [ ] **6.1 Spec E2E journeys** (sign up → onboarding → lesson → mastery ≥90% → cosmetic in wardrobe & player card; Plaza flag flow; SRS; admin report; no-AI-until-tap; SUMMARIZE feedback → common mistakes) — Verify: `npm run e2e` all green.
- [ ] **6.2 Final gates** — Verify: `npm run typecheck && npm run lint && npm test && npm run build` all pass.
- [ ] **6.3 README** (setup, env, demo accounts, architecture, known gaps / next steps) — Verify: fresh `npm install && npm run setup && npm run dev` from README works.

## Out of scope for this MVP (next steps)
3D GLB avatar (react-three-fiber), real Postgres/Auth.js/OAuth/email/S3 wiring, full-scale dataset imports, native-speaker review workflow, weekly league promotion/demotion, Lighthouse CI, push notifications.
