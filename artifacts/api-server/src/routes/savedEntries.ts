import { Router, type IRouter } from "express";
import { z } from "zod";
import { and, asc, desc, eq, isNotNull, sql } from "drizzle-orm";
import {
  db,
  savedEntriesTable,
  maintenanceLogsTable,
  shopSuppliesTable,
  SAVED_ENTRY_KINDS,
  type SavedEntryKind,
} from "@workspace/db";
import { requireAuth } from "../middlewares/requireAuth";
import { requireSection } from "../middlewares/requireSection";

/**
 * Saved entries — reusable names for the "Performed by" and "Vendor"
 * fields. GET also returns `recent`: distinct values already used in
 * maintenance logs / shop supplies, so the picker suggests past entries
 * even before anyone explicitly saves them.
 *
 * Permissions reuse fleet.maintenance (view to read, edit to save/remove).
 */
const router: IRouter = Router();

const kindSchema = z.enum(SAVED_ENTRY_KINDS);
const writeSchema = z
  .object({
    kind: kindSchema,
    value: z.string().trim().min(1).max(120),
  })
  .strict();

async function recentValues(kind: SavedEntryKind, limit = 50): Promise<string[]> {
  if (kind === "performer") {
    const rows = await db
      .select({
        value: maintenanceLogsTable.performedByName,
        last: sql<Date>`max(${maintenanceLogsTable.performedAt})`,
      })
      .from(maintenanceLogsTable)
      .where(isNotNull(maintenanceLogsTable.performedByName))
      .groupBy(maintenanceLogsTable.performedByName)
      .orderBy(desc(sql`max(${maintenanceLogsTable.performedAt})`))
      .limit(limit);
    return rows.map((r) => r.value).filter((v): v is string => !!v && v.trim().length > 0);
  }
  // vendor: union of maintenance-log vendors and shop-supply vendors
  const [logs, supplies] = await Promise.all([
    db
      .select({
        value: maintenanceLogsTable.vendor,
        last: sql<Date>`max(${maintenanceLogsTable.performedAt})`,
      })
      .from(maintenanceLogsTable)
      .where(isNotNull(maintenanceLogsTable.vendor))
      .groupBy(maintenanceLogsTable.vendor)
      .orderBy(desc(sql`max(${maintenanceLogsTable.performedAt})`))
      .limit(limit),
    db
      .select({ value: shopSuppliesTable.vendor })
      .from(shopSuppliesTable)
      .where(isNotNull(shopSuppliesTable.vendor))
      .groupBy(shopSuppliesTable.vendor)
      .limit(limit),
  ]);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const r of [...logs, ...supplies]) {
    const v = r.value?.trim();
    if (!v) continue;
    const key = v.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(v);
  }
  return out;
}

router.get(
  "/saved-entries",
  requireAuth,
  requireSection("fleet.maintenance", "view"),
  async (req, res) => {
    const parsed = kindSchema.safeParse(req.query.kind);
    if (!parsed.success) {
      res.status(400).json({ error: "invalid_kind", kinds: SAVED_ENTRY_KINDS });
      return;
    }
    const kind = parsed.data;
    const [saved, recent] = await Promise.all([
      db
        .select()
        .from(savedEntriesTable)
        .where(eq(savedEntriesTable.kind, kind))
        .orderBy(asc(savedEntriesTable.value)),
      recentValues(kind),
    ]);
    const savedLower = new Set(saved.map((s) => s.value.toLowerCase()));
    res.json({
      saved,
      // Recent values that aren't already saved, so the picker can show
      // them in a second group without duplicates.
      recent: recent.filter((v) => !savedLower.has(v.toLowerCase())),
    });
  },
);

router.post(
  "/saved-entries",
  requireAuth,
  requireSection("fleet.maintenance", "edit"),
  async (req, res) => {
    const parsed = writeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "invalid_body", issues: parsed.error.issues });
      return;
    }
    const { kind, value } = parsed.data;
    // Case-insensitive de-dupe: "napa" and "NAPA" are the same entry.
    const [existing] = await db
      .select()
      .from(savedEntriesTable)
      .where(
        and(
          eq(savedEntriesTable.kind, kind),
          sql`lower(${savedEntriesTable.value}) = lower(${value})`,
        ),
      )
      .limit(1);
    if (existing) {
      res.json({ entry: existing, created: false });
      return;
    }
    const [row] = await db
      .insert(savedEntriesTable)
      .values({ kind, value })
      .returning();
    if (!row) {
      res.status(500).json({ error: "insert_failed" });
      return;
    }
    res.status(201).json({ entry: row, created: true });
  },
);

router.delete(
  "/saved-entries/:id",
  requireAuth,
  requireSection("fleet.maintenance", "edit"),
  async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: "invalid_id" });
      return;
    }
    // No approval guard: this only removes a shortcut, never data.
    const deleted = await db
      .delete(savedEntriesTable)
      .where(eq(savedEntriesTable.id, id))
      .returning({ id: savedEntriesTable.id });
    if (deleted.length === 0) {
      res.status(404).json({ error: "not_found" });
      return;
    }
    res.json({ ok: true });
  },
);

export default router;
