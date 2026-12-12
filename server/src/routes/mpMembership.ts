import { Router } from "express";
import { z } from "zod";
import { db } from "../db/connection.js";
import { requireAuth } from "../middleware/auth.js";
import { AppError } from "../middleware/error.js";
import { snowflakeId } from "../utils/snowflake.js";
import { nowIso, todayStartIso } from "../utils/time.js";
import { adjustVisits, getOrCreateMembership } from "../services/membership.js";
import { maskPhone, requireStoreRole } from "../services/staff.js";

export const mpMembershipRouter = Router();
mpMembershipRouter.use(requireAuth(["mp"]));

mpMembershipRouter.get("/me", (req, res, next) => {
  try {
    const userId = (req.auth as { userId: string }).userId;
    const tenantId = String(req.query.tenantId || "");
    if (!tenantId) throw new AppError(400, "tenantId_required");
    const membership = getOrCreateMembership(tenantId, userId);
    const ledger = db
      .prepare(
        `SELECT * FROM ledger_entries WHERE tenant_id = ? AND user_id = ?
         ORDER BY created_at DESC LIMIT 50`,
      )
      .all(tenantId, userId);
    res.json({ membership, ledger });
  } catch (e) {
    next(e);
  }
});

/** Preview deduct: load membership for a shop checkout QR without charging. */
mpMembershipRouter.get("/checkout-preview", (req, res, next) => {
  try {
    const userId = (req.auth as { userId: string }).userId;
    const checkoutCode = String(req.query.checkoutCode || "").trim();
    if (!checkoutCode) throw new AppError(400, "checkoutCode_required");
    const tenant = db
      .prepare("SELECT * FROM tenants WHERE checkout_code = ? AND deleted_at IS NULL")
      .get(checkoutCode) as { id: string; status: string } | undefined;
    if (!tenant) throw new AppError(404, "invalid_checkout_code");
    if (tenant.status !== "active") throw new AppError(403, "tenant_disabled");

    const membership = getOrCreateMembership(tenant.id, userId);
    const remaining = Number(membership.remaining_visits);
    res.json({
      tenantId: tenant.id,
      remainingVisits: remaining,
      canDeduct: remaining >= 1,
      reason: remaining >= 1 ? null : "insufficient_visits",
    });
  } catch (e) {
    next(e);
  }
});

mpMembershipRouter.post("/checkout", (req, res, next) => {
  try {
    const userId = (req.auth as { userId: string }).userId;
    const body = z.object({ checkoutCode: z.string().min(1) }).parse(req.body);
    const tenant = db
      .prepare("SELECT * FROM tenants WHERE checkout_code = ? AND deleted_at IS NULL")
      .get(body.checkoutCode) as { id: string; status: string } | undefined;
    if (!tenant) throw new AppError(404, "invalid_checkout_code");
    if (tenant.status !== "active") throw new AppError(403, "tenant_disabled");

    const membership = getOrCreateMembership(tenant.id, userId);
    if (Number(membership.remaining_visits) < 1) {
      throw new AppError(400, "insufficient_visits");
    }

    const run = db.transaction(() => {
      const remaining = adjustVisits(tenant.id, userId, -1);
      const ts = nowIso();
      const entryId = snowflakeId();
      db.prepare(
        `INSERT INTO ledger_entries (
          id, tenant_id, user_id, entry_type, amount_cents, visit_delta, package_name,
          operator_user_id, note, revoked, created_at, updated_at
        ) VALUES (?, ?, ?, 'consume', 0, -1, '', ?, '自助扣次', 0, ?, ?)`,
      ).run(entryId, tenant.id, userId, userId, ts, ts);

      const ticket = db
        .prepare(
          `SELECT * FROM queue_tickets WHERE tenant_id = ? AND user_id = ?
           AND service_type = 'haircut' AND status IN ('waiting','serving','skipped')
           ORDER BY created_at DESC LIMIT 1`,
        )
        .get(tenant.id, userId) as { id: string } | undefined;
      if (ticket) {
        db.prepare(
          `UPDATE queue_tickets SET status = 'completed', list_side = 'main', completed_at = ?, updated_at = ? WHERE id = ?`,
        ).run(ts, ts, ticket.id);
      }
      return { remaining, entryId, autoCompleted: Boolean(ticket) };
    });

    const result = run();
    res.json({
      ok: true,
      message: "已扣1次",
      remainingVisits: result.remaining,
      entryId: result.entryId,
    });
  } catch (e) {
    next(e);
  }
});

