import { pgTable, serial, integer, timestamp } from "drizzle-orm/pg-core";
import { coordinatesTable } from "./coordinates";

export const dispatchLogTable = pgTable("dispatch_log", {
  id: serial("id").primaryKey(),
  coordinateId: integer("coordinate_id").references(() => coordinatesTable.id, { onDelete: "cascade" }),
  dispatchedAt: timestamp("dispatched_at").notNull().defaultNow(),
});

export type DispatchLog = typeof dispatchLogTable.$inferSelect;
