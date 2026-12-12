const app = getApp();

Page({
  data: { serviceType: "haircut", tenantId: "" },
  onShow() {
    this.setData({ tenantId: app.globalData.tenantId || wx.getStorageSync("tenant_id") });
  },
  select(e) {
    this.setData({ serviceType: e.currentTarget.dataset.type });
  },
  async confirm() {
    if (!this.data.tenantId) {
      wx.showToast({ title: "请先扫门店码", icon: "none" });
      return;
    }
    try {
      const res = await app.api("/mp/queue/take", "POST", {
        tenantId: this.data.tenantId,
        serviceType: this.data.serviceType,
      });
      if (res.warnInsufficientVisits) {
        wx.showModal({
          title: "次数不足",
          content: "理发套餐次数为0，仍可取号；结账扣次时需先充值。",
          showCancel: false,
          success: () => wx.redirectTo({ url: "/pages/customer/queue/queue" }),
        });
      } else {
        wx.redirectTo({ url: "/pages/customer/queue/queue" });
      }
    } catch (e) {
      wx.showToast({ title: e.error || "取号失败", icon: "none" });
    }
  },
  goQueue() {
    wx.navigateTo({ url: "/pages/customer/queue/queue" });
  },
  goMember() {
    wx.navigateTo({ url: "/pages/customer/member/member" });
  },
  goCheckout() {
    wx.navigateTo({ url: "/pages/customer/checkout/checkout" });
  },
});
