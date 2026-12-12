const app = getApp();

Page({
  data: {
    main: [],
    skip: [],
    skipCollapsed: false,
    tenantId: "",
  },
  onShow() {
    const tenantId = app.globalData.tenantId || (app.globalData.staff[0] && app.globalData.staff[0].tenantId);
    this.setData({ tenantId });
    this.load();
  },
  async load() {
    try {
      const res = await app.api(`/mp/queue/store/${this.data.tenantId}`);
      const map = { haircut: "理发", perm_dye: "烫染" };
      const main = (res.main || []).map((t) => ({
        ...t,
        serviceLabel: map[t.service_type],
        zeroVisits: t.service_type === "haircut" && Number(t.remaining_visits) <= 0,
      }));
      const skip = (res.skip || []).map((t) => ({
        ...t,
        serviceLabel: map[t.service_type],
      }));
      this.setData({ main, skip });
      wx.nextTick(() => {
        const idx = main.findIndex((t) => t.status === "serving" || t.status === "waiting");
        if (idx >= 0) {
          this.setData({ scrollInto: `row-${main[idx].id}` });
        }
      });
    } catch (e) {
      wx.showToast({ title: e.error || "加载失败", icon: "none" });
    }
  },
  toggleSkip() {
    this.setData({ skipCollapsed: !this.data.skipCollapsed });
  },
  async start(e) {
    await app.api(`/mp/queue/${e.currentTarget.dataset.id}/start`, "POST");
    this.load();
  },
  async skip(e) {
    await app.api(`/mp/queue/${e.currentTarget.dataset.id}/skip`, "POST");
    this.load();
  },
  async complete(e) {
    await app.api(`/mp/queue/${e.currentTarget.dataset.id}/complete`, "POST");
    this.load();
  },
  serveFromSkip(e) {
    const id = e.currentTarget.dataset.id;
    wx.showModal({
      title: "确认服务",
      content: "将该过号顾客接入主队并开始服务？",
      success: async (r) => {
        if (!r.confirm) return;
        await app.api(`/mp/queue/${id}/serve-from-skip`, "POST");
        this.load();
      },
    });
  },
  goLedger() {
    wx.navigateTo({ url: "/pages/manager/ledger/ledger" });
  },
  goRecharge() {
    wx.navigateTo({ url: "/pages/manager/recharge/recharge" });
  },
  goUsers() {
    wx.navigateTo({ url: "/pages/manager/users/users" });
  },
  goCode() {
    wx.navigateTo({ url: "/pages/manager/code/code" });
  },
});
