(function () {
  "use strict";

  var WHATSAPP_NUMBER = "972549804707";
  var BIT_PHONE_DISPLAY = "054-980-4707";
  var STORAGE_KEY = "elad3d_cart";
  var FULFILLMENT_STORAGE_KEY = "elad3d_fulfillment";
  var SHIPPING_INFO_STORAGE_KEY = "elad3d_shipping_info";
  var SHIPPING_COST = 35;
  var DELIVERY_FIELD_IDS = ["fName", "fLastName", "fPhone", "fAddress", "fCity", "fZip", "fNotes"];
  var BASE_REQUIRED_FIELDS = ["fName", "fLastName", "fPhone"];
  var DELIVERY_REQUIRED_FIELDS = ["fAddress", "fCity"];
  var COUPON_USED_STORAGE_KEY = "elad3d_used_coupons";
  var COUPONS = {
    "NANA1": { type: "percent", value: 5, oneTime: true }
  };

  var cart = loadCart();
  var appliedCoupon = null;

  function trackEvent(name, params) {
    if (typeof window.gtag === "function") {
      window.gtag("event", name, params || {});
    }
  }

  function submitOrderDetails(source) {
    var info = getShippingInfo();
    var fulfillment = getFulfillment();
    var entries = cartEntries();
    var itemsTotal = cartTotal();
    var shipping = fulfillment === "delivery" ? SHIPPING_COST : 0;
    var discount = getDiscountAmount(itemsTotal);
    var grandTotal = itemsTotal + shipping - discount;
    var itemsText = entries.map(function (item) {
      return item.name + " x" + item.qty + " — " + (item.price * item.qty) + " ₪";
    }).join("\n");

    var body = new URLSearchParams({
      "form-name": "order-details",
      "name": (info.fName + " " + info.fLastName).trim(),
      "phone": info.fPhone || "",
      "fulfillment": fulfillment === "delivery" ? "משלוח עד הבית" : "איסוף עצמי מבאר יעקב",
      "payment_method": fulfillment === "pickup" ? (getPaymentMethod() === "cash" ? "מזומן בעת האיסוף" : "ביט") : "",
      "address": info.fAddress || "",
      "city": info.fCity || "",
      "zip": info.fZip || "",
      "notes": info.fNotes || "",
      "items": itemsText,
      "coupon": appliedCoupon && discount > 0 ? appliedCoupon.code + " (-" + discount + " ₪)" : "",
      "total": grandTotal + " ₪",
      "source": source
    });

    if (appliedCoupon && discount > 0 && appliedCoupon.oneTime) {
      markCouponUsed(appliedCoupon.code);
    }

    fetch("/", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: body.toString()
    }).catch(function () { /* best-effort — WhatsApp/Bit flow still works even if this fails */ });
  }

  var cartToggle = document.getElementById("cartToggle");
  var cartClose = document.getElementById("cartClose");
  var cartOverlay = document.getElementById("cartOverlay");
  var cartDrawer = document.getElementById("cartDrawer");
  var cartItemsEl = document.getElementById("cartItems");
  var cartEmptyEl = document.getElementById("cartEmpty");
  var cartTotalEl = document.getElementById("cartTotal");
  var cartCountEl = document.getElementById("cartCount");
  var checkoutBtn = document.getElementById("checkoutBtn");
  var bitAmountEl = document.getElementById("bitAmount");
  var bitCopyBtn = document.getElementById("bitCopy");
  var yearEl = document.getElementById("year");
  var fulfillmentRadios = document.querySelectorAll('input[name="fulfillment"]');
  var orderRecapEl = document.getElementById("orderRecap");
  var addressFieldsEl = document.getElementById("addressFields");
  var paymentMethodSection = document.getElementById("paymentMethodSection");
  var paymentMethodRadios = document.querySelectorAll('input[name="paymentMethod"]');
  var bitPaySection = document.getElementById("bitPaySection");
  var cashNoteEl = document.getElementById("cashNote");
  var shippingLineEl = document.getElementById("shippingLine");
  var fieldErrorEl = document.getElementById("fieldError");
  var couponInput = document.getElementById("couponInput");
  var couponApplyBtn = document.getElementById("couponApplyBtn");
  var couponMessageEl = document.getElementById("couponMessage");
  var discountLineEl = document.getElementById("discountLine");
  var discountCodeEl = document.getElementById("discountCode");
  var discountAmountEl = document.getElementById("discountAmount");
  var productModalOverlay = document.getElementById("productModalOverlay");
  var productModal = document.getElementById("productModal");
  var productModalClose = document.getElementById("productModalClose");
  var productModalImage = document.getElementById("productModalImage");
  var productModalName = document.getElementById("productModalName");
  var productModalPrice = document.getElementById("productModalPrice");
  var productModalCartControl = document.getElementById("productModalCartControl");
  var currentModalProduct = null;
  var productSearchInput = document.getElementById("productSearch");
  var searchEmptyEl = document.getElementById("searchEmpty");
  var customRequestOpenBtn = document.getElementById("customRequestOpenBtn");
  var customRequestOverlay = document.getElementById("customRequestOverlay");
  var customRequestModal = document.getElementById("customRequestModal");
  var customRequestClose = document.getElementById("customRequestClose");
  var crSubmitBtn = document.getElementById("crSubmitBtn");
  var crFieldErrorEl = document.getElementById("crFieldError");
  var customRequestFormWrap = document.getElementById("customRequestFormWrap");
  var customRequestSuccess = document.getElementById("customRequestSuccess");
  var navSearchBtn = document.getElementById("navSearchBtn");

  if (yearEl) yearEl.textContent = new Date().getFullYear();

  function loadCart() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      return {};
    }
  }

  function saveCart() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
    } catch (e) { /* storage unavailable, cart stays in-memory */ }
  }

  function getFulfillment() {
    var checked = document.querySelector('input[name="fulfillment"]:checked');
    return checked ? checked.value : "pickup";
  }

  function saveFulfillment(value) {
    try { localStorage.setItem(FULFILLMENT_STORAGE_KEY, value); } catch (e) { /* ignore */ }
  }

  function loadFulfillment() {
    try { return localStorage.getItem(FULFILLMENT_STORAGE_KEY) || "pickup"; } catch (e) { return "pickup"; }
  }

  function getShippingInfo() {
    var info = {};
    DELIVERY_FIELD_IDS.forEach(function (id) {
      var el = document.getElementById(id);
      info[id] = el ? el.value.trim() : "";
    });
    return info;
  }

  function saveShippingInfo(info) {
    try { localStorage.setItem(SHIPPING_INFO_STORAGE_KEY, JSON.stringify(info)); } catch (e) { /* ignore */ }
  }

  function loadShippingInfo() {
    try {
      var raw = localStorage.getItem(SHIPPING_INFO_STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (e) { return {}; }
  }

  function getRequiredFields(fulfillment) {
    return fulfillment === "delivery"
      ? BASE_REQUIRED_FIELDS.concat(DELIVERY_REQUIRED_FIELDS)
      : BASE_REQUIRED_FIELDS;
  }

  function isContactInfoValid(info, fulfillment) {
    return getRequiredFields(fulfillment).every(function (id) { return info[id]; });
  }

  function markInvalidFields(info, fulfillment) {
    var firstInvalid = null;
    getRequiredFields(fulfillment).forEach(function (id) {
      var el = document.getElementById(id);
      if (!el) return;
      if (!info[id]) {
        el.classList.add("is-invalid");
        if (!firstInvalid) firstInvalid = el;
      } else {
        el.classList.remove("is-invalid");
      }
    });
    if (fieldErrorEl) fieldErrorEl.hidden = false;
    if (firstInvalid) firstInvalid.focus();
  }

  function clearInvalidFields() {
    DELIVERY_FIELD_IDS.forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.classList.remove("is-invalid");
    });
    if (fieldErrorEl) fieldErrorEl.hidden = true;
  }

  function applyFulfillmentUI(value) {
    fulfillmentRadios.forEach(function (radio) {
      var option = radio.closest(".fulfillment-option");
      if (option) option.classList.toggle("is-selected", radio.value === value);
    });
    if (addressFieldsEl) addressFieldsEl.hidden = value !== "delivery";
    if (paymentMethodSection) paymentMethodSection.hidden = value !== "pickup";
    updatePaymentVisibility();
  }

  function getPaymentMethod() {
    var checked = document.querySelector('input[name="paymentMethod"]:checked');
    return checked ? checked.value : "cash";
  }

  function updatePaymentVisibility() {
    var isCashPickup = getFulfillment() === "pickup" && getPaymentMethod() === "cash";
    if (bitPaySection) bitPaySection.hidden = isCashPickup;
    if (cashNoteEl) cashNoteEl.hidden = !isCashPickup;

    paymentMethodRadios.forEach(function (radio) {
      var option = radio.closest(".fulfillment-option");
      if (option) option.classList.toggle("is-selected", radio.value === getPaymentMethod());
    });
  }

  function loadUsedCoupons() {
    try {
      var raw = localStorage.getItem(COUPON_USED_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) { return []; }
  }

  function markCouponUsed(code) {
    try {
      var used = loadUsedCoupons();
      if (used.indexOf(code) === -1) used.push(code);
      localStorage.setItem(COUPON_USED_STORAGE_KEY, JSON.stringify(used));
    } catch (e) { /* ignore */ }
  }

  function getDiscountAmount(itemsTotal) {
    if (!appliedCoupon || itemsTotal <= 0) return 0;
    if (appliedCoupon.type === "percent") {
      return Math.round(itemsTotal * appliedCoupon.value / 100);
    }
    if (appliedCoupon.type === "fixed") {
      return Math.min(appliedCoupon.value, itemsTotal);
    }
    return 0;
  }

  function showCouponMessage(text, success) {
    if (!couponMessageEl) return;
    couponMessageEl.textContent = text;
    couponMessageEl.hidden = false;
    couponMessageEl.classList.toggle("is-success", success);
    couponMessageEl.classList.toggle("is-error", !success);
  }

  function addToCart(product) {
    var existing = cart[product.id];
    if (existing) {
      existing.qty += 1;
    } else {
      cart[product.id] = {
        id: product.id,
        name: product.name,
        price: product.price,
        image: product.image,
        qty: 1
      };
    }
    saveCart();
    renderCart();
  }

  function setQty(id, qty) {
    if (!cart[id]) return;
    if (qty <= 0) {
      delete cart[id];
    } else {
      cart[id].qty = qty;
    }
    saveCart();
    renderCart();
  }

  function removeItem(id) {
    delete cart[id];
    saveCart();
    renderCart();
  }

  function cartEntries() {
    return Object.keys(cart).map(function (id) { return cart[id]; });
  }

  function cartTotal() {
    return cartEntries().reduce(function (sum, item) { return sum + item.price * item.qty; }, 0);
  }

  function cartItemCount() {
    return cartEntries().reduce(function (sum, item) { return sum + item.qty; }, 0);
  }

  function renderCart() {
    var entries = cartEntries();
    var count = cartItemCount();

    if (count > 0) {
      cartCountEl.hidden = false;
      cartCountEl.textContent = String(count);
    } else {
      cartCountEl.hidden = true;
    }

    cartItemsEl.innerHTML = "";

    if (entries.length === 0) {
      cartEmptyEl.hidden = false;
      checkoutBtn.setAttribute("aria-disabled", "true");
      checkoutBtn.classList.add("is-disabled");
    } else {
      cartEmptyEl.hidden = true;
      checkoutBtn.removeAttribute("aria-disabled");
      checkoutBtn.classList.remove("is-disabled");

      entries.forEach(function (item) {
        var line = document.createElement("div");
        line.className = "cart-line";
        line.innerHTML =
          '<img src="' + item.image + '" alt="">' +
          '<div class="cart-line-info">' +
            '<p class="cart-line-name">' + escapeHtml(item.name) + '</p>' +
            '<p class="cart-line-price">' + item.price + ' ₪ ליחידה</p>' +
            '<div class="cart-qty">' +
              '<button class="qty-btn" data-action="dec" type="button" aria-label="הפחתת כמות">−</button>' +
              '<span class="qty-val">' + item.qty + '</span>' +
              '<button class="qty-btn" data-action="inc" type="button" aria-label="הוספת כמות">+</button>' +
              '<button class="cart-remove" data-action="remove" type="button">הסרה</button>' +
            '</div>' +
          '</div>';

        line.querySelector('[data-action="inc"]').addEventListener("click", function () {
          setQty(item.id, item.qty + 1);
        });
        line.querySelector('[data-action="dec"]').addEventListener("click", function () {
          setQty(item.id, item.qty - 1);
        });
        line.querySelector('[data-action="remove"]').addEventListener("click", function () {
          removeItem(item.id);
        });

        cartItemsEl.appendChild(line);
      });
    }

    var itemsTotal = cartTotal();
    var fulfillment = getFulfillment();
    var shipping = fulfillment === "delivery" ? SHIPPING_COST : 0;
    var discount = getDiscountAmount(itemsTotal);
    var grandTotal = itemsTotal + shipping - discount;

    if (shippingLineEl) shippingLineEl.hidden = shipping === 0;

    if (discountLineEl) {
      discountLineEl.hidden = discount === 0;
      if (discount > 0 && appliedCoupon) {
        discountCodeEl.textContent = appliedCoupon.code;
        discountAmountEl.textContent = "-" + discount + " ₪";
      }
    }

    cartTotalEl.textContent = grandTotal + " ₪";
    if (bitAmountEl) bitAmountEl.textContent = grandTotal + " ₪";

    if (orderRecapEl) {
      if (entries.length === 0) {
        orderRecapEl.innerHTML = "";
      } else {
        var recapHtml = '<p class="order-recap-title">סיכום ההזמנה</p>';
        entries.forEach(function (item) {
          recapHtml +=
            '<div class="order-recap-line">' +
              '<span>' + escapeHtml(item.name) + ' × ' + item.qty + '</span>' +
              '<strong>' + (item.price * item.qty) + ' ₪</strong>' +
            '</div>';
        });
        if (shipping > 0) {
          recapHtml +=
            '<div class="order-recap-line">' +
              '<span>משלוח</span>' +
              '<strong>' + shipping + ' ₪</strong>' +
            '</div>';
        }
        if (discount > 0 && appliedCoupon) {
          recapHtml +=
            '<div class="order-recap-line">' +
              '<span>הנחה (' + escapeHtml(appliedCoupon.code) + ')</span>' +
              '<strong>-' + discount + ' ₪</strong>' +
            '</div>';
        }
        recapHtml += '<div class="order-recap-total"><span>סה״כ</span><span>' + grandTotal + ' ₪</span></div>';
        orderRecapEl.innerHTML = recapHtml;
      }
    }

    checkoutBtn.href = buildWhatsAppLink(entries, grandTotal, fulfillment, shipping, getShippingInfo(), discount, appliedCoupon);

    if (currentModalProduct) renderModalCartControl();
  }

  function renderModalCartControl() {
    if (!currentModalProduct || !productModalCartControl) return;
    var existing = cart[currentModalProduct.id];

    if (!existing) {
      productModalCartControl.innerHTML = '<button class="btn btn-add" type="button" id="modalAddBtn">הוספה לעגלה</button>';
      document.getElementById("modalAddBtn").addEventListener("click", function () {
        addToCart(currentModalProduct);
        trackEvent("add_to_cart", {
          currency: "ILS",
          value: currentModalProduct.price,
          items: [{ item_id: currentModalProduct.id, item_name: currentModalProduct.name, price: currentModalProduct.price, quantity: 1 }]
        });
      });
    } else {
      productModalCartControl.innerHTML =
        '<div class="modal-qty">' +
          '<button class="qty-btn" id="modalDec" type="button" aria-label="הפחתת כמות">−</button>' +
          '<span class="qty-val">' + existing.qty + '</span>' +
          '<button class="qty-btn" id="modalInc" type="button" aria-label="הוספת כמות">+</button>' +
        '</div>';
      document.getElementById("modalInc").addEventListener("click", function () {
        setQty(currentModalProduct.id, cart[currentModalProduct.id].qty + 1);
      });
      document.getElementById("modalDec").addEventListener("click", function () {
        setQty(currentModalProduct.id, cart[currentModalProduct.id].qty - 1);
      });
    }
  }

  function openProductModal(product) {
    currentModalProduct = product;
    productModalImage.src = product.image;
    productModalImage.alt = product.name;
    productModalName.textContent = product.name;
    productModalPrice.textContent = product.price + " ₪";
    renderModalCartControl();

    productModalOverlay.hidden = false;
    productModal.hidden = false;
    requestAnimationFrame(function () {
      productModal.classList.add("is-open");
    });
    document.body.style.overflow = "hidden";
  }

  function closeProductModal() {
    productModal.classList.remove("is-open");
    document.body.style.overflow = "";
    setTimeout(function () {
      productModalOverlay.hidden = true;
      productModal.hidden = true;
      currentModalProduct = null;
    }, 220);
  }

  productModalClose.addEventListener("click", closeProductModal);
  productModalOverlay.addEventListener("click", closeProductModal);
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && productModal.classList.contains("is-open")) {
      closeProductModal();
    }
  });

  function escapeHtml(str) {
    var div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  }

  function buildWhatsAppLink(entries, grandTotal, fulfillment, shipping, info, discount, coupon) {
    if (entries.length === 0) {
      return "https://wa.me/" + WHATSAPP_NUMBER;
    }
    var lines = ["היי! אני רוצה להזמין:"];
    entries.forEach(function (item) {
      lines.push("- " + item.name + " x" + item.qty + " — " + (item.price * item.qty) + " ₪");
    });
    lines.push("");

    if (fulfillment === "delivery") {
      lines.push("משלוח עד הבית (" + shipping + " ₪)");
      lines.push("");
      lines.push("פרטי משלוח:");
      lines.push("שם: " + info.fName + " " + info.fLastName);
      lines.push("כתובת: " + info.fAddress + ", " + info.fCity + (info.fZip ? " " + info.fZip : ""));
      lines.push("טלפון: " + info.fPhone);
      if (info.fNotes) lines.push("הערות: " + info.fNotes);
    } else {
      lines.push("איסוף עצמי מבאר יעקב (בתיאום מראש)");
      lines.push("שם: " + info.fName + " " + info.fLastName);
      lines.push("טלפון: " + info.fPhone);
      lines.push("תשלום: " + (getPaymentMethod() === "cash" ? "מזומן בעת האיסוף" : "ביט"));
    }

    if (discount > 0 && coupon) {
      lines.push("");
      lines.push("קוד קופון: " + coupon.code + " (-" + discount + " ₪)");
    }

    lines.push("");
    lines.push("סה\"כ: " + grandTotal + " ₪");
    var text = encodeURIComponent(lines.join("\n"));
    return "https://wa.me/" + WHATSAPP_NUMBER + "?text=" + text;
  }

  function openCart() {
    cartOverlay.hidden = false;
    cartDrawer.hidden = false;
    requestAnimationFrame(function () {
      cartDrawer.classList.add("is-open");
    });
    cartToggle.setAttribute("aria-expanded", "true");
    document.body.style.overflow = "hidden";
  }

  function closeCart() {
    cartDrawer.classList.remove("is-open");
    cartToggle.setAttribute("aria-expanded", "false");
    document.body.style.overflow = "";
    setTimeout(function () {
      cartOverlay.hidden = true;
      cartDrawer.hidden = true;
    }, 280);
  }

  cartToggle.addEventListener("click", function () {
    var isOpen = cartDrawer.classList.contains("is-open");
    if (isOpen) { closeCart(); } else { openCart(); }
  });
  cartClose.addEventListener("click", closeCart);
  cartOverlay.addEventListener("click", closeCart);
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && cartDrawer.classList.contains("is-open")) {
      closeCart();
    }
  });

  if (bitCopyBtn) {
    var bitCopyOriginalLabel = bitCopyBtn.textContent;
    bitCopyBtn.addEventListener("click", function () {
      var digitsOnly = BIT_PHONE_DISPLAY.replace(/-/g, "");

      trackEvent("bit_number_copied", { currency: "ILS", value: cartTotal() });
      if (cartEntries().length > 0) submitOrderDetails("bit");

      // Fallback copy method: never depends on an async permission prompt.
      try {
        var tempInput = document.createElement("input");
        tempInput.value = digitsOnly;
        tempInput.style.position = "fixed";
        tempInput.style.opacity = "0";
        document.body.appendChild(tempInput);
        tempInput.select();
        document.execCommand("copy");
        document.body.removeChild(tempInput);
      } catch (e) { /* ignore, UI still shows confirmation below */ }

      if (navigator.clipboard && navigator.clipboard.writeText) {
        try { navigator.clipboard.writeText(digitsOnly); } catch (e) { /* fallback above already ran */ }
      }

      bitCopyBtn.textContent = "הועתק";
      bitCopyBtn.classList.add("is-copied");
      clearTimeout(bitCopyBtn._resetTimer);
      bitCopyBtn._resetTimer = setTimeout(function () {
        bitCopyBtn.textContent = bitCopyOriginalLabel;
        bitCopyBtn.classList.remove("is-copied");
      }, 1400);
    });
  }

  // Restore saved fulfillment choice and delivery details.
  var savedFulfillment = loadFulfillment();
  fulfillmentRadios.forEach(function (radio) {
    radio.checked = radio.value === savedFulfillment;
  });
  applyFulfillmentUI(savedFulfillment);

  var savedShippingInfo = loadShippingInfo();
  DELIVERY_FIELD_IDS.forEach(function (id) {
    var el = document.getElementById(id);
    if (el && savedShippingInfo[id]) el.value = savedShippingInfo[id];
  });

  fulfillmentRadios.forEach(function (radio) {
    radio.addEventListener("change", function () {
      applyFulfillmentUI(radio.value);
      saveFulfillment(radio.value);
      clearInvalidFields();
      renderCart();
    });
  });

  paymentMethodRadios.forEach(function (radio) {
    radio.addEventListener("change", function () {
      updatePaymentVisibility();
      renderCart();
    });
  });

  DELIVERY_FIELD_IDS.forEach(function (id) {
    var el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("input", function () {
      el.classList.remove("is-invalid");
      saveShippingInfo(getShippingInfo());
      renderCart();
    });
  });

  if (couponApplyBtn) {
    couponApplyBtn.addEventListener("click", function () {
      var code = couponInput.value.trim().toUpperCase();
      if (!code) return;

      var coupon = COUPONS[code];
      if (!coupon) {
        appliedCoupon = null;
        showCouponMessage("קוד לא תקף.", false);
        renderCart();
        return;
      }
      if (coupon.oneTime && loadUsedCoupons().indexOf(code) !== -1) {
        appliedCoupon = null;
        showCouponMessage("הקוד הזה כבר נוצל.", false);
        renderCart();
        return;
      }

      appliedCoupon = { code: code, type: coupon.type, value: coupon.value, oneTime: !!coupon.oneTime };
      showCouponMessage('קוד "' + code + '" הופעל בהצלחה!', true);
      renderCart();
    });
  }

  checkoutBtn.addEventListener("click", function (e) {
    if (cartEntries().length === 0) {
      e.preventDefault();
      return;
    }
    var fulfillment = getFulfillment();
    var info = getShippingInfo();
    if (!isContactInfoValid(info, fulfillment)) {
      e.preventDefault();
      markInvalidFields(info, fulfillment);
      return;
    }
    clearInvalidFields();

    var entries = cartEntries();
    trackEvent("begin_checkout", {
      currency: "ILS",
      value: cartTotal() + (fulfillment === "delivery" ? SHIPPING_COST : 0),
      fulfillment_method: fulfillment,
      items: entries.map(function (item) {
        return { item_id: item.id, item_name: item.name, price: item.price, quantity: item.qty };
      })
    });
    submitOrderDetails("whatsapp");
  });

  function getProductFromCard(card) {
    return {
      id: card.dataset.id,
      name: card.dataset.name,
      price: Number(card.dataset.price),
      image: card.querySelector("img").getAttribute("src")
    };
  }

  document.querySelectorAll(".product-card").forEach(function (card) {
    if (card.classList.contains("custom-request-card")) return;

    var btn = card.querySelector(".btn-add");
    var labelEl = btn.querySelector(".btn-add-label");
    var originalLabel = labelEl.textContent;

    btn.addEventListener("click", function () {
      var product = getProductFromCard(card);
      addToCart(product);

      trackEvent("add_to_cart", {
        currency: "ILS",
        value: product.price,
        items: [{ item_id: product.id, item_name: product.name, price: product.price, quantity: 1 }]
      });

      btn.classList.add("is-added");
      labelEl.textContent = "נוסף";
      clearTimeout(btn._resetTimer);
      btn._resetTimer = setTimeout(function () {
        btn.classList.remove("is-added");
        labelEl.textContent = originalLabel;
      }, 1100);
    });

    var media = card.querySelector(".product-media");
    if (media) {
      media.setAttribute("role", "button");
      media.setAttribute("tabindex", "0");
      media.setAttribute("aria-label", "צפייה מוגדלת ב" + card.dataset.name);

      var openThisModal = function () { openProductModal(getProductFromCard(card)); };
      media.addEventListener("click", openThisModal);
      media.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openThisModal();
        }
      });
    }
  });

  if (productSearchInput) {
    var searchableCards = document.querySelectorAll(".product-grid .product-card:not(.custom-request-card)");
    productSearchInput.addEventListener("input", function () {
      var query = productSearchInput.value.trim().toLowerCase();
      var anyVisible = false;
      searchableCards.forEach(function (card) {
        var name = (card.dataset.name || "").toLowerCase();
        var matches = !query || name.indexOf(query) !== -1;
        card.classList.toggle("is-search-hidden", !matches);
        if (matches) anyVisible = true;
      });
      if (searchEmptyEl) searchEmptyEl.hidden = anyVisible;
    });
  }

  if (navSearchBtn && productSearchInput) {
    navSearchBtn.addEventListener("click", function () {
      var productsSection = document.getElementById("products");
      if (productsSection) productsSection.scrollIntoView({ behavior: "smooth" });
      setTimeout(function () {
        productSearchInput.focus();
      }, 450);
    });
  }

  function openCustomRequestModal() {
    if (customRequestFormWrap) customRequestFormWrap.hidden = false;
    if (customRequestSuccess) customRequestSuccess.hidden = true;

    customRequestOverlay.hidden = false;
    customRequestModal.hidden = false;
    requestAnimationFrame(function () {
      customRequestModal.classList.add("is-open");
    });
    document.body.style.overflow = "hidden";
  }

  function closeCustomRequestModal() {
    customRequestModal.classList.remove("is-open");
    document.body.style.overflow = "";
    setTimeout(function () {
      customRequestOverlay.hidden = true;
      customRequestModal.hidden = true;
    }, 220);
  }

  if (customRequestOpenBtn) {
    customRequestOpenBtn.addEventListener("click", openCustomRequestModal);
    customRequestClose.addEventListener("click", closeCustomRequestModal);
    customRequestOverlay.addEventListener("click", closeCustomRequestModal);
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && customRequestModal.classList.contains("is-open")) {
        closeCustomRequestModal();
      }
    });

    crSubmitBtn.addEventListener("click", function () {
      var crNameEl = document.getElementById("crName");
      var crLastNameEl = document.getElementById("crLastName");
      var crPhoneEl = document.getElementById("crPhone");
      var crDescEl = document.getElementById("crDesc");

      var name = crNameEl.value.trim();
      var lastName = crLastNameEl.value.trim();
      var phone = crPhoneEl.value.trim();
      var desc = crDescEl.value.trim();

      var fields = [
        { el: crNameEl, val: name },
        { el: crLastNameEl, val: lastName },
        { el: crPhoneEl, val: phone },
        { el: crDescEl, val: desc }
      ];
      var firstInvalid = null;
      fields.forEach(function (f) {
        if (!f.val) {
          f.el.classList.add("is-invalid");
          if (!firstInvalid) firstInvalid = f.el;
        } else {
          f.el.classList.remove("is-invalid");
        }
      });
      if (firstInvalid) {
        crFieldErrorEl.hidden = false;
        firstInvalid.focus();
        return;
      }
      crFieldErrorEl.hidden = true;

      fetch("/", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          "form-name": "custom-request",
          "name": name + " " + lastName,
          "phone": phone,
          "description": desc
        }).toString()
      }).catch(function () { /* best-effort — the confirmation still shows even if this fails */ });

      trackEvent("custom_clicker_request", { name: name + " " + lastName });

      if (customRequestFormWrap) customRequestFormWrap.hidden = true;
      if (customRequestSuccess) customRequestSuccess.hidden = false;

      crNameEl.value = "";
      crLastNameEl.value = "";
      crPhoneEl.value = "";
      crDescEl.value = "";

      clearTimeout(crSubmitBtn._closeTimer);
      crSubmitBtn._closeTimer = setTimeout(closeCustomRequestModal, 2600);
    });
  }

  renderCart();
})();
