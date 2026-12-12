const app = getApp();

Page({
  data: {
    checkoutCode: "",
    status: "loading", // loading | confirm | success | insufficient | error
    remaining: 0,
    message: "",
    submitting: false,
  },
  onLoad(query) {
    const code = this.resolveCode(query);
    if (!code) {
      this.setData({ status: "error", message: "无效扣次码" });
      return;
    }
    this.setData({ checkoutCode: code });
    this.bootstrap();
  },
  onShow() {
    // After login return, retry if we have code but still loading/error from auth.
    if (this.data.checkoutCode && (this.data.status === "loading" || this._pendingAuth)) {
      this._pendingAuth = false;
      this.bootstrap();
    }
  },
  resolveCode(query) {
    if (query.checkoutCode) return decodeURIComponent(query.checkoutCode);
    if (query.code) return decodeURIComponent(query.code);
    if (query.scene) {
      // scene may be checkoutCode or checkoutCode=XXX / c=XXX
      const raw = decodeURIComponent(query.scene);
      if (raw.indexOf("=") >= 0) {
        const parts = raw.split("&");
        for (let i = 0; i < parts.length; i++) {
          const kv = parts[i].split("=");
          if ((kv[0] === "checkoutCode" || kv[0] === "code" || kv[0] === "c") && kv[1]) {
            return kv[1];
          }
        }
      }
      return raw;
    }
    return app.globalData.pendingCheckoutCode || wx.getStorageSync("pending_checkout_code") || "";
  },
  async bootstrap() {
    if (!app.globalData.token) {
      this._pendingAuth = true;
      wx.setStorageSync("pending_checkout_code", this.data.checkoutCode);
      wx.redirectTo({ url: "/pages/login/login?next=checkout" });
      return;
    }
    this.setData({ status: "loading" });
    try {
      const preview = await app.api(
        `/mp/membership/checkout-preview?checkoutCode=${encodeURIComponent(this.data.checkoutCode)}`,
      );
      if (preview.tenantId) {
        app.globalData.tenantId = preview.tenantId;
        wx.setStorageSync("tenant_id", preview.tenantId);
      }
      wx.removeStorageSync("pending_checkout_code");
      if (preview.canDeduct) {
        this.setData({
          status: "confirm",
          remaining: preview.remainingVisits,
        });
      } else {
        this.setData({
          status: "insufficient",
          remaining: preview.remainingVisits || 0,
          message: "次数不足，请联系店长充值",
        });
      }
    } catch (e) {
      const err = (e && e.error) || "";
      if (err === "insufficient_visits") {
        this.setData({ status: "insufficient", message: "次数不足，请联系店长充值", remaining: 0 });
      } else if (err === "invalid_checkout_code") {
        this.setData({ status: "error", message: "无效扣次码" });
      } else {
        this.setData({ status: "error", message: "加载失败，请重试" });
      }
    }
  },
  async confirmDeduct() {
    if (this.data.submitting || this.data.status !== "confirm") return;
    this.setData({ submitting: true });
    try {
      const res = await app.api("/mp/membership/checkout", "POST", {
        checkoutCode: this.data.checkoutCode,
      });
      this.setData({
        status: "success",
        remaining: res.remainingVisits,
        message: res.message || "已扣1次",
        submitting: false,
      });
    } catch (e) {
      const err = (e && e.error) || "";
      if (err === "insufficient_visits") {
        this.setData({
          status: "insufficient",
          message: "次数不足，请联系店长充值",
          submitting: false,
        });
      } else {
        wx.showToast({ title: "扣次失败", icon: "none" });
        this.setData({ submitting: false });
      }
    }
  },
  goMember() {
    wx.redirectTo({ url: "/pages/customer/member/member" });
  },
});
