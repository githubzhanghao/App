const app = getApp();

Page({
  data: { code: "" },
  onLoad(q) {
    if (q.code) this.setData({ code: q.code });
  },
  onCode(e) {
    this.setData({ code: e.detail.value });
  },
  scan() {
    wx.scanCode({
      success: (res) => {
        this.setData({ code: res.result });
        this.submit();
      },
    });
  },
  async submit() {
    if (!this.data.code) {
      wx.showToast({ title: "请输入或扫描扣次码", icon: "none" });
      return;
    }
    try {
      const res = await app.api("/mp/membership/checkout", "POST", {
        checkoutCode: this.data.code,
      });
      wx.setStorageSync("checkout_success_msg", res.message || "已扣1次");
      wx.redirectTo({ url: "/pages/customer/member/member" });
    } catch (e) {
      const msg = e.error === "insufficient_visits" ? "次数不足，请联系店长充值" : e.error || "扣次失败";
      wx.showModal({ title: "提示", content: msg, showCancel: false });
    }
  },
});
