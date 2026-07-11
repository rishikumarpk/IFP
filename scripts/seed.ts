process.loadEnvFile();

async function seed() {
  const { db, usersTable } = await import("../lib/db/src");
  const bcrypt = (await import("bcryptjs")).default;
  const passwordHash = await bcrypt.hash("admin123", 10);
  await db.insert(usersTable).values({
    email: "user@admin.com",
    passwordHash: passwordHash,
    role: "admin",
  }).onConflictDoNothing();
  console.log("Database seeded successfully!");
  process.exit(0);
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
