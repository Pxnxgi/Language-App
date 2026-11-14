import { PrismaClient } from "@prisma/client";
import { seedDatabase } from "./seed";

const db = new PrismaClient();

seedDatabase(db, { log: true })
  .then(() => db.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await db.$disconnect();
    process.exit(1);
  });
