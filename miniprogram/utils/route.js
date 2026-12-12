/** Post-auth routing: pending deduct QR → checkout; staff → boss home; else take-number. */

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
  return isStaff(app) ? "/pages/manager/queue/queue" : "/pages/customer/take/take";
}

function routeAfterAuth(app) {
  wx.reLaunch({ url: homeUrl(app) });
}

module.exports = { isStaff, ensureStaffTenant, homeUrl, routeAfterAuth, pendingCheckoutCode };
