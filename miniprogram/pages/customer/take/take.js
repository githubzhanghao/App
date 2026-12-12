const app = getApp();
const { bindStore, decode } = require("../../../utils/entry");

Page({
  data: { tenantId: "", taking: false },
  onLoad(query) {
    const fromQr = decode((query && (query.tenantId || query.storeId)) || "");
    if (fromQr) bindStore(app, fromQr);
    this.syncTenant();
  },
  onShow() {
    this.syncTenant();
  },
  syncTenant() {
    const tenantId = app.globalData.tenantId || wx.getStorageSync("tenant_id") || "";
    this.setData({ tenantId });
  },
  async join(e) {
    if (this.data.taking) return;
    this.syncTenant();
    const serviceType = e.currentTarget.dataset.type;
    const tenantId = this.data.tenantId;
    if (!tenantId) {
      // Should not happen after store QR; avoid asking to scan again.
      wx.showToast({ title: "门店未绑定", icon: "none" });
      return;
    }
    this.setData({ taking: true });
    try {
      const res = await app.api("/mp/queue/take", "POST", {
        tenantId,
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
});
