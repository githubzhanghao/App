import { Router } from "express";
import { z } from "zod";
import { db } from "../db/connection.js";
import { requireAuth } from "../middleware/auth.js";
import { AppError } from "../middleware/error.js";
import { snowflakeId } from "../utils/snowflake.js";
import { nowIso } from "../utils/time.js";

export const saasTenantsRouter = Router();
saasTenantsRouter.use(requireAuth(["saas"]));

saasTenantsRouter.get("/", (_req, res) => {
  const rows = db
    .prepare("SELECT * FROM tenants WHERE deleted_at IS NULL ORDER BY created_at DESC")
    .all();
  res.json({ tenants: rows });
});

saasTenantsRouter.get("/:id", (req, res, next) => {
  try {
    const row = db.prepare("SELECT * FROM tenants WHERE id = ? AND deleted_at IS NULL").get(req.params.id);
    if (!row) throw new AppError(404, "tenant_not_found");
    res.json({ tenant: row });
  } catch (e) {
    next(e);
  }
});

const tenantBody = z.object({
  storeName: z.string().min(1),
  ownerName: z.string().min(1),
  ownerPhone: z.string().min(5),
  province: z.string().default(""),
  city: z.string().default(""),
  district: z.string().default(""),
  addressDetail: z.string().default(""),
  onboardingFeeCents: z.number().int().nonnegative().default(0),
  yearlyFeeCents: z.number().int().nonnegative().default(0),
  openedAt: z.string().optional(),
  expiresAt: z.string().optional(),
  status: z.enum(["active", "disabled"]).optional(),
});

