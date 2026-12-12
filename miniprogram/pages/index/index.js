const app = getApp();
const { routeAfterAuth } = require("../../utils/route");
const { bindStore, decode } = require("../../utils/entry");

/** Silent entry: bind store from QR if present, auth, then role route. */
Page({
  onLoad(query) {
    const storeId = decode((query && (query.tenantId || query.storeId)) || "");
    if (storeId) bindStore(app, storeId);
  },
  onShow() {
    if (!app.globalData.token) {
      wx.redirectTo({ url: "/pages/login/login" });
      return;
    }
    this.bootstrap();
  },
  async bootstrap() {
    try {
      const me = await app.api("/mp/auth/me");
      app.globalData.user = me.user;
      app.globalData.staff = me.staff || [];
      routeAfterAuth(app);
    } catch (e) {
      wx.redirectTo({ url: "/pages/login/login" });
    }
  },
});
