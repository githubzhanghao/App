/** Post-auth routing: pending deduct → checkout; staff → boss home; customer → take (store already bound). */

function isStaff(app) {
  return Array.isArray(app.globalData.staff) && app.globalData.staff.length > 0;
}

function ensureStaffTenant(app) {
  if (!isStaff(app)) return;
  if (!app.globalData.tenantId) {
    app.globalData.tenantId = app.globalData.staff[0].tenantId;
    wx.setStorageSync("tenant_id", app.globalData.tenantId);
  }
}

function pendingCheckoutCode(app) {
  return (
    app.globalData.pendingCheckoutCode ||
    wx.getStorageSync("pending_checkout_code") ||
    ""
  );
}

function homeUrl(app) {
  const code = pendingCheckoutCode(app);
  if (code) {
    return `/pages/customer/checkout/checkout?checkoutCode=${encodeURIComponent(code)}`;
  }
  ensureStaffTenant(app);
  if (isStaff(app)) return "/pages/manager/queue/queue";

  // Pass tenantId on URL so take page always has store context after store QR.
  const tenantId = app.globalData.tenantId || wx.getStorageSync("tenant_id") || "";
  if (tenantId) {
    return `/pages/customer/take/take?tenantId=${encodeURIComponent(tenantId)}`;
  }
  return "/pages/customer/take/take";
}

function routeAfterAuth(app) {
  wx.reLaunch({ url: homeUrl(app) });
}

module.exports = { isStaff, ensureStaffTenant, homeUrl, routeAfterAuth, pendingCheckoutCode };
