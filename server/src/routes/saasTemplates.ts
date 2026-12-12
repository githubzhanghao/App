import { Router } from "express";
import { z } from "zod";
import { db } from "../db/connection.js";
import { requireAuth } from "../middleware/auth.js";
import { AppError } from "../middleware/error.js";
import { snowflakeId } from "../utils/snowflake.js";
import { nowIso } from "../utils/time.js";

export const saasTemplatesRouter = Router();
saasTemplatesRouter.use(requireAuth(["saas"]));

saasTemplatesRouter.get("/services", (_req, res) => {
  res.json({ services: db.prepare("SELECT * FROM service_templates ORDER BY code").all() });
});

saasTemplatesRouter.patch("/services/:id", (req, res, next) => {
  try {
    const body = z
      .object({ name: z.string().optional(), durationMinutes: z.number().int().positive().optional() })
      .parse(req.body);
    const existing = db.prepare("SELECT * FROM service_templates WHERE id = ?").get(req.params.id);
    if (!existing) throw new AppError(404, "not_found");
    db.prepare(
      `UPDATE service_templates SET
        name = COALESCE(?, name),
        duration_minutes = COALESCE(?, duration_minutes),
        updated_at = ?
       WHERE id = ?`,
    ).run(body.name ?? null, body.durationMinutes ?? null, nowIso(), req.params.id);
    res.json({ service: db.prepare("SELECT * FROM service_templates WHERE id = ?").get(req.params.id) });
  } catch (e) {
    next(e);
  }
});

saasTemplatesRouter.get("/packages", (_req, res) => {
  res.json({ packages: db.prepare("SELECT * FROM package_templates ORDER BY created_at").all() });
});

saasTemplatesRouter.post("/packages", (req, res, next) => {
  try {
    const body = z
      .object({
        name: z.string().min(1),
        amountCents: z.number().int().nonnegative(),
        visitCount: z.number().int().positive(),
        isDefault: z.boolean().optional(),
      })
      .parse(req.body);
    const ts = nowIso();
    const id = snowflakeId();
    if (body.isDefault) {
      db.prepare("UPDATE package_templates SET is_default = 0, updated_at = ?").run(ts);
    }
    db.prepare(
      `INSERT INTO package_templates (id, name, amount_cents, visit_count, is_default, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(id, body.name, body.amountCents, body.visitCount, body.isDefault ? 1 : 0, ts, ts);
    res.status(201).json({ package: db.prepare("SELECT * FROM package_templates WHERE id = ?").get(id) });
  } catch (e) {
    next(e);
  }
});

saasTemplatesRouter.patch("/packages/:id", (req, res, next) => {
  try {
    const body = z
      .object({
        name: z.string().optional(),
        amountCents: z.number().int().nonnegative().optional(),
        visitCount: z.number().int().positive().optional(),
        isDefault: z.boolean().optional(),
      })
      .parse(req.body);
    const existing = db.prepare("SELECT * FROM package_templates WHERE id = ?").get(req.params.id);
    if (!existing) throw new AppError(404, "not_found");
    const ts = nowIso();
    if (body.isDefault) {
      db.prepare("UPDATE package_templates SET is_default = 0, updated_at = ?").run(ts);
    }
    db.prepare(
      `UPDATE package_templates SET
        name = COALESCE(?, name),
        amount_cents = COALESCE(?, amount_cents),
        visit_count = COALESCE(?, visit_count),
        is_default = COALESCE(?, is_default),
        updated_at = ?
       WHERE id = ?`,
    ).run(
      body.name ?? null,
      body.amountCents ?? null,
      body.visitCount ?? null,
      body.isDefault === undefined ? null : body.isDefault ? 1 : 0,
      ts,
      req.params.id,
    );
    res.json({ package: db.prepare("SELECT * FROM package_templates WHERE id = ?").get(req.params.id) });
  } catch (e) {
    next(e);
  }
});
