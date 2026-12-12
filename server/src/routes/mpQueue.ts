import { Router } from "express";
import { z } from "zod";
import { db } from "../db/connection.js";
import { requireAuth } from "../middleware/auth.js";
import { AppError } from "../middleware/error.js";
import { snowflakeId } from "../utils/snowflake.js";
import { nowIso, todayStartIso } from "../utils/time.js";
import { getOrCreateMembership } from "../services/membership.js";
import { requireStoreRole } from "../services/staff.js";

export const mpQueueRouter = Router();
mpQueueRouter.use(requireAuth(["mp"]));

function assertTenantActive(tenantId: string) {
  const t = db.prepare("SELECT * FROM tenants WHERE id = ? AND deleted_at IS NULL").get(tenantId) as
    | { status: string }
    | undefined;
  if (!t) throw new AppError(404, "tenant_not_found");
  if (t.status !== "active") throw new AppError(403, "tenant_disabled");
  return t;
}

function nextTicketNo(tenantId: string): string {
  const start = todayStartIso();
  const count = (
    db
      .prepare("SELECT COUNT(*) AS c FROM queue_tickets WHERE tenant_id = ? AND created_at >= ?")
      .get(tenantId, start) as { c: number }
  ).c;
  return `A${String(count + 1).padStart(3, "0")}`;
}

mpQueueRouter.post("/take", (req, res, next) => {
  try {
    const userId = (req.auth as { userId: string }).userId;
    const body = z
      .object({
        tenantId: z.string().min(1),
        serviceType: z.enum(["haircut", "perm_dye"]),
      })
      .parse(req.body);
    assertTenantActive(body.tenantId);

    const active = db
      .prepare(
        `SELECT id FROM queue_tickets WHERE tenant_id = ? AND user_id = ?
         AND status IN ('waiting','serving','skipped')`,
      )
      .get(body.tenantId, userId);
    if (active) throw new AppError(409, "already_in_queue");

    const membership = getOrCreateMembership(body.tenantId, userId);
    const remaining = Number(membership.remaining_visits);
    const warnLow = body.serviceType === "haircut" && remaining <= 0;

    const ts = nowIso();
    const id = snowflakeId();
    const ticketNo = nextTicketNo(body.tenantId);
    const maxOrder = (
      db
        .prepare(
          `SELECT COALESCE(MAX(sort_order), 0) AS m FROM queue_tickets
           WHERE tenant_id = ? AND list_side = 'main' AND status IN ('waiting','serving')`,
        )
        .get(body.tenantId) as { m: number }
    ).m;

    db.prepare(
      `INSERT INTO queue_tickets (
        id, tenant_id, user_id, ticket_no, service_type, status, list_side, sort_order,
        remaining_visits_snapshot, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, 'waiting', 'main', ?, ?, ?, ?)`,
    ).run(id, body.tenantId, userId, ticketNo, body.serviceType, maxOrder + 1, remaining, ts, ts);

    const ahead = (
      db
        .prepare(
          `SELECT COUNT(*) AS c FROM queue_tickets
           WHERE tenant_id = ? AND list_side = 'main' AND status IN ('waiting','serving')
           AND sort_order < ?`,
        )
        .get(body.tenantId, maxOrder + 1) as { c: number }
    ).c;

    res.status(201).json({
      ticket: db.prepare("SELECT * FROM queue_tickets WHERE id = ?").get(id),
      ahead,
      warnInsufficientVisits: warnLow,
    });
  } catch (e) {
    next(e);
  }
});

