const app = getApp();
const { routeAfterAuth } = require("../../utils/route");

/** Silent entry: auth then role route. No chooser UI. */
Page({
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
