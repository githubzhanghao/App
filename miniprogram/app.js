const { API_BASE } = require("./utils/config");

function pickCheckoutCode(options) {
  const q = (options && options.query) || {};
  if (q.checkoutCode) return decodeURIComponent(q.checkoutCode);
  if (q.code) return decodeURIComponent(q.code);
  if (options && options.scene) {
    // numeric scene from QR; path-based QR uses query instead
    return "";
  }
  if (q.scene) {
    const raw = decodeURIComponent(q.scene);
    if (raw.indexOf("=") >= 0) {
      const parts = raw.split("&");
      for (let i = 0; i < parts.length; i++) {
        const kv = parts[i].split("=");
        if ((kv[0] === "checkoutCode" || kv[0] === "code" || kv[0] === "c") && kv[1]) {
          return kv[1];
        }
      }
    }
    if (raw.indexOf("CHK-") === 0 || raw.length > 0) return raw;
  }
  return "";
}

App({
  globalData: {
    token: "",
    user: null,
    staff: [],
    tenantId: "",
    roleMode: "customer",
    pendingCheckoutCode: "",
  },
  onLaunch(options) {
    const token = wx.getStorageSync("mp_token");
    const tenantId = wx.getStorageSync("tenant_id");
    if (token) this.globalData.token = token;
    if (tenantId) this.globalData.tenantId = tenantId;
    if (options?.query?.tenantId) {
      this.globalData.tenantId = options.query.tenantId;
      wx.setStorageSync("tenant_id", options.query.tenantId);
    }

    const checkoutCode = pickCheckoutCode(options || {});
    if (checkoutCode) {
      this.globalData.pendingCheckoutCode = checkoutCode;
      wx.setStorageSync("pending_checkout_code", checkoutCode);
      // Path-based QR should land on checkout; if launched elsewhere, reLaunch.
      const path = (options && options.path) || "";
      if (path.indexOf("pages/customer/checkout/checkout") < 0) {
        setTimeout(() => {
          wx.reLaunch({
            url: `/pages/customer/checkout/checkout?checkoutCode=${encodeURIComponent(checkoutCode)}`,
          });
        }, 0);
      }
    }
  },
  setSession(payload) {
    this.globalData.token = payload.token;
    this.globalData.user = payload.user;
    this.globalData.staff = payload.staff || [];
    wx.setStorageSync("mp_token", payload.token);
    if (payload.staff?.length && !this.globalData.tenantId) {
      this.globalData.tenantId = payload.staff[0].tenantId;
      wx.setStorageSync("tenant_id", payload.staff[0].tenantId);
    }
  },
  api(path, method = "GET", data) {
    return new Promise((resolve, reject) => {
      wx.request({
        url: `${API_BASE}${path}`,
        method,
        data,
        header: {
          "Content-Type": "application/json",
          Authorization: this.globalData.token ? `Bearer ${this.globalData.token}` : "",
        },
        success: (res) => {
          if (res.statusCode >= 200 && res.statusCode < 300) resolve(res.data);
          else reject(res.data || { error: "request_failed" });
        },
        fail: reject,
      });
    });
  },
});