mpQueueRouter.get("/mine", (req, res, next) => {
  try {
    const userId = (req.auth as { userId: string }).userId;
    const tenantId = String(req.query.tenantId || "");
    if (!tenantId) throw new AppError(400, "tenantId_required");
    const ticket = db
      .prepare(
        `SELECT * FROM queue_tickets WHERE tenant_id = ? AND user_id = ?
         AND status IN ('waiting','serving','skipped')
         ORDER BY created_at DESC LIMIT 1`,
      )
      .get(tenantId, userId) as Record<string, unknown> | undefined;
    if (!ticket) return res.json({ ticket: null, ahead: 0 });

    let ahead = 0;
    if (ticket.list_side === "main") {
      ahead = (
        db
          .prepare(
            `SELECT COUNT(*) AS c FROM queue_tickets
             WHERE tenant_id = ? AND list_side = 'main' AND status IN ('waiting','serving')
             AND sort_order < ?`,
          )
          .get(tenantId, ticket.sort_order) as { c: number }
      ).c;
    } else {
      ahead = (
        db
          .prepare(
            `SELECT COUNT(*) AS c FROM queue_tickets
             WHERE tenant_id = ? AND list_side = 'skip' AND status = 'skipped'
             AND sort_order < ?`,
          )
          .get(tenantId, ticket.sort_order) as { c: number }
      ).c;
    }
    res.json({ ticket, ahead });
  } catch (e) {
    next(e);
  }
});

mpQueueRouter.get("/store/:tenantId", (req, res, next) => {
  try {
    const userId = (req.auth as { userId: string }).userId;
    const tenantId = req.params.tenantId;
    if (!requireStoreRole(tenantId, userId)) throw new AppError(403, "not_store_staff");
    assertTenantActive(tenantId);
    const start = todayStartIso();

    const main = db
      .prepare(
        `SELECT q.*, u.nickname, u.phone, u.avatar_url,
                COALESCE(m.remaining_visits, 0) AS remaining_visits
         FROM queue_tickets q
         JOIN users u ON u.id = q.user_id
         LEFT JOIN memberships m ON m.user_id = q.user_id AND m.tenant_id = q.tenant_id
         WHERE q.tenant_id = ? AND q.created_at >= ?
           AND (
             (q.list_side = 'main' AND q.status IN ('waiting','serving'))
             OR (q.status = 'completed' AND q.completed_at >= ?)
           )
         ORDER BY
           CASE WHEN q.status = 'completed' THEN 0 ELSE 1 END,
           CASE WHEN q.status = 'completed' THEN q.completed_at END ASC,
           q.sort_order ASC`,
      )
      .all(tenantId, start, start);

    const skip = db
      .prepare(
        `SELECT q.*, u.nickname, u.phone, u.avatar_url,
                COALESCE(m.remaining_visits, 0) AS remaining_visits
         FROM queue_tickets q
         JOIN users u ON u.id = q.user_id
         LEFT JOIN memberships m ON m.user_id = q.user_id AND m.tenant_id = q.tenant_id
         WHERE q.tenant_id = ? AND q.list_side = 'skip' AND q.status = 'skipped'
         ORDER BY q.sort_order ASC`,
      )
      .all(tenantId);

    res.json({ main, skip });
  } catch (e) {
    next(e);
  }
});

mpQueueRouter.post("/:id/skip", (req, res, next) => {
  try {
    const userId = (req.auth as { userId: string }).userId;
    const ticket = db.prepare("SELECT * FROM queue_tickets WHERE id = ?").get(req.params.id) as
      | Record<string, unknown>
      | undefined;
    if (!ticket) throw new AppError(404, "not_found");
    if (!requireStoreRole(String(ticket.tenant_id), userId)) throw new AppError(403, "not_store_staff");
    const maxSkip = (
      db
        .prepare(
          `SELECT COALESCE(MAX(sort_order), 0) AS m FROM queue_tickets
           WHERE tenant_id = ? AND list_side = 'skip'`,
        )
        .get(ticket.tenant_id) as { m: number }
    ).m;
    db.prepare(
      `UPDATE queue_tickets SET status = 'skipped', list_side = 'skip', sort_order = ?, updated_at = ? WHERE id = ?`,
    ).run(maxSkip + 1, nowIso(), ticket.id);
    res.json({ ticket: db.prepare("SELECT * FROM queue_tickets WHERE id = ?").get(ticket.id) });
  } catch (e) {
    next(e);
  }
});