mpMembershipRouter.get("/packages", (req, res, next) => {
  try {
    const userId = (req.auth as { userId: string }).userId;
    const tenantId = String(req.query.tenantId || "");
    if (!tenantId) throw new AppError(400, "tenantId_required");
    if (!requireStoreRole(tenantId, userId)) throw new AppError(403, "not_store_staff");
    const packages = db
      .prepare("SELECT * FROM store_packages WHERE tenant_id = ? ORDER BY created_at")
      .all(tenantId);
    res.json({ packages });
  } catch (e) {
    next(e);
  }
});

mpMembershipRouter.post("/packages", (req, res, next) => {
  try {
    const userId = (req.auth as { userId: string }).userId;
    const body = z
      .object({
        tenantId: z.string(),
        name: z.string().min(1),
        amountCents: z.number().int().nonnegative(),
        visitCount: z.number().int().positive(),
      })
      .parse(req.body);
    if (!requireStoreRole(body.tenantId, userId)) throw new AppError(403, "not_store_staff");
    const ts = nowIso();
    const id = snowflakeId();
    db.prepare(
      `INSERT INTO store_packages (
        id, tenant_id, package_template_id, name, amount_cents, visit_count, enabled, created_at, updated_at
      ) VALUES (?, ?, NULL, ?, ?, ?, 1, ?, ?)`,
    ).run(id, body.tenantId, body.name, body.amountCents, body.visitCount, ts, ts);
    res.status(201).json({ package: db.prepare("SELECT * FROM store_packages WHERE id = ?").get(id) });
  } catch (e) {
    next(e);
  }
});

mpMembershipRouter.patch("/packages/:id", (req, res, next) => {
  try {
    const userId = (req.auth as { userId: string }).userId;
    const pkg = db.prepare("SELECT * FROM store_packages WHERE id = ?").get(req.params.id) as
      | { tenant_id: string }
      | undefined;
    if (!pkg) throw new AppError(404, "not_found");
    if (!requireStoreRole(pkg.tenant_id, userId)) throw new AppError(403, "not_store_staff");
    const body = z
      .object({
        enabled: z.boolean().optional(),
        name: z.string().optional(),
        amountCents: z.number().int().nonnegative().optional(),
        visitCount: z.number().int().positive().optional(),
      })
      .parse(req.body);
    db.prepare(
      `UPDATE store_packages SET
        enabled = COALESCE(?, enabled),
        name = COALESCE(?, name),
        amount_cents = COALESCE(?, amount_cents),
        visit_count = COALESCE(?, visit_count),
        updated_at = ?
       WHERE id = ?`,
    ).run(
      body.enabled === undefined ? null : body.enabled ? 1 : 0,
      body.name ?? null,
      body.amountCents ?? null,
      body.visitCount ?? null,
      nowIso(),
      req.params.id,
    );
    res.json({ package: db.prepare("SELECT * FROM store_packages WHERE id = ?").get(req.params.id) });
  } catch (e) {
    next(e);
  }
});

