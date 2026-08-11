const { getStore } = require("@netlify/blobs");

// Keep this list in sync with COUPONS in js/script.js.
const COUPONS = {
  NANA1: { type: "percent", value: 5, oneTime: true }
};

exports.handler = async (event) => {
  const headers = { "Content-Type": "application/json" };

  if (event.httpMethod !== "POST") {
    return { statusCode: 405, headers, body: JSON.stringify({ valid: false, reason: "method_not_allowed" }) };
  }

  let payload;
  try {
    payload = JSON.parse(event.body || "{}");
  } catch (e) {
    return { statusCode: 400, headers, body: JSON.stringify({ valid: false, reason: "invalid_json" }) };
  }

  const code = String(payload.code || "").trim().toUpperCase();
  const phone = String(payload.phone || "").replace(/\D/g, "");
  const action = payload.action === "consume" ? "consume" : "validate";

  const coupon = COUPONS[code];
  if (!coupon) {
    return { statusCode: 200, headers, body: JSON.stringify({ valid: false, reason: "not_found" }) };
  }
  if (!phone) {
    return { statusCode: 200, headers, body: JSON.stringify({ valid: false, reason: "missing_phone" }) };
  }

  const store = getStore("coupon-usage");
  const key = code + ":" + phone;

  if (coupon.oneTime) {
    const existing = await store.get(key);
    if (existing) {
      return { statusCode: 200, headers, body: JSON.stringify({ valid: false, reason: "already_used" }) };
    }
  }

  if (action === "consume") {
    await store.set(key, new Date().toISOString());
  }

  return {
    statusCode: 200,
    headers,
    body: JSON.stringify({ valid: true, type: coupon.type, value: coupon.value })
  };
};
