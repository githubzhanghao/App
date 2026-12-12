/** Post-auth routing: staff → boss home; customer → 取号 (理发/烫染). */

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

function homeUrl(app) {
  ensureStaffTenant(app);
  return isStaff(app) ? "/pages/manager/queue/queue" : "/pages/customer/take/take";
}

function routeAfterAuth(app) {
  wx.reLaunch({ url: homeUrl(app) });
}

module.exports = { isStaff, ensureStaffTenant, homeUrl, routeAfterAuth };
