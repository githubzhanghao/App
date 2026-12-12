const app = getApp();

Page({
  data: { users: [], phone: "", tenantId: "", isBoss: false },
  onShow() {
    const tenantId = app.globalData.tenantId || (app.globalData.staff[0] && app.globalData.staff[0].tenantId);
    const staff = (app.globalData.staff || []).find((s) => s.tenantId === tenantId);
    this.setData({ tenantId, isBoss: staff && staff.role === "boss" });
    this.load();
  },
  onPhone(e) {
    this.setData({ phone: e.detail.value });
  },
  async load() {
    const q = this.data.phone ? `&phone=${this.data.phone}` : "";
    const res = await app.api(`/mp/membership/users?tenantId=${this.data.tenantId}${q}`);
    this.setData({ users: res.users || [] });
  },
  search() {
    this.load();
  },
  recharge(e) {
    wx.navigateTo({ url: `/pages/manager/recharge/recharge?phone=${e.currentTarget.dataset.phone}` });
  },
  goAdmins() {
    wx.navigateTo({ url: "/pages/manager/admins/admins" });
  },
});
