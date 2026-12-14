import {
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

/**
 * Saved entries — reusable values the team types over and over, kept
 * per field so they can be picked instead of retyped:
 *
 *   kind = "performer"  → who performed a service (mechanic, outside shop)
 *   kind = "vendor"     → where parts / supplies were bought
 *
 * Purely a convenience list. Nothing else references these rows, so
 * deleting one never touches a maintenance log or supply that used the
 * same text. Created on boot by ensureSavedEntriesTable() in
 * backfillFleet.ts (CREATE TABLE IF NOT EXISTS).
 */
export const savedEntriesTable = pgTable(
  "saved_entries",
  {
    id: serial("id").primaryKey(),
    kind: text("kind").notNull(),
    value: text("value").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [uniqueIndex("saved_entries_kind_value_uq").on(t.kind, t.value)],
);

export type SavedEntry = typeof savedEntriesTable.$inferSelect;
export const SAVED_ENTRY_KINDS = ["performer", "vendor"] as const;
export type SavedEntryKind = (typeof SAVED_ENTRY_KINDS)[number];
