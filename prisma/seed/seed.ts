import type { PrismaClient } from "@prisma/client";
import { COURSES, DATASET_SOURCES } from "../../data/content";
import { generateTopic } from "../../src/lib/content/generator";
import { displayText } from "../../src/lib/content/types";
import { regionRect, SCRIPT_DOJO_POS, topicPosition } from "../../src/lib/map/layout";
import { addDays, dayKey, weekKey } from "../../src/lib/time";

const LEVEL_LABEL = { BEGINNER: "Beginner", INTERMEDIATE: "Intermediate", ADVANCED: "Advanced" } as const;

/** Demo accounts only — no real user data. */
export const DEMO = {
  learner: "demo@linguaquest.test",
  admin: "admin@linguaquest.test",
  friend: "mia@linguaquest.test",
  friend2: "kenji@linguaquest.test",
  kid: "kid@linguaquest.test",
};

export async function seedDatabase(db: PrismaClient, opts: { log?: boolean } = {}) {
  const log = (...a: unknown[]) => opts.log && console.log(...a);

  // Wipe in dependency order (SQLite has cascading FKs, but be explicit).
  await db.$transaction([
    db.auditLog.deleteMany(),
    db.moderationAction.deleteMany(),
    db.report.deleteMany(),
    db.plazaRating.deleteMany(),
    db.plazaPlay.deleteMany(),
    db.plazaItem.deleteMany(),
    db.plazaQuiz.deleteMany(),
    db.feedbackIssue.deleteMany(),
    db.feedbackRequest.deleteMany(),
    db.mistakePattern.deleteMany(),
    db.chatMessage.deleteMany(),
    db.chatThread.deleteMany(),
    db.translationHistory.deleteMany(),
    db.leagueMember.deleteMany(),
    db.league.deleteMany(),
    db.xpEvent.deleteMany(),
    db.attemptAnswer.deleteMany(),
    db.masteryAttempt.deleteMany(),
    db.mastery.deleteMany(),
    db.lessonProgress.deleteMany(),
    db.srsCard.deleteMany(),
    db.userCosmetic.deleteMany(),
    db.userTitle.deleteMany(),
    db.avatarLoadout.deleteMany(),
    db.streak.deleteMany(),
    db.profile.deleteMany(),
    db.session.deleteMany(),
    db.magicLinkToken.deleteMany(),
    db.user.deleteMany(),
    db.exercise.deleteMany(),
    db.lesson.deleteMany(),
    db.learningTip.deleteMany(),
    db.knowledgeCard.deleteMany(),
    db.title.deleteMany(),
    db.cosmetic.deleteMany(),
    db.topic.deleteMany(),
    db.region.deleteMany(),
    db.language.deleteMany(),
    db.contentSource.deleteMany(),
    db.aiCache.deleteMany(),
  ]);

  // ── Sources ──
  for (const s of DATASET_SOURCES) await db.contentSource.create({ data: s });
  for (const c of COURSES) await db.contentSource.create({ data: c.source });

  // ── Course ──
  let exerciseCount = 0;
  for (const course of COURSES) {
    await db.language.create({
      data: {
        id: course.id,
        name: course.name,
        nativeName: course.nativeName,
        mapTheme: course.mapTheme,
        scriptType: course.scriptType,
        ttsLocale: course.ttsLocale,
        ready: false,
      },
    });
    for (const [ri, region] of course.regions.entries()) {
      const regionId = `${course.id}-${region.level.toLowerCase()}`;
      const rect = regionRect(ri);
      await db.region.create({
        data: {
          id: regionId,
          languageId: course.id,
          level: region.level,
          name: region.name,
          order: ri,
          mapX: rect.x,
          mapY: rect.y,
          mapW: rect.w,
          mapH: rect.h,
          color: region.color,
        },
      });
      await db.title.create({
        data: { id: `badge-${regionId}`, text: `${region.name} Explorer (${course.name})` },
      });
      const pathTopics = region.topics.filter((t) => t.kind !== "SCRIPT_DOJO");
      let prev: string | null = null;
      for (const [ti, topic] of region.topics.entries()) {
        const topicId = `${course.id}-${topic.slug}`;
        const isDojo = topic.kind === "SCRIPT_DOJO";
        const pos = isDojo ? SCRIPT_DOJO_POS : topicPosition(ri, pathTopics.indexOf(topic), pathTopics.length);
        await db.topic.create({
          data: {
            id: topicId,
            regionId,
            slug: topic.slug,
            name: topic.name,
            emoji: topic.emoji,
            cefr: topic.cefr,
            order: ti,
            mapX: pos.x,
            mapY: pos.y,
            kind: topic.kind,
            unlockAfter: JSON.stringify(!isDojo && prev ? [prev] : []),
            storyText: displayText(topic.story.text, course.spaceless),
            storyTranslation: topic.story.en,
          },
        });
        if (!isDojo) prev = topicId;

        await db.learningTip.create({
          data: {
            id: `${topicId}-tip`,
            topicId,
            title: topic.tip.title,
            body: topic.tip.body,
            table: topic.tip.table ? JSON.stringify(topic.tip.table) : null,
            tags: JSON.stringify(topic.tip.tags),
          },
        });
        for (const [ci, card] of topic.cards.entries()) {
          await db.knowledgeCard.create({ data: { id: `${topicId}-card-${ci}`, topicId, ...card } });
        }

        const gen = generateTopic(course, topic);
        for (const lesson of gen.lessons) {
          await db.lesson.create({
            data: { id: lesson.id, topicId, order: lesson.order, title: lesson.title, kind: lesson.kind },
          });
        }
        const rows = [
          ...gen.lessons.flatMap((l) => l.exercises.map((e) => ({ e, lessonId: l.id as string | null }))),
          ...gen.mastery.map((e) => ({ e, lessonId: null as string | null })),
        ];
        await db.exercise.createMany({
          data: rows.map(({ e, lessonId }) => ({
            id: e.id,
            lessonId,
            topicId,
            type: e.type,
            order: e.order,
            prompt: e.prompt,
            promptLang: e.promptLang,
            answers: JSON.stringify(e.answers),
            distractors: JSON.stringify(e.distractors),
            pairs: e.pairs ? JSON.stringify(e.pairs) : null,
            audioText: e.audioText ?? null,
            image: e.image ?? null,
            sourceText: e.sourceText ?? null,
            tipTag: e.tipTag ?? null,
            contentSourceId: course.source.id,
          })),
        });
        exerciseCount += rows.length;

        await db.cosmetic.create({
          data: {
            id: `cos-${topicId}`,
            topicId,
            languageId: course.id,
            level: region.level,
            name: topic.cosmetic.name,
            slot: topic.cosmetic.slot,
            rarity: topic.cosmetic.rarity,
            color: topic.cosmetic.color,
            shape: topic.cosmetic.shape,
          },
        });
        await db.title.create({
          data: {
            id: `title-${topicId}`,
            topicId,
            text: `Mastered ${LEVEL_LABEL[region.level]} ${topic.name.replace(/^Script Dojo: /, "")}`,
          },
        });
      }
    }
  }
  log(`course: ${exerciseCount} exercises`);

  // ── Demo users ──
  const now = new Date();
  const mkUser = async (
    email: string,
    displayName: string,
    extra: { role?: string; birthYear?: number; verifiedAdult?: boolean; activeLangId?: string; isPublic?: boolean; skin?: string; hair?: string },
  ) =>
    db.user.create({
      data: {
        email,
        role: extra.role ?? "USER",
        birthYear: extra.birthYear ?? 1998,
        verifiedAdult: extra.verifiedAdult ?? true,
        onboardedAt: now,
        activeLangId: extra.activeLangId ?? "es",
        profile: { create: { displayName, isPublic: extra.isPublic ?? true } },
        avatar: { create: { skin: extra.skin ?? "#f4a6e8", hair: extra.hair ?? "none" } },
        streak: { create: { current: 0, longest: 0 } },
      },
    });

  const learner = await mkUser(DEMO.learner, "Demo Learner", {});
  const admin = await mkUser(DEMO.admin, "Admin", { role: "ADMIN" });
  const mia = await mkUser(DEMO.friend, "Mia", { skin: "#fcd5b5", hair: "bob" });
  const kenji = await mkUser(DEMO.friend2, "Kenji", { activeLangId: "ja", skin: "#e8b48f", hair: "spiky" });
  await mkUser(DEMO.kid, "Young Explorer", { birthYear: now.getUTCFullYear() - 11, verifiedAdult: false, isPublic: false });

  // Demo learner: greetings cleared, fruits mastered (owns Mango Beret), a streak.
  const grant = async (userId: string, topicId: string, tier: "CLEARED" | "MASTERED", acc: number) => {
    await db.mastery.create({
      data: {
        userId,
        topicId,
        bestAccuracy: acc,
        tier,
        clearedAt: now,
        masteredAt: tier === "MASTERED" ? now : null,
      },
    });
    if (tier === "MASTERED") {
      await db.userCosmetic.create({ data: { userId, cosmeticId: `cos-${topicId}` } });
      await db.userTitle.create({ data: { userId, titleId: `title-${topicId}` } });
    }
    const lessons = await db.lesson.findMany({ where: { topicId } });
    for (const l of lessons)
      await db.lessonProgress.create({
        data: { userId, lessonId: l.id, completedAt: now, bestAccuracy: 1, timesCompleted: 1 },
      });
  };
  await grant(learner.id, "es-greetings", "CLEARED", 0.8);
  await grant(learner.id, "es-fruits", "MASTERED", 0.95);
  await db.userTitle.create({ data: { userId: learner.id, titleId: "badge-es-beginner" } });
  await db.streak.update({
    where: { userId: learner.id },
    data: { current: 3, longest: 5, lastActiveDay: dayKey(addDays(now, -1)) },
  });

  for (const [uid, topics] of [
    [mia.id, ["es-greetings", "es-fruits", "es-colors", "es-family", "es-animals"]],
    [kenji.id, ["ja-greetings", "ja-food", "ja-numbers"]],
  ] as const) {
    for (const t of topics) await grant(uid, t, "MASTERED", 0.93);
  }
  await db.avatarLoadout.update({
    where: { userId: mia.id },
    data: { equipped: JSON.stringify({ HEAD: "cos-es-fruits", BODY: "cos-es-colors", BACK: "cos-es-family" }) },
  });
  await db.profile.update({ where: { userId: mia.id }, data: { equippedTitle: "Mastered Beginner Fruits" } });
  await db.avatarLoadout.update({
    where: { userId: kenji.id },
    data: { equipped: JSON.stringify({ HEAD: "cos-ja-greetings", BACK: "cos-ja-food", HAND: "cos-ja-numbers" }) },
  });
  await db.avatarLoadout.update({
    where: { userId: learner.id },
    data: { equipped: JSON.stringify({ HEAD: "cos-es-fruits" }) },
  });

  // SRS cards for the demo learner: some due now.
  const fruitWords = COURSES[0].regions[0].topics[1].words;
  for (const [i, w] of fruitWords.entries()) {
    await db.srsCard.create({
      data: {
        userId: learner.id,
        itemKey: `es:word:${w.t}`,
        languageId: "es",
        front: w.t,
        back: w.en,
        state: i < 3 ? "FADING" : "REINFORCING",
        interval: i < 3 ? 1 : 4,
        dueAt: i < 4 ? addDays(now, -1) : addDays(now, 3),
      },
    });
  }

  // XP + league this week.
  const wk = weekKey(now);
  const league = await db.league.create({ data: { weekKey: wk, tier: "Bronze" } });
  for (const [uid, xp] of [
    [learner.id, 120],
    [mia.id, 340],
    [kenji.id, 210],
    [admin.id, 15],
  ] as const) {
    await db.xpEvent.create({ data: { userId: uid, amount: xp, reason: "LESSON", weekKey: wk } });
    await db.leagueMember.create({ data: { leagueId: league.id, userId: uid } });
  }

  // ── Plaza ──
  const quiz1 = await db.plazaQuiz.create({
    data: {
      authorId: mia.id,
      languageId: "es",
      level: "INTERMEDIATE",
      title: "Mexican slang starter pack",
      description: "Everyday slang you'll hear in Mexico City.",
      tags: JSON.stringify(["slang", "mexico"]),
      status: "PUBLISHED",
      publishedAt: now,
      items: {
        create: [
          { order: 1, type: "MULTIPLE_CHOICE", prompt: "What does “¿qué onda?” mean?", answers: JSON.stringify(["what's up?"]), distractors: JSON.stringify(["what wave?", "how much?", "where is it?"]), judgeStatus: "VERIFIED" },
          { order: 2, type: "TYPE_TRANSLATION", prompt: "Translate: “está padre”", answers: JSON.stringify(["it's cool", "it is cool", "it's great"]), judgeStatus: "VERIFIED" },
          { order: 3, type: "MULTIPLE_CHOICE", prompt: "“Chamba” means…", answers: JSON.stringify(["work / a job"]), distractors: JSON.stringify(["a party", "a friend", "food"]), judgeStatus: "VERIFIED" },
        ],
      },
    },
  });
  await db.plazaQuiz.create({
    data: {
      authorId: kenji.id,
      languageId: "ja",
      level: "BEGINNER",
      title: "Anime phrases you already know",
      description: "Common words from anime and manga.",
      tags: JSON.stringify(["fandom", "anime"]),
      status: "PUBLISHED",
      publishedAt: now,
      items: {
        create: [
          { order: 1, type: "MULTIPLE_CHOICE", prompt: "What does “がんばって” (ganbatte) mean?", answers: JSON.stringify(["do your best"]), distractors: JSON.stringify(["goodbye", "delicious", "be quiet"]), judgeStatus: "VERIFIED" },
          { order: 2, type: "MULTIPLE_CHOICE", prompt: "“なかま” (nakama) means…", answers: JSON.stringify(["comrades / friends"]), distractors: JSON.stringify(["enemies", "teacher", "food"]), judgeStatus: "VERIFIED" },
        ],
      },
    },
  });
  await db.plazaQuiz.create({
    data: {
      authorId: mia.id,
      languageId: "es",
      level: "ADVANCED",
      title: "Spicy Spanish: strong expressions",
      description: "Strong language used by native speakers. Adults only.",
      tags: JSON.stringify(["slang", "profanity"]),
      contentRating: "MATURE",
      status: "PUBLISHED",
      publishedAt: now,
      items: {
        create: [
          { order: 1, type: "MULTIPLE_CHOICE", prompt: "“¡Qué mala leche!” expresses…", answers: JSON.stringify(["bad luck / bad mood"]), distractors: JSON.stringify(["good milk", "happiness", "hunger"]), judgeStatus: "VERIFIED" },
        ],
      },
    },
  });
  await db.plazaRating.create({ data: { quizId: quiz1.id, userId: kenji.id, stars: 5 } });
  await db.plazaPlay.create({ data: { quizId: quiz1.id, userId: kenji.id, score: 1 } });

  const report = await db.report.create({
    data: {
      reporterId: kenji.id,
      targetType: "PLAZA_QUIZ",
      targetId: quiz1.id,
      reason: "WRONG_ANSWER",
      details: "I think question 2 should also accept “it's awesome”.",
    },
  });
  await db.auditLog.create({
    data: { actorId: kenji.id, action: "REPORT_CREATED", target: `report:${report.id}` },
  });

  const counts = {
    languages: await db.language.count(),
    topics: await db.topic.count(),
    lessons: await db.lesson.count(),
    exercises: await db.exercise.count(),
    cosmetics: await db.cosmetic.count(),
    users: await db.user.count(),
    plazaQuizzes: await db.plazaQuiz.count(),
  };
  log("seeded", counts);
  return counts;
}
