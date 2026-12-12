const app = getApp();
const { routeAfterAuth } = require("../../utils/route");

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
    loading: false,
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
        });
        wx.showToast({ title: "请绑定手机号", icon: "none" });
        return;
      }
      app.setSession(res);
      routeAfterAuth(app);
    } catch (e) {
      wx.showToast({ title: (e && e.error) || "登录失败", icon: "none" });
    } finally {
      this.setData({ loading: false });
    }
  },
});
