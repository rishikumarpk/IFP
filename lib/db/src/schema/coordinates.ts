import { pgTable, serial, real, text, boolean, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const coordinatesTable = pgTable("flagged_coordinates", {
  id: serial("id").primaryKey(),
  latitude: real("latitude").notNull(),
  longitude: real("longitude").notNull(),
  priority: text("priority", { enum: ["red", "yellow"] }).notNull(),
  streamLabel: text("stream_label"),
  dispatched: boolean("dispatched").notNull().default(false),
  dispatchedAt: timestamp("dispatched_at"),
  deployedTroops: integer("deployed_troops").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertCoordinateSchema = createInsertSchema(coordinatesTable).omit({ id: true, createdAt: true, dispatched: true, dispatchedAt: true });
export type InsertCoordinate = z.infer<typeof insertCoordinateSchema>;
export type Coordinate = typeof coordinatesTable.$inferSelect;
