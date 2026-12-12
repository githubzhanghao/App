import { db } from "../db/connection.js";
import { snowflakeId } from "../utils/snowflake.js";
import { nowIso } from "../utils/time.js";

export function getOrCreateMembership(tenantId: string, userId: string) {
  const row = db
    .prepare("SELECT * FROM memberships WHERE tenant_id = ? AND user_id = ?")
    .get(tenantId, userId) as Record<string, unknown> | undefined;
  if (row) return row;
  const ts = nowIso();
  const id = snowflakeId();
  db.prepare(
    `INSERT INTO memberships (id, tenant_id, user_id, remaining_visits, created_at, updated_at)
     VALUES (?, ?, ?, 0, ?, ?)`,
  ).run(id, tenantId, userId, ts, ts);
  return db.prepare("SELECT * FROM memberships WHERE id = ?").get(id) as Record<string, unknown>;
}

export function adjustVisits(tenantId: string, userId: string, delta: number) {
  const m = getOrCreateMembership(tenantId, userId);
  const next = Number(m.remaining_visits) + delta;
  if (next < 0) throw new Error("insufficient_visits");
  const ts = nowIso();
  db.prepare("UPDATE memberships SET remaining_visits = ?, updated_at = ? WHERE id = ?").run(
    next,
    ts,
    m.id,
  );
  return next;
}
