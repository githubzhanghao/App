import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db } from "../db/connection.js";
import { requireAuth, signToken } from "../middleware/auth.js";
import { AppError } from "../middleware/error.js";

export const saasAuthRouter = Router();

saasAuthRouter.post("/login", (req, res, next) => {
  try {
    const body = z
      .object({ username: z.string().min(1), password: z.string().min(1) })
      .parse(req.body);
    const admin = db
      .prepare("SELECT * FROM saas_admins WHERE username = ?")
      .get(body.username) as
      | { id: string; username: string; password_hash: string; display_name: string }
      | undefined;
    if (!admin || !bcrypt.compareSync(body.password, admin.password_hash)) {
      throw new AppError(401, "invalid_credentials");
    }
    const token = signToken({ kind: "saas", adminId: admin.id, username: admin.username });
    res.json({
      token,
      admin: { id: admin.id, username: admin.username, displayName: admin.display_name },
    });
  } catch (e) {
    next(e);
  }
});

saasAuthRouter.get("/me", requireAuth(["saas"]), (req, res) => {
  const admin = db
    .prepare("SELECT id, username, display_name FROM saas_admins WHERE id = ?")
    .get((req.auth as { adminId: string }).adminId) as
    | { id: string; username: string; display_name: string }
    | undefined;
  res.json({ admin: admin ? { id: admin.id, username: admin.username, displayName: admin.display_name } : null });
});
