const app = getApp();

Page({
  data: { phone: "", packages: [], storePackageId: "", tenantId: "" },
  onShow() {
    const tenantId = app.globalData.tenantId || (app.globalData.staff[0] && app.globalData.staff[0].tenantId);
    this.setData({ tenantId });
    this.loadPackages();
  },
  onLoad(q) {
    if (q.phone) this.setData({ phone: q.phone });
  },
  async loadPackages() {
    const res = await app.api(`/mp/membership/packages?tenantId=${this.data.tenantId}`);
    const packages = (res.packages || []).filter((p) => p.enabled);
    this.setData({
      packages,
      storePackageId: packages[0] ? packages[0].id : "",
    });
  },
  onPhone(e) {
    this.setData({ phone: e.detail.value });
  },
  pick(e) {
    this.setData({ storePackageId: e.currentTarget.dataset.id });
  },
  async submit() {
    try {
      await app.api("/mp/membership/recharge", "POST", {
        tenantId: this.data.tenantId,
        phone: this.data.phone,
        storePackageId: this.data.storePackageId,
      });
      wx.showToast({ title: "已记账" });
    } catch (e) {
      wx.showToast({ title: e.error || "失败", icon: "none" });
    }
  },
  goPackages() {
    wx.navigateTo({ url: "/pages/manager/packages/packages" });
  },
});
