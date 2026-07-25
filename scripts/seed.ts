process.loadEnvFile();

const DEFAULT_ADMIN_EMAIL = "user@admin.com";

function getGoogleAdminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean)
    .filter((email, index, emails) => emails.indexOf(email) === index)
    .filter((email) => email !== DEFAULT_ADMIN_EMAIL);
}

async function seed() {
  const { db, usersTable } = await import("../lib/db/src");
  const bcrypt = (await import("bcryptjs")).default;
  const passwordHash = await bcrypt.hash("admin123", 10);

  await db.insert(usersTable).values({
    email: DEFAULT_ADMIN_EMAIL,
    passwordHash: passwordHash,
    role: "admin",
  }).onConflictDoUpdate({
    target: usersTable.email,
    set: { role: "admin" },
  });

  const googleAdminEmails = getGoogleAdminEmails();
  if (googleAdminEmails.length > 0) {
    await db.insert(usersTable).values(
      googleAdminEmails.map((email) => ({
        email,
        passwordHash: null,
        role: "admin",
        provider: "google",
      }))
    ).onConflictDoUpdate({
      target: usersTable.email,
      set: { role: "admin", provider: "google" },
    });
  }

  console.log(
    `Database seeded. Email admin: ${DEFAULT_ADMIN_EMAIL}. Google admins: ${googleAdminEmails.join(", ") || "none configured"}.`
  );
  process.exit(0);
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