mpMembershipRouter.post("/recharge", (req, res, next) => {
  try {
    const operatorId = (req.auth as { userId: string }).userId;
    const body = z
      .object({
        tenantId: z.string(),
        phone: z.string().min(5),
        storePackageId: z.string(),
      })
      .parse(req.body);
    if (!requireStoreRole(body.tenantId, operatorId)) throw new AppError(403, "not_store_staff");

    const pkg = db
      .prepare("SELECT * FROM store_packages WHERE id = ? AND tenant_id = ? AND enabled = 1")
      .get(body.storePackageId, body.tenantId) as
      | { name: string; amount_cents: number; visit_count: number }
      | undefined;
    if (!pkg) throw new AppError(404, "package_not_found");

    let user = db.prepare("SELECT * FROM users WHERE phone = ?").get(body.phone) as { id: string } | undefined;
    const ts = nowIso();
    if (!user) {
      const uid = snowflakeId();
      db.prepare(
        `INSERT INTO users (id, openid, phone, nickname, avatar_url, created_at, updated_at)
         VALUES (?, NULL, ?, '', '', ?, ?)`,
      ).run(uid, body.phone, ts, ts);
      user = { id: uid };
    }

    const run = db.transaction(() => {
      const remaining = adjustVisits(body.tenantId, user!.id, pkg.visit_count);
      const entryId = snowflakeId();
      db.prepare(
        `INSERT INTO ledger_entries (
          id, tenant_id, user_id, entry_type, amount_cents, visit_delta, package_name,
          operator_user_id, note, revoked, created_at, updated_at
        ) VALUES (?, ?, ?, 'recharge', ?, ?, ?, ?, '充值记账', 0, ?, ?)`,
      ).run(
        entryId,
        body.tenantId,
        user!.id,
        pkg.amount_cents,
        pkg.visit_count,
        pkg.name,
        operatorId,
        ts,
        ts,
      );
      return { remaining, entryId };
    });

    res.json({ ok: true, ...run() });
  } catch (e) {
    next(e);
  }
});

mpMembershipRouter.get("/ledger/today", (req, res, next) => {
  try {
    const userId = (req.auth as { userId: string }).userId;
    const tenantId = String(req.query.tenantId || "");
    if (!tenantId) throw new AppError(400, "tenantId_required");
    if (!requireStoreRole(tenantId, userId)) throw new AppError(403, "not_store_staff");
    const start = todayStartIso();
    const entries = db
      .prepare(
        `SELECT l.*, u.phone, u.nickname FROM ledger_entries l
         JOIN users u ON u.id = l.user_id
         WHERE l.tenant_id = ? AND l.created_at >= ? AND l.entry_type IN ('recharge','consume')
         ORDER BY l.created_at DESC`,
      )
      .all(tenantId, start);
    res.json({ entries });
  } catch (e) {
    next(e);
  }
});

mpMembershipRouter.post("/ledger/:id/revoke", (req, res, next) => {
  try {
    const operatorId = (req.auth as { userId: string }).userId;
    const body = z.object({ confirm: z.literal(true) }).parse(req.body);
    if (!body.confirm) throw new AppError(400, "confirm_required");
    const entry = db.prepare("SELECT * FROM ledger_entries WHERE id = ?").get(req.params.id) as
      | Record<string, unknown>
      | undefined;
    if (!entry) throw new AppError(404, "not_found");
    if (!requireStoreRole(String(entry.tenant_id), operatorId)) throw new AppError(403, "not_store_staff");
    if (entry.revoked) throw new AppError(400, "already_revoked");
    if (entry.entry_type === "revoke") throw new AppError(400, "cannot_revoke");

    const run = db.transaction(() => {
      const ts = nowIso();
      const delta = -Number(entry.visit_delta);
      const remaining = adjustVisits(String(entry.tenant_id), String(entry.user_id), delta);
      db.prepare("UPDATE ledger_entries SET revoked = 1, updated_at = ? WHERE id = ?").run(ts, entry.id);
      const revokeId = snowflakeId();
      db.prepare(
        `INSERT INTO ledger_entries (
          id, tenant_id, user_id, entry_type, amount_cents, visit_delta, package_name,
          operator_user_id, related_entry_id, note, revoked, created_at, updated_at
        ) VALUES (?, ?, ?, 'revoke', ?, ?, ?, ?, ?, '撤销', 0, ?, ?)`,
      ).run(
        revokeId,
        entry.tenant_id,
        entry.user_id,
        -Number(entry.amount_cents),
        delta,
        entry.package_name,
        operatorId,
        entry.id,
        ts,
        ts,
      );
      return { remaining, revokeId };
    });

    res.json({ ok: true, ...run() });
  } catch (e) {
    next(e);
  }
});

