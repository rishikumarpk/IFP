import { pgTable, serial, text, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const streamsTable = pgTable("streams", {
  id: serial("id").primaryKey(),
  label: text("label").notNull(),
  shareUrl: text("share_url"),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertStreamSchema = createInsertSchema(streamsTable).omit({ id: true, createdAt: true });
export type InsertStream = z.infer<typeof insertStreamSchema>;
export type Stream = typeof streamsTable.$inferSelect;
