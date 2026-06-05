const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function refetchAll() {
  console.log("Deleting all existing ScriptureVerses...");
  await prisma.scriptureVerse.deleteMany({});
  console.log("Successfully deleted all ScriptureVerses.");
}

refetchAll()
  .catch(e => console.error(e))
  .finally(() => prisma.$disconnect());
