/goal Build a complete, production-ready full-stack application for **LinguaQuest — a language-learning app where learners explore a themed RPG world map for each language, clear Duolingo/LingoDeer-style lessons at topic nodes, prove mastery in end-of-topic quizzes, and earn exclusive cosmetics for their 3D chibi avatar** — and verify every feature passes typechecks, linting, and end-to-end tests.

## Context & Resources

- **Target users & core problem:** Teens and adults learning a new language who find linear course paths dull and want visible, collectible proof of what they've mastered. LinguaQuest keeps the proven lesson format of Duolingo and LingoDeer but replaces the single linear path with an explorable world map. Mastering a topic earns an exclusive cosmetic tied to that language, level and topic (e.g. *Spanish · Beginner · Fruits → "Mango Beret"*). A community Plaza lets learners make and share quizzes on topics the course doesn't cover (slang, regional expressions, fandom vocab).

- **Reference apps for the core lesson and quiz design.** These are *design references only*. Do not copy their content, sentences, audio, art, mascots, names or trademarks; all course content comes from the licensed sources below or is written in-house.
  - **Duolingo:** the lesson loop and exercise formats.
    - Lessons of about 15 short exercises with instant correct/incorrect feedback, a progress bar and a completion screen with XP.
    - Exercise types: *tap the pairs*; *translate using a word bank* (tile builder); *translate by typing*; *select the missing word*; *tap what you hear*; *picture select*; *speak this sentence*.
    - Units move from recognizing a word to producing it (multiple choice → word bank → free typing).
    - A **Legendary**-style challenge: harder exercises and no hints. This is the model for our **Mastery Quiz**.
    - Lives within a quiz; daily streak; XP and a weekly league leaderboard.
    - An optional "Explain my answer" button after mistakes (in LinguaQuest this is button-only; see the AI help rule below).
  - **LingoDeer:** structure, grammar depth and review tools.
    - Each unit has **Learning Tips**: a short grammar explanation page with charts and examples, reachable before and during lessons.
    - A **"Help me!"** button that turns a typing exercise into a word-bank exercise.
    - **Knowledge Cards** summarize each grammar point; **Flashcards** cover every word and sentence learned.
    - A **5-Min Quiz** review mode.
    - **Spaced repetition (SRS)**: cards tracked at mastery levels such as *Fading* and *Reinforcing*, with "due today" counts.
    - **Character drills** for non-Latin scripts (kana, hangul, hanzi).
    - Native-quality audio on every word and sentence; short **Story** lessons.
  - **What LinguaQuest changes:** *how you reach these lessons*. Instead of a vertical path, each language has a themed world map. Regions are levels (Beginner Meadows → Intermediate Highlands → Advanced Peaks) and topic nodes sit inside each region. Review is a building on the map (the "Training Grounds") rather than a separate tab.

- **Course content sources (all public; keep attribution in `data/SOURCES.md` and the in-app Credits page):**
  - **Kaikki.org (Wiktextract, machine-readable Wiktionary)**: words, translations, topic categories (fruits, colors, animals…), IPA. Licensed CC BY-SA; attribution and share-alike apply to derived word lists. https://kaikki.org/dictionary/rawdata.html
  - **Tatoeba**: example sentences and translations (CC BY 2.0 FR; some CC0). Sentence audio licenses vary per contributor, so import only audio whose license permits it. https://tatoeba.org/en/downloads
  - **KELLY word lists**: CEFR levels (A1–C2) and 15 themes for Arabic, Chinese, English, Greek, Italian, Norwegian, Polish, Russian and Swedish. They map words to Beginner / Intermediate / Advanced regions. https://spraakbanken.gu.se/en/resources/kelly
  - For languages without KELLY coverage, assign levels by corpus word frequency.
  - Every imported word and sentence is reviewed by a native speaker before it ships.

