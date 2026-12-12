const app = getApp();

Page({
  data: { remaining: 0, ledger: [], successMsg: "" },
  onShow() {
    const msg = wx.getStorageSync("checkout_success_msg");
    if (msg) {
      this.setData({ successMsg: msg });
      wx.removeStorageSync("checkout_success_msg");
    }
    this.load();
  },
  async load() {
    const tenantId = app.globalData.tenantId || wx.getStorageSync("tenant_id");
    try {
      const res = await app.api(`/mp/membership/me?tenantId=${tenantId}`);
      this.setData({
        remaining: res.membership.remaining_visits,
        ledger: res.ledger || [],
      });
    } catch (e) {
      wx.showToast({ title: "加载失败", icon: "none" });
    }
  },
});
