import { db } from "../db/connection.js";

export type StaffRole = "boss" | "admin";

export function getStaffForUser(userId: string) {
  return db
    .prepare(
      `SELECT s.*, t.store_name, t.status AS tenant_status, t.checkout_code
       FROM store_staff s
       JOIN tenants t ON t.id = s.tenant_id
       WHERE s.user_id = ? AND t.deleted_at IS NULL`,
    )
    .all(userId) as Array<Record<string, unknown>>;
}

export function requireStoreRole(tenantId: string, userId: string, roles: StaffRole[] = ["boss", "admin"]) {
  const row = db
    .prepare(
      `SELECT * FROM store_staff WHERE tenant_id = ? AND user_id = ? AND role IN (${roles
        .map(() => "?")
        .join(",")})`,
    )
    .get(tenantId, userId, ...roles) as Record<string, unknown> | undefined;
  return row;
}

export function maskPhone(phone: string | null | undefined): string {
  if (!phone || phone.length < 7) return phone || "";
  return `${phone.slice(0, 3)}****${phone.slice(-4)}`;
}