mpMembershipRouter.get("/users", (req, res, next) => {
  try {
    const userId = (req.auth as { userId: string }).userId;
    const tenantId = String(req.query.tenantId || "");
    const phone = String(req.query.phone || "").trim();
    if (!tenantId) throw new AppError(400, "tenantId_required");
    if (!requireStoreRole(tenantId, userId)) throw new AppError(403, "not_store_staff");

    let rows: Array<Record<string, unknown>>;
    if (phone) {
      rows = db
        .prepare(
          `SELECT DISTINCT u.* FROM users u
           LEFT JOIN memberships m ON m.user_id = u.id AND m.tenant_id = ?
           LEFT JOIN store_staff s ON s.user_id = u.id AND s.tenant_id = ?
           LEFT JOIN queue_tickets q ON q.user_id = u.id AND q.tenant_id = ?
           WHERE u.phone LIKE ?
           ORDER BY u.updated_at DESC LIMIT 50`,
        )
        .all(tenantId, tenantId, tenantId, `%${phone}%`) as Array<Record<string, unknown>>;
    } else {
      rows = db
        .prepare(
          `SELECT u.*, COALESCE(m.remaining_visits, 0) AS remaining_visits
           FROM memberships m JOIN users u ON u.id = m.user_id
           WHERE m.tenant_id = ?
           ORDER BY m.updated_at DESC LIMIT 100`,
        )
        .all(tenantId) as Array<Record<string, unknown>>;
    }

    res.json({
      users: rows.map((u) => ({
        id: u.id,
        nickname: u.nickname,
        avatarUrl: u.avatar_url,
        phoneMasked: maskPhone(String(u.phone || "")),
        phone: u.phone,
        remainingVisits: u.remaining_visits ?? null,
      })),
    });
  } catch (e) {
    next(e);
  }
});

mpMembershipRouter.post("/admins", (req, res, next) => {
  try {
    const bossId = (req.auth as { userId: string }).userId;
    const body = z.object({ tenantId: z.string(), phone: z.string().min(5) }).parse(req.body);
    if (!requireStoreRole(body.tenantId, bossId, ["boss"])) throw new AppError(403, "boss_only");

    const ts = nowIso();
    let user = db.prepare("SELECT * FROM users WHERE phone = ?").get(body.phone) as { id: string } | undefined;
    if (!user) {
      const uid = snowflakeId();
      db.prepare(
        `INSERT INTO users (id, openid, phone, nickname, avatar_url, created_at, updated_at)
         VALUES (?, NULL, ?, '', '', ?, ?)`,
      ).run(uid, body.phone, ts, ts);
      user = { id: uid };
    }
    const existing = db
      .prepare("SELECT * FROM store_staff WHERE tenant_id = ? AND user_id = ?")
      .get(body.tenantId, user.id);
    if (existing) throw new AppError(409, "already_staff");
    db.prepare(
      `INSERT INTO store_staff (id, tenant_id, user_id, role, created_at, updated_at)
       VALUES (?, ?, ?, 'admin', ?, ?)`,
    ).run(snowflakeId(), body.tenantId, user.id, ts, ts);
    res.status(201).json({ ok: true, userId: user.id });
  } catch (e) {
    next(e);
  }
});

mpMembershipRouter.get("/checkout-code", (req, res, next) => {
  try {
    const userId = (req.auth as { userId: string }).userId;
    const tenantId = String(req.query.tenantId || "");
    if (!tenantId) throw new AppError(400, "tenantId_required");
    if (!requireStoreRole(tenantId, userId)) throw new AppError(403, "not_store_staff");
    const tenant = db.prepare("SELECT id, store_name, checkout_code FROM tenants WHERE id = ?").get(tenantId);
    res.json({ tenant });
  } catch (e) {
    next(e);
  }
});
