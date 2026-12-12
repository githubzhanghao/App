const app = getApp();

Page({
  data: { phone: "", tenantId: "" },
  onShow() {
    const tenantId = app.globalData.tenantId || (app.globalData.staff[0] && app.globalData.staff[0].tenantId);
    this.setData({ tenantId });
  },
  onPhone(e) {
    this.setData({ phone: e.detail.value });
  },
  async submit() {
    try {
      await app.api("/mp/membership/admins", "POST", {
        tenantId: this.data.tenantId,
        phone: this.data.phone,
      });
      wx.showToast({ title: "已添加" });
    } catch (e) {
      wx.showToast({ title: e.error || "失败", icon: "none" });
    }
  },
});
