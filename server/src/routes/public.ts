import { Router } from "express";
import { db } from "../db/connection.js";
import { AppError } from "../middleware/error.js";

export const publicRouter = Router();

publicRouter.get("/tenants/by-code/:code", (req, res, next) => {
  try {
    // store entry QR can encode tenant id or checkout code prefix STORE-
    const code = req.params.code;
    let tenant = db
      .prepare("SELECT id, store_name, status, checkout_code FROM tenants WHERE id = ? AND deleted_at IS NULL")
      .get(code) as Record<string, unknown> | undefined;
    if (!tenant) {
      tenant = db
        .prepare(
          "SELECT id, store_name, status, checkout_code FROM tenants WHERE checkout_code = ? AND deleted_at IS NULL",
        )
        .get(code) as Record<string, unknown> | undefined;
    }
    if (!tenant) throw new AppError(404, "tenant_not_found");
    res.json({
      tenant: {
        id: tenant.id,
        storeName: tenant.store_name,
        status: tenant.status,
      },
    });
  } catch (e) {
    next(e);
  }
});

publicRouter.get("/health", (_req, res) => {
  res.json({ ok: true });
});
