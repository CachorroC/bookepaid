import { PrismaClient } from "#@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcrypt";

async function main() {
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
  const prisma = new PrismaClient({ adapter });

  const business = await prisma.business.create({
    data: { name: "S6 Test Kitchen", type: "Cafe" },
  });

  const passwordHash = await bcrypt.hash("TestPassword123!", 10);
  const user = await prisma.user.create({
    data: {
      name: "S6 Test Owner",
      email: "s6-test-owner@bookepaid.test",
      role: "OWNER",
      passwordHash,
      mustResetPassword: false,
      businessId: business.id,
    },
  });

  // A plate whose sole ingredient matches the test invoice's "Onion" line
  // item exactly, so the confirm step's plate-cost snapshot has something
  // real to compute.
  const plate = await prisma.plate.create({
    data: {
      name: "Test Onion Soup",
      sellingPrice: 12.5,
      businessId: business.id,
      ingredients: {
        create: [{ description: "Onion", quantityKg: 0.3 }],
      },
    },
  });

  console.log(JSON.stringify({ businessId: business.id, userId: user.id, plateId: plate.id }));
}

main();
