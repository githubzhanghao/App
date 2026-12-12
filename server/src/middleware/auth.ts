import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

export type JwtPayload =
  | { kind: "saas"; adminId: string; username: string }
  | { kind: "mp"; userId: string; openid?: string };

declare global {
  namespace Express {
    interface Request {
      auth?: JwtPayload;
    }
  }
}

const secret = () => process.env.JWT_SECRET || "dev-secret";

export function signToken(payload: JwtPayload, expiresIn: string | number = "7d"): string {
  return jwt.sign(payload, secret(), { expiresIn } as jwt.SignOptions);
}

export function requireAuth(kinds: Array<JwtPayload["kind"]>) {
  return (req: Request, res: Response, next: NextFunction) => {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) {
      return res.status(401).json({ error: "unauthorized" });
    }
    try {
      const payload = jwt.verify(header.slice(7), secret()) as JwtPayload;
      if (!kinds.includes(payload.kind)) {
        return res.status(403).json({ error: "forbidden" });
      }
      req.auth = payload;
      next();
    } catch {
      return res.status(401).json({ error: "invalid_token" });
    }
  };
}
