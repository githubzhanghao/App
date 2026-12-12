const app = getApp();

Page({
  data: { entries: [], tenantId: "" },
  onShow() {
    const tenantId = app.globalData.tenantId || (app.globalData.staff[0] && app.globalData.staff[0].tenantId);
    this.setData({ tenantId });
    this.load();
  },
  async load() {
    const res = await app.api(`/mp/membership/ledger/today?tenantId=${this.data.tenantId}`);
    this.setData({
      entries: (res.entries || []).map((e) => ({
        ...e,
        typeLabel: e.entry_type === "recharge" ? "充值" : "扣次",
        phoneMasked: e.phone ? `${e.phone.slice(0, 3)}****${e.phone.slice(-4)}` : "",
      })),
    });
  },
  revoke(e) {
    const id = e.currentTarget.dataset.id;
    const revoked = e.currentTarget.dataset.revoked;
    if (revoked) return;
    wx.showModal({
      title: "撤销确认",
      content: "确定撤销该笔流水？次数/金额将回滚。",
      confirmColor: "#cf1322",
      success: async (r) => {
        if (!r.confirm) return;
        try {
          await app.api(`/mp/membership/ledger/${id}/revoke`, "POST", { confirm: true });
          wx.showToast({ title: "已撤销" });
          this.load();
        } catch (err) {
          wx.showToast({ title: err.error || "失败", icon: "none" });
        }
      },
    });
  },
});