- **AI help rule: AI help appears only when the learner asks for it.** By default, a wrong answer (in lessons, the Mastery Quiz result screen, Plaza quizzes and the review history) shows only *your answer* next to *the correct answer*. AI explanations, writing feedback and Tutor hand-offs appear **only after the learner taps a button** ("Explain this" / "Get feedback"). Nothing AI-generated is shown, pre-loaded into the page or pushed as a notification without that tap. The one exception is grading itself: the Answer Judge still decides right or wrong silently, so valid synonyms are accepted.
- **AI services:**
  - **Tutor (tab 3):** an LLM chatbot scoped to the user's current language and level. It can see the user's recent mistakes and the current unit's Learning Tips, and refuses off-topic requests.
  - **Translate (tab 4):** text translation with pronunciation (TTS) and a "save to flashcards" button.
  - **Answer Judge:** grades free-typed and spoken answers. It accepts valid synonyms, accent-less spellings and alternate word orders, rejects wrong ones. It grades silently and its verdict is shown only as ✅/❌ plus the correct answer; no explanation appears unless the learner asks for one. It also checks every Q/A pair in user-made Plaza quizzes for wrong answers and Terms-of-Service violations before publishing.
  - **Writing Coach (on-demand feedback on free input):** in any activity where the learner produces their own text, a **"Get feedback"** button asks the AI for specific, actionable feedback. This covers typed translations, the WRITE and SUMMARIZE exercises, Plaza free-response items and Tutor practice. It never runs automatically, and during a Mastery Quiz it only unlocks after the quiz is submitted.
    - **Pinpoints each mistake:** marks the exact words involved in each error and labels its category: *grammar* (gender/number agreement, verb conjugation, tense/aspect, articles, particles/case endings, prepositions), *sequencing* (word order, clause order, adjective placement, connectors and logical flow in a summary), *spelling/accents*, *word choice* (false friends, register).
    - **Explains each mistake briefly:** one or two sentences in the learner's native language, pitched at their level, with a minimal correction of just that span. Each error links to the relevant Learning Tip or Knowledge Card when one exists.
    - **Keeps the learner's own work:** shows a lightly corrected version that keeps their wording, and an optional "more natural" version only if they ask. For summaries it also checks content: missing key points, ideas that weren't in the source, and points told in the wrong order.
    - **Lets learners ask follow-ups:** "Why is it *estaba* not *estuve*?" continues in the Tutor with the same context.
    - **Tracks recurring mistakes:** each error is logged by category, and categories that keep coming up appear as "Your common mistakes" on the profile. They feed extra SRS cards and targeted Training Grounds drills.
  - **Speech:** speech-to-text for "speak this sentence"; TTS for any item missing recorded audio.

