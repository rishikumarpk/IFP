import { defineConfig } from "drizzle-kit";
import path from "path";

try {
  process.loadEnvFile(path.resolve(__dirname, "../../.env"));
} catch {}

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL, ensure the database is provisioned");
}

export default defineConfig({
  schema: "./src/index.ts", // <-- Standard relative glob string works across OSes
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL,
  },
});