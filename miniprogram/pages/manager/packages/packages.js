const app = getApp();

Page({
  data: { packages: [], tenantId: "", name: "", amountYuan: 300, visitCount: 15 },
  onShow() {
    const tenantId = app.globalData.tenantId || (app.globalData.staff[0] && app.globalData.staff[0].tenantId);
    this.setData({ tenantId });
    this.load();
  },
  async load() {
    const res = await app.api(`/mp/membership/packages?tenantId=${this.data.tenantId}`);
    this.setData({ packages: res.packages || [] });
  },
  async toggle(e) {
    const { id, enabled } = e.currentTarget.dataset;
    await app.api(`/mp/membership/packages/${id}`, "PATCH", { enabled: !Number(enabled) });
    this.load();
  },
  onName(e) {
    this.setData({ name: e.detail.value });
  },
  async add() {
    await app.api("/mp/membership/packages", "POST", {
      tenantId: this.data.tenantId,
      name: this.data.name || `${this.data.amountYuan}元/${this.data.visitCount}次`,
      amountCents: Math.round(Number(this.data.amountYuan) * 100),
      visitCount: Number(this.data.visitCount),
    });
    wx.showToast({ title: "已添加" });
    this.load();
  },
});
