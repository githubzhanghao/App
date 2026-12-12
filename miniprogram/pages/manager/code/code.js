const app = getApp();

Page({
  data: { checkoutCode: "", storeName: "" },
  onShow() {
    this.load();
  },
  async load() {
    const tenantId = app.globalData.tenantId || (app.globalData.staff[0] && app.globalData.staff[0].tenantId);
    const res = await app.api(`/mp/membership/checkout-code?tenantId=${tenantId}`);
    this.setData({
      checkoutCode: res.tenant.checkout_code,
      storeName: res.tenant.store_name,
    });
  },
});
