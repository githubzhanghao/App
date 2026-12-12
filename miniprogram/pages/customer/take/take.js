const app = getApp();

Page({
  data: { tenantId: "", taking: false },
  onShow() {
    this.setData({ tenantId: app.globalData.tenantId || wx.getStorageSync("tenant_id") });
  },
  async join(e) {
    if (this.data.taking) return;
    const serviceType = e.currentTarget.dataset.type;
    if (!this.data.tenantId) {
      wx.showToast({ title: "请先扫门店码", icon: "none" });
      return;
    }
    this.setData({ taking: true });
    try {
      const res = await app.api("/mp/queue/take", "POST", {
        tenantId: this.data.tenantId,
        serviceType,
      });
      if (res.warnInsufficientVisits) {
        wx.showToast({ title: "次数不足", icon: "none", duration: 2000 });
      }
      wx.redirectTo({ url: "/pages/customer/queue/queue" });
    } catch (err) {
      const msg = (err && err.error) || "取号失败";
      wx.showToast({ title: msg === "already_in_queue" ? "已在排队中" : msg, icon: "none" });
      if (err && err.error === "already_in_queue") {
        wx.redirectTo({ url: "/pages/customer/queue/queue" });
      }
    } finally {
      this.setData({ taking: false });
    }
  },
  goQueue() {
    wx.navigateTo({ url: "/pages/customer/queue/queue" });
  },
  goMember() {
    wx.navigateTo({ url: "/pages/customer/member/member" });
  },
});
