import { AppError } from "../middleware/error.js";

/** Prefer Cursor app-secret names; accept legacy aliases. */
export function getWechatCredentials(): { appId: string; secret: string } | null {
  const appId = (process.env.WECHAT_APP_ID || process.env.WECHAT_APPID || "").trim();
  const secret = (process.env.WECHAT_APP_SECRET || process.env.WECHAT_SECRET || "").trim();
  if (!appId || !secret) return null;
  if (appId.startsWith("your_") || secret.startsWith("your_")) return null;
  return { appId, secret };
}

export function isWechatMockMode(): boolean {
  if (process.env.WECHAT_MOCK === "true") return true;
  if (process.env.WECHAT_MOCK === "false") return false;
  // Default: mock when credentials are unset (local/dev).
  return getWechatCredentials() === null;
}

/**
 * Exchange a mini-program wx.login code for openid via jscode2session.
 * In mock mode returns `mock_<code>` without calling WeChat.
 */
export async function codeToOpenid(code: string): Promise<{ openid: string; sessionKey?: string; mock: boolean }> {
  if (isWechatMockMode()) {
    return { openid: `mock_${code || "dev"}`, mock: true };
  }
  const creds = getWechatCredentials();
  if (!creds) {
    throw new AppError(500, "wechat_credentials_missing");
  }

  const url = new URL("https://api.weixin.qq.com/sns/jscode2session");
  url.searchParams.set("appid", creds.appId);
  url.searchParams.set("secret", creds.secret);
  url.searchParams.set("js_code", code);
  url.searchParams.set("grant_type", "authorization_code");

  const resp = await fetch(url.toString());
  if (!resp.ok) {
    throw new AppError(502, "wechat_http_error");
  }
  const data = (await resp.json()) as {
    openid?: string;
    session_key?: string;
    errcode?: number;
    errmsg?: string;
  };
  if (!data.openid) {
    throw new AppError(400, data.errmsg || `wechat_login_failed_${data.errcode ?? "unknown"}`);
  }
  return { openid: data.openid, sessionKey: data.session_key, mock: false };
}