- **Environment:** `.env` must define:
  - `DATABASE_URL` (PostgreSQL, e.g. Neon or Supabase)
  - `AUTH_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (OAuth) plus email magic-link provider keys
  - `LLM_API_KEY` and `LLM_MODEL` (Tutor, Translate, Answer Judge)
  - `STT_API_KEY` and `TTS_API_KEY` (or use the browser Web Speech API as a fallback)
  - `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY` (avatar models, cosmetic assets, audio)

## Phase 1: Research & Architecture Plan (Do First)

Before writing application code, inspect the workspace and generate two files:

1. `ARCHITECTURE.md`. Define:
   - **Stack:** Next.js (App Router) + TypeScript + Tailwind; Prisma + PostgreSQL; Auth.js; react-three-fiber + drei for the 3D avatar; Zustand for client state; mobile-first, installable as a PWA.
   - **Database schema:**
     - Accounts: `User`, `Profile` (display name, equipped title, privacy settings).
     - Course: `Language` (map theme, script type), `Region` (level BEGINNER | INTERMEDIATE | ADVANCED, map coordinates), `Topic` (node on the map, CEFR band, unlock requirements), `Lesson`, `Exercise` (type enum: TAP_PAIRS | WORD_BANK | TYPE_TRANSLATION | MISSING_WORD | LISTEN_TAP | PICTURE_SELECT | SPEAK | CHARACTER_DRILL | WRITE (short prompt-based composition) | SUMMARIZE (read or listen to a short story, then summarize it in the target language); prompt, answers[], distractors[], audio, image), `LearningTip` (per unit, rich text and tables), `KnowledgeCard`, `ContentSource` (dataset + license per item).
     - Progress: `LessonProgress`, `MasteryAttempt` and `AttemptAnswer` (raw answer, judge verdict, correct answer; explanation is generated and stored only when the learner taps "Explain this"), `Mastery` (user × topic: best accuracy, tier, masteredAt), `SrsCard` (user × item: state NEW | FADING | REINFORCING | MASTERED, due date, ease, interval), `Streak`, `XpEvent`, `League`.
     - Rewards: `Cosmetic` (unique per language × level × topic; slot HEAD | FACE | BODY | HAND | BACK | AURA; GLB asset; rarity), `Title`, `UserCosmetic`, `AvatarLoadout`.
     - Plaza: `PlazaQuiz` (language, level, tags, contentRating GENERAL | MATURE), `PlazaItem` (judgeStatus PENDING | VERIFIED | FLAGGED | REJECTED, judgeNote), `PlazaPlay`, `PlazaRating`, `Report`, `ModerationAction`.
     - Writing feedback: `FeedbackRequest` (user, exercise or context, learner text, source text for summaries, model, createdAt); `FeedbackIssue` (request, start/end character offsets, category, subcategory, original span, suggested fix, explanation, linked LearningTip); `MistakePattern` (user × language × subcategory: count, last seen, linked drill).
     - Other: `ChatThread` / `ChatMessage`, `TranslationHistory`.
   - **API routes / server actions:**
     - Course: `getWorldMap`, `startLesson`, `submitExercise`, `completeLesson`, `startMasteryQuiz`, `submitMasteryQuiz` (grades answers, computes accuracy, awards tier and cosmetic idempotently), `getReviewQueue` / `submitReview` (SRS).
     - Avatar: `equipCosmetic`, `setTitle`.
     - AI: `tutorChat` (streaming), `translate`, `judgeAnswer`, `requestWritingFeedback` (returns structured issues + lightly corrected text; rate-limited per user; cached by text hash), `askAboutFeedback` (hands the issue to the Tutor as context), `getMistakePatterns`.
     - Plaza: `createPlazaQuiz` (runs judge and moderation on submit), `publishPlazaQuiz`, `playPlazaQuiz`, `ratePlazaQuiz`, `reportContent`.
     - Admin: `adminModerationQueue`, `adminContentEditor`.
   - **Mastery rules:**
     - Every topic node has lessons (Duolingo-style), then a **Mastery Quiz** (Legendary-style).
     - The Mastery Quiz: 15–20 mixed exercises, no hints, no "Help me!", production-heavy (typing and speaking), graded on accuracy.
     - Tiers: below 70% = not passed; 70–89% = **Cleared** (bronze node and a shared regional badge); ≥90% = **Mastered** (gold node, the topic's exclusive cosmetic, and a title such as "Mastered Beginner Fruits").
     - Retakes are allowed; the best score counts; the cosmetic is granted once.
   - **Bottom navigation (5 tabs):**
     1. **World Map** (learn and review)
     2. **Avatar** (3D chibi, wardrobe, titles, profile)
     3. **Tutor** (chatbot)
     4. **Translate**
     5. **Plaza** (community quizzes and other players' avatars)
   - **World map:** a per-language themed illustrated map (e.g. Spanish = coastal plaza town, Japanese = mountain shrine village). Zoomable and pannable, with regions per level and topic nodes showing locked, available, cleared or mastered state. Fog of war clears as topics unlock. The Training Grounds building opens the review hub (SRS, Flashcards, Knowledge Cards, 5-Min Quiz, weak-words practice). Character drills sit in a beginner "Script Dojo" for non-Latin languages.
   - **Folder structure,** including `src/features/{map,lesson,exercises,mastery,review,avatar,tutor,translate,plaza,admin}`, `src/lib/judge/`, `src/lib/srs/`, `prisma/seed/`, `data/` (processed content and `SOURCES.md`), `public/models/` (base chibi GLB and cosmetics).
   - **User flows:**
     - Onboarding: pick a language, a placement test or "start from zero", create a chibi avatar.
     - Learning: map → topic node → Learning Tips → lessons → Mastery Quiz → result screen listing each answer as ✅/❌ with the correct answer beside wrong ones (an optional "Explain this" button on each wrong answer) → cosmetic unlock animation → equip in the wardrobe.
     - Review: Training Grounds → due SRS cards.
     - Plaza: browse/play quizzes → create a quiz → AI check → fix flagged items → publish → ratings and reports.
2. `TASKS.md`. Break the entire build into small, sequential, testable milestones, each with acceptance criteria:
   - **Milestone 1: Project scaffolding, database schema and seed script.**
     - Next.js + Prisma + Postgres, ESLint/Prettier, Vitest and Playwright configured.
     - Content pipeline scripts (`scripts/import-kaikki.ts`, `import-tatoeba.ts`, `import-kelly.ts`) build two launch languages (e.g. Spanish and Japanese): about 8 topics per region × 3 regions. Each topic has lessons covering every exercise type, Learning Tips and Knowledge Cards. Every item records its source and license.
     - Seed demo users, 30+ cosmetics (one per seeded topic) and sample Plaza quizzes.
   - **Milestone 2: Authentication and user profile management.** Auth.js (Google OAuth + email magic link); onboarding flow; profile (display name, title, privacy); 3D chibi avatar creator (body/skin/hair/eyes base options) with a wardrobe that equips owned cosmetics to attachment points on the model; account deletion and data export.
   - **Milestone 3: Core feature CRUD and business logic.**
     - Lesson engine with all exercise components (Duolingo-style formats and LingoDeer-style "Help me!" fallback, Learning Tips drawer, audio playback).
     - XP, streaks, lives within the Mastery Quiz.
     - Answer Judge: normalization first (case, accents, punctuation, articles); then exact and reference match; then the LLM with a strict JSON schema, cached by input hash; falls back to "unsure → counted correct, flagged for review" when the API fails.
     - Mastery Quiz scoring, tiers and idempotent cosmetic and title grants.
     - SRS scheduler (Fading/Reinforcing/Mastered states; due queues).
     - Writing Coach (`src/lib/feedback/`):
       - The LLM returns strict JSON (issues with character offsets, category, fix, explanation; corrected text; summary-content notes). Validate it with a schema.
       - Reject or repair offsets that don't line up with the learner's text, and drop issues whose "fix" is the same as the original.
       - Map subcategories to Learning Tips by tag; write `FeedbackIssue` and update `MistakePattern` counts.
       - Prompt rules:
         - only flag real errors; don't restyle correct text;
         - explanations in the learner's native language, at their level;
         - at most the 8 most important issues, ordered by importance;
         - say clearly when the text has no errors.
       - Unit tests with the LLM mocked: offset validation, category mapping, pattern counting, "no errors" handling.
       - A fixture set of about 50 learner sentences with known errors per launch language, so prompt changes can be checked for regressions.
     - Unit tests for scoring, SRS intervals, unlock rules and judge normalization (LLM mocked).
   - **Milestone 4: World map, dashboard UI, responsive states and error handling.** Themed interactive world map per language (pan/zoom, region gates, node states, fog of war, Training Grounds and Script Dojo buildings); lesson and quiz screens showing ✅/❌ and the correct answer, with an "Explain this" button that is the only way to get an AI explanation; a quiz-history screen for looking back at past wrong answers (same default: correct answer only, with the button); mastery result and cosmetic-unlock animation; Writing Coach UI:
     - "Get feedback" button on every free-input activity;
     - the learner's text with each error underlined and colour-coded by category;
     - tapping an error opens a card (what's wrong → fix → why → "Learn more" link to the Learning Tip → "Ask the Tutor");
     - a toggle between "your text" and "corrected" views;
     - a "Your common mistakes" panel on the profile with one-tap practice drills.

     Tutor chat (streaming, scoped prompts); Translate tab (TTS, save to flashcards); bottom nav; loading, empty, offline and error states; accessibility (keyboard, screen-reader labels, captions for audio, reduced-motion option).
   - **Milestone 5: Multiplayer Plaza, integrations and admin panel.**
     - Plaza: quiz builder using the same exercise types; AI judge check on submit with inline "flagged: reason / suggested fix"; publish, play, rate and report.
     - Public player cards showing the 3D avatar, cosmetics and titles.
     - Weekly leagues.
     - Terms of Service and community guidelines.
     - **Content rating:** slang is allowed; profanity and mature quizzes are labelled MATURE, hidden by default and only available to verified adult accounts.
     - Under-13 accounts follow COPPA-appropriate restrictions (no Plaza publishing, no public profile).
     - Admin panel: moderation queue (reports + AI flags), content editor for course items and Learning Tips, cosmetic manager, user management, audit log.
   - **Milestone 6: Full Playwright/Vitest test suite and production build check (`npm run build`).**
     - E2E: sign up → onboarding → complete a lesson → pass a Mastery Quiz at ≥90% → cosmetic appears in the wardrobe and on the Plaza player card. Create a Plaza quiz with a wrong answer → it gets flagged → fix → publish. SRS review session. Admin resolves a report. Fail a quiz item and check that the result and history screens show only the correct answer and make no AI request until "Explain this" is tapped. Complete a SUMMARIZE exercise with a seeded word-order error and an agreement error, press "Get feedback" (LLM mocked in E2E), check both are underlined with the right categories and Learning Tip links, then check the mistake shows up under "Your common mistakes".
     - Unit tests for all business logic; typecheck, lint and `npm run build` all pass; Lighthouse mobile performance and accessibility checks on the map and lesson screens.

## Phase 2: Autonomous Execution Loop

Use /loop to work through `TASKS.md` sequentially:

- Pick the highest-priority unchecked task.
- Build both backend and frontend layers for that task.
- Write and run tests to verify acceptance criteria.
- Fix any compiler, linter, or test errors before moving on.
- Update `TASKS.md`, commit your work to git, and proceed to the next task until all milestones are complete.

**Guardrails for the loop:**

- Duolingo and LingoDeer are references for *formats and mechanics only*. Never copy their content, sentences, audio, illustrations, mascots or names.
- Every imported content item keeps its source and license; CC BY-SA material keeps attribution and share-alike.
- Native-speaker review is required before a language's content is marked ready.
- The native-speaker reviewer also checks a sample of Writing Coach feedback per language. Wrong feedback is worse than none: when the model is unsure about an issue, leave it out.
- No real user data in seeds or tests; demo accounts only.