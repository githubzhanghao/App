const { API_BASE } = require("./utils/config");

App({
  globalData: {
    token: "",
    user: null,
    staff: [],
    tenantId: "",
    roleMode: "customer",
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
