# LinguaQuest — Architecture (MVP)

## Stack
Next.js 15 (App Router, server components + server actions) · TypeScript · Tailwind v4 · Prisma 6 (SQLite locally, Postgres-ready) · Zustand (client settings) · Zod · `@anthropic-ai/sdk` (optional) · Vitest · Playwright. PWA: web manifest + minimal service worker with an offline page.

## Folder map
```
data/content/{es,ja}.ts      in-house course content (zod-validated)        data/fixtures/  dataset samples
data/feedback-fixtures/       labelled learner sentences (Writing Coach regression)
prisma/schema.prisma          data model            prisma/seed/   seed (course, cosmetics, demo users, plaza)
scripts/                      dataset importers + feedback fixture runner
src/app/                      routes: (app)/ tabs, (static)/ pages, admin/, api/{feedback,explain,tutor,export}, auth/verify
src/features/<area>/          UI + server actions per area: map, lesson, exercises, mastery, review, avatar, tutor, translate, plaza, admin, auth, onboarding, profile, shell
src/lib/                      pure logic: judge/, feedback/, srs.ts, mastery.ts, unlock.ts, progress.ts, content/, auth/, ai/
src/server/                   server-only DB orchestration: course, progress, mastery, avatar
tests/unit, tests/e2e
```

## Data model (see `prisma/schema.prisma`)
- **Accounts:** User (role, birthYear, verifiedAdult, placementLevel), Session, MagicLinkToken, Profile (display name, title, privacy, reduced motion, mature opt-in).
- **Course:** Language → Region (level, map rect) → Topic (map node, CEFR, `unlockAfter`, kind TOPIC | SCRIPT_DOJO) → Lesson → Exercise (10 types; `answers`/`distractors` JSON). Mastery-pool exercises have `lessonId = null`. Also LearningTip (tags = Writing Coach subcategories), KnowledgeCard, ContentSource.
- **Progress:** LessonProgress, MasteryAttempt and AttemptAnswer (explanation stored only after “Explain this”), Mastery (best accuracy and tier), SrsCard, Streak, XpEvent, League and LeagueMember.
- **Rewards:** Cosmetic (one per topic; slot, shape, colour, rarity, future `assetUrl`), Title, UserCosmetic, UserTitle, AvatarLoadout (base look + equipped map).
- **Plaza:** PlazaQuiz (status, contentRating), PlazaItem (judgeStatus, note, suggested fix), PlazaPlay, PlazaRating, Report, ModerationAction, AuditLog.
- **Writing feedback:** FeedbackRequest, FeedbackIssue (offsets, category, subcategory, fix, explanation, tip), MistakePattern.
- **Other:** ChatThread and ChatMessage, TranslationHistory, AiCache (sha256 of purpose + model + input).

## Key flows
- **Grading:** `gradeExercise` → `judgeAnswer` runs in order: exact → normalized (case, punctuation, contractions) → reference (accents and articles optional) → English word-order bag. Choice types never use the LLM. Free text goes to the LLM (cached) when a key is set; otherwise small typos are accepted and flagged. The browser never receives answer keys, except tap-pairs and word-bank tiles.
- **Unlocks:** topics unlock in order inside a region; a region opens after 3 topics are cleared in the one below, or via the placement test. Fog covers regions with no reachable topic.
- **Mastery:** `startMasteryQuiz` picks 15–20 items (production first) → `answerMastery` (lives) → `submitMasteryQuiz` computes accuracy (unanswered items count as wrong) and the tier, merges with the best score, and calls `grantRewards` (idempotent cosmetic and title, plus a regional badge on clear).
- **Writing Coach:** `/api/feedback` → `requestWritingFeedback` applies a rate limit, then gets LLM structured output (or the offline rules), then runs `repairIssues` (offset repair, no-op fixes dropped, max 8), `linkTips` (by tag) and `countPatterns`, which feeds MistakePattern.
- **AI seam:** `src/lib/ai/client.ts` is the only place that talks to the model (structured calls, streaming, cache). `aiEnabled()` switches every service to its offline provider.

## Security & privacy
HttpOnly signed session cookie (HS256, `AUTH_SECRET`); magic-link tokens stored hashed with a 15-minute expiry; server actions re-check auth and ownership; admin routes require ADMIN. Under-13 accounts: no Plaza publishing, no public profile. MATURE content is only shown to verified adults (18+) who opt in. Every account can export its data and delete itself (cascading). The seed contains demo data only.
