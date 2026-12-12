import bcrypt from "bcryptjs";
import dotenv from "dotenv";
import { db } from "./connection.js";
import { snowflakeId } from "../utils/snowflake.js";
import { nowIso } from "../utils/time.js";

dotenv.config();

const ts = nowIso();
const username = process.env.SEED_SAAS_USER || "admin";
const password = process.env.SEED_SAAS_PASSWORD || "admin123";

const existing = db.prepare("SELECT id FROM saas_admins WHERE username = ?").get(username);
if (!existing) {
  db.prepare(
    `INSERT INTO saas_admins (id, username, password_hash, display_name, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(snowflakeId(), username, bcrypt.hashSync(password, 10), "SaaS Admin", ts, ts);
  console.log(`Seeded SaaS admin: ${username} / ${password}`);
} else {
  console.log(`SaaS admin already exists: ${username}`);
}

const haircut = db.prepare("SELECT id FROM service_templates WHERE code = ?").get("haircut");
if (!haircut) {
  db.prepare(
    `INSERT INTO service_templates (id, code, name, duration_minutes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(snowflakeId(), "haircut", "理发", 20, ts, ts);
  db.prepare(
    `INSERT INTO service_templates (id, code, name, duration_minutes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(snowflakeId(), "perm_dye", "烫染", 60, ts, ts);
  console.log("Seeded service templates");
}

const pkg = db.prepare("SELECT id FROM package_templates WHERE is_default = 1").get();
let defaultPkgId: string;
if (!pkg) {
  defaultPkgId = snowflakeId();
  db.prepare(
    `INSERT INTO package_templates (id, name, amount_cents, visit_count, is_default, created_at, updated_at)
     VALUES (?, ?, ?, ?, 1, ?, ?)`,
  ).run(defaultPkgId, "300元/15次", 30000, 15, ts, ts);
  console.log("Seeded package template 300/15");
} else {
  defaultPkgId = (pkg as { id: string }).id;
}

const tenantCount = (
  db.prepare("SELECT COUNT(*) AS c FROM tenants WHERE deleted_at IS NULL").get() as { c: number }
).c;
let demo = db.prepare("SELECT id, checkout_code FROM tenants WHERE store_name = ?").get("示例理发店") as
  | { id: string; checkout_code: string }
  | undefined;

if (!demo && tenantCount === 0) {
  const tenantId = snowflakeId();
  const checkoutCode = `CHK-${tenantId.slice(-8)}`;
  const opened = ts;
  const expires = new Date(Date.now() + 365 * 24 * 3600_000).toISOString();
  db.prepare(
    `INSERT INTO tenants (
      id, store_name, owner_name, owner_phone, province, city, district, address_detail,
      onboarding_fee_cents, yearly_fee_cents, opened_at, expires_at, status, checkout_code,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?)`,
  ).run(
    tenantId,
    "示例理发店",
    "张老板",
    "13800138000",
    "广东省",
    "深圳市",
    "南山区",
    "科技园一路 1 号",
    200000,
    120000,
    opened,
    expires,
    checkoutCode,
    ts,
    ts,
  );

  const bossUserId = snowflakeId();
  db.prepare(
    `INSERT INTO users (id, openid, phone, nickname, avatar_url, created_at, updated_at)
     VALUES (?, NULL, ?, ?, '', ?, ?)`,
  ).run(bossUserId, "13800138000", "张老板", ts, ts);

  db.prepare(
    `INSERT INTO store_staff (id, tenant_id, user_id, role, created_at, updated_at)
     VALUES (?, ?, ?, 'boss', ?, ?)`,
  ).run(snowflakeId(), tenantId, bossUserId, ts, ts);

  const tmpl = db.prepare("SELECT name, amount_cents, visit_count FROM package_templates WHERE id = ?").get(
    defaultPkgId,
  ) as { name: string; amount_cents: number; visit_count: number };

  db.prepare(
    `INSERT INTO store_packages (
      id, tenant_id, package_template_id, name, amount_cents, visit_count, enabled, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`,
  ).run(
    snowflakeId(),
    tenantId,
    defaultPkgId,
    tmpl.name,
    tmpl.amount_cents,
    tmpl.visit_count,
    ts,
    ts,
  );

  demo = { id: tenantId, checkout_code: checkoutCode };
  console.log(`Seeded demo tenant ${tenantId}, checkout_code=${checkoutCode}, boss phone=13800138000`);
} else if (demo) {
  console.log(`Demo tenant already exists id=${demo.id}`);
} else {
  console.log(`Tenants present: ${tenantCount} (no 示例理发店)`);
  demo = db.prepare("SELECT id, checkout_code FROM tenants WHERE deleted_at IS NULL ORDER BY created_at LIMIT 1").get() as
    | { id: string; checkout_code: string }
    | undefined;
}

if (demo) {
  console.log(`Store QR (DevTools): pages/customer/take/take?tenantId=${demo.id}`);
  console.log(`Deduct QR (DevTools): pages/customer/checkout/checkout?checkoutCode=${demo.checkout_code}`);
}

console.log("Seed done.");
