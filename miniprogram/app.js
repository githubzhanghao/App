const { API_BASE } = require("./utils/config");
const { pickLaunchEntry, bindStore } = require("./utils/entry");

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
    const savedTenant = wx.getStorageSync("tenant_id");
    if (token) this.globalData.token = token;
    if (savedTenant) this.globalData.tenantId = savedTenant;

    const entry = pickLaunchEntry(options || {});

    // Store QR: bind tenant immediately so 理发/烫染 never asks to scan again.
    if (entry.storeId) {
      bindStore(this, entry.storeId);
    }

    // Deduct QR only (explicit checkoutCode / checkout path) — not store entry.
    if (entry.checkoutCode) {
      this.globalData.pendingCheckoutCode = entry.checkoutCode;
      wx.setStorageSync("pending_checkout_code", entry.checkoutCode);
      if (entry.path.indexOf("pages/customer/checkout/checkout") < 0) {
        setTimeout(() => {
          wx.reLaunch({
            url: `/pages/customer/checkout/checkout?checkoutCode=${encodeURIComponent(entry.checkoutCode)}`,
          });
        }, 0);
      }
      return;
    }

    // Store QR landed on a non-take path → send customers toward take after bind.
    if (entry.storeId) {
      const path = entry.path || "";
      if (
        path &&
        path.indexOf("pages/customer/take/take") < 0 &&
        path.indexOf("pages/customer/checkout/checkout") < 0 &&
        path.indexOf("pages/manager/") < 0
      ) {
        // index/login will route; keep bound tenant in storage
      }
    }
  },
  setSession(payload) {
    this.globalData.token = payload.token;
    this.globalData.user = payload.user;
    this.globalData.staff = payload.staff || [];
    wx.setStorageSync("mp_token", payload.token);
    // Never overwrite a store bound from QR with staff default when customer scanned first.
    if (payload.staff?.length && !this.globalData.tenantId && !wx.getStorageSync("tenant_id")) {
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
