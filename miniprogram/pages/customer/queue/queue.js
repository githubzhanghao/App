const app = getApp();

Page({
  data: { ticket: null, ahead: 0, serviceLabel: "" },
  onShow() {
    this.load();
  },
  async load() {
    const tenantId = app.globalData.tenantId || wx.getStorageSync("tenant_id");
    try {
      const res = await app.api(`/mp/queue/mine?tenantId=${tenantId}`);
      const map = { haircut: "理发", perm_dye: "烫染" };
      const statusMap = {
        waiting: "等待中",
        serving: "服务中",
        skipped: "过号中",
      };
      this.setData({
        ticket: res.ticket
          ? {
              ...res.ticket,
              serviceLabel: map[res.ticket.service_type] || res.ticket.service_type,
              statusLabel: statusMap[res.ticket.status] || res.ticket.status,
            }
          : null,
        ahead: res.ahead || 0,
      });
    } catch (e) {
      wx.showToast({ title: "加载失败", icon: "none" });
    }
  },
  goTake() {
    wx.redirectTo({ url: "/pages/customer/take/take" });
  },
  goMember() {
    wx.navigateTo({ url: "/pages/customer/member/member" });
  },
});
