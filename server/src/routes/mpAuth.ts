import { Router } from "express";
import { z } from "zod";
import { db } from "../db/connection.js";
import { requireAuth, signBindTicket, signToken, verifyBindTicket } from "../middleware/auth.js";
import { AppError } from "../middleware/error.js";
import { snowflakeId } from "../utils/snowflake.js";
import { nowIso } from "../utils/time.js";
import { getStaffForUser } from "../services/staff.js";
import { codeToOpenid, getWechatCredentials, isWechatMockMode } from "../services/wechat.js";

export const mpAuthRouter = Router();

type UserRow = {
  id: string;
  openid: string | null;
  phone: string | null;
  nickname: string;
  avatar_url: string;
};

function sessionResponse(user: UserRow, openid: string) {
  const token = signToken({ kind: "mp", userId: user.id, openid });
  const staff = getStaffForUser(user.id);
  return {
    token,
    mock: isWechatMockMode(),
    user: {
      id: user.id,
      phone: user.phone,
      nickname: user.nickname,
      avatarUrl: user.avatar_url,
    },
    staff: staff.map((s) => ({
      tenantId: s.tenant_id,
      role: s.role,
      storeName: s.store_name,
      checkoutCode: s.checkout_code,
    })),
  };
}

/**
 * POST /api/mp/auth/login
 * - { code } → jscode2session; if openid already has phone → auto login
 * - { code } first time / no phone → { needPhone, bindTicket }
 * - { bindTicket, phone } or { code, phone } → bind phone and login
 *
 * WeChat js_code is one-time; after needPhone prefer bindTicket + phone.
 * SaaS-created users (phone, openid NULL) are linked on first phone bind.
 */
mpAuthRouter.post("/login", async (req, res, next) => {
  try {
    const body = z
      .object({
        code: z.string().min(1).optional(),
        bindTicket: z.string().min(1).optional(),
        phone: z.string().regex(/^1\d{10}$/).optional(),
        nickname: z.string().optional(),
        avatarUrl: z.string().optional(),
      })
      .refine((v) => Boolean(v.code || v.bindTicket), { message: "code_or_bindTicket_required" })
      .parse(req.body);

    let openid: string;
    if (body.bindTicket) {
      try {
        openid = verifyBindTicket(body.bindTicket).openid;
      } catch {
        throw new AppError(401, "invalid_bind_ticket");
      }
    } else {
      const resolved = await codeToOpenid(body.code!);
      openid = resolved.openid;
    }

    const ts = nowIso();
    let user = db.prepare("SELECT * FROM users WHERE openid = ?").get(openid) as UserRow | undefined;

    if (!user && body.phone) {
      const byPhone = db.prepare("SELECT * FROM users WHERE phone = ?").get(body.phone) as UserRow | undefined;
      if (byPhone) {
        if (byPhone.openid && byPhone.openid !== openid) {
          throw new AppError(409, "phone_already_bound");
        }
        db.prepare(
          `UPDATE users SET openid = ?, nickname = COALESCE(NULLIF(?, ''), nickname),
           avatar_url = COALESCE(NULLIF(?, ''), avatar_url), updated_at = ? WHERE id = ?`,
        ).run(openid, body.nickname || "", body.avatarUrl || "", ts, byPhone.id);
        user = db.prepare("SELECT * FROM users WHERE id = ?").get(byPhone.id) as UserRow;
      }
    }

    if (!user) {
      if (!body.phone) {
        return res.status(200).json({
          needPhone: true,
          bindTicket: signBindTicket(openid),
          mock: isWechatMockMode(),
        });
      }
      const id = snowflakeId();
      try {
        db.prepare(
          `INSERT INTO users (id, openid, phone, nickname, avatar_url, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
        ).run(id, openid, body.phone, body.nickname || "", body.avatarUrl || "", ts, ts);
      } catch {
        throw new AppError(409, "phone_already_bound");
      }
      user = db.prepare("SELECT * FROM users WHERE id = ?").get(id) as UserRow;
    } else if (!user.phone) {
      if (!body.phone) {
        return res.status(200).json({
          needPhone: true,
          bindTicket: signBindTicket(openid),
          mock: isWechatMockMode(),
        });
      }
      const conflict = db
        .prepare("SELECT id FROM users WHERE phone = ? AND id != ?")
        .get(body.phone, user.id);
      if (conflict) throw new AppError(409, "phone_already_bound");
      db.prepare(
        `UPDATE users SET phone = ?, nickname = COALESCE(NULLIF(?, ''), nickname),
         avatar_url = COALESCE(NULLIF(?, ''), avatar_url), updated_at = ? WHERE id = ?`,
      ).run(body.phone, body.nickname || "", body.avatarUrl || "", ts, user.id);
      user = db.prepare("SELECT * FROM users WHERE id = ?").get(user.id) as UserRow;
    }

    res.json(sessionResponse(user, openid));
  } catch (e) {
    next(e);
  }
});

mpAuthRouter.get("/me", requireAuth(["mp"]), (req, res) => {
  const userId = (req.auth as { userId: string }).userId;
  const user = db.prepare("SELECT * FROM users WHERE id = ?").get(userId) as Record<string, unknown>;
  const staff = getStaffForUser(userId);
  res.json({
    mock: isWechatMockMode(),
    user: {
      id: user.id,
      phone: user.phone,
      nickname: user.nickname,
      avatarUrl: user.avatar_url,
    },
    staff: staff.map((s) => ({
      tenantId: s.tenant_id,
      role: s.role,
      storeName: s.store_name,
      checkoutCode: s.checkout_code,
      tenantStatus: s.tenant_status,
    })),
  });
});

mpAuthRouter.get("/mode", (_req, res) => {
  res.json({ mock: isWechatMockMode(), hasCredentials: Boolean(getWechatCredentials()) });
});
