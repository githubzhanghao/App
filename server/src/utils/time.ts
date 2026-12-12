export function nowIso(): string {
  return new Date().toISOString();
}

export function todayStartIso(tzOffsetHours = 8): string {
  const d = new Date();
  const local = new Date(d.getTime() + tzOffsetHours * 3600_000);
  const y = local.getUTCFullYear();
  const m = String(local.getUTCMonth() + 1).padStart(2, "0");
  const day = String(local.getUTCDate()).padStart(2, "0");
  const utcMs = Date.UTC(y, Number(m) - 1, Number(day)) - tzOffsetHours * 3600_000;
  return new Date(utcMs).toISOString();
}
