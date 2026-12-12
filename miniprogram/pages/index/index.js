const app = getApp();

Page({
  data: { ready: false, isStaff: false },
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
      const isStaff = (me.staff || []).length > 0;
      this.setData({ ready: true, isStaff });
      if (isStaff && !app.globalData.tenantId) {
        app.globalData.tenantId = me.staff[0].tenantId;
        wx.setStorageSync("tenant_id", me.staff[0].tenantId);
      }
    } catch (e) {
      wx.redirectTo({ url: "/pages/login/login" });
    }
  },
  goCustomer() {
    wx.navigateTo({ url: "/pages/customer/take/take" });
  },
  goManager() {
    wx.navigateTo({ url: "/pages/manager/queue/queue" });
  },
});
