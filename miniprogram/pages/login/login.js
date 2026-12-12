const app = getApp();

function wxLoginCode() {
  return new Promise((resolve, reject) => {
    wx.login({
      success: (res) => {
        if (res.code) resolve(res.code);
        else reject(new Error("no_code"));
      },
      fail: reject,
    });
  });
}

Page({
  data: {
    needPhone: false,
    phone: "",
    bindTicket: "",
    mockHint: false,
    loading: false,
  },
  onShow() {
    // Probe API mode (mock vs real); ignore failures.
    app
      .api("/mp/auth/mode")
      .then((r) => this.setData({ mockHint: !!r.mock }))
      .catch(() => {});
  },
  onPhone(e) {
    this.setData({ phone: e.detail.value });
  },
  async doLogin() {
    if (this.data.loading) return;
    if (this.data.needPhone) {
      if (!this.data.phone || !/^1\d{10}$/.test(this.data.phone)) {
        wx.showToast({ title: "请输入11位手机号", icon: "none" });
        return;
      }
    }

    this.setData({ loading: true });
    try {
      let payload = {};
      if (this.data.needPhone && this.data.bindTicket) {
        // Prefer bindTicket so we do not burn another one-time js_code.
        payload = { bindTicket: this.data.bindTicket, phone: this.data.phone };
      } else {
        const code = await wxLoginCode();
        payload = { code };
        if (this.data.needPhone) payload.phone = this.data.phone;
      }

      const res = await app.api("/mp/auth/login", "POST", payload);
      if (res.needPhone) {
        this.setData({
          needPhone: true,
          bindTicket: res.bindTicket || "",
          mockHint: !!res.mock,
        });
        wx.showToast({ title: "请绑定手机号", icon: "none" });
        return;
      }
      app.setSession(res);
      wx.redirectTo({ url: "/pages/index/index" });
    } catch (e) {
      wx.showToast({ title: (e && e.error) || "登录失败", icon: "none" });
    } finally {
      this.setData({ loading: false });
    }
  },
});
