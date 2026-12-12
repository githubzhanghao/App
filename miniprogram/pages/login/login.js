const app = getApp();

Page({
  data: { needPhone: false, phone: "", code: "dev_user" },
  async doLogin() {
    const payload = { code: this.data.code || "dev_user" };
    if (this.data.needPhone) {
      if (!this.data.phone || this.data.phone.length < 11) {
        wx.showToast({ title: "请输入手机号", icon: "none" });
        return;
      }
      payload.phone = this.data.phone;
    }
    try {
      const res = await app.api("/mp/auth/login", "POST", payload);
      if (res.needPhone) {
        this.setData({ needPhone: true });
        return;
      }
      app.setSession(res);
      wx.redirectTo({ url: "/pages/index/index" });
    } catch (e) {
      wx.showToast({ title: e.error || "登录失败", icon: "none" });
    }
  },
  onPhone(e) {
    this.setData({ phone: e.detail.value });
  },
  onCode(e) {
    this.setData({ code: e.detail.value });
  },
});
