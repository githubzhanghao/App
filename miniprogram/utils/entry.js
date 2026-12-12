/**
 * Store entry QR vs deduct QR.
 * Store:  ?tenantId= / ?storeId=  or scene t=<id> / bare snowflake id
 * Deduct: ?checkoutCode=CHK-… or scene CHK-… / checkoutCode=
 */

function decode(v) {
  if (!v) return "";
  try {
    return decodeURIComponent(String(v));
  } catch (e) {
    return String(v);
  }
}

function parseScene(raw) {
  const scene = decode(raw);
  if (!scene) return { storeId: "", checkoutCode: "" };
  if (scene.indexOf("=") >= 0) {
    const out = { storeId: "", checkoutCode: "" };
    scene.split("&").forEach((part) => {
      const i = part.indexOf("=");
      if (i < 0) return;
      const k = part.slice(0, i);
      const val = part.slice(i + 1);
      if (k === "tenantId" || k === "storeId" || k === "t" || k === "s") out.storeId = val;
      if (k === "checkoutCode" || k === "c") out.checkoutCode = val;
    });
    return out;
  }
  if (scene.indexOf("CHK-") === 0) return { storeId: "", checkoutCode: scene };
  // bare id → store
  return { storeId: scene, checkoutCode: "" };
}

function pickLaunchEntry(options) {
  const q = (options && options.query) || {};
  let storeId = decode(q.tenantId || q.storeId || "");
  let checkoutCode = decode(q.checkoutCode || "");

  if (q.scene) {
    const fromScene = parseScene(q.scene);
    if (!storeId && fromScene.storeId) storeId = fromScene.storeId;
    if (!checkoutCode && fromScene.checkoutCode) checkoutCode = fromScene.checkoutCode;
  }

  // Path-based: checkout page implies deduct even if only legacy param present
  const path = (options && options.path) || "";
  if (!checkoutCode && path.indexOf("pages/customer/checkout/checkout") >= 0) {
    checkoutCode = decode(q.checkoutCode || "");
  }

  return { storeId, checkoutCode, path };
}

function bindStore(app, storeId) {
  if (!storeId) return;
  app.globalData.tenantId = storeId;
  wx.setStorageSync("tenant_id", storeId);
}

module.exports = { pickLaunchEntry, parseScene, bindStore, decode };
