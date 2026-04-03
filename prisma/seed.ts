import { PrismaClient, Role } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const adminPassword = await bcrypt.hash("admin123", 12);
  const reviewerPassword = await bcrypt.hash("review123", 12);

  const admin = await prisma.user.upsert({
    where: { email: "admin@veloce.io" },
    update: {},
    create: {
      email: "admin@veloce.io",
      name: "Admin",
      password: adminPassword,
      role: Role.ADMIN,
    },
  });

  const reviewer = await prisma.user.upsert({
    where: { email: "reviewer@veloce.io" },
    update: {},
    create: {
      email: "reviewer@veloce.io",
      name: "Reviewer",
      password: reviewerPassword,
      role: Role.REVIEWER,
    },
  });

  console.log("Seeded:", { admin: admin.email, reviewer: reviewer.email });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