saasTenantsRouter.post("/", (req, res, next) => {
  try {
    const body = tenantBody.parse(req.body);
    const ts = nowIso();
    const id = snowflakeId();
    const checkoutCode = `CHK-${id.slice(-8)}`;
    db.prepare(
      `INSERT INTO tenants (
        id, store_name, owner_name, owner_phone, province, city, district, address_detail,
        onboarding_fee_cents, yearly_fee_cents, opened_at, expires_at, status, checkout_code,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      body.storeName,
      body.ownerName,
      body.ownerPhone,
      body.province,
      body.city,
      body.district,
      body.addressDetail,
      body.onboardingFeeCents,
      body.yearlyFeeCents,
      body.openedAt || ts,
      body.expiresAt || null,
      body.status || "active",
      checkoutCode,
      ts,
      ts,
    );

    // ensure boss user + staff + default packages from templates
    let user = db.prepare("SELECT * FROM users WHERE phone = ?").get(body.ownerPhone) as
      | { id: string }
      | undefined;
    if (!user) {
      const uid = snowflakeId();
      db.prepare(
        `INSERT INTO users (id, openid, phone, nickname, avatar_url, created_at, updated_at)
         VALUES (?, NULL, ?, ?, '', ?, ?)`,
      ).run(uid, body.ownerPhone, body.ownerName, ts, ts);
      user = { id: uid };
    }
    db.prepare(
      `INSERT OR IGNORE INTO store_staff (id, tenant_id, user_id, role, created_at, updated_at)
       VALUES (?, ?, ?, 'boss', ?, ?)`,
    ).run(snowflakeId(), id, user.id, ts, ts);

    const templates = db.prepare("SELECT * FROM package_templates").all() as Array<{
      id: string;
      name: string;
      amount_cents: number;
      visit_count: number;
    }>;
    for (const t of templates) {
      db.prepare(
        `INSERT INTO store_packages (
          id, tenant_id, package_template_id, name, amount_cents, visit_count, enabled, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`,
      ).run(snowflakeId(), id, t.id, t.name, t.amount_cents, t.visit_count, ts, ts);
    }

    const tenant = db.prepare("SELECT * FROM tenants WHERE id = ?").get(id);
    res.status(201).json({ tenant });
  } catch (e) {
    next(e);
  }
});

saasTenantsRouter.patch("/:id", (req, res, next) => {
  try {
    const existing = db.prepare("SELECT * FROM tenants WHERE id = ? AND deleted_at IS NULL").get(req.params.id) as
      | Record<string, unknown>
      | undefined;
    if (!existing) throw new AppError(404, "tenant_not_found");
    const body = tenantBody.partial().parse(req.body);
    const ts = nowIso();
    db.prepare(
      `UPDATE tenants SET
        store_name = COALESCE(?, store_name),
        owner_name = COALESCE(?, owner_name),
        owner_phone = COALESCE(?, owner_phone),
        province = COALESCE(?, province),
        city = COALESCE(?, city),
        district = COALESCE(?, district),
        address_detail = COALESCE(?, address_detail),
        onboarding_fee_cents = COALESCE(?, onboarding_fee_cents),
        yearly_fee_cents = COALESCE(?, yearly_fee_cents),
        opened_at = COALESCE(?, opened_at),
        expires_at = COALESCE(?, expires_at),
        status = COALESCE(?, status),
        updated_at = ?
      WHERE id = ?`,
    ).run(
      body.storeName ?? null,
      body.ownerName ?? null,
      body.ownerPhone ?? null,
      body.province ?? null,
      body.city ?? null,
      body.district ?? null,
      body.addressDetail ?? null,
      body.onboardingFeeCents ?? null,
      body.yearlyFeeCents ?? null,
      body.openedAt ?? null,
      body.expiresAt ?? null,
      body.status ?? null,
      ts,
      req.params.id,
    );
    res.json({ tenant: db.prepare("SELECT * FROM tenants WHERE id = ?").get(req.params.id) });
  } catch (e) {
    next(e);
  }
});

saasTenantsRouter.post("/:id/boss", (req, res, next) => {
  try {
    const body = z.object({ phone: z.string().min(5), nickname: z.string().optional() }).parse(req.body);
    const tenant = db.prepare("SELECT * FROM tenants WHERE id = ?").get(req.params.id);
    if (!tenant) throw new AppError(404, "tenant_not_found");
    const ts = nowIso();
    let user = db.prepare("SELECT * FROM users WHERE phone = ?").get(body.phone) as { id: string } | undefined;
    if (!user) {
      const uid = snowflakeId();
      db.prepare(
        `INSERT INTO users (id, openid, phone, nickname, avatar_url, created_at, updated_at)
         VALUES (?, NULL, ?, ?, '', ?, ?)`,
      ).run(uid, body.phone, body.nickname || "", ts, ts);
      user = { id: uid };
    }
    const existing = db
      .prepare("SELECT * FROM store_staff WHERE tenant_id = ? AND user_id = ?")
      .get(req.params.id, user.id) as { id: string; role: string } | undefined;
    if (existing) {
      db.prepare("UPDATE store_staff SET role = 'boss', updated_at = ? WHERE id = ?").run(ts, existing.id);
    } else {
      db.prepare(
        `INSERT INTO store_staff (id, tenant_id, user_id, role, created_at, updated_at)
         VALUES (?, ?, ?, 'boss', ?, ?)`,
      ).run(snowflakeId(), req.params.id, user.id, ts, ts);
    }
    db.prepare("UPDATE tenants SET owner_phone = ?, updated_at = ? WHERE id = ?").run(body.phone, ts, req.params.id);
    res.json({ ok: true, userId: user.id });
  } catch (e) {
    next(e);
  }
});

saasTenantsRouter.get("/:id/members", (req, res, next) => {
  try {
    const rows = db
      .prepare(
        `SELECT m.*, u.phone, u.nickname, u.avatar_url
         FROM memberships m JOIN users u ON u.id = m.user_id
         WHERE m.tenant_id = ? ORDER BY m.updated_at DESC`,
      )
      .all(req.params.id);
    res.json({ members: rows });
  } catch (e) {
    next(e);
  }
});

saasTenantsRouter.get("/:id/ledger", (req, res, next) => {
  try {
    const type = req.query.type as string | undefined;
    let sql = `SELECT l.*, u.phone, u.nickname FROM ledger_entries l
               JOIN users u ON u.id = l.user_id WHERE l.tenant_id = ?`;
    const params: string[] = [req.params.id];
    if (type) {
      sql += " AND l.entry_type = ?";
      params.push(type);
    }
    sql += " ORDER BY l.created_at DESC LIMIT 500";
    res.json({ entries: db.prepare(sql).all(...params) });
  } catch (e) {
    next(e);
  }
});

saasTenantsRouter.get("/:id/queue", (req, res, next) => {
  try {
    const rows = db
      .prepare(
        `SELECT q.*, u.phone, u.nickname FROM queue_tickets q
         JOIN users u ON u.id = q.user_id
         WHERE q.tenant_id = ? ORDER BY q.created_at DESC LIMIT 200`,
      )
      .all(req.params.id);
    res.json({ tickets: rows });
  } catch (e) {
    next(e);
  }
});