mpQueueRouter.post("/:id/start", (req, res, next) => {
  try {
    const userId = (req.auth as { userId: string }).userId;
    const ticket = db.prepare("SELECT * FROM queue_tickets WHERE id = ?").get(req.params.id) as
      | Record<string, unknown>
      | undefined;
    if (!ticket) throw new AppError(404, "not_found");
    if (!requireStoreRole(String(ticket.tenant_id), userId)) throw new AppError(403, "not_store_staff");
    db.prepare(`UPDATE queue_tickets SET status = 'serving', list_side = 'main', updated_at = ? WHERE id = ?`).run(
      nowIso(),
      ticket.id,
    );
    res.json({ ticket: db.prepare("SELECT * FROM queue_tickets WHERE id = ?").get(ticket.id) });
  } catch (e) {
    next(e);
  }
});

mpQueueRouter.post("/:id/serve-from-skip", (req, res, next) => {
  try {
    const userId = (req.auth as { userId: string }).userId;
    const ticket = db.prepare("SELECT * FROM queue_tickets WHERE id = ?").get(req.params.id) as
      | Record<string, unknown>
      | undefined;
    if (!ticket) throw new AppError(404, "not_found");
    if (!requireStoreRole(String(ticket.tenant_id), userId)) throw new AppError(403, "not_store_staff");
    if (ticket.status !== "skipped") throw new AppError(400, "not_skipped");
    const minMain = (
      db
        .prepare(
          `SELECT COALESCE(MIN(sort_order), 1) AS m FROM queue_tickets
           WHERE tenant_id = ? AND list_side = 'main' AND status IN ('waiting','serving')`,
        )
        .get(ticket.tenant_id) as { m: number }
    ).m;
    db.prepare(
      `UPDATE queue_tickets SET status = 'serving', list_side = 'main', sort_order = ?, updated_at = ? WHERE id = ?`,
    ).run(minMain - 1, nowIso(), ticket.id);
    res.json({ ticket: db.prepare("SELECT * FROM queue_tickets WHERE id = ?").get(ticket.id) });
  } catch (e) {
    next(e);
  }
});

mpQueueRouter.post("/:id/complete", (req, res, next) => {
  try {
    const userId = (req.auth as { userId: string }).userId;
    const ticket = db.prepare("SELECT * FROM queue_tickets WHERE id = ?").get(req.params.id) as
      | Record<string, unknown>
      | undefined;
    if (!ticket) throw new AppError(404, "not_found");
    if (!requireStoreRole(String(ticket.tenant_id), userId)) throw new AppError(403, "not_store_staff");
    const ts = nowIso();
    db.prepare(
      `UPDATE queue_tickets SET status = 'completed', list_side = 'main', completed_at = ?, updated_at = ? WHERE id = ?`,
    ).run(ts, ts, ticket.id);
    res.json({ ticket: db.prepare("SELECT * FROM queue_tickets WHERE id = ?").get(ticket.id) });
  } catch (e) {
    next(e);
  }
});

mpQueueRouter.post("/:id/cancel", (req, res, next) => {
  try {
    const userId = (req.auth as { userId: string }).userId;
    const ticket = db.prepare("SELECT * FROM queue_tickets WHERE id = ?").get(req.params.id) as
      | Record<string, unknown>
      | undefined;
    if (!ticket) throw new AppError(404, "not_found");
    if (!requireStoreRole(String(ticket.tenant_id), userId)) throw new AppError(403, "not_store_staff");
    db.prepare(`UPDATE queue_tickets SET status = 'cancelled', updated_at = ? WHERE id = ?`).run(
      nowIso(),
      ticket.id,
    );
    res.json({ ticket: db.prepare("SELECT * FROM queue_tickets WHERE id = ?").get(ticket.id) });
  } catch (e) {
    next(e);
  }
});
