import { Router } from "express";
import { z } from "zod";
import { db } from "../db/connection.js";
import { requireAuth, signToken } from "../middleware/auth.js";
import { AppError } from "../middleware/error.js";
import { snowflakeId } from "../utils/snowflake.js";
import { nowIso } from "../utils/time.js";
import { getStaffForUser } from "../services/staff.js";

export const mpAuthRouter = Router();

async function resolveOpenid(code: string): Promise<string> {
  if (process.env.WECHAT_MOCK === "true" || !process.env.WECHAT_APPID || process.env.WECHAT_APPID.startsWith("your_")) {
    return `mock_${code || "dev"}`;
  }
  const url = new URL("https://api.weixin.qq.com/sns/jscode2session");
  url.searchParams.set("appid", process.env.WECHAT_APPID!);
  url.searchParams.set("secret", process.env.WECHAT_SECRET!);
  url.searchParams.set("js_code", code);
  url.searchParams.set("grant_type", "authorization_code");
  const resp = await fetch(url);
  const data = (await resp.json()) as { openid?: string; errcode?: number; errmsg?: string };
  if (!data.openid) throw new AppError(400, data.errmsg || "wechat_login_failed");
  return data.openid;
}

mpAuthRouter.post("/login", async (req, res, next) => {
  try {
    const body = z
      .object({
        code: z.string().min(1),
        phone: z.string().optional(),
        nickname: z.string().optional(),
        avatarUrl: z.string().optional(),
      })
      .parse(req.body);

    const openid = await resolveOpenid(body.code);
    const ts = nowIso();
    let user = db.prepare("SELECT * FROM users WHERE openid = ?").get(openid) as
      | {
          id: string;
          openid: string;
          phone: string | null;
          nickname: string;
          avatar_url: string;
        }
      | undefined;

    if (!user) {
      if (!body.phone) {
        return res.status(200).json({ needPhone: true, openidHint: openid });
      }
      const id = snowflakeId();
      db.prepare(
        `INSERT INTO users (id, openid, phone, nickname, avatar_url, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ).run(id, openid, body.phone, body.nickname || "", body.avatarUrl || "", ts, ts);
      user = db.prepare("SELECT * FROM users WHERE id = ?").get(id) as typeof user;
    } else if (!user.phone) {
      if (!body.phone) {
        return res.status(200).json({ needPhone: true });
      }
      db.prepare("UPDATE users SET phone = ?, nickname = COALESCE(NULLIF(?, ''), nickname), updated_at = ? WHERE id = ?").run(
        body.phone,
        body.nickname || "",
        ts,
        user.id,
      );
      user = db.prepare("SELECT * FROM users WHERE id = ?").get(user.id) as typeof user;
    }

    const token = signToken({ kind: "mp", userId: user!.id, openid });
    const staff = getStaffForUser(user!.id);
    res.json({
      token,
      user: {
        id: user!.id,
        phone: user!.phone,
        nickname: user!.nickname,
        avatarUrl: user!.avatar_url,
      },
      staff: staff.map((s) => ({
        tenantId: s.tenant_id,
        role: s.role,
        storeName: s.store_name,
        checkoutCode: s.checkout_code,
      })),
    });
  } catch (e) {
    next(e);
  }
});

mpAuthRouter.get("/me", requireAuth(["mp"]), (req, res) => {
  const userId = (req.auth as { userId: string }).userId;
  const user = db.prepare("SELECT * FROM users WHERE id = ?").get(userId) as Record<string, unknown>;
  const staff = getStaffForUser(userId);
  res.json({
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
